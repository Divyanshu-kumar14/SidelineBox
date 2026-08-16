from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List

from app.database import get_db
from app.models.athlete import Athlete
from app.models.baseline_trial import BaselineTrial
from app.models.injury import PriorInjury
from app.schemas.athlete import AthleteCreate, AthleteResponse, BaselineStatus
from app.schemas.injury import InjuryCreate, InjuryResponse

router = APIRouter(
    prefix="/athletes",
    tags=["athletes"]
)

@router.post("", response_model=AthleteResponse)
def create_athlete(athlete: AthleteCreate, db: Session = Depends(get_db)):
    db_athlete = Athlete(**athlete.model_dump())
    db.add(db_athlete)
    db.commit()
    db.refresh(db_athlete)
    return db_athlete

def _trial_counts_by_modality(db: Session, athlete_ids: List[int]) -> dict[tuple[int, str], int]:
    """
    Single grouped query -> {(athlete_id, modality): trial_count}.
    One query total instead of 2 COUNT queries per athlete (the N+1 pattern);
    callers then look up counts in O(1) via this hash map.
    """
    rows = (
        db.query(
            BaselineTrial.athlete_id,
            BaselineTrial.modality,
            func.count(BaselineTrial.id),
        )
        .filter(BaselineTrial.athlete_id.in_(athlete_ids))
        .group_by(BaselineTrial.athlete_id, BaselineTrial.modality)
        .all()
    )
    return {(r[0], r[1]): r[2] for r in rows}

def get_baseline_status_for_athlete(db: Session, athlete_id: int) -> BaselineStatus:
    counts = _trial_counts_by_modality(db, [athlete_id])
    audio_trials = counts.get((athlete_id, "audio"), 0)
    ocular_trials = counts.get((athlete_id, "ocular"), 0)

    is_complete = audio_trials >= 3 and ocular_trials >= 3

    return BaselineStatus(
        audio_trials=audio_trials,
        ocular_trials=ocular_trials,
        is_complete=is_complete
    )

@router.get("", response_model=List[AthleteResponse])
def get_athletes(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    athletes = db.query(Athlete).offset(skip).limit(limit).all()
    if not athletes:
        return []

    # Load all baseline trial counts in ONE grouped query, then resolve each
    # athlete's status with O(1) dict lookups instead of 2 queries per athlete.
    athlete_ids = [a.id for a in athletes]
    counts = _trial_counts_by_modality(db, athlete_ids)

    result = []
    for athlete in athletes:
        audio_trials = counts.get((athlete.id, "audio"), 0)
        ocular_trials = counts.get((athlete.id, "ocular"), 0)
        status = BaselineStatus(
            audio_trials=audio_trials,
            ocular_trials=ocular_trials,
            is_complete=audio_trials >= 3 and ocular_trials >= 3
        )
        # Use Pydantic's from_orm/model_validate pattern
        athlete_dict = {
            "id": athlete.id,
            "name": athlete.name,
            "team": athlete.team,
            "position": athlete.position,
            "created_at": athlete.created_at,
            "baseline_status": status
        }
        result.append(AthleteResponse(**athlete_dict))
    return result

@router.get("/{athlete_id}", response_model=AthleteResponse)
def get_athlete(athlete_id: int, db: Session = Depends(get_db)):
    athlete = db.query(Athlete).filter(Athlete.id == athlete_id).first()
    if not athlete:
        raise HTTPException(status_code=404, detail="Athlete not found")
        
    status = get_baseline_status_for_athlete(db, athlete.id)
    athlete_dict = {
        "id": athlete.id,
        "name": athlete.name,
        "team": athlete.team,
        "position": athlete.position,
        "created_at": athlete.created_at,
        "baseline_status": status
    }
    return AthleteResponse(**athlete_dict)

# ---------------------------------------------------------------------------
# Prior-injury history (triage *context* only — never part of the z-score math)
# ---------------------------------------------------------------------------

def _get_athlete_or_404(db: Session, athlete_id: int) -> Athlete:
    athlete = db.query(Athlete).filter(Athlete.id == athlete_id).first()
    if not athlete:
        raise HTTPException(status_code=404, detail="Athlete not found")
    return athlete

@router.get("/{athlete_id}/injuries", response_model=List[InjuryResponse])
def get_injuries(athlete_id: int, db: Session = Depends(get_db)):
    _get_athlete_or_404(db, athlete_id)
    return (
        db.query(PriorInjury)
        .filter(PriorInjury.athlete_id == athlete_id)
        .order_by(PriorInjury.injury_date.desc())
        .all()
    )

@router.post("/{athlete_id}/injuries", response_model=InjuryResponse)
def add_injury(athlete_id: int, injury: InjuryCreate, db: Session = Depends(get_db)):
    _get_athlete_or_404(db, athlete_id)
    db_injury = PriorInjury(athlete_id=athlete_id, **injury.model_dump())
    db.add(db_injury)
    db.commit()
    db.refresh(db_injury)
    return db_injury

@router.delete("/{athlete_id}/injuries/{injury_id}")
def delete_injury(athlete_id: int, injury_id: int, db: Session = Depends(get_db)):
    db_injury = (
        db.query(PriorInjury)
        .filter(PriorInjury.id == injury_id, PriorInjury.athlete_id == athlete_id)
        .first()
    )
    if not db_injury:
        raise HTTPException(status_code=404, detail="Injury record not found")
    db.delete(db_injury)
    db.commit()
    return {"status": "ok"}
