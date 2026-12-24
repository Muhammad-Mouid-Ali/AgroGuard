"""
AgroGuard sound model server.

One stateless endpoint: a recording goes in, the insects heard in each window come out.
Picture and video detection does not use this server. It runs in the browser.
"""

import hmac
import io
import os
from collections import defaultdict
from contextlib import asynccontextmanager
from pathlib import Path

import librosa
import numpy as np
import timm
import torch
import torchaudio
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from torch import nn

WEIGHTS = Path(
    os.environ.get("AGRO_AUDIO_MODEL_PATH", Path(__file__).parent / "BestAudioModel.pth")
)
TOKEN = os.environ.get("MODEL_BACKEND_TOKEN", "")
MAX_BYTES = 4 * 1024 * 1024
MAX_SECONDS = 120

# These match the training notebook. Changing one breaks the model.
SAMPLE_RATE = 16000
WINDOW = int(2.5 * SAMPLE_RATE)
HOP = 2 * SAMPLE_RATE
MIN_WINDOW = SAMPLE_RATE // 2

# Only digital silence is skipped. Small insects are very quiet, so a higher limit needs
# checking against real recordings first.
SILENCE_RMS = 1e-5
# Results below this are dropped. The app shows results below 0.5 as "not sure".
MIN_SCORE = 0.25

CLASSES = [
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


class SoundModel(nn.Module):
    """EfficientNet-B0 on spectrograms, laid out as in the training notebook."""

    def __init__(self, classes: int):
        super().__init__()
        self.base_model = timm.create_model("efficientnet_b0", pretrained=False, in_chans=1)
        self.base_model.classifier = nn.Sequential(
            nn.Linear(self.base_model.num_features, 512),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(512, classes),
        )
        self.spectrogram = nn.Sequential(
            torchaudio.transforms.MelSpectrogram(
                sample_rate=SAMPLE_RATE, n_fft=512, hop_length=256, n_mels=64
            ),
            torchaudio.transforms.AmplitudeToDB(),
        )

    def forward(self, wave: torch.Tensor) -> torch.Tensor:
        return self.base_model(self.spectrogram(wave).unsqueeze(1))


def load_model(path: Path) -> SoundModel:
    """Loads the checkpoint. Any key that does not match the model is an error."""
    checkpoint = torch.load(path, map_location="cpu", weights_only=True)
    state = checkpoint.get("model_state_dict", checkpoint)
    state = {k.removeprefix("module.").removeprefix("base_model."): v for k, v in state.items()}
    model = SoundModel(len(CLASSES))
    model.base_model.load_state_dict(state)
    return model.eval()


model: SoundModel | None = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    global model
    if WEIGHTS.is_file():
        model = load_model(WEIGHTS)
    yield


app = FastAPI(title="AgroGuard sound model", lifespan=lifespan)


def split_windows(wave: np.ndarray) -> list[tuple[float, np.ndarray]]:
    """Overlapping windows with their start time. Silent ones are left out."""
    out = []
    for start in range(0, len(wave), HOP):
        part = wave[start : start + WINDOW]
        if len(part) < MIN_WINDOW:
            break
        if np.sqrt(np.mean(part**2)) < SILENCE_RMS:
            continue
        out.append((start / SAMPLE_RATE, np.pad(part, (0, WINDOW - len(part)))))
    return out


def analyse(wave: np.ndarray) -> dict:
    windows = split_windows(wave)
    results = []
    best: dict[str, list[float]] = defaultdict(list)
    if windows:
        with torch.inference_mode():
            batch = torch.from_numpy(np.stack([w for _, w in windows])).float()
            scores = torch.softmax(model(batch), dim=1)
        for (start, _), row in zip(windows, scores):
            score, index = row.max(0)
            found = []
            if score >= MIN_SCORE:
                label = CLASSES[int(index)]
                best[label].append(float(score))
                found.append({"label": label, "confidence": float(score)})
            results.append({"start": start, "detections": found})

    return {
        "chunksProcessed": len(windows),
        "windows": results,
        "detections": sorted(
            (
                {"label": k, "count": len(v), "confidence": max(v)}
                for k, v in best.items()
            ),
            key=lambda d: -d["confidence"],
        ),
    }


def decode(raw: bytes) -> np.ndarray:
    wave, _ = librosa.load(
        io.BytesIO(raw), sr=SAMPLE_RATE, mono=True, duration=MAX_SECONDS
    )
    return wave


@app.get("/health")
def health():
    return {"soundModel": model is not None}


@app.post("/detect-audio")
async def detect_audio(
    file: UploadFile = File(...), x_backend_token: str = Header(default="")
):
    if not hmac.compare_digest(x_backend_token.encode(), TOKEN.encode()):
        raise HTTPException(401, "Unauthorized")
    if model is None:
        return JSONResponse({"error": "The sound model file is missing."}, status_code=503)
    raw = await file.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        return JSONResponse({"error": "Audio is too large (4 MB maximum)."}, status_code=413)
    try:
        wave = await run_in_threadpool(decode, raw)
    except Exception:
        return JSONResponse({"error": "Could not read this audio file."}, status_code=400)
    return await run_in_threadpool(analyse, wave)
