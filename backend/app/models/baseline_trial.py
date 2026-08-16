from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from datetime import datetime
from app.database import Base

class BaselineTrial(Base):
    __tablename__ = "baseline_trials"
    
    id = Column(Integer, primary_key=True, index=True)
    athlete_id = Column(Integer, ForeignKey("athletes.id"))
    modality = Column(String) # "audio" or "ocular"
    trial_number = Column(Integer)
    
    # Audio features
    jitter = Column(Float, nullable=True)
    shimmer = Column(Float, nullable=True)
    f0_stability = Column(Float, nullable=True)
    pause_distribution = Column(Float, nullable=True)
    
    # Ocular features
    ear_stability = Column(Float, nullable=True)
    pursuit_latency = Column(Float, nullable=True)
    fixation_stability = Column(Float, nullable=True)
    
    recorded_at = Column(DateTime, default=datetime.utcnow)
