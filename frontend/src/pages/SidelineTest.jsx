import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Camera, Mic, ChevronRight, AlertTriangle, Info, FlaskConical } from 'lucide-react';
import { api } from '../services/api';
import { generateMockAudioBlob, generateMockOcularData, blobToWavFile } from '../utils/mockAudio';

const SmoothPursuitTest = lazy(() => import('../components/SmoothPursuitTest'));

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
        <div className="h-8 w-80 bg-slate-700/60 animate-pulse rounded-lg" />
        <div className="h-4 w-48 bg-slate-700/40 animate-pulse rounded-lg" />
        <div className="h-72 bg-slate-800/50 border border-slate-700 rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-6">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-yellow-500" />
            Active Sideline Assessment
          </h2>
          <p className="text-slate-400 mt-1">{athlete.name}</p>
        </div>
        
        {step < 3 && (
          <div className="flex items-center gap-4 bg-slate-800 px-4 py-2 rounded-lg border border-slate-700">
            <span className="text-sm font-medium text-slate-300">Demo Mode</span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" aria-label="Toggle demo mode" className="sr-only peer" checked={isDemo} onChange={() => setIsDemo(!isDemo)} />
              <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
            </label>
          </div>
        )}
      </div>

      {step === 0 && isDemo && (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-8 space-y-6">
          <div className="flex gap-4 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-200 mb-2">
            <FlaskConical className="w-6 h-6 flex-shrink-0" />
            <p className="text-sm">
              Demo Mode uses <strong>pre-seeded synthetic input</strong> — it is still processed
              by the real pipeline (feature extraction → z-score vs. baseline → triage).
              No microphone or camera needed.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <button
              onClick={() => runMockScenario(false)}
              className="bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 px-6 py-5 rounded-xl font-semibold transition-all text-left space-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 active:scale-[0.99]"
            >
              <span className="block text-lg">Healthy Scenario</span>
              <span className="block text-sm font-normal text-emerald-200/70">
                Mock values within ~0.5 SD of baseline → expect green
              </span>
            </button>
            <button
              onClick={() => runMockScenario(true)}
              className="bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-200 px-6 py-5 rounded-xl font-semibold transition-all text-left space-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 active:scale-[0.99]"
            >
              <span className="block text-lg">Acute Trauma Scenario</span>
              <span className="block text-sm font-normal text-red-200/70">
                Mock values shifted on pursuit latency + F0 stability → expect red
              </span>
            </button>
          </div>
        </div>
      )}

      {step === 0 && !isDemo && (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-8 space-y-6">
          <div className="flex gap-4 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl text-yellow-200 mb-6">
            <Info className="w-6 h-6 flex-shrink-0" />
            <p className="text-sm">
              This is a rapid 60-second assessment intended for immediate sideline triage. Ensure the environment is as quiet as possible and the athlete's face is well lit.
            </p>
          </div>
          
          <button 
            onClick={() => setStep(1)}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white px-8 py-4 rounded-xl font-bold text-lg shadow-lg shadow-blue-500/20 transition-all"
          >
            Start Assessment Protocol
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-8 space-y-8">
          <div className="text-center space-y-2">
            <h3 className="text-xl font-medium">Acoustic Marker Test</h3>
            <p className="text-slate-400">Please read the phrase below clearly and at your normal pace.</p>
          </div>
          
          <div className="bg-slate-900 p-6 rounded-xl border border-slate-700 text-center text-2xl font-serif tracking-wide text-slate-300 shadow-inner">
            "The quick brown fox jumps over the lazy dog."
          </div>

          <div className="relative h-32 bg-slate-900 rounded-xl overflow-hidden border border-slate-700">
            <canvas ref={canvasRef} className="w-full h-full" width={600} height={128} />
            {!isRecording && !audioBlob && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm">
                <span className="text-slate-400 font-medium">Waveform will appear here</span>
              </div>
            )}
          </div>

          <div className="flex justify-center gap-4">
            {!isRecording && !audioBlob ? (
              <div className="flex gap-4">
                <button onClick={startRecording} className="bg-red-500 hover:bg-red-600 text-white px-8 py-3 rounded-xl font-medium transition-colors flex items-center gap-2">
                  <Mic className="w-5 h-5" /> Start Recording
                </button>
                <button 
                  onClick={() => setAudioBlob(generateMockAudioBlob({ trauma: false }))} 
                  className="bg-slate-700 hover:bg-slate-600 text-white px-8 py-3 rounded-xl font-medium transition-colors"
                >
                  Skip Audio (Mock)
                </button>
              </div>
            ) : isRecording ? (
              <button onClick={stopRecording} className="bg-slate-700 hover:bg-slate-600 text-white px-8 py-3 rounded-xl font-medium transition-colors animate-pulse">
                Stop Recording
              </button>
            ) : (
              <div className="flex gap-4">
                <button onClick={() => setAudioBlob(null)} className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-6 py-3 rounded-xl font-medium transition-colors">
                  Retake
                </button>
                <button onClick={submitAudioAndContinue} className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-medium transition-colors flex items-center gap-2">
                  Continue to Ocular <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-8 space-y-6">
          <div className="text-center space-y-2">
            <h3 className="text-xl font-medium">Ocular Pursuit Test</h3>
            <p className="text-slate-400">Position your face in the center. Follow the red dot with your eyes without moving your head.</p>
          </div>
          
          <Suspense fallback={
            <div className="h-64 flex items-center justify-center" role="status" aria-label="Loading vision model">
              <div className="flex items-center gap-3 text-slate-400">
                <div className="w-5 h-5 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                <span className="text-sm">Loading vision model…</span>
              </div>
            </div>
          }>
            <SmoothPursuitTest onComplete={finishOcular} />
          </Suspense>
        </div>
      )}

      {step === 3 && (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-12 text-center space-y-6" role="status" aria-live="polite">
          <div className="animate-spin w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full mx-auto" aria-hidden="true" />
          <div>
            <h3 className="text-2xl font-bold animate-pulse">Computing Inference</h3>
            <p className="text-slate-400 mt-2">
              Extracting features and cross-referencing with {athlete.name}'s baseline distributions...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
