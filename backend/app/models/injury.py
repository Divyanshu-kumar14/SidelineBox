from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from datetime import datetime
from app.database import Base

class PriorInjury(Base):
    """Historical injury record kept as triage *context* for staff.

    Deliberately NOT part of the z-score/triage math: the green/yellow/red
    flag stays a pure measure of deviation from the athlete's own baseline.
    Staff see injury history alongside test results to make the clinical
    call (e.g., a second hit soon after a prior concussion).
    """
    __tablename__ = "prior_injuries"

    id = Column(Integer, primary_key=True, index=True)
    athlete_id = Column(Integer, ForeignKey("athletes.id"), index=True)
    injury_date = Column(DateTime)  # when the injury happened
    injury_type = Column(String, default="concussion")  # mechanism/type label
    cleared = Column(Boolean, default=False)  # cleared to return to play?
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)