import numpy as np
from fastapi import HTTPException

def extract_ocular_features(data: dict) -> dict:
    """
    Validates and extracts ocular features from JSON payload.
    Expected data payload:
    {
        "ear_timeseries": [0.32, 0.31, ...],
        "pursuit_latency": 150.5, # ms
        "fixation_stability": 0.004
    }

    Complexity: O(n) with n = EAR sample count (np.std is a single vectorized
    pass; the remaining work is O(1) membership/bounds checks on dict keys).
    """
    # O(1) membership checks per required key
    if "ear_timeseries" not in data or "pursuit_latency" not in data or "fixation_stability" not in data:
        raise HTTPException(status_code=400, detail="Missing required ocular metrics in payload.")
        
    ear_timeseries = data["ear_timeseries"]
    
    if len(ear_timeseries) < 30: # arbitrary minimum frames to be valid
        raise HTTPException(status_code=400, detail="EAR timeseries is too short.")
        
    # Standard deviation of EAR indicates stability (blink frequency/duration)
    ear_stability = float(np.std(ear_timeseries))
    
    pursuit_latency = float(data["pursuit_latency"])
    if pursuit_latency < 0 or pursuit_latency > 2000:
        raise HTTPException(status_code=400, detail="Pursuit latency out of plausible bounds.")
        
    fixation_stability = float(data["fixation_stability"])
    if fixation_stability < 0:
        raise HTTPException(status_code=400, detail="Fixation stability cannot be negative.")
        
    return {
        "ear_stability": ear_stability,
        "pursuit_latency": pursuit_latency,
        "fixation_stability": fixation_stability
    }
