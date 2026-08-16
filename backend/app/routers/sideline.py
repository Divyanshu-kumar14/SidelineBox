import csv
import io
import json
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.athlete import Athlete
from app.models.baseline_trial import BaselineTrial
from app.models.sideline_test import SidelineTest
from app.schemas.test import SidelineTestResponse, TriageResult, FeatureBreakdown

from app.utils.audio_validation import validate_and_clean_audio
from app.services.audio_pipeline import extract_audio_features
from app.services.ocular_pipeline import extract_ocular_features
from app.services.scoring import compute_baseline_stats, compute_all_z_scores, triage
from app.config import settings

router = APIRouter(
    prefix="/athletes/{athlete_id}",
    tags=["sideline"]
)

@router.post("/sideline-test", response_model=SidelineTestResponse)
async def run_sideline_test(
    athlete_id: int, 
    audio_file: UploadFile = File(...),
    ocular_data_str: str = Form(...), # using form data to submit JSON alongside file
    db: Session = Depends(get_db)
):
    # 1. Validate athlete and baseline completion
    athlete = db.query(Athlete).filter(Athlete.id == athlete_id).first()
    if not athlete:
        raise HTTPException(status_code=404, detail="Athlete not found")
        
    audio_trials = db.query(BaselineTrial).filter(
        BaselineTrial.athlete_id == athlete_id, BaselineTrial.modality == "audio"
    ).all()
    ocular_trials = db.query(BaselineTrial).filter(
        BaselineTrial.athlete_id == athlete_id, BaselineTrial.modality == "ocular"
    ).all()
    
    if len(audio_trials) < 3 or len(ocular_trials) < 3:
        raise HTTPException(status_code=400, detail="Baseline incomplete. Need >=3 trials for both modalities.")

    # 2. Extract Audio features
    file_bytes = await audio_file.read()
    cleaned_signal, sr = validate_and_clean_audio(file_bytes, audio_file.filename)
    audio_features = extract_audio_features(cleaned_signal, sr)
    
    # 3. Extract Ocular features
    try:
        ocular_data = json.loads(ocular_data_str)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON in ocular_data_str")
        
    ocular_features = extract_ocular_features(ocular_data)
    
    # Combine features
    all_sideline_features = {**audio_features, **ocular_features}
    
    # 4. Compute baseline stats
    audio_stats = compute_baseline_stats(audio_trials, "audio")
    ocular_stats = compute_baseline_stats(ocular_trials, "ocular")
    all_baseline_stats = {**audio_stats, **ocular_stats}
    
    # 5. Compute Z-Scores
    z_scores = compute_all_z_scores(all_sideline_features, all_baseline_stats)
    
    # 6. Triage
    triage_info = triage(z_scores)
    
    # 7. Build breakdown
    breakdown = []
    for f_name, z in z_scores.items():
        val = all_sideline_features[f_name]
        mean = all_baseline_stats[f_name]["mean"]
        sd = all_baseline_stats[f_name]["sd"]
        status = "Normal"
        if abs(z) > 2.5:
            status = "Significant Deviation"
        elif abs(z) > 1.5:
            status = "Possible Deviation"
            
        breakdown.append(FeatureBreakdown(
            name=f_name,
            sideline_value=val,
            baseline_mean=mean,
            baseline_sd=sd,
            z_score=z,
            status=status
        ))
        
    triage_result_obj = TriageResult(
        color=triage_info["color"],
        max_abs_z=triage_info["max_abs_z"],
        deviations_count=triage_info["deviations_count"],
        feature_breakdown=breakdown
    )
    
    # 8. Store Test
    db_test = SidelineTest(
        athlete_id=athlete_id,
        jitter=audio_features.get("jitter"),
        shimmer=audio_features.get("shimmer"),
        f0_stability=audio_features.get("f0_stability"),
        pause_distribution=audio_features.get("pause_distribution"),
        ear_stability=ocular_features.get("ear_stability"),
        pursuit_latency=ocular_features.get("pursuit_latency"),
        fixation_stability=ocular_features.get("fixation_stability"),
        z_jitter=z_scores.get("jitter"),
        z_shimmer=z_scores.get("shimmer"),
        z_f0_stability=z_scores.get("f0_stability"),
        z_pause_distribution=z_scores.get("pause_distribution"),
        z_ear_stability=z_scores.get("ear_stability"),
        z_pursuit_latency=z_scores.get("pursuit_latency"),
        z_fixation_stability=z_scores.get("fixation_stability"),
        triage_result=triage_info["color"]
    )
    
    db.add(db_test)
    db.commit()
    db.refresh(db_test)
    
    # Construct response
    response_dict = {
        "id": db_test.id,
        "athlete_id": db_test.athlete_id,
        "triage_result": db_test.triage_result,
        "tested_at": db_test.tested_at,
        "triage_details": triage_result_obj,
        **all_sideline_features
    }
    
    return SidelineTestResponse(**response_dict)

@router.get("/history")
def get_history(athlete_id: int, db: Session = Depends(get_db)):
    # Returns past sideline tests
    athlete = db.query(Athlete).filter(Athlete.id == athlete_id).first()
    if not athlete:
        raise HTTPException(status_code=404, detail="Athlete not found")
        
    tests = db.query(SidelineTest).filter(
        SidelineTest.athlete_id == athlete_id
    ).order_by(SidelineTest.tested_at.desc()).all()
    
    return tests

@router.get("/history.csv")
def get_history_csv(athlete_id: int, db: Session = Depends(get_db)):
    """Export the athlete's full test timeline as CSV (chronological).

    Designed for records/handoff: raw feature values, z-scores, and the
    triage verdict per test, one row per test.
    """
    athlete = db.query(Athlete).filter(Athlete.id == athlete_id).first()
    if not athlete:
        raise HTTPException(status_code=404, detail="Athlete not found")

    tests = db.query(SidelineTest).filter(
        SidelineTest.athlete_id == athlete_id
    ).order_by(SidelineTest.tested_at.asc()).all()

    feature_cols = [
        "jitter", "shimmer", "f0_stability", "pause_distribution",
        "ear_stability", "pursuit_latency", "fixation_stability",
    ]
    z_cols = [
        "z_jitter", "z_shimmer", "z_f0_stability", "z_pause_distribution",
        "z_ear_stability", "z_pursuit_latency", "z_fixation_stability",
    ]

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["tested_at", "triage_result", *feature_cols, *z_cols])
    for t in tests:
        writer.writerow([
            t.tested_at.isoformat() if t.tested_at else "",
            t.triage_result or "",
            *(getattr(t, c) for c in feature_cols),
            *(getattr(t, c) for c in z_cols),
        ])

    filename = f"sidelinebox_history_{athlete.name.replace(' ', '_')}_{athlete_id}.csv"
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
