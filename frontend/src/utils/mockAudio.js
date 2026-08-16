// Synthetic demo input generator.
//
// Calibrated empirically against the real backend pipeline (librosa + pyworld):
//   - healthy scenario -> scores GREEN (all |z| < ~1)
//   - trauma scenario  -> scores RED on f0_stability + pursuit_latency specifically,
//                         other features staying within baseline range
//
// backend/seed_data/generate_seed.py mirrors these values so seeded baselines
// match what this generator produces (DIO floors jitter around 0.005 for any
// clean tone, so baselines are calibrated to pipeline-measured values).

const SR = 16000;

function gaussianRandom() {
  // Box-Muller transform
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Vowel-like tone: slow sine FM (shapes f0_stability), per-frame alternating f0
// offset (shapes jitter), slow amplitude wobble (shapes shimmer), room noise
// floor (realistic, satisfies the backend SNR gate).
function synthTone({ duration, f0, fmDepth, fmRate, fastAlt, amDepth, amRate, roomNoise }) {
  const n = Math.round(duration * SR);
  const out = new Float32Array(n);
  const amPhase = Math.random() * Math.PI * 2;
  const frameSamples = 80; // 5 ms frame @ 16 kHz
  let cumFast = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let phase = 2 * Math.PI * f0 * t;
    if (fmDepth > 0) phase += (fmDepth / fmRate) * Math.sin(2 * Math.PI * fmRate * t);
    if (fastAlt > 0) {
      const frame = Math.floor(i / frameSamples);
      cumFast += frame % 2 === 0 ? fastAlt : -fastAlt;
      phase += (2 * Math.PI * cumFast) / SR;
    }
    let s = Math.sin(phase);
    if (amDepth > 0) s *= 1 + amDepth * Math.sin(2 * Math.PI * amRate * t + amPhase);
    s *= 0.3;
    if (roomNoise > 0) s += gaussianRandom() * roomNoise;
    out[i] = s;
  }
  const edge = Math.round(0.02 * SR);
  for (let i = 0; i < edge && i < n; i++) {
    const g = i / edge;
    out[i] *= g;
    out[n - 1 - i] *= g;
  }
  return out;
}

// Alternating tone/silence segments -> speech-like pause pattern.
function phraseAudio({ toneS, silenceS, segments, ...toneParams }) {
  const parts = [];
  for (let i = 0; i < segments; i++) {
    parts.push(synthTone({ duration: toneS, ...toneParams }));
    parts.push(new Float32Array(Math.round(silenceS * SR)));
  }
  const total = parts.reduce((len, p) => len + p.length, 0);
  const out = new Float32Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

const HEALTHY_TONE = { f0: 110, fmDepth: 3.5, fmRate: 1.5, fastAlt: 3.0, amDepth: 0.5, amRate: 3.5, roomNoise: 0.02 };
const TRAUMA_TONE = { f0: 112, fmDepth: 13.0, fmRate: 2.2, fastAlt: 8.0, amDepth: 0.5, amRate: 5.0, roomNoise: 0.02 };

export function generateMockAudioBlob({ trauma = false } = {}) {
  const params = trauma ? TRAUMA_TONE : HEALTHY_TONE;
  const samples = phraseAudio({ toneS: 0.85, silenceS: 0.15, segments: 5, ...params });
  return encodeWav(samples);
}

export function generateMockOcularData({ trauma = false } = {}) {
  const earStd = trauma ? 0.009 : 0.008;
  const earTimeseries = Array.from({ length: 60 }, () => 0.3 + gaussianRandom() * earStd);
  return {
    ear_timeseries: earTimeseries,
    pursuit_latency: trauma ? 245 : 175,
    fixation_stability: trauma ? 0.005 : 0.006,
  };
}

// Encode Float32 samples in [-1, 1] as 16-bit PCM mono WAV.
function encodeWav(samples, sr = SR) {
  const n = samples.length;
  const buffer = new ArrayBuffer(44 + n * 2);
  const view = new DataView(buffer);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + n * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(s * 32767), true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

// Decode any browser-recorded blob (webm/opus, mp4/aac, ...) through the Web
// Audio API and re-encode as 16-bit PCM WAV so the backend (librosa) can load
// it. Returns a File ready for FormData upload.
export async function blobToWavFile(blob, name = 'audio.wav') {
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    const wav = encodeWav(audioBuffer.getChannelData(0), audioBuffer.sampleRate);
    return new File([wav], name, { type: 'audio/wav' });
  } finally {
    if (audioCtx && audioCtx.state !== 'closed') audioCtx.close();
  }
}
