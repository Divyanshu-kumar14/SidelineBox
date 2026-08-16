from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class BaselineStatus(BaseModel):
    audio_trials: int
    ocular_trials: int
    is_complete: bool

class AthleteCreate(BaseModel):
    name: str
    team: Optional[str] = None
    position: Optional[str] = None

class AthleteResponse(BaseModel):
    id: int
    name: str
    team: Optional[str]
    position: Optional[str]
    created_at: datetime
    baseline_status: Optional[BaselineStatus] = None

    class Config:
        from_attributes = True
