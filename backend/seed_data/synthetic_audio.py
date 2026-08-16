"""Synthetic demo audio/ocular generators, mirroring frontend/src/utils/mockAudio.js.

Calibrated to what THIS pipeline's extractors measure on healthy synthetic
speech (DIO jitter floor ~0.0045, SNR gate needs >=128ms silence gaps), so
seeded demo tests score realistically through the REAL extraction chain.
"""
import struct

import numpy as np

SR = 16000

HEALTHY_TONE = {"f0": 110.0, "fm_depth": 3.5, "fm_rate": 1.5, "fast_alt": 3.0, "am_depth": 0.5, "am_rate": 3.5, "room_noise": 0.02}
TRAUMA_TONE = {"f0": 112.0, "fm_depth": 13.0, "fm_rate": 2.2, "fast_alt": 8.0, "am_depth": 0.5, "am_rate": 5.0, "room_noise": 0.02}


def _tone(duration, f0, fm_depth, fm_rate, fast_alt, am_depth, am_rate, room_noise):
    n = int(duration * SR)
    t = np.arange(n) / SR
    phase = 2 * np.pi * f0 * t
    if fm_depth > 0:
        phase += (fm_depth / fm_rate) * np.sin(2 * np.pi * fm_rate * t)
    if fast_alt > 0:
        frames = np.arange(n) // 80  # 5ms frames @16k -> period-to-period jitter
        fw = fast_alt * np.where(frames % 2 == 0, 1, -1)
        phase += 2 * np.pi * np.cumsum(fw) / SR
    sig = np.sin(phase)
    if am_depth > 0:
        am = 1 + am_depth * np.sin(2 * np.pi * am_rate * t + np.random.uniform(0, 6.28))
        sig *= am
    sig *= 0.3
    if room_noise > 0:
        sig += np.random.normal(0, room_noise, n)
    edge = int(0.02 * SR)
    if n > 2 * edge:
        sig[:edge] *= np.linspace(0, 1, edge)
        sig[-edge:] *= np.linspace(1, 0, edge)
    return sig


def _phrase(tone_s, silence_s, n_segments, **kw):
    segs = []
    for _ in range(n_segments):
        segs.append(_tone(tone_s, **kw))
        segs.append(np.zeros(int(silence_s * SR)))
    return np.concatenate(segs)


def synth_audio_wav_bytes(**tone_params):
    """16-bit PCM mono WAV bytes of 5x(0.85s tone + 0.15s silence)."""
    sig = _phrase(0.85, 0.15, 5, **tone_params)
    pcm = (np.clip(sig, -1, 1) * 32767).astype(np.int16)
    n = len(pcm)
    data = pcm.tobytes()
    hdr = b"RIFF" + struct.pack("<I", 36 + len(data)) + b"WAVE"
    hdr += b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, SR, SR * 2, 2, 16)
    hdr += b"data" + struct.pack("<I", len(data))
    return hdr + data


def synth_ocular(pursuit_latency, ear_std=0.008, fixation_stability=0.006):
    # Draws are clamped to +-1.2 sd (same policy as generate_trials baseline
    # draws): keeps the estimated ear_stability of healthy scenario tests
    # reliably under the 1.5-sd yellow threshold, so the demo story colors
    # (green season -> red -> yellow -> green) are deterministic across resets.
    ear = np.random.normal(0.3, ear_std, 60).clip(
        0.3 - 1.2 * ear_std, 0.3 + 1.2 * ear_std
    )
    return {
        "ear_timeseries": [round(float(v), 5) for v in ear],
        "pursuit_latency": float(pursuit_latency),
        "fixation_stability": fixation_stability,
    }
