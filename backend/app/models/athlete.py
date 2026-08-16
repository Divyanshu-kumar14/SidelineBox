from sqlalchemy import Column, Integer, String, DateTime
from datetime import datetime
from app.database import Base

class Athlete(Base):
    __tablename__ = "athletes"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    team = Column(String, nullable=True)
    position = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
