import sys
import os
import random
from datetime import datetime, timedelta

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.database import SessionLocal, engine, Base
from app.models.athlete import Athlete
from app.models.baseline_trial import BaselineTrial
from app.models.sideline_test import SidelineTest
from app.models.injury import PriorInjury
from app.services.scoring import compute_baseline_stats, compute_all_z_scores, triage
from app.utils.audio_validation import validate_and_clean_audio
from app.services.audio_pipeline import extract_audio_features
from app.services.ocular_pipeline import extract_ocular_features
from app.config import settings
from seed_data import synthetic_audio as sa

def init_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    return SessionLocal()

def generate_trials(athlete_id, modality, num_trials, base_means, base_sds):
    trials = []
    for i in range(num_trials):
        kwargs = {
            "athlete_id": athlete_id,
            "modality": modality,
            "trial_number": i + 1,
            "recorded_at": datetime.utcnow() - timedelta(days=14) + timedelta(minutes=i*2)
        }
        
        # Add random noise based on base_means and base_sds
        if modality == "audio":
            keys = ["jitter", "shimmer", "f0_stability", "pause_distribution"]
        else:
            keys = ["ear_stability", "pursuit_latency", "fixation_stability"]
            
        for k in keys:
            # Clamp draws to +-1.2 sd: keeps healthy baselines reliably green so
            # the demo story (green season -> red -> yellow -> green) is
            # deterministic across --reset runs. Triage only turns yellow at
            # >1.5 sd, so a clamp at 1.2 sd never manufactures a false flag.
            val = max(0, min(base_means[k] + 1.2 * base_sds[k],
                             random.gauss(base_means[k], base_sds[k])))
            kwargs[k] = val
            
        trials.append(BaselineTrial(**kwargs))
    return trials

def run_pipeline_test(db, athlete_id, stats, audio_bytes, ocular, tested_at):
    """Persist one SidelineTest through the REAL extraction -> z-score -> triage chain."""
    cleaned, sr = validate_and_clean_audio(audio_bytes, "seed.wav")
    feats = {**extract_audio_features(cleaned, sr), **extract_ocular_features(ocular)}
    zs = compute_all_z_scores(feats, stats)
    t = triage(zs)
    db.add(SidelineTest(
        athlete_id=athlete_id, tested_at=tested_at, triage_result=t["color"],
        **feats,
        z_jitter=zs.get("jitter"), z_shimmer=zs.get("shimmer"),
        z_f0_stability=zs.get("f0_stability"), z_pause_distribution=zs.get("pause_distribution"),
        z_ear_stability=zs.get("ear_stability"), z_pursuit_latency=zs.get("pursuit_latency"),
        z_fixation_stability=zs.get("fixation_stability"),
    ))
    return t["color"]


def seed_timeline(db, athlete_id, stats, plan):
    """plan: list of (days_ago, scenario, latency_delta_sigmas).
    scenario in {"healthy", "trauma", "recovering"}.
    Latency is targeted as mean + delta_sigmas * sd so colors are deterministic
    regardless of random baseline draws (proven pattern from the old seed)."""
    for days_ago, scenario, sigmas in plan:
        # Score uses max(sd, MIN_SD_FLOOR); target the SAME effective sd so the
        # resulting z-score is exactly `sigmas` regardless of baseline draws.
        eff_sd = max(stats["pursuit_latency"]["sd"], settings.MIN_SD_FLOORS["pursuit_latency"])
        latency = stats["pursuit_latency"]["mean"] + sigmas * eff_sd
        if scenario == "trauma":
            tone, ear_std, fix = sa.TRAUMA_TONE, 0.009, 0.005
        else:
            tone, ear_std, fix = sa.HEALTHY_TONE, 0.008, 0.006
        ocular = sa.synth_ocular(latency, ear_std=ear_std, fixation_stability=fix)
        color = run_pipeline_test(
            db, athlete_id, stats, sa.synth_audio_wav_bytes(**tone), ocular,
            datetime.utcnow() - timedelta(days=days_ago),
        )
        print(f"  d-{days_ago:>2} {scenario:<10} -> {color}")


