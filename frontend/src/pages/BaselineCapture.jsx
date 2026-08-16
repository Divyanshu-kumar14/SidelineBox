import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Camera, Mic, ChevronRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { generateMockAudioBlob, blobToWavFile } from '../utils/mockAudio';

const SmoothPursuitTest = lazy(() => import('../components/SmoothPursuitTest'));

const STEP_LABELS = ['Setup', 'Voice', 'Eyes', 'Complete'];

export default function BaselineCapture() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [athlete, setAthlete] = useState(null);
  const [step, setStep] = useState(0); // 0: intro/perms, 1: audio, 2: ocular, 3: done
  const [trial, setTrial] = useState(1);
  const MAX_TRIALS = 3; // for hackathon brevity, use 3 instead of 5

  // Audio state
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const mediaRecorder = useRef(null);
  const audioChunks = useRef([]);
  const canvasRef = useRef(null);
  const audioCtx = useRef(null);
  const analyser = useRef(null);
  const reqFrame = useRef(null);

  useEffect(() => {
    api.getAthlete(id).then(setAthlete).catch(console.error);
  }, [id]);

  // Audio recording logic
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder.current = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      audioChunks.current = [];

      // Setup Visualizer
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
          setAudioBlob(await blobToWavFile(blob, `trial_${trial}.wav`));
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
      ctx.strokeStyle = '#60a5fa';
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

  const submitAudio = async () => {
    if (!audioBlob) return;
    try {
      await api.uploadBaselineAudio(id, audioBlob);
      setAudioBlob(null);
      setStep(2); // Go to ocular
    } catch (err) {
      alert("Audio upload failed: " + err.message);
      setAudioBlob(null);
    }
  };

  const submitOcular = async (data) => {
    try {
      await api.uploadBaselineOcular(id, data);
      if (trial < MAX_TRIALS) {
        setTrial(t => t + 1);
        setStep(1); // loop back to audio for next trial
      } else {
        setStep(3); // done
      }
    } catch (err) {
      alert("Ocular upload failed: " + err.message);
    }
  };

  if (!athlete) {
    // Skeleton placeholder while the athlete loads
    return (
      <div className="max-w-3xl mx-auto space-y-8" role="status" aria-live="polite" aria-label="Loading baseline capture">
        <div className="h-8 w-64 skeleton" />
        <div className="h-4 w-56 skeleton" />
        <div className="h-72 skeleton rounded-xl" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-fade-up">
      {/* Header + stepper */}
      <div className="border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{athlete.name}</h1>
            <p className="text-slate-500">Baseline Capture • Trial {Math.min(trial, MAX_TRIALS)} of {MAX_TRIALS}</p>
          </div>
        </div>
        <ol className="flex items-center gap-1.5" aria-label="Baseline capture progress">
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

      {step === 0 && (
        <div className="card p-8 space-y-6 text-center">
          <div className="flex justify-center gap-6 text-primary-600" aria-hidden="true">
            <div className="p-4 rounded-xl bg-primary-50"><Mic className="w-8 h-8" /></div>
            <div className="p-4 rounded-xl bg-primary-50"><Camera className="w-8 h-8" /></div>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-900">Device Permissions Required</h2>
            <p className="text-slate-500 max-w-lg mx-auto">
              This baseline capture requires access to your microphone and camera to record vocal markers and track eye movement.
            </p>
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-sm text-slate-600 mt-4 flex gap-2.5 text-left">
              <ShieldCheck className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-slate-800">Privacy Note:</strong> Video never leaves your device. Only extracted pupil coordinates are sent to our servers for analysis. Audio is processed for acoustic features only.
              </span>
            </div>
          </div>
          <button
            onClick={() => setStep(1)}
            className="btn btn-primary btn-lg"
          >
            I Understand, Continue
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-6">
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
                  <button onClick={submitAudio} className="btn btn-primary btn-lg">
                    Submit & Next <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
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
              <SmoothPursuitTest onComplete={submitOcular} />
            </Suspense>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="card p-12 text-center space-y-6 animate-scale-in">
          <div className="w-20 h-20 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10 text-emerald-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Baseline Complete</h2>
            <p className="text-slate-500 mt-2">
              Successfully recorded {MAX_TRIALS} trials for {athlete.name}.<br />
              Statistical baseline metrics are now established.
            </p>
          </div>
          <div className="pt-4">
            <button onClick={() => navigate('/roster')} className="btn btn-primary btn-lg">
              Return to Roster
            </button>
          </div>
        </div>
      )}
    </div>
  );
}