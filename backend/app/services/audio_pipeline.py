import pyworld as pw
import numpy as np
import librosa

def extract_audio_features(signal: np.ndarray, sr: int) -> dict:
    """
    Extract acoustic features from cleaned audio signal.
    Features: jitter, shimmer, f0_stability, pause_distribution.

    Complexity: O(n) with n = frame count. Every pass below is a vectorized
    numpy/librosa operation (no Python-level loops over samples), so the
    dominant cost is pyworld's DIO pitch tracker, which is left untouched.
    """
    signal = signal.astype(np.float64) # pyworld requires float64
    
    # Extract F0 (fundamental frequency), time axis, and aperiodicity
    f0, t = pw.dio(signal, sr, f0_floor=50.0, f0_ceil=600.0)
    f0 = pw.stonemask(signal, f0, t, sr)
    
    # Filter unvoiced frames (f0 == 0) — boolean-mask indexing, O(n)
    voiced_f0 = f0[f0 > 0]
    
    # If no voiced frames detected
    if len(voiced_f0) < 2:
        return {
            "jitter": 0.0,
            "shimmer": 0.0,
            "f0_stability": 0.0,
            "pause_distribution": 1.0 # 100% pause
        }

    # 1. Jitter (local absolute)
    # Period T = 1 / f0 — vectorized, O(n)
    periods = 1.0 / voiced_f0
    period_diffs = np.abs(np.diff(periods))
    mean_period = np.mean(periods)
    jitter = np.mean(period_diffs) / mean_period if mean_period > 0 else 0.0
    
    # 2. Shimmer (local absolute)
    # Get amplitude envelope. We can use RMS energy as a proxy for amplitude contour.
    # We map f0 frame times to RMS frames.
    rms = librosa.feature.rms(y=signal.astype(np.float32))[0]
    # Simple shimmer using f0 variation as proxy, or compute actual peak amplitudes.
    # For a hackathon, we approximate shimmer using RMS differences over voiced frames.
    # Align RMS frames (hop_length=512) to pyworld frames (hop_length=5ms)
    rms_times = librosa.frames_to_time(np.arange(len(rms)), sr=sr)
    # Interpolate RMS to pyworld time steps — np.interp is O(n·log m), m = rms frames
    interp_rms = np.interp(t, rms_times, rms)
    voiced_rms = interp_rms[f0 > 0]
    
    if len(voiced_rms) > 1:
        rms_diffs = np.abs(np.diff(voiced_rms))
        mean_rms = np.mean(voiced_rms)
        shimmer = np.mean(rms_diffs) / mean_rms if mean_rms > 0 else 0.0
    else:
        shimmer = 0.0

    # 3. F0 Stability
    # Std dev of fundamental frequency over utterance
    f0_stability = np.std(voiced_f0)

    # 4. Speech-pause distribution
    # ratio of silence / total duration
    # We define silence as unvoiced frames in the trimmed signal
    total_frames = len(f0)
    unvoiced_frames = total_frames - len(voiced_f0)
    pause_distribution = unvoiced_frames / total_frames if total_frames > 0 else 0.0
    
    return {
        "jitter": float(jitter),
        "shimmer": float(shimmer),
        "f0_stability": float(f0_stability),
        "pause_distribution": float(pause_distribution)
    }
