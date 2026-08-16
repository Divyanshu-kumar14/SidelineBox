import io
import librosa
import numpy as np
from fastapi import HTTPException
from app.config import settings

def validate_and_clean_audio(file_bytes: bytes, filename: str) -> tuple[np.ndarray, int]:
    """
    Validates uploaded audio duration and SNR, then applies noise gate and trims silence.
    Returns the cleaned audio signal and sample rate.

    Complexity: O(n) with n = sample count. The heavy lifting (decode, RMS,
    percentile, trim) is done by vectorized librosa/numpy calls; there is no
    Python-level loop over samples.
    """
    try:
        # Load audio using librosa (forces mono, resamples to 16kHz)
        audio_stream = io.BytesIO(file_bytes)
        signal, sr = librosa.load(audio_stream, sr=16000, mono=True)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process audio file: {str(e)}")

    duration = librosa.get_duration(y=signal, sr=sr)
    if duration < settings.AUDIO_MIN_DURATION_S:
        raise HTTPException(status_code=400, detail="Recording too short, please re-record.")

    # Calculate SNR-like metric (signal RMS / noise-floor RMS)
    # Estimate noise floor from the first/last few frames or lower percentile
    rms = librosa.feature.rms(y=signal)[0]
    signal_rms = np.mean(rms)
    noise_floor_rms = np.percentile(rms, 5) # 5th percentile as noise estimate
    
    if noise_floor_rms > 0:
        snr = 20 * np.log10(signal_rms / noise_floor_rms)
        if snr < 10.0: # Arbitrary threshold for SNR, requires clean voice
            raise HTTPException(status_code=400, detail="Audio is too noisy, re-record closer to mic.")

    # Trim leading/trailing silence (librosa uses top_db to threshold relative to peak)
    cleaned_signal, index = librosa.effects.trim(signal, top_db=abs(settings.NOISE_GATE_DB))
    
    if len(cleaned_signal) == 0:
         raise HTTPException(status_code=400, detail="Audio contains only silence.")

    return cleaned_signal, sr
