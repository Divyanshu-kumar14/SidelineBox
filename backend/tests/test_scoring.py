import pytest
from app.services.scoring import score_feature, compute_baseline_stats, triage
from app.models.baseline_trial import BaselineTrial

def test_score_feature():
    # Regular case
    assert score_feature(15.0, 10.0, 2.5, 0.1) == 2.0
    
    # Near zero SD triggers floor
    assert score_feature(15.0, 10.0, 0.0001, 1.0) == 5.0

def test_triage():
    # Green
    z_scores_green = {"jitter": 1.0, "pursuit_latency": 1.2}
    result = triage(z_scores_green)
    assert result["color"] == "green"
    assert result["deviations_count"] == 0
    assert result["max_abs_z"] == 1.2
    
    # Yellow
    z_scores_yellow = {"jitter": 1.6, "pursuit_latency": 0.5}
    result = triage(z_scores_yellow)
    assert result["color"] == "yellow"
    assert result["deviations_count"] == 1
    
    # Red
    z_scores_red = {"jitter": 1.0, "pursuit_latency": -2.8}
    result = triage(z_scores_red)
    assert result["color"] == "red"
    assert result["deviations_count"] == 1
    assert result["max_abs_z"] == 2.8

def test_compute_baseline_stats():
    trials = [
        BaselineTrial(modality="audio", jitter=0.01),
        BaselineTrial(modality="audio", jitter=0.02),
        BaselineTrial(modality="audio", jitter=0.03)
    ]
    
    stats = compute_baseline_stats(trials, "audio")
    
    assert "jitter" in stats
    assert pytest.approx(stats["jitter"]["mean"]) == 0.02
    assert pytest.approx(stats["jitter"]["sd"]) == 0.01 # np.std([0.01, 0.02, 0.03], ddof=1)