def main():
    db = init_db()
    print("Database initialized.")
    
    # Base expected values, calibrated to what this pipeline's DIO/librosa
    # actually measures on healthy synthetic demo speech (see demo mock input
    # generator in the frontend: src/utils/mockAudio.js). These are NOT textbook
    # human values — they are the values this exact feature-extraction chain
    # produces, so a healthy demo recording lands near z=0 on every feature.
    # (A production intake would calibrate per-athlete from real trials.)
    normal_means = {
        "jitter": 0.0045,
        "shimmer": 0.0246,
        "f0_stability": 2.99,
        "pause_distribution": 0.145,
        "ear_stability": 0.008,
        "pursuit_latency": 175.0,
        "fixation_stability": 0.006
    }
    normal_sds = {
        "jitter": 0.0025,
        "shimmer": 0.005,
        "f0_stability": 2.0,       # above the 1.5 Hz floor so trauma shift stays red
        "pause_distribution": 0.02,
        "ear_stability": 0.002,
        "pursuit_latency": 18.0,    # above the 15 ms floor
        "fixation_stability": 0.002
    }
    
    # 1. Athlete A: Healthy Re-test
    athlete_a = Athlete(name="Jordan Rivera", team="Varsity Soccer", position="Midfielder")
    db.add(athlete_a)
    db.commit()
    db.refresh(athlete_a)
    
    a_audio_trials = generate_trials(athlete_a.id, "audio", 5, normal_means, normal_sds)
    a_ocular_trials = generate_trials(athlete_a.id, "ocular", 5, normal_means, normal_sds)
    db.add_all(a_audio_trials)
    db.add_all(a_ocular_trials)
    db.commit()
    
    a_audio_stats = compute_baseline_stats(a_audio_trials, "audio")
    a_ocular_stats = compute_baseline_stats(a_ocular_trials, "ocular")
    a_stats = {**a_audio_stats, **a_ocular_stats}

    # Athlete A: 8 tests over 14 days, all green (consistent healthy athlete)
    seed_timeline(db, athlete_a.id, a_stats, [
        (14, "healthy", 0.0), (12, "healthy", 0.0), (10, "healthy", 0.0),
        (8, "healthy", 0.0), (6, "healthy", 0.0), (4, "healthy", 0.0),
        (2, "healthy", 0.0), (0, "healthy", 0.0),
    ])
    db.commit()
    print("Athlete A (Healthy) Timeline Seeded: green x8")
    
    # 2. Athlete B: Acute Trauma Delta
    athlete_b = Athlete(name="Casey Mitchell", team="Varsity Football", position="Linebacker")
    db.add(athlete_b)
    db.commit()
    db.refresh(athlete_b)
    
    b_audio_trials = generate_trials(athlete_b.id, "audio", 5, normal_means, normal_sds)
    b_ocular_trials = generate_trials(athlete_b.id, "ocular", 5, normal_means, normal_sds)
    db.add_all(b_audio_trials)
    db.add_all(b_ocular_trials)
    db.commit()
    
    b_audio_stats = compute_baseline_stats(b_audio_trials, "audio")
    b_ocular_stats = compute_baseline_stats(b_ocular_trials, "ocular")
    b_stats = {**b_audio_stats, **b_ocular_stats}

    # Athlete B: game-day injury + recovery narrative.
    # 3.6 sigma -> red, 2.2 sigma -> yellow, 0 sigma -> green (deterministic).
    seed_timeline(db, athlete_b.id, b_stats, [
        (14, "healthy", 0.0), (12, "healthy", 0.0), (10, "healthy", 0.0),
        (8, "healthy", 0.0), (6, "healthy", 0.0),
        (4, "trauma", 3.6),
        (3, "recovering", 2.2),
        (1, "healthy", 0.0),
    ])
    db.commit()
    print("Athlete B (Trauma) Timeline Seeded: green x5 -> red -> yellow -> green")
    
    # Casey: one cleared prior concussion (context for the demo narrative).
    # Injury records are display/context data only — they never enter the
    # z-score or triage math, so this cannot change the story colors above.
    db.add(PriorInjury(
        athlete_id=athlete_b.id,
        injury_date=datetime.utcnow() - timedelta(days=400),
        injury_type="concussion",
        cleared=True,
        notes="Cleared after 9 days; no lingering symptoms.",
    ))
    db.commit()
    print("Athlete B (Trauma) Prior Injury Seeded: 1 cleared concussion")
    
    db.close()
    print("Done seeding data.")

if __name__ == "__main__":
    main()
