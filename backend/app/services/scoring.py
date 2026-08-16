import numpy as np
from app.models.baseline_trial import BaselineTrial
from app.config import settings

# O(1) lookup maps (hash maps) from modality -> its feature keys, shared by
# baseline stats and the seed script. Avoids if/elif branching per trial.
AUDIO_FEATURES = ["jitter", "shimmer", "f0_stability", "pause_distribution"]
OCULAR_FEATURES = ["ear_stability", "pursuit_latency", "fixation_stability"]
MODALITY_FEATURES = {
    "audio": AUDIO_FEATURES,
    "ocular": OCULAR_FEATURES,
}

def compute_baseline_stats(trials: list[BaselineTrial], modality: str) -> dict:
    """
    Given 3-5 trials for one modality, compute per-feature mean and SD.
    Returns: { feature_name: { "mean": float, "sd": float } }
    """
    if not trials:
        return {}

    keys = MODALITY_FEATURES.get(modality)
    if keys is None:
        return {}

    # Single pass over trials: bucket values per feature so each trial row is
    # read exactly once. O(T + F) instead of the naive O(F * T) nested loop
    # (each getattr on a SQLAlchemy row also costs attribute-load overhead).
    values_by_key: dict[str, list] = {key: [] for key in keys}
    for trial in trials:
        for key in keys:
            value = getattr(trial, key)
            if value is not None:
                values_by_key[key].append(value)

    features = {}
    for key, values in values_by_key.items():
        if not values:
            continue

        mean = float(np.mean(values))
        # ddof=1 -> sample standard deviation when >1 trial, else 0
        sd = float(np.std(values, ddof=1)) if len(values) > 1 else 0.0

        features[key] = {
            "mean": mean,
            "sd": sd
        }

    return features

def score_feature(sideline_value: float, mean_baseline: float, sd_baseline: float, min_sd_floor: float) -> float:
    sd = max(sd_baseline, min_sd_floor)
    z = (sideline_value - mean_baseline) / sd
    return round(z, 3)

def compute_all_z_scores(sideline_features: dict, baseline_stats: dict) -> dict:
    """Returns { feature_name: z_score } for all features."""
    z_scores = {}
    
    for feature_name, value in sideline_features.items():
        if feature_name in baseline_stats and value is not None:
            mean = baseline_stats[feature_name]["mean"]
            sd = baseline_stats[feature_name]["sd"]
            # O(1) lookup: MIN_SD_FLOORS is a precomputed dict in settings
            floor = settings.MIN_SD_FLOORS.get(feature_name, 0.001)
            
            z_scores[feature_name] = score_feature(value, mean, sd, floor)
            
    return z_scores

def triage(z_scores: dict) -> dict:
    if not z_scores:
        return {
            "color": "green",
            "max_abs_z": 0.0,
            "deviations_count": 0,
            "total_features": 0
        }
        
    # Single pass over values: compute absolute z-scores once, then reduce.
    abs_zs = [abs(z) for z in z_scores.values()]
    max_abs_z = max(abs_zs)
    deviations = sum(1 for z in abs_zs if z > 1.5)
    
    if max_abs_z < 1.5:
        color = "green"
    elif max_abs_z < 2.5:
        color = "yellow"
    else:
        color = "red"
        
    return {
        "color": color,
        "max_abs_z": round(max_abs_z, 3),
        "deviations_count": deviations,
        "total_features": len(z_scores)
    }
