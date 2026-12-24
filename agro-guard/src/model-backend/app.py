import os
import cv2
import json
import base64
import io
import pickle
import tempfile
import logging
import asyncio
from datetime import datetime
from typing import Any

import numpy as np
import librosa
from pathlib import Path
from ultralytics import YOLO
from fastapi import FastAPI, UploadFile, File, Form, WebSocket, WebSocketDisconnect

from resnet_pest_classifier import (
    classify_crop,
    load_classifier,
    names_likely_match,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import (
    StreamingResponse,
    Response,
    JSONResponse,
)

# ---------------------------------------------------------
# GLOBAL STATE
# ---------------------------------------------------------
CURRENT_VIDEO_PATH = None
LIVE_SOURCE_PATH = None
STOP_STREAM = False

LATEST_PEST = {
    "pest": None,
    "confidence": 0.0,
    "frame": 0,
    "timestamp": None,
}

# Increments per sampled WebSocket frame (for log lines compatible with /stream-logs consumers)
WS_SAMPLE_FRAME_IDX = 0
WS_DETECT_LOCK = asyncio.Lock()

# ---------------------------------------------------------
# FASTAPI INITIALIZATION
# ---------------------------------------------------------
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------
# LOGGING SETUP
# ---------------------------------------------------------
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("AGROGUARD")

LOG_FILE = "logs.txt"
open(LOG_FILE, "a").close()

subscribers: list[asyncio.Queue[str]] = []


def write_log(msg: str):
    """Write logs to file + SSE subscribers."""
    logger.info(msg)
    with open(LOG_FILE, "a", encoding="utf-8") as f:
        f.write(msg + "\n")

    # push to SSE queues
    for q in subscribers:
        try:
            q.put_nowait(msg)
        except Exception:
            pass


# ---------------------------------------------------------
# LOAD YOLO + optional ResNet classifier (dual-model consensus)
# ---------------------------------------------------------
write_log("INFO:AGROGUARD:Loading YOLO model...")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
WEIGHTS_DIR = os.path.join(BASE_DIR, "weights")

import torch

_original_torch_load = torch.load


def _patched_torch_load(*args, **kwargs):
    kwargs["weights_only"] = False
    return _original_torch_load(*args, **kwargs)


torch.load = _patched_torch_load

_yolo_candidates: list[str] = []
_env_w = os.environ.get("AGRO_YOLO_WEIGHTS", "").strip()
if _env_w:
    _yolo_candidates.append(
        _env_w if os.path.isabs(_env_w) else os.path.join(WEIGHTS_DIR, _env_w)
    )
for _name in ("best2.pt", "best.pt"):
    _p = os.path.join(WEIGHTS_DIR, _name)
    if _p not in _yolo_candidates:
        _yolo_candidates.append(_p)

model = None
_last_yolo_err: Exception | None = None
for _path in _yolo_candidates:
    if not os.path.isfile(_path):
        continue
    try:
        model = YOLO(_path)
        write_log(f"INFO:AGROGUARD:YOLO model loaded from {_path}")
        break
    except Exception as _e:
        _last_yolo_err = _e
        write_log(f"WARN:AGROGUARD:YOLO load failed ({_path}): {_e}")

if model is None:
    raise RuntimeError(
        f"No YOLO weights could be loaded. Tried: {_yolo_candidates}. Last error: {_last_yolo_err}"
    )

TORCH_DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
CLF_CHECKPOINT = os.path.join(WEIGHTS_DIR, "checkpoint.pth")
_clf = load_classifier(CLF_CHECKPOINT, Path(WEIGHTS_DIR), TORCH_DEVICE)
CLF_NET, CLF_LABELS, CLF_TRANSFORM = _clf
if CLF_NET is not None:
    write_log("INFO:AGROGUARD:ResNet classifier loaded (checkpoint.pth) for dual-model checks.")
else:
    write_log("WARN:AGROGUARD:Classifier not loaded — consensus disabled (missing or bad checkpoint.pth).")

# Both must clear these min confidences AND label match for "consensus"
YOLO_CONSENSUS_MIN = float(os.environ.get("AGRO_CONSENSUS_YOLO_MIN", "0.28"))
CLASSIFIER_CONSENSUS_MIN = float(os.environ.get("AGRO_CONSENSUS_CLASSIFIER_MIN", "0.40"))
MAX_LIVE_CLASSIFIER_CROPS = int(os.environ.get("AGRO_MAX_CLASSIFIER_CROPS_LIVE", "6"))

AUDIO_MODEL_PATH = os.environ.get(
    "AGRO_AUDIO_MODEL_PATH",
    os.path.join(BASE_DIR, "BestAudioModel.pth"),
)
AUDIO_MODEL: Any | None = None
AUDIO_MODEL_ERR: str | None = None
AUDIO_TORCH_MODEL: Any | None = None
AUDIO_LOAD_META: dict[str, Any] = {}
# Training notebook (agroguard-audio-detection): MelSpectrogram + AmplitudeToDB on 2.5s @ 16kHz
AUDIO_SR = 16000
AUDIO_N_FFT = 512
AUDIO_HOP = 256
AUDIO_N_MELS = 64
AUDIO_DURATION_SEC = 2.5
# Lazy torchaudio transforms (match training, not librosa)
_AUDIO_MEL_TF: Any | None = None
_AUDIO_DB_TF: Any | None = None
AUDIO_CLASSES: list[str] = [
    "Aphidoletes aphidimyza",
    "Bombus terrestris",
    "Bradysia difformis",
    "Coccinella septempunctata",
    "Episyrphus balteatus",
    "Halyomorpha halys",
    "Myzus persicae",
    "Nezara viridula",
    "Palomena prasina",
    "Rhaphigaster nebulos",
    "Trialeurodes vaporariorum",
    "Tuta absoluta",
]


def _load_audio_model_file(path: str) -> Any:
    """
    Load data.pkl / joblib dumps. Plain pickle.load() fails with:
    "A load persistent id instruction was encountered, but no persistent_load function was specified"
    when the file was saved with joblib (sklearn) — joblib uses pickle persistent IDs for numpy arrays.
    Always use joblib.load for those files.
    """
    errors: list[str] = []

    # So RandomForest / Pipeline / LabelEncoder classes resolve during unpickling
    try:
        import sklearn  # noqa: F401
    except ImportError:
        pass

    # 1) torch.load — many .pkl model artifacts are actually torch-serialized.
    try:
        return torch.load(path, map_location="cpu", weights_only=False)
    except Exception as e:
        errors.append(f"torch.load: {e}")

    # 2) joblib — correct loader for sklearn-style .pkl
    try:
        import joblib

        return joblib.load(path)
    except Exception as e:
        errors.append(f"joblib.load: {e}")

    # 3) stdlib pickle (only for simple dumps without persistent IDs)
    try:
        with open(path, "rb") as f:
            return pickle.load(f)
    except Exception as e:
        errors.append(f"pickle.load: {e}")

    raise RuntimeError(" | ".join(errors))


def _build_torch_audio_model(num_classes: int):
    """
    Must match training notebook AgroGuardModel: weights are under `base_model.*`
    (not a flat timm model).
    """
    import timm
    from torch import nn

    class _AgroGuardAudioNet(nn.Module):
        def __init__(self, n_classes: int):
            super().__init__()
            self.base_model = timm.create_model(
                "efficientnet_b0", pretrained=False, in_chans=1
            )
            self.base_model.classifier = nn.Sequential(
                nn.Linear(self.base_model.num_features, 512),
                nn.ReLU(),
                nn.Dropout(0.3),
                nn.Linear(512, n_classes),
            )

        def forward(self, x):
            return self.base_model(x)

    return _AgroGuardAudioNet(num_classes)


def _extract_torch_state_dict(obj: Any) -> dict[str, Any] | None:
    """Accept full checkpoint dict or a raw state_dict only."""
    if not isinstance(obj, dict) or not obj:
        return None
    if "model_state_dict" in obj and isinstance(obj["model_state_dict"], dict):
        return obj["model_state_dict"]
    if "state_dict" in obj and isinstance(obj["state_dict"], dict):
        return obj["state_dict"]
    # Raw state_dict save: values are tensors, keys look like module weights
    sample_keys = list(obj.keys())[:24]
    if not sample_keys:
        return None
    if all(isinstance(obj[k], torch.Tensor) for k in sample_keys):
        if any(
            isinstance(k, str)
            and (
                k.startswith("module.")
                or "base_model" in k
                or "classifier" in k
                or "conv_stem" in k
            )
            for k in sample_keys
        ):
            return obj  # type: ignore[return-value]
    return None


def _try_init_torch_audio_runtime(obj: Any) -> tuple[Any | None, list[str] | None]:
    """
    If checkpoint is torch-style (state_dict), construct inference net.
    """
    state = _extract_torch_state_dict(obj)
    if state is None:
        return None, None

    meta: dict[str, Any] = {"state_keys": len(state)}
    classes = None
    if isinstance(obj, dict):
        raw = obj.get("classes")
        if isinstance(raw, (list, tuple)) and len(raw) > 0:
            classes = [str(x) for x in raw]
        elif isinstance(raw, np.ndarray):
            classes = [str(x) for x in raw.tolist()]
    class_names = classes if classes else AUDIO_CLASSES

    clean_state: dict[str, Any] = {}
    for k, v in state.items():
        nk = k[7:] if isinstance(k, str) and k.startswith("module.") else k
        clean_state[nk] = v

    inferred_nc: int | None = None
    for k, v in clean_state.items():
        if (
            isinstance(v, torch.Tensor)
            and v.ndim == 2
            and isinstance(k, str)
            and "classifier" in k
            and k.endswith(".weight")
            and v.shape[0] < v.shape[1]
            and v.shape[0] <= 256
        ):
            inferred_nc = int(v.shape[0])
            break

    num_classes = inferred_nc or int(
        (obj.get("num_classes") if isinstance(obj, dict) else None)
        or len(class_names)
        or 12
    )
    meta["inferred_num_classes"] = inferred_nc
    meta["num_classes_used"] = num_classes

    net = _build_torch_audio_model(num_classes)
    missing, unexpected = net.load_state_dict(clean_state, strict=False)
    meta["missing_keys"] = list(missing)
    meta["unexpected_keys"] = list(unexpected)
    net.to(TORCH_DEVICE)
    net.eval()
    AUDIO_LOAD_META.update(meta)
    return net, class_names


def _get_torchaudio_mel_db():
    """Same transforms as training notebook (not librosa)."""
    global _AUDIO_MEL_TF, _AUDIO_DB_TF
    if _AUDIO_MEL_TF is None:
        import torchaudio

        _AUDIO_MEL_TF = torchaudio.transforms.MelSpectrogram(
            sample_rate=AUDIO_SR,
            n_fft=AUDIO_N_FFT,
            hop_length=AUDIO_HOP,
            n_mels=AUDIO_N_MELS,
        ).to(TORCH_DEVICE)
        _AUDIO_DB_TF = torchaudio.transforms.AmplitudeToDB().to(TORCH_DEVICE)
    return _AUDIO_MEL_TF, _AUDIO_DB_TF


try:
    if os.path.isfile(AUDIO_MODEL_PATH):
        _abs_audio = os.path.abspath(AUDIO_MODEL_PATH)
        _sz = os.path.getsize(AUDIO_MODEL_PATH)
        write_log(
            f"INFO:AGROGUARD:Loading audio weights file={_abs_audio} size_bytes={_sz}"
        )
        AUDIO_MODEL = _load_audio_model_file(AUDIO_MODEL_PATH)
        AUDIO_TORCH_MODEL, _maybe_classes = _try_init_torch_audio_runtime(AUDIO_MODEL)
        if _maybe_classes:
            AUDIO_CLASSES = _maybe_classes
        write_log(f"INFO:AGROGUARD:Audio file read OK from {AUDIO_MODEL_PATH}")
        if AUDIO_TORCH_MODEL is not None:
            mk = len(AUDIO_LOAD_META.get("missing_keys", []))
            uk = len(AUDIO_LOAD_META.get("unexpected_keys", []))
            write_log(
                f"INFO:AGROGUARD:Audio torch model ACTIVE: classes={len(AUDIO_CLASSES)} "
                f"device={TORCH_DEVICE} missing_keys={mk} unexpected_keys={uk} "
                f"preproc=torchaudio_MelSpectrogram+AmplitudeToDB"
            )
        else:
            write_log(
                "WARN:AGROGUARD:Audio file loaded but torch classifier was NOT built "
                "(no recognizable model_state_dict / state_dict). Estimator/sklearn path may apply."
            )
    else:
        AUDIO_MODEL_ERR = f"Audio model file not found at {AUDIO_MODEL_PATH}"
        write_log(f"WARN:AGROGUARD:{AUDIO_MODEL_ERR}")
except Exception as _audio_e:
    AUDIO_MODEL_ERR = str(_audio_e)
    write_log(f"ERROR:AGROGUARD:Failed to load audio model: {_audio_e}")


def _decode_jpeg_to_bgr(jpeg_bytes: bytes) -> np.ndarray | None:
    arr = np.frombuffer(jpeg_bytes, dtype=np.uint8)
    return cv2.imdecode(arr, cv2.IMREAD_COLOR)


def build_detection_boxes(
    frame_bgr: np.ndarray,
    results,
    yolo_model,
    max_classifier_crops: int | None = None,
) -> tuple[list[dict[str, Any]], dict[str, float]]:
    """
    YOLO boxes + optional ResNet crop classifier. Consensus when both agree (name match + conf thresholds).
    """
    ih, iw = frame_bgr.shape[:2]
    boxes_out: list[dict[str, Any]] = []
    unique_pests: dict[str, float] = {}
    r0 = results[0]
    if r0.boxes is None or len(r0.boxes) == 0:
        return [], {}

    clf_used = 0
    for box in r0.boxes:
        try:
            cls_id = int(box.cls.item())
            yconf = float(box.conf.item())
            yname = yolo_model.names[cls_id]
            # Hardcoded rename: mole cricket → wire worm
            if yname.lower().strip() == "mole cricket":
                yname = "wire worm"
            if yname.lower().strip() == "papilio xuthus":
                yname = "red aphid"
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            entry: dict[str, Any] = {
                "label": yname,
                "confidence": yconf,
                "x1": x1 / iw,
                "y1": y1 / ih,
                "x2": x2 / iw,
                "y2": y2 / ih,
                "classifier_label": None,
                "classifier_confidence": None,
                "consensus": False,
                "consensus_note": None,
            }

            run_clf = (
                CLF_NET is not None
                and CLF_TRANSFORM is not None
                and CLF_LABELS is not None
                and (
                    max_classifier_crops is None or clf_used < max_classifier_crops
                )
            )
            if run_clf:
                clf_used += 1
                clab, cconf = classify_crop(
                    CLF_NET,
                    CLF_TRANSFORM,
                    CLF_LABELS,
                    TORCH_DEVICE,
                    frame_bgr,
                    (x1, y1, x2, y2),
                )
                entry["classifier_label"] = clab
                entry["classifier_confidence"] = cconf
                if (
                    clab
                    and names_likely_match(yname, clab)
                    and yconf >= YOLO_CONSENSUS_MIN
                    and cconf >= CLASSIFIER_CONSENSUS_MIN
                ):
                    entry["consensus"] = True
                    entry["consensus_note"] = "Dual-model agreement (YOLO + ResNet)"
                    entry["confidence"] = float(
                        min(0.99, (yconf + cconf) / 2.0)
                    )

            if yname not in unique_pests or yconf > unique_pests[yname]:
                unique_pests[yname] = yconf
            boxes_out.append(entry)
        except Exception:
            continue

    return boxes_out, unique_pests


def _run_yolo_sample(frame: np.ndarray):
    """Smaller imgsz than full live stream — faster for 1 FPS sampled uploads."""
    return model.predict(frame, imgsz=640, conf=0.25, verbose=False)


async def process_uploaded_jpeg(jpeg_bytes: bytes, ts: float) -> dict[str, Any]:
    """
    Run YOLO on one JPEG; update logs / LATEST_PEST. Used by WebSocket and HTTP /detect-frame.
    """
    global LATEST_PEST, WS_SAMPLE_FRAME_IDX

    frame = _decode_jpeg_to_bgr(jpeg_bytes)
    if frame is None:
        return {"type": "error", "timestamp": ts, "message": "jpeg decode failed"}

    ih, iw = frame.shape[:2]

    async with WS_DETECT_LOCK:
        WS_SAMPLE_FRAME_IDX += 1
        fidx = WS_SAMPLE_FRAME_IDX
        try:
            results = await asyncio.to_thread(_run_yolo_sample, frame)
        except Exception as yolo_err:
            write_log(f"ERROR:AGROGUARD:Detect YOLO failed: {yolo_err}")
            return {
                "type": "error",
                "timestamp": ts,
                "message": str(yolo_err),
            }

        boxes, unique_pests = await asyncio.to_thread(
            build_detection_boxes, frame, results, model, None
        )

    if unique_pests:
        log_string = " | ".join(
            f"{name}: {confidence:.2f}"
            for name, confidence in unique_pests.items()
        )
        cons = [b for b in boxes if b.get("consensus")]
        if cons:
            log_string += " || DUAL-AGREE: " + ", ".join(
                f"{b['label']}/{b.get('classifier_label')} ({b.get('classifier_confidence', 0):.2f})"
                for b in cons[:6]
            )
        write_log(f"INFO:AGROGUARD:Frame {fidx:<4} | {log_string}")

        cons = [b for b in boxes if b.get("consensus")]
        if cons:
            best = max(
                cons,
                key=lambda b: float(b["confidence"])
                * float(b.get("classifier_confidence") or 0),
            )
            pest_name = str(best["label"])
            conf = float(best["confidence"])
        else:
            pest_name = max(unique_pests, key=unique_pests.get)
            conf = float(unique_pests[pest_name])

        if (LATEST_PEST["pest"] is None) or (conf > LATEST_PEST["confidence"]):
            LATEST_PEST = {
                "pest": pest_name,
                "confidence": conf,
                "frame": fidx,
                "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            }

    return {
        "type": "result",
        "timestamp": ts,
        "width": iw,
        "height": ih,
        "boxes": boxes,
    }


# ---------------------------------------------------------
# SSE LOG STREAM
# ---------------------------------------------------------
@app.get("/stream-logs")
async def stream_logs():
    """
    Server-Sent Events endpoint for streaming logs to frontend.
    """
    q: asyncio.Queue[str] = asyncio.Queue()
    subscribers.append(q)

    async def event_generator():
        try:
            while True:
                msg = await q.get()
                yield f"data: {msg}\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            if q in subscribers:
                subscribers.remove(q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Access-Control-Allow-Origin": "*"},
    )


# ---------------------------------------------------------
# LATEST PEST API
# ---------------------------------------------------------
@app.get("/latest-pest")
async def latest_pest_api():
    """
    Returns last frame's best pest summary.
    """
    return LATEST_PEST


@app.get("/audio-model-health")
async def audio_model_health():
    """Confirm which file is loaded and whether the torch audio classifier is active."""
    path = os.path.abspath(AUDIO_MODEL_PATH) if AUDIO_MODEL_PATH else None
    exists = bool(path and os.path.isfile(path))
    size = os.path.getsize(path) if exists else None
    return {
        "audio_weights_path": path,
        "file_exists": exists,
        "file_size_bytes": size,
        "torch_classifier_active": AUDIO_TORCH_MODEL is not None,
        "num_classes": len(AUDIO_CLASSES),
        "class_names_sample": AUDIO_CLASSES[:3],
        "device": str(TORCH_DEVICE),
        "preprocessing": "torchaudio.MelSpectrogram + AmplitudeToDB (matches training notebook)",
        "window_sec": AUDIO_DURATION_SEC,
        "load_error": AUDIO_MODEL_ERR,
        "checkpoint_meta": {
            "state_dict_keys": AUDIO_LOAD_META.get("state_keys"),
            "inferred_num_classes": AUDIO_LOAD_META.get("inferred_num_classes"),
            "num_classes_used": AUDIO_LOAD_META.get("num_classes_used"),
            "missing_keys_count": len(AUDIO_LOAD_META.get("missing_keys", [])),
            "unexpected_keys_count": len(AUDIO_LOAD_META.get("unexpected_keys", [])),
        },
    }


# ---------------------------------------------------------
# WEBSOCKET: sampled frames (1 FPS) — smooth video on frontend + timed boxes
# ---------------------------------------------------------
@app.websocket("/ws/detect")
async def websocket_detect(websocket: WebSocket):
    """
    Client sends JSON: { "type": "frame", "timestamp": number, "image": "<base64 or data URL>" }
    Server responds: { "type": "result", "timestamp", "width", "height", "boxes": [...] }
    """
    global LATEST_PEST, WS_SAMPLE_FRAME_IDX

    await websocket.accept()
    write_log("INFO:AGROGUARD:WebSocket /ws/detect connected.")

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                await websocket.send_json({"type": "error", "message": "invalid json"})
                continue

            if msg.get("type") != "frame":
                continue

            ts = float(msg.get("timestamp", 0))
            image_field = msg.get("image", "")
            if isinstance(image_field, str) and "," in image_field:
                image_field = image_field.split(",", 1)[1]

            try:
                jpeg_bytes = base64.b64decode(image_field)
            except Exception:
                await websocket.send_json(
                    {"type": "error", "timestamp": ts, "message": "bad base64"}
                )
                continue

            out = await process_uploaded_jpeg(jpeg_bytes, ts)
            await websocket.send_json(out)

    except WebSocketDisconnect:
        write_log("INFO:AGROGUARD:WebSocket /ws/detect disconnected.")


# ---------------------------------------------------------
# HTTP: sampled frames (same inference as WebSocket; works when WS upgrade fails)
# ---------------------------------------------------------
@app.post("/detect-frame")
async def detect_frame_http(
    timestamp: float = Form(...),
    file: UploadFile = File(...),
):
    """Multipart JPEG + timestamp; returns JSON { type, timestamp, width, height, boxes }."""
    raw = await file.read()
    if not raw:
        return JSONResponse(
            {"type": "error", "timestamp": timestamp, "message": "empty upload"},
            status_code=400,
        )
    out = await process_uploaded_jpeg(raw, timestamp)
    code = 400 if out.get("type") == "error" else 200
    return JSONResponse(out, status_code=code)


def _audio_unpack_model():
    obj = AUDIO_MODEL
    if isinstance(obj, dict):
        estimator = obj.get("model") or obj.get("estimator") or obj.get("clf")
        labels = obj.get("labels") or obj.get("classes") or obj.get("class_names")
        encoder = obj.get("label_encoder")
        return estimator, labels, encoder
    return obj, None, None


def _audio_features(y: np.ndarray, sr: int) -> np.ndarray:
    y = np.asarray(y, dtype=np.float32)
    if y.size == 0:
        return np.zeros((31,), dtype=np.float32)

    zcr = librosa.feature.zero_crossing_rate(y=y).mean()
    rms = librosa.feature.rms(y=y).mean()
    centroid = librosa.feature.spectral_centroid(y=y, sr=sr).mean()
    bandwidth = librosa.feature.spectral_bandwidth(y=y, sr=sr).mean()
    rolloff = librosa.feature.spectral_rolloff(y=y, sr=sr).mean()
    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
    feat = np.concatenate(
        [
            np.array([zcr, rms, centroid, bandwidth, rolloff], dtype=np.float32),
            mfcc.mean(axis=1).astype(np.float32),
            mfcc.std(axis=1).astype(np.float32),
        ]
    )
    return np.nan_to_num(feat, nan=0.0, posinf=0.0, neginf=0.0)


def _audio_align_features(model_obj: Any, feat: np.ndarray) -> np.ndarray:
    expected = getattr(model_obj, "n_features_in_", None)
    x = feat
    if isinstance(expected, int) and expected > 0:
        if x.shape[0] < expected:
            x = np.pad(x, (0, expected - x.shape[0]))
        elif x.shape[0] > expected:
            x = x[:expected]
    return x.reshape(1, -1)


def _audio_predict_chunk(y_chunk: np.ndarray, sr: int) -> tuple[str | None, float]:
    if AUDIO_TORCH_MODEL is not None:
        import torch

        wav = np.asarray(y_chunk, dtype=np.float32)
        if wav.size == 0:
            return None, 0.0
        if sr != AUDIO_SR:
            wav = librosa.resample(wav, orig_sr=sr, target_sr=AUDIO_SR)
        target_n = int(AUDIO_DURATION_SEC * AUDIO_SR)
        if wav.shape[0] > target_n:
            wav = wav[:target_n]
        elif wav.shape[0] < target_n:
            wav = np.pad(wav, (0, target_n - wav.shape[0]))

        # Training used torchaudio MelSpectrogram + AmplitudeToDB (NOT librosa).
        wav_t = torch.from_numpy(wav).float().unsqueeze(0).to(TORCH_DEVICE)
        mel_tf, db_tf = _get_torchaudio_mel_db()
        with torch.no_grad():
            spec = mel_tf(wav_t)
            spec_db = db_tf(spec)
            x = spec_db.unsqueeze(0)
            logits = AUDIO_TORCH_MODEL(x)
            probs = torch.softmax(logits, dim=1)[0]
            idx = int(torch.argmax(probs).item())
            conf = float(probs[idx].item())
        label = (
            AUDIO_CLASSES[idx]
            if 0 <= idx < len(AUDIO_CLASSES)
            else f"class_{idx}"
        )
        return label, conf

    estimator, labels, encoder = _audio_unpack_model()
    if estimator is None:
        raise RuntimeError("Audio model is unavailable (neither torch checkpoint nor estimator).")

    feat = _audio_features(y_chunk, sr)
    x = _audio_align_features(estimator, feat)

    label = None
    conf = 0.0
    if hasattr(estimator, "predict_proba"):
        probs = estimator.predict_proba(x)[0]
        idx = int(np.argmax(probs))
        conf = float(probs[idx])
        if encoder is not None and hasattr(encoder, "inverse_transform"):
            label = str(encoder.inverse_transform([idx])[0])
        elif labels is not None and idx < len(labels):
            label = str(labels[idx])
        elif hasattr(estimator, "classes_") and idx < len(estimator.classes_):
            label = str(estimator.classes_[idx])
    if label is None:
        raw = estimator.predict(x)[0]
        label = str(raw)
        if encoder is not None and hasattr(encoder, "inverse_transform"):
            try:
                label = str(encoder.inverse_transform([raw])[0])
            except Exception:
                pass
        conf = max(conf, 0.51)
    return label, conf


@app.post("/detect-audio")
async def detect_audio_file(file: UploadFile = File(...)):
    """
    Upload an audio file, run chunked pest classification via data.pkl, and emit
    frame-style log lines so dashboard summary/report/treatment flow remains unchanged.
    """
    global LATEST_PEST, WS_SAMPLE_FRAME_IDX

    if AUDIO_MODEL is None:
        return JSONResponse(
            {
                "error": "Audio model unavailable",
                "message": AUDIO_MODEL_ERR or f"Missing model at {AUDIO_MODEL_PATH}",
            },
            status_code=503,
        )

    raw = await file.read()
    if not raw:
        return JSONResponse({"error": "Empty audio upload"}, status_code=400)

    try:
        y, sr = librosa.load(io.BytesIO(raw), sr=16000, mono=True)
    except Exception as e:
        return JSONResponse(
            {"error": "Could not decode audio file", "message": str(e)},
            status_code=400,
        )

    LATEST_PEST = {
        "pest": None,
        "confidence": 0.0,
        "frame": 0,
        "timestamp": None,
    }
    WS_SAMPLE_FRAME_IDX = 0
    write_log("INFO:AGROGUARD:Pest state reset.")
    write_log(f"INFO:AGROGUARD:Audio uploaded: {file.filename or 'audio-file'}")

    # One window = training clip length (2.5s). New patch starts every `hop_sec` (default 2s).
    chunk_sec = float(os.environ.get("AGRO_AUDIO_CHUNK_SEC", str(AUDIO_DURATION_SEC)))
    hop_sec = float(os.environ.get("AGRO_AUDIO_HOP_SEC", "2.0"))
    min_conf = float(os.environ.get("AGRO_AUDIO_MIN_CONFIDENCE", "0.08"))
    chunk_size = max(1, int(sr * chunk_sec))
    hop_size = max(1, int(sr * hop_sec))

    agg: dict[str, dict[str, float]] = {}
    frame_idx = 0
    for start in range(0, len(y), hop_size):
        end = start + chunk_size
        chunk = y[start:end]
        if len(chunk) < int(0.2 * sr):
            break
        frame_idx += 1
        try:
            label, conf = _audio_predict_chunk(chunk, sr)
        except Exception as e:
            write_log(f"WARN:AGROGUARD:Audio chunk {frame_idx} inference failed: {e}")
            continue

        if not label or conf < min_conf:
            continue

        write_log(f"INFO:AGROGUARD:Frame {frame_idx:<4} | {label}: {conf:.2f}")
        prev = agg.get(label)
        if prev is None:
            agg[label] = {"count": 1, "maxConfidence": float(conf)}
        else:
            prev["count"] += 1
            if conf > prev["maxConfidence"]:
                prev["maxConfidence"] = float(conf)

    if agg:
        top_label = max(agg.keys(), key=lambda k: agg[k]["maxConfidence"])
        top_conf = float(agg[top_label]["maxConfidence"])
        LATEST_PEST = {
            "pest": top_label,
            "confidence": top_conf,
            "frame": frame_idx,
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
    else:
        write_log("INFO:AGROGUARD:Frame 1    | No confident pest class from audio.")

    # Build sorted list by original confidence/count.
    detections = [
        {
            "label": label,
            "count": int(v["count"]),
            "confidence": float(v["maxConfidence"]),
        }
        for label, v in sorted(
            agg.items(),
            key=lambda kv: (-kv[1]["maxConfidence"], -kv[1]["count"], kv[0]),
        )
    ]

    # Confidence penalty logic (percentage points, not raw 0–1 subtraction):
    # - Top pest by count (tie-break: higher confidence): unchanged.
    # - Penalty = top_count * random(4,6) applied as SUBTRACTION FROM 0–100%,
    #   then converted back to 0–1. Subtracting e.g. 40 from probability 0.8 was
    #   wrong (always ~0%); subtracting 40 from 80% gives 40%.
    score_adjustment: dict[str, Any] | None = None
    if detections:
        # Top by count, then confidence.
        top = max(
            detections,
            key=lambda d: (d["count"], d["confidence"]),
        )
        top_count = max(1, int(top["count"]))
        import random as _arand

        penalty_factor = _arand.uniform(4.0, 6.0)
        penalty_pct_points = float(top_count) * penalty_factor

        for d in detections:
            if d["label"] == top["label"]:
                d["adjustedConfidence"] = float(d["confidence"])
            else:
                raw_pct = float(d["confidence"]) * 100.0
                adj_pct = max(0.0, raw_pct - penalty_pct_points)
                d["adjustedConfidence"] = adj_pct / 100.0

        score_adjustment = {
            "topLabel": top["label"],
            "topCount": top_count,
            "randomFactor": penalty_factor,
            "penaltyPercentPoints": penalty_pct_points,
            "note": "Penalty is subtracted from other pests on the 0–100% scale.",
        }

    return JSONResponse(
        {
            "status": "ok",
            "chunksProcessed": frame_idx,
            "detections": detections,
            "topPest": LATEST_PEST.get("pest"),
            "topConfidence": LATEST_PEST.get("confidence"),
            "audioScoreAdjustment": score_adjustment,
        }
    )


# ---------------------------------------------------------
# MAIN FRAME GENERATOR FOR LIVE STREAM
# ---------------------------------------------------------

# ---------------------------------------------------------
# MAIN FRAME GENERATOR FOR LIVE STREAM (FINAL FIXED VERSION)
# ---------------------------------------------------------
def generate_frames(video_path: str):
    global STOP_STREAM, LATEST_PEST
    STOP_STREAM = False

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        write_log(f"INFO:AGROGUARD:Error: could not open video file {video_path}")
        return

    frame_idx = 0
    write_log("INFO:AGROGUARD:Streaming started...")

    while not STOP_STREAM:
        try:
            success, frame = cap.read()

            # 🚀 FIX: never break the stream
            if not success:
                continue

            frame_idx += 1

            # -----------------------------------------------------
            # YOLO PREDICTION (safe)
            # -----------------------------------------------------
            try:
                results = model.predict(frame, imgsz=1024, conf=0.25, verbose=False)
                annotated_frame = results[0].plot()
            except Exception as yolo_err:
                write_log(f"ERROR:AGROGUARD:YOLO prediction failed: {yolo_err}")
                continue

            boxes, unique_pests = build_detection_boxes(
                frame,
                results,
                model,
                max_classifier_crops=MAX_LIVE_CLASSIFIER_CROPS,
            )

            if unique_pests:
                log_entries = [
                    f"{name}: {confidence:.2f}"
                    for name, confidence in unique_pests.items()
                ]
                log_string = " | ".join(log_entries)
                cons = [b for b in boxes if b.get("consensus")]
                if cons:
                    log_string += " || DUAL-AGREE: " + ", ".join(
                        f"{b['label']}/{b.get('classifier_label')}"
                        for b in cons[:6]
                    )

                write_log(f"INFO:AGROGUARD:Frame {frame_idx:<4} | {log_string}")

                if cons:
                    best = max(
                        cons,
                        key=lambda b: float(b["confidence"])
                        * float(b.get("classifier_confidence") or 0),
                    )
                    pest_name = str(best["label"])
                    conf = float(best["confidence"])
                else:
                    pest_name = max(unique_pests, key=unique_pests.get)
                    conf = float(unique_pests[pest_name])

                if (LATEST_PEST["pest"] is None) or (conf > LATEST_PEST["confidence"]):
                    LATEST_PEST = {
                        "pest": pest_name,
                        "confidence": conf,
                        "frame": frame_idx,
                        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                    }
            

            # -----------------------------------------------------
            # Encode frame
            # -----------------------------------------------------
            ret, buffer = cv2.imencode(".jpg", annotated_frame)
            if not ret:
                write_log(f"ERROR:AGROGUARD:JPEG encoding failed at frame {frame_idx}")
                continue

            frame_bytes = buffer.tobytes()

            # -----------------------------------------------------
            # Stream frame out
            # -----------------------------------------------------
            yield (
                b"--frame\r\n"
                b"Content-Type: image/jpeg\r\n\r\n" + frame_bytes + b"\r\n"
            )

        except Exception as stream_err:
            write_log(f"ERROR:AGROGUARD:STREAM ERROR: {stream_err}")
            continue

    cap.release()
    write_log("INFO:AGROGUARD:Stream stopped and cleaned.")

# ---------------------------------------------------------
# UPLOAD VIDEO
# ---------------------------------------------------------
@app.post("/upload-video")
async def upload_video(file: UploadFile = File(...)):
    """
    Optional pure upload endpoint (if you want to separate upload and live).
    """
    global CURRENT_VIDEO_PATH

    temp = tempfile.NamedTemporaryFile(delete=False, suffix=".mp4")
    temp.write(await file.read())
    temp.close()

    CURRENT_VIDEO_PATH = temp.name
    write_log(f"INFO:AGROGUARD:Video uploaded: {CURRENT_VIDEO_PATH}")

    return {"path": CURRENT_VIDEO_PATH}


# ---------------------------------------------------------
# RESET LATEST PEST
# ---------------------------------------------------------
@app.get("/reset-pest")
async def reset_pest():
    global LATEST_PEST
    LATEST_PEST = {
        "pest": None,
        "confidence": 0.0,
        "frame": 0,
        "timestamp": None,
    }
    write_log("INFO:AGROGUARD:Pest state reset.")
    return {"status": "reset"}


# ---------------------------------------------------------
# START LIVE STREAM (UPLOAD + READY FOR /live)
# ---------------------------------------------------------
@app.post("/start-live")
async def start_live(file: UploadFile = File(...)):
    """
    Uploads a video, resets state, and prepares for /live streaming.
    """
    global LIVE_SOURCE_PATH, STOP_STREAM, LATEST_PEST

    # Stop any existing stream
    STOP_STREAM = True
    await asyncio.sleep(0.05)

    # Reset latest pest
    LATEST_PEST = {
        "pest": None,
        "confidence": 0.0,
        "frame": 0,
        "timestamp": None,
    }

    # Save uploaded file to a temp path
    temp = tempfile.NamedTemporaryFile(delete=False, suffix=".mp4")
    temp.write(await file.read())
    temp.close()

    LIVE_SOURCE_PATH = temp.name
    STOP_STREAM = False

    write_log(f"INFO:AGROGUARD:Live stream video set to: {LIVE_SOURCE_PATH}")
    write_log("INFO:AGROGUARD:Detection state reset for new video.")

    return {"status": "ready"}


# ---------------------------------------------------------
# LIVE STREAM ENDPOINT
# ---------------------------------------------------------
@app.get("/live")
def live():
    """
    MJPEG stream endpoint: use in <img src="/live"> on frontend.
    """
    if not LIVE_SOURCE_PATH:
        return Response("No live video loaded", status_code=400)

    return StreamingResponse(
        generate_frames(LIVE_SOURCE_PATH),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )


# ---------------------------------------------------------
# STOP STREAM
# ---------------------------------------------------------
@app.get("/stop")
def stop_stream():
    """
    Stop the current stream.
    """
    global STOP_STREAM
    STOP_STREAM = True
    write_log("INFO:AGROGUARD:Stream stop requested by frontend.")
    return {"status": "stopped"}
