from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from datetime import datetime
from app.database import Base

class SidelineTest(Base):
    __tablename__ = "sideline_tests"
    
    id = Column(Integer, primary_key=True, index=True)
    athlete_id = Column(Integer, ForeignKey("athletes.id"))
    
    # Raw feature values
    jitter = Column(Float, nullable=True)
    shimmer = Column(Float, nullable=True)
    f0_stability = Column(Float, nullable=True)
    pause_distribution = Column(Float, nullable=True)
    ear_stability = Column(Float, nullable=True)
    pursuit_latency = Column(Float, nullable=True)
    fixation_stability = Column(Float, nullable=True)
    
    # Z-scores
    z_jitter = Column(Float, nullable=True)
    z_shimmer = Column(Float, nullable=True)
    z_f0_stability = Column(Float, nullable=True)
    z_pause_distribution = Column(Float, nullable=True)
    z_ear_stability = Column(Float, nullable=True)
    z_pursuit_latency = Column(Float, nullable=True)
    z_fixation_stability = Column(Float, nullable=True)
    
    # Triage
    triage_result = Column(String) # "green" | "yellow" | "red"
    tested_at = Column(DateTime, default=datetime.utcnow)
