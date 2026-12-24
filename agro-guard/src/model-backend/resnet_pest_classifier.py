"""
ResNet classifier loaded from weights/checkpoint.pth (102-class head).
Used together with YOLO: when both agree (name + confidence thresholds), mark consensus.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import torch
import torch.nn as nn
from PIL import Image
from torchvision import transforms
from torchvision.models import resnet50

NUM_CLASSES = 102

IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)


class ResNetPestClassifier(nn.Module):
    """Matches checkpoint keys: resnet.conv1.*, resnet.fc.1 (Linear), fc.3 (BN), fc.5 (Linear)."""

    def __init__(self, num_classes: int = NUM_CLASSES):
        super().__init__()
        r = resnet50(weights=None)
        r.fc = nn.Sequential(
            nn.Dropout(0.5),
            nn.Linear(2048, 512),
            nn.ReLU(inplace=True),
            nn.BatchNorm1d(512),
            nn.ReLU(inplace=True),
            nn.Linear(512, num_classes),
        )
        self.resnet = r

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.resnet(x)


def load_classifier_labels(weights_dir: Path) -> list[str]:
    path = weights_dir / "classifier_labels.json"
    if path.is_file():
        with open(path, encoding="utf-8") as f:
            data: Any = json.load(f)
        if isinstance(data, list):
            labels = [str(x) for x in data]
        elif isinstance(data, dict) and "labels" in data:
            labels = [str(x) for x in data["labels"]]
        else:
            labels = []
        if len(labels) >= NUM_CLASSES:
            return labels[:NUM_CLASSES]
    return [f"class_{i}" for i in range(NUM_CLASSES)]


def load_classifier(
    checkpoint_path: str, weights_dir: Path, device: torch.device
) -> tuple[ResNetPestClassifier, list[str], transforms.Compose] | tuple[None, None, None]:
    if not os.path.isfile(checkpoint_path):
        return None, None, None
    try:
        net = ResNetPestClassifier()
        ckpt = torch.load(checkpoint_path, map_location=device, weights_only=False)
        net.load_state_dict(ckpt["model_state_dict"], strict=True)
        net.to(device)
        net.eval()
        labels = load_classifier_labels(weights_dir)
        tfm = transforms.Compose(
            [
                transforms.Resize((224, 224)),
                transforms.ToTensor(),
                transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
            ]
        )
        return net, labels, tfm
    except Exception:
        return None, None, None


def _norm_name(s: str) -> str:
    s = s.lower().strip()
    s = re.sub(r"\s+", " ", s)
    return s


def names_likely_match(yolo_label: str, classifier_label: str) -> bool:
    """Fuzzy match between YOLO class string and classifier label (same pest, different spelling)."""
    a = _norm_name(yolo_label)
    b = _norm_name(classifier_label)
    if not a or not b:
        return False
    if a == b:
        return True
    if a in b or b in a:
        return True
    # Word overlap (handles "longlegged spider mite" vs "spider mite")
    wa = set(re.split(r"[\s,_/-]+", a))
    wb = set(re.split(r"[\s,_/-]+", b))
    wa.discard("")
    wb.discard("")
    inter = wa & wb
    return len(inter) >= 2 or (len(inter) == 1 and len(min(wa, wb, key=len)) <= 4)


@torch.inference_mode()
def classify_crop(
    net: ResNetPestClassifier,
    tfm: transforms.Compose,
    labels: list[str],
    device: torch.device,
    bgr: np.ndarray,
    xyxy: tuple[float, float, float, float],
) -> tuple[str, float]:
    x1, y1, x2, y2 = (int(round(v)) for v in xyxy)
    h, w = bgr.shape[:2]
    x1 = max(0, min(max(0, w - 1), x1))
    x2 = max(0, min(w, x2))
    y1 = max(0, min(max(0, h - 1), y1))
    y2 = max(0, min(h, y2))
    if x2 <= x1 or y2 <= y1:
        return "", 0.0
    crop = bgr[y1:y2, x1:x2]
    if crop.size == 0:
        return "", 0.0
    rgb = cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)
    pil = Image.fromarray(rgb)
    t = tfm(pil).unsqueeze(0).to(device)
    logits = net(t)
    prob = torch.softmax(logits, dim=1)[0]
    idx = int(prob.argmax().item())
    conf = float(prob[idx].item())
    lab = labels[idx] if idx < len(labels) else f"class_{idx}"
    return lab, conf
