import io
import json
import sys

sys.path.insert(0, "seed_data")
from synthetic_audio import HEALTHY_TONE, synth_audio_wav_bytes, synth_ocular


def _wav_file(name="trial.wav"):
    return io.BytesIO(synth_audio_wav_bytes(**HEALTHY_TONE)), name


def _ocular():
    return synth_ocular(pursuit_latency=175.0, ear_std=0.008, fixation_stability=0.006)


def _create_athlete(client, name="Test Athlete"):
    r = client.post("/athletes", json={"name": name, "team": "Test Team", "position": "Midfielder"})
    assert r.status_code == 200, r.text
    return r.json()["id"]


def _complete_baseline(client, athlete_id):
    for i in range(3):
        audio, name = _wav_file(f"trial_{i}.wav")
        r = client.post(f"/athletes/{athlete_id}/baseline/audio", files={"file": (name, audio, "audio/wav")})
        assert r.status_code == 200, r.text
        r = client.post(f"/athletes/{athlete_id}/baseline/ocular", json=_ocular())
        assert r.status_code == 200, r.text


def test_sideline_test_response_shape(client):
    athlete_id = _create_athlete(client)
    _complete_baseline(client, athlete_id)

    audio, name = _wav_file("sideline.wav")
    r = client.post(
        f"/athletes/{athlete_id}/sideline-test",
        files={"audio_file": (name, audio, "audio/wav")},
        data={"ocular_data_str": json.dumps(_ocular())},
    )
    assert r.status_code == 200, r.text
    res = r.json()

    # Live-response shape used by transform.normalizeTestResponse
    assert isinstance(res["id"], int)
    assert res["triage_result"] in {"green", "yellow", "red"}
    assert isinstance(res["tested_at"], str)
    td = res["triage_details"]
    assert td["color"] == res["triage_result"]
    assert isinstance(td["max_abs_z"], float)
    assert isinstance(td["deviations_count"], int)
    for f in td["feature_breakdown"]:
        assert set(f) == {"name", "sideline_value", "baseline_mean", "baseline_sd", "z_score", "status"}
        assert f["status"] in {"Normal", "Possible Deviation", "Significant Deviation"}


def test_history_row_shape(client):
    athlete_id = _create_athlete(client)
    _complete_baseline(client, athlete_id)

    audio, name = _wav_file("sideline.wav")
    client.post(
        f"/athletes/{athlete_id}/sideline-test",
        files={"audio_file": (name, audio, "audio/wav")},
        data={"ocular_data_str": json.dumps(_ocular())},
    )
    r = client.get(f"/athletes/{athlete_id}/history")
    assert r.status_code == 200, r.text
    rows = r.json()
    assert len(rows) == 1
    row = rows[0]
    # Row shape used by transform.sidelineRowToView
    for k in ("id", "triage_result", "tested_at"):
        assert k in row
    for zk in ("z_jitter", "z_shimmer", "z_f0_stability", "z_pause_distribution",
               "z_ear_stability", "z_pursuit_latency", "z_fixation_stability"):
        assert zk in row


def test_sideline_test_requires_baseline(client):
    athlete_id = _create_athlete(client)
    audio, name = _wav_file("sideline.wav")
    r = client.post(
        f"/athletes/{athlete_id}/sideline-test",
        files={"audio_file": (name, audio, "audio/wav")},
        data={"ocular_data_str": json.dumps(_ocular())},
    )
    assert r.status_code == 400
