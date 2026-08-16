"""Prior-injury history + CSV export API tests."""

import csv
import io
import json
import sys

sys.path.insert(0, "seed_data")
from synthetic_audio import HEALTHY_TONE, synth_audio_wav_bytes, synth_ocular

from test_api_contract import _create_athlete, _complete_baseline


def _wav_file(name="trial.wav"):
    return io.BytesIO(synth_audio_wav_bytes(**HEALTHY_TONE)), name


def _ocular():
    return synth_ocular(pursuit_latency=175.0, ear_std=0.008, fixation_stability=0.006)


def _run_one_test(client, athlete_id):
    audio, name = _wav_file("sideline.wav")
    r = client.post(
        f"/athletes/{athlete_id}/sideline-test",
        files={"audio_file": (name, audio, "audio/wav")},
        data={"ocular_data_str": json.dumps(_ocular())},
    )
    assert r.status_code == 200, r.text


def test_injury_crud_flow(client):
    athlete_id = _create_athlete(client)

    # Empty by default
    r = client.get(f"/athletes/{athlete_id}/injuries")
    assert r.status_code == 200
    assert r.json() == []

    # Create
    r = client.post(
        f"/athletes/{athlete_id}/injuries",
        json={
            "injury_date": "2023-03-15T00:00:00",
            "injury_type": "concussion",
            "cleared": True,
            "notes": "Cleared after 9 days.",
        },
    )
    assert r.status_code == 200, r.text
    injury = r.json()
    assert injury["athlete_id"] == athlete_id
    assert injury["cleared"] is True
    assert injury["notes"] == "Cleared after 9 days."

    # Listed
    r = client.get(f"/athletes/{athlete_id}/injuries")
    assert len(r.json()) == 1
    assert r.json()[0]["id"] == injury["id"]

    # Delete
    r = client.delete(f"/athletes/{athlete_id}/injuries/{injury['id']}")
    assert r.status_code == 200
    r = client.get(f"/athletes/{athlete_id}/injuries")
    assert r.json() == []


def test_injuries_require_existing_athlete(client):
    r = client.post(
        "/athletes/999/injuries",
        json={"injury_date": "2023-03-15T00:00:00", "injury_type": "concussion"},
    )
    assert r.status_code == 404
    r = client.get("/athletes/999/injuries")
    assert r.status_code == 404


def test_history_csv_export(client):
    athlete_id = _create_athlete(client)
    _complete_baseline(client, athlete_id)
    _run_one_test(client, athlete_id)
    _run_one_test(client, athlete_id)

    r = client.get(f"/athletes/{athlete_id}/history.csv")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]

    rows = list(csv.DictReader(io.StringIO(r.text)))
    assert len(rows) == 2  # one row per test, chronological
    expected_cols = {
        "tested_at", "triage_result", "jitter", "shimmer", "f0_stability",
        "pause_distribution", "ear_stability", "pursuit_latency",
        "fixation_stability", "z_jitter", "z_shimmer", "z_f0_stability",
        "z_pause_distribution", "z_ear_stability", "z_pursuit_latency",
        "z_fixation_stability",
    }
    assert set(rows[0]) == expected_cols
    assert rows[0]["triage_result"] in {"green", "yellow", "red"}
    assert rows[0]["tested_at"]  # non-empty ISO datetime