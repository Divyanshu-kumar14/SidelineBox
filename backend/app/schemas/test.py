from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class FeatureBreakdown(BaseModel):
    name: str
    sideline_value: float
    baseline_mean: float
    baseline_sd: float
    z_score: float
    status: str

class TriageResult(BaseModel):
    color: str
    max_abs_z: float
    deviations_count: int
    feature_breakdown: List[FeatureBreakdown]

class SidelineTestResponse(BaseModel):
    id: int
    athlete_id: int
    jitter: Optional[float]
    shimmer: Optional[float]
    f0_stability: Optional[float]
    pause_distribution: Optional[float]
    ear_stability: Optional[float]
    pursuit_latency: Optional[float]
    fixation_stability: Optional[float]
    triage_result: str
    tested_at: datetime
    triage_details: Optional[TriageResult] = None

    class Config:
        from_attributes = True
