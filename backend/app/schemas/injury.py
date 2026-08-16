from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class InjuryCreate(BaseModel):
    injury_date: datetime
    injury_type: str = "concussion"
    cleared: bool = False
    notes: Optional[str] = None

class InjuryResponse(BaseModel):
    id: int
    athlete_id: int
    injury_date: datetime
    injury_type: str
    cleared: bool
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True