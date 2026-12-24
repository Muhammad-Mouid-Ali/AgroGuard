import io

import numpy as np
import pytest
import soundfile as sf
import torch
from fastapi.testclient import TestClient

import app as server


@pytest.fixture
def client(monkeypatch, tmp_path):
    torch.manual_seed(0)
    path = tmp_path / "model.pth"
    state = server.SoundModel(12).base_model.state_dict()
    # Same key names as a checkpoint saved by the training notebook.
    torch.save(
        {"model_state_dict": {f"module.base_model.{k}": v for k, v in state.items()}}, path
    )
    monkeypatch.setattr(server, "WEIGHTS", path)
    monkeypatch.setattr(server, "MIN_SCORE", 0.0)
    with TestClient(server.app) as c:
        yield c


def wav(samples):
    buf = io.BytesIO()
    sf.write(buf, samples, server.SAMPLE_RATE, format="WAV", subtype="FLOAT")
    return {"file": ("a.wav", buf.getvalue())}


def noise(seconds):
    return np.random.default_rng(0).normal(0, 0.1, seconds * server.SAMPLE_RATE)


def test_same_clip_gives_same_scores(client):
    a, b = (client.post("/detect-audio", files=wav(noise(6))).json() for _ in range(2))
    assert a == b
    assert a["chunksProcessed"] == 3
    assert [w["start"] for w in a["windows"]] == [0, 2, 4]


def test_silence_finds_nothing(client):
    out = client.post("/detect-audio", files=wav(np.zeros(5 * server.SAMPLE_RATE))).json()
    assert out["detections"] == [] and out["chunksProcessed"] == 0


def test_bad_and_large_files(client):
    post = lambda data: client.post("/detect-audio", files={"file": ("a", data)}).status_code
    assert post(b"not audio") == 400
    assert post(b"0" * (server.MAX_BYTES + 1)) == 413


def test_token_is_checked(client, monkeypatch):
    monkeypatch.setattr(server, "TOKEN", "secret")
    assert client.post("/detect-audio", files=wav(noise(3))).status_code == 401
    ok = client.post("/detect-audio", files=wav(noise(3)), headers={"X-Backend-Token": "secret"})
    assert ok.status_code == 200
