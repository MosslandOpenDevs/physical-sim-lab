"""Sensor boundary and portable feedforward policy. No access to scene state."""
import json
from itertools import product

import numpy as np

from shape_protocol import (CONDITIONS, FAMILIES, SEEDS, SIGNALS, SPEC, TRAIN,
                            model_name, sha, stamp)

SHAPE = (25, 20)
WIDTHS = [500, *TRAIN["hiddenWidths"], 2]
PARAMS = 1000 + sum((n+1)*m for n, m in zip(WIDTHS, WIDTHS[1:]))
KEYS = [model_name(f, *pair, s) for f, pair, s in product(FAMILIES, CONDITIONS, SEEDS)]


def features(packet, signals, freeze=0):
    """Only the sensor array crosses this boundary. Freeze affects wrist input alone."""
    if signals not in SIGNALS or freeze not in SPEC["freezeMs"]:
        raise ValueError("Unknown observation mode")
    data = np.array(packet, dtype="<f4", copy=True)
    if data.shape[-2:] != SHAPE or data.ndim not in (2, 3):
        raise ValueError("Expected 25 readings with 20 channels")
    if signals == "joints":
        data[..., :6] = 0
    elif freeze:
        data[..., 20:, :6] = data[..., 19:20, :6]
    if not np.isfinite(data).all():
        raise ValueError("Non-finite sensor input")
    return data.reshape((*data.shape[:-2], WIDTHS[0]))


class Policy:
    """Float32-le scales and layers, double accumulation for portable inference."""
    def __init__(self, payload, signals):
        v = np.frombuffer(payload, dtype="<f4").astype(float)
        if len(v) != PARAMS or not np.isfinite(v).all() or signals not in SIGNALS:
            raise ValueError("Incorrect policy format")
        self.signals = signals
        self.mean, self.scale = v[:500], v[500:1000]
        if np.min(self.scale) <= 0:
            raise ValueError("Invalid scale")
        if signals == "joints":
            assert not self.mean.reshape(SHAPE)[:, :6].any()
            assert np.all(self.scale.reshape(SHAPE)[:, :6] == 1)
        self.layers = []
        offset = 1000
        for n, m in zip(WIDTHS, WIDTHS[1:]):
            end = offset + n*m
            self.layers.append((v[offset:end].reshape(m, n), v[end:end+m]))
            offset = end+m
        assert offset == PARAMS

    def predict(self, packet, freeze=0):
        x = features(packet, self.signals, freeze)
        limit = TRAIN["featureClip"]
        x = np.clip((x-self.mean)/self.scale, -limit, limit)
        for i, (weight, bias) in enumerate(self.layers):
            x = x @ weight.T + bias
            if i < len(self.layers)-1:
                x = x/(1+np.exp(-x))
        if not np.isfinite(x).all():
            raise ValueError("Invalid policy output")
        bound = TRAIN["maxShiftMm"]
        return np.clip(x, -bound, bound)


def load_policies(folder):
    meta = json.loads((folder/"fits.json").read_text(encoding="utf-8"))
    if any(meta[k] != value for k, value in stamp().items()) or set(meta["policies"]) != set(KEYS):
        raise ValueError("Incompatible design or incomplete policy set")
    models = {}
    for key in KEYS:
        item = meta["policies"][key]
        family, demo, signals, seed = key.split("-")
        if (family in item["trainFamilies"] or item["reserved"] != family or
                set(item["trainFamilies"]) != set(FAMILIES)-{family} or
                item["demo"] != demo or item["signals"] != signals or item["seed"] != int(seed)):
            raise ValueError("Mislabeled model or test contamination")
        payload = (folder/(key+".bin")).read_bytes()
        if sha(payload) != item["sha256"]:
            raise ValueError("Incorrect weight file")
        models[key] = Policy(payload, signals)
    return models
