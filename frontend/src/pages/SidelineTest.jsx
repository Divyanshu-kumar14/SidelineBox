import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Camera, Mic, ChevronRight, AlertTriangle, Info, FlaskConical, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { generateMockAudioBlob, generateMockOcularData, blobToWavFile } from '../utils/mockAudio';

const SmoothPursuitTest = lazy(() => import('../components/SmoothPursuitTest'));

const STEP_LABELS = ['Setup', 'Voice', 'Eyes', 'Results'];

export default function SidelineTest() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [athlete, setAthlete] = useState(null);
  const [step, setStep] = useState(0); // 0: intro, 1: audio, 2: ocular, 3: processing
  const [isDemo, setIsDemo] = useState(true); // Default to true for hackathon

  // Audio state
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const mediaRecorder = useRef(null);
  const audioChunks = useRef([]);
  const canvasRef = useRef(null);
  const audioCtx = useRef(null);
  const analyser = useRef(null);
  const reqFrame = useRef(null);

  // Results
  const ocularData = useRef(null);

  useEffect(() => {
    api.getAthlete(id).then(setAthlete).catch(console.error);
  }, [id]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder.current = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      audioChunks.current = [];

      if (!audioCtx.current) {
        audioCtx.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      analyser.current = audioCtx.current.createAnalyser();
      const source = audioCtx.current.createMediaStreamSource(stream);
      source.connect(analyser.current);
      analyser.current.fftSize = 256;

      mediaRecorder.current.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.current.push(e.data);
      };

      mediaRecorder.current.onstop = async () => {
        const blob = new Blob(audioChunks.current, { type: 'audio/webm' });
        try {
          // Re-encode to WAV: librosa on the backend cannot decode webm.
          setAudioBlob(await blobToWavFile(blob, 'sideline.wav'));
        } catch (err) {
          console.error('Failed to decode recording', err);
          setAudioBlob(null);
        }
      };

      mediaRecorder.current.start();
      setIsRecording(true);
      drawWaveform();

    } catch (err) {
      console.error("Mic access denied", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorder.current) {
      mediaRecorder.current.stop();
      mediaRecorder.current.stream.getTracks().forEach(t => t.stop());
    }
    setIsRecording(false);
    if (reqFrame.current) cancelAnimationFrame(reqFrame.current);
  };

  const drawWaveform = () => {
    if (!canvasRef.current || !analyser.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const bufferLength = analyser.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      reqFrame.current = requestAnimationFrame(draw);
      analyser.current.getByteTimeDomainData(dataArray);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ef4444'; // red for sideline
      ctx.beginPath();

      const sliceWidth = canvas.width * 1.0 / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = v * canvas.height / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
    };
    draw();
  };

  const submitAudioAndContinue = () => {
    if (audioBlob) setStep(2);
  };

  const finishOcular = (data) => {
    ocularData.current = data;
    setStep(3);
    processResults();
  };

  // Submit through the REAL pipeline. In demo mode, generate pre-seeded mock
  // input client-side (synthetic WAV + ocular metrics) and let the backend
  // extract features and score them — provably not faked end-to-end.
  const submitTest = async (audio, ocular) => {
    try {
      const res = await api.runSidelineTest(id, audio, ocular);
      navigate(`/athlete/${id}/triage/${res.id}`, { state: { result: res } });
    } catch (err) {
      alert("Test submission failed: " + err.message);
      setStep(0);
    }
  };

  const runMockScenario = async (trauma) => {
    setStep(3);
    const audio = generateMockAudioBlob({ trauma });
    const ocular = generateMockOcularData({ trauma });
    await submitTest(audio, ocular);
  };

  const processResults = async () => {
    await submitTest(audioBlob, ocularData.current);
  };

  if (!athlete) {
    // Skeleton placeholder while the athlete loads
    return (
      <div className="max-w-3xl mx-auto space-y-8" role="status" aria-live="polite" aria-label="Loading assessment">
        <div className="h-8 w-80 skeleton" />
        <div className="h-4 w-48 skeleton" />
        <div className="h-72 skeleton rounded-xl" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-fade-up">
      <div className="border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2.5 text-slate-900">
              <AlertTriangle className="w-6 h-6 text-amber-500" aria-hidden="true" />
              Active Sideline Assessment
            </h1>
            <p className="text-slate-500 mt-0.5">{athlete.name}</p>
          </div>

          {step < 3 && (
            <div className="flex items-center gap-3 bg-white border border-slate-200 px-4 py-2 rounded-lg">
              <span className="text-sm font-medium text-slate-600">Demo Mode</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" aria-label="Toggle demo mode" className="sr-only peer" checked={isDemo} onChange={() => setIsDemo(!isDemo)} />
                <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500/40 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>
          )}
        </div>

        <ol className="flex items-center gap-1.5" aria-label="Sideline assessment progress">
          {STEP_LABELS.map((label, i) => {
            const isDone = i < step;
            const isCurrent = i === step;
            return (
              <li key={label} className="flex items-center gap-1.5">
                {i > 0 && <span className={`h-px w-6 md:w-10 ${i <= step ? 'bg-primary-500' : 'bg-slate-200'}`} aria-hidden="true" />}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    isDone
                      ? 'border-primary-200 bg-primary-50 text-primary-700'
                      : isCurrent
                        ? 'border-primary-600 bg-primary-600 text-white'
                        : 'border-slate-200 bg-white text-slate-400'
                  }`}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  {isDone ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> : (
                    <span className="w-3.5 h-3.5 rounded-full border border-current flex items-center justify-center" aria-hidden="true">
                      <span className="w-1 h-1 rounded-full bg-current" />
                    </span>
                  )}
                  <span className="hidden sm:inline">{label}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {step === 0 && isDemo && (
        <div className="card p-8 space-y-6">
          <div className="flex gap-3.5 p-4 bg-primary-50 border border-primary-200 rounded-xl text-primary-800">
            <FlaskConical className="w-6 h-6 flex-shrink-0 text-primary-600" aria-hidden="true" />
            <p className="text-sm leading-relaxed">
              Demo Mode uses <strong className="text-primary-900">pre-seeded synthetic input</strong> — it is still processed
              by the real pipeline (feature extraction → z-score vs. baseline → triage).
              No microphone or camera needed.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <button
              onClick={() => runMockScenario(false)}
              className="btn btn-soft-emerald items-start p-6! text-left rounded-xl! flex-col"
            >
              <span className="block text-lg font-semibold">Healthy Scenario</span>
              <span className="block text-sm font-normal text-emerald-700/80">
                Mock values within ~0.5 SD of baseline → expect green
              </span>
            </button>
            <button
              onClick={() => runMockScenario(true)}
              className="btn btn-soft-red items-start p-6! text-left rounded-xl! flex-col"
            >
              <span className="block text-lg font-semibold">Acute Trauma Scenario</span>
              <span className="block text-sm font-normal text-red-700/80">
                Mock values shifted on pursuit latency + F0 stability → expect red
              </span>
            </button>
          </div>
        </div>
      )}

      {step === 0 && !isDemo && (
        <div className="card p-8 space-y-6">
          <div className="flex gap-3.5 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
            <Info className="w-6 h-6 flex-shrink-0 text-amber-600" aria-hidden="true" />
            <p className="text-sm leading-relaxed">
              This is a rapid 60-second assessment intended for immediate sideline triage. Ensure the environment is as quiet as possible and the athlete's face is well lit.
            </p>
          </div>

          <button
            onClick={() => setStep(1)}
            className="btn btn-primary w-full btn-lg shadow-md shadow-primary-600/20"
          >
            Start Assessment Protocol
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="card p-8 space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-xl font-semibold text-slate-900">Acoustic Marker Test</h2>
            <p className="text-slate-500">Please read the phrase below clearly and at your normal pace.</p>
          </div>

          <div className="scope p-6 text-center">
            <p className="text-2xl font-serif tracking-wide text-slate-200">
              &ldquo;The quick brown fox jumps over the lazy dog.&rdquo;
            </p>
          </div>

          <div className="scope h-32">
            <canvas ref={canvasRef} className="w-full h-full" width={600} height={128} />
            {!isRecording && !audioBlob && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm">
                <span className="text-slate-400 font-medium">Waveform will appear here</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-4">
            {!isRecording && !audioBlob ? (
              <>
                <button onClick={startRecording} className="btn btn-danger btn-lg">
                  <Mic className="w-5 h-5" /> Start Recording
                </button>
                <button
                  onClick={() => setAudioBlob(generateMockAudioBlob({ trauma: false }))}
                  className="btn btn-secondary btn-lg"
                >
                  Skip Audio (Mock)
                </button>
              </>
            ) : isRecording ? (
              <button onClick={stopRecording} className="btn btn-secondary btn-lg animate-pulse">
                Stop Recording
              </button>
            ) : (
              <>
                <button onClick={() => setAudioBlob(null)} className="btn btn-secondary btn-lg">
                  Retake
                </button>
                <button onClick={submitAudioAndContinue} className="btn btn-primary btn-lg">
                  Continue to Ocular <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="card p-8 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-xl font-semibold text-slate-900">Ocular Pursuit Test</h2>
            <p className="text-slate-500">Position your face in the center. Follow the red dot with your eyes without moving your head.</p>
          </div>

          <Suspense fallback={
            <div className="h-64 flex items-center justify-center" role="status" aria-label="Loading vision model">
              <div className="flex items-center gap-3 text-slate-500">
                <div className="w-5 h-5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                <span className="text-sm">Loading vision model…</span>
              </div>
            </div>
          }>
            <SmoothPursuitTest onComplete={finishOcular} />
          </Suspense>
        </div>
      )}

      {step === 3 && (
        <div className="card p-12 text-center space-y-6" role="status" aria-live="polite">
          <div className="animate-spin w-16 h-16 border-4 border-primary-600 border-t-transparent rounded-full mx-auto" aria-hidden="true" />
          <div>
            <h2 className="text-2xl font-bold text-slate-900 animate-pulse">Computing Inference</h2>
            <p className="text-slate-500 mt-2">
              Extracting features and cross-referencing with {athlete.name}'s baseline distributions...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}