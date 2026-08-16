from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.athlete import Athlete
from app.models.baseline_trial import BaselineTrial
from app.utils.audio_validation import validate_and_clean_audio
from app.services.audio_pipeline import extract_audio_features
from app.services.ocular_pipeline import extract_ocular_features
from app.config import settings

router = APIRouter(
    prefix="/athletes/{athlete_id}/baseline",
    tags=["baseline"]
)

@router.post("/audio")
async def upload_baseline_audio(athlete_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    # 1. Validate athlete exists
    athlete = db.query(Athlete).filter(Athlete.id == athlete_id).first()
    if not athlete:
        raise HTTPException(status_code=404, detail="Athlete not found")

    # 2. Check trial count
    current_trials = db.query(BaselineTrial).filter(
        BaselineTrial.athlete_id == athlete_id,
        BaselineTrial.modality == "audio"
    ).count()
    
    if current_trials >= 5:
        raise HTTPException(status_code=400, detail="Maximum number of audio trials (5) reached")

    # Read bytes
    file_bytes = await file.read()
    
    # 3. Validate and clean audio
    cleaned_signal, sr = validate_and_clean_audio(file_bytes, file.filename)
    
    # 4. Extract features
    features = extract_audio_features(cleaned_signal, sr)
    
    # 5. Store trial
    trial_number = current_trials + 1
    new_trial = BaselineTrial(
        athlete_id=athlete_id,
        modality="audio",
        trial_number=trial_number,
        **features
    )
    
    db.add(new_trial)
    db.commit()
    db.refresh(new_trial)
    
    return {
        "message": "Audio trial saved successfully",
        "trial_number": trial_number,
        "features": features
    }

@router.post("/ocular")
async def upload_baseline_ocular(athlete_id: int, data: dict, db: Session = Depends(get_db)):
    # 1. Validate athlete exists
    athlete = db.query(Athlete).filter(Athlete.id == athlete_id).first()
    if not athlete:
        raise HTTPException(status_code=404, detail="Athlete not found")

    # 2. Check trial count
    current_trials = db.query(BaselineTrial).filter(
        BaselineTrial.athlete_id == athlete_id,
        BaselineTrial.modality == "ocular"
    ).count()
    
    if current_trials >= 5:
        raise HTTPException(status_code=400, detail="Maximum number of ocular trials (5) reached")

    # 3. Extract features
    features = extract_ocular_features(data)
    
    # 4. Store trial
    trial_number = current_trials + 1
    new_trial = BaselineTrial(
        athlete_id=athlete_id,
        modality="ocular",
        trial_number=trial_number,
        **features
    )
    
    db.add(new_trial)
    db.commit()
    db.refresh(new_trial)
    
    return {
        "message": "Ocular trial saved successfully",
        "trial_number": trial_number,
        "features": features
    }

@router.get("/status")
def get_baseline_status(athlete_id: int, db: Session = Depends(get_db)):
    athlete = db.query(Athlete).filter(Athlete.id == athlete_id).first()
    if not athlete:
        raise HTTPException(status_code=404, detail="Athlete not found")
        
    from app.routers.athletes import get_baseline_status_for_athlete
    return get_baseline_status_for_athlete(db, athlete_id)
