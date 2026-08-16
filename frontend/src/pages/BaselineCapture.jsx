import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Camera, Mic, ChevronRight, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { generateMockAudioBlob, blobToWavFile } from '../utils/mockAudio';

const SmoothPursuitTest = lazy(() => import('../components/SmoothPursuitTest'));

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
      ctx.strokeStyle = '#3b82f6';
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
        <div className="h-8 w-64 bg-slate-700/60 animate-pulse rounded-lg" />
        <div className="h-4 w-56 bg-slate-700/40 animate-pulse rounded-lg" />
        <div className="h-72 bg-slate-800/50 border border-slate-700 rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-6">
        <div>
          <h2 className="text-2xl font-bold">{athlete.name}</h2>
          <p className="text-slate-400">Baseline Capture • Trial {Math.min(trial, MAX_TRIALS)} of {MAX_TRIALS}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${step === 1 ? 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]' : 'bg-slate-700'}`} />
          <div className="w-8 h-px bg-slate-700" />
          <div className={`w-3 h-3 rounded-full ${step === 2 ? 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]' : 'bg-slate-700'}`} />
        </div>
      </div>

      {step === 0 && (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-8 space-y-6 text-center">
          <div className="flex justify-center gap-6 text-blue-400">
            <Mic className="w-12 h-12" />
            <Camera className="w-12 h-12" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-bold text-slate-200">Device Permissions Required</h3>
            <p className="text-slate-400 max-w-lg mx-auto">
              This baseline capture requires access to your microphone and camera to record vocal markers and track eye movement. 
            </p>
            <div className="bg-slate-900/50 p-4 rounded-xl text-sm text-slate-300 mt-4 border border-slate-800">
              🔒 <strong>Privacy Note:</strong> Video never leaves your device. Only extracted pupil coordinates are sent to our servers for analysis. Audio is processed for acoustic features only.
            </div>
          </div>
          <button 
            onClick={() => setStep(1)}
            className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98]"
          >
            I Understand, Continue
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-6">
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
                  <button onClick={submitAudio} className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-medium transition-colors flex items-center gap-2">
                    Submit & Next <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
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
              <SmoothPursuitTest onComplete={submitOcular} />
            </Suspense>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-12 text-center space-y-6">
          <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10 text-emerald-500" />
          </div>
          <div>
            <h3 className="text-2xl font-bold">Baseline Complete</h3>
            <p className="text-slate-400 mt-2">
              Successfully recorded {MAX_TRIALS} trials for {athlete.name}.<br/>
              Statistical baseline metrics are now established.
            </p>
          </div>
          <div className="pt-4">
            <button onClick={() => navigate('/roster')} className="bg-slate-700 hover:bg-slate-600 text-white px-8 py-3 rounded-xl font-medium transition-colors">
              Return to Roster
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
