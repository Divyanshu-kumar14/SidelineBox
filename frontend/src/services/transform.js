// Maps backend SidelineTest rows/responses into the view shape used by
// TriageResult / FeatureBreakdown / History.
//
// Backend shapes:
//   POST /sideline-test -> SidelineTestResponse with `triage_result`,
//     `tested_at`, per-feature values, and `triage_details.feature_breakdown`
//     (full baseline mean/sd per feature).
//   GET  /history        -> raw rows with `z_*` columns, `triage_result`, `tested_at`
//     (no baseline mean/sd stored).

export const FEATURE_META = {
  jitter: {
    label: 'Jitter',
    unit: '',
    modality: 'audio',
    note: 'Cycle-to-cycle variation in vocal pitch. Elevated values can reflect disrupted fine motor control of the vocal folds.',
  },
  shimmer: {
    label: 'Shimmer',
    unit: '',
    modality: 'audio',
    note: 'Cycle-to-cycle variation in vocal loudness. Shares the vocal-control pathway with jitter.',
  },
  f0_stability: {
    label: 'F0 Stability',
    unit: 'Hz',
    modality: 'audio',
    note: 'Spread of fundamental pitch across the phrase. A wider spread than baseline suggests unstable pitch control.',
  },
  pause_distribution: {
    label: 'Speech Pause Ratio',
    unit: '',
    modality: 'audio',
    note: 'Fraction of the utterance spent in pauses. Shifts indicate hesitation or pressured speech.',
  },
  ear_stability: {
    label: 'Eyelid Stability',
    unit: '',
    modality: 'ocular',
    note: 'Variability of eye-opening (EAR) — captures blink regularity and eyelid control.',
  },
  pursuit_latency: {
    label: 'Pursuit Latency',
    unit: 'ms',
    modality: 'ocular',
    note: 'Delay between target direction change and gaze direction change during smooth pursuit.',
  },
  fixation_stability: {
    label: 'Fixation Stability',
    unit: '',
    modality: 'ocular',
    note: 'Variance of gaze position during the hold phase — steady fixation is expected.',
  },
};

export const AUDIO_KEYS = ['jitter', 'shimmer', 'f0_stability', 'pause_distribution'];
export const OCULAR_KEYS = ['ear_stability', 'pursuit_latency', 'fixation_stability'];
export const FEATURE_KEYS = [...AUDIO_KEYS, ...OCULAR_KEYS];

// O(1) membership lookups (hash sets) for modality partitioning — avoids
// Array.includes() scans (O(F)) inside per-feature loops.
const AUDIO_KEY_SET = new Set(AUDIO_KEYS);
const OCULAR_KEY_SET = new Set(OCULAR_KEYS);

const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

export function featureStatus(z) {
  const a = Math.abs(z);
  if (a > 2.5) return 'Significant Deviation';
  if (a > 1.5) return 'Possible Deviation';
  return 'Normal';
}

function enrichFeature(f) {
  // O(1) hash-map lookup: FEATURE_META is keyed by feature name
  const meta = FEATURE_META[f.name] ?? {};
  return {
    ...f,
    label: meta.label ?? f.name,
    unit: meta.unit ?? '',
    modality: meta.modality ?? 'audio',
    note: meta.note ?? '',
  };
}

// Normalize a live POST /sideline-test response into a view object.
export function normalizeTestResponse(res) {
  const breakdown = (res.triage_details?.feature_breakdown ?? []).map(enrichFeature);
  return {
    id: res.id,
    triage_status: res.triage_result,
    max_z_score: res.triage_details?.max_abs_z ?? 0,
    deviations_count: res.triage_details?.deviations_count ?? 0,
    total_features: breakdown.length,
    recorded_at: res.tested_at,
    breakdown,
  };
}

// Normalize a GET /history row (no triage_details) into a view object; the
// per-feature breakdown is reconstructed from the stored z_* columns.
export function sidelineRowToView(row) {
  // Single O(F) pass: collect (key, z, value) for every feature present in the
  // row, rather than re-running row["z_" + key] lookups in multiple passes.
  const present = [];
  for (const key of FEATURE_KEYS) {
    const z = row[`z_${key}`];
    if (z != null) present.push({ key, z, value: row[key] });
  }

  const breakdown = present.map(({ key, z, value }) =>
    enrichFeature({
      name: key,
      sideline_value: value,
      baseline_mean: null,
      baseline_sd: null,
      z_score: z,
      status: featureStatus(z),
    })
  );

  const zValues = present.map((p) => p.z);
  // O(1) Set lookups partition the already-collected z-scores by modality
  const audioZ = present.filter((p) => AUDIO_KEY_SET.has(p.key)).map((p) => p.z);
  const ocularZ = present.filter((p) => OCULAR_KEY_SET.has(p.key)).map((p) => p.z);

  return {
    id: row.id,
    triage_status: row.triage_result,
    max_z_score: zValues.length ? Math.max(...zValues.map(Math.abs)) : 0,
    audio_z_score: mean(audioZ),
    ocular_z_score: mean(ocularZ),
    deviations_count: zValues.filter((z) => Math.abs(z) > 1.5).length,
    total_features: zValues.length,
    recorded_at: row.tested_at,
    breakdown,
  };
}
