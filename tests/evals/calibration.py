#!/usr/bin/env python3
"""Temperature-scaling NLL optimizer and 15-bin Expected Calibration Error (ECE) module."""

from __future__ import annotations

import math


def sigmoid(x: float) -> float:
    if x >= 0:
        z = math.exp(-x)
        return 1.0 / (1.0 + z)
    z = math.exp(x)
    return z / (1.0 + z)


def binary_nll(logits: list[float], labels: list[int], temperature: float) -> float:
    """Mean Negative Log-Likelihood for temperature-scaled binary logits."""
    eps = 1e-12
    total = 0.0
    inv_t = 1.0 / max(temperature, 1e-6)
    for z, y in zip(logits, labels):
        p = min(max(sigmoid(z * inv_t), eps), 1.0 - eps)
        total -= y * math.log(p) + (1 - y) * math.log(1.0 - p)
    return total / max(len(logits), 1)


def fit_temperature(
    logits: list[float],
    labels: list[int],
    lo: float = 0.1,
    hi: float = 10.0,
    iterations: int = 80,
) -> float:
    """Finds T* > 0 minimizing binary NLL via golden-section search."""
    phi = (1.0 + math.sqrt(5.0)) / 2.0
    inv_phi = 1.0 / phi
    a, b = lo, hi
    c = b - (b - a) * inv_phi
    d = a + (b - a) * inv_phi
    fc = binary_nll(logits, labels, c)
    fd = binary_nll(logits, labels, d)

    for _ in range(iterations):
        if fc < fd:
            b, d, fd = d, c, fc
            c = b - (b - a) * inv_phi
            fc = binary_nll(logits, labels, c)
        else:
            a, c, fc = c, d, fd
            d = a + (b - a) * inv_phi
            fd = binary_nll(logits, labels, d)

    return round((a + b) / 2.0, 4)


def compute_ece(probs: list[float], labels: list[int], bins: int = 15) -> float:
    """Computes M-bin Expected Calibration Error."""
    n = len(probs)
    if n == 0:
        return 0.0
    ece = 0.0
    for b in range(bins):
        lo, hi = b / bins, (b + 1) / bins
        idx = [
            i
            for i, p in enumerate(probs)
            if (lo <= p < hi) or (b == bins - 1 and p == hi)
        ]
        if not idx:
            continue
        avg_conf = sum(probs[i] for i in idx) / len(idx)
        avg_acc = sum(labels[i] for i in idx) / len(idx)
        ece += (len(idx) / n) * abs(avg_acc - avg_conf)
    return ece
