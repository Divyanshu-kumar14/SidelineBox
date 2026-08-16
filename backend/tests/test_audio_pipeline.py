import pytest
import numpy as np
from app.services.audio_pipeline import extract_audio_features

def test_extract_audio_features_sine_wave():
    # Generate 2 seconds of 100Hz sine wave (voiced, very stable)
    sr = 16000
    t = np.linspace(0, 2, int(sr * 2), endpoint=False)
    signal = 0.5 * np.sin(2 * np.pi * 100 * t)
    
    features = extract_audio_features(signal, sr)
    
    assert "jitter" in features
    assert "shimmer" in features
    assert "f0_stability" in features
    assert "pause_distribution" in features
    
    # Jitter should be very close to 0 for a pure sine wave
    assert features["jitter"] < 0.05
    # F0 stability should be near 0
    assert features["f0_stability"] < 2.0
    # No pauses in continuous sine wave
    assert features["pause_distribution"] < 0.1

def test_extract_audio_features_silence():
    # Pure silence
    sr = 16000
    signal = np.zeros(int(sr * 2))
    
    features = extract_audio_features(signal, sr)
    
    # All silence means 100% pause distribution
    assert features["pause_distribution"] == 1.0
    assert features["jitter"] == 0.0
    assert features["f0_stability"] == 0.0
