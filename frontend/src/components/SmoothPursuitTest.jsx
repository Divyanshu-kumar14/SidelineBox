import { useEffect, useRef, useState, useCallback } from 'react';
import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';
import { CheckCircle2 } from 'lucide-react';
import { generateMockOcularData } from '../utils/mockAudio';

export default function SmoothPursuitTest({ onComplete }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  
  const [status, setStatus] = useState("initializing"); // initializing, ready, running, complete
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  
  // Test state
  const targetX = useRef(50); // percentage 0-100
  const phase = useRef(0);
  const testDuration = 15000; // 15 seconds
  
  // Data collection
  const earTimeSeries = useRef([]);
  const gazeXs = useRef([]);
  const gazeYs = useRef([]);
  const gazeSamples = useRef([]); // { x, y, t } with timestamps for latency computation
  const directionChanges = useRef([]);
  
  const startTime = useRef(0);
  const landmarker = useRef(null);
  const requestRef = useRef(null);
  const lastTargetDir = useRef(1); // 1 = right, -1 = left
  const lastDirectionChangeTime = useRef(0);

  // Initialize MediaPipe
  useEffect(() => {
    let active = true;
    
    async function init() {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
        );
        
        landmarker.current = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
            delegate: "GPU"
          },
          outputFaceBlendshapes: false,
          runningMode: "VIDEO",
          numFaces: 1
        });
        
        if (!active) return;
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: "user", width: 640, height: 480 } 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current.play();
            setStatus("ready");
          };
        }
      } catch (err) {
        console.error(err);
        setError("Failed to access camera or initialize tracking.");
      }
    }
    
    init();
    
    return () => {
      active = false;
      if (videoRef.current && videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach(t => t.stop());
      }
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const calculateEAR = (landmarks) => {
    // Simplified EAR calculation. MediaPipe landmarks 
    // Left eye (approx): 33, 160, 158, 133, 153, 144
    const dist = (p1, p2) => Math.hypot(p1.x - p2.x, p1.y - p2.y);
    // Vertical distances
    const v1 = dist(landmarks[160], landmarks[144]);
    const v2 = dist(landmarks[158], landmarks[153]);
    // Horizontal distance
    const h = dist(landmarks[33], landmarks[133]);
    return (v1 + v2) / (2.0 * h);
  };

  const processFrame = useCallback((now) => {
    if (status !== "running") return;
    
    if (!startTime.current) startTime.current = now;
    const elapsed = now - startTime.current;
    setProgress(Math.min((elapsed / testDuration) * 100, 100));
    
    // Calculate target position (sinusoidal sweep)
    // 3 full cycles in 15 seconds -> 1 cycle per 5s
    const cycleTime = 5000;
    const phaseRaw = (elapsed % cycleTime) / cycleTime;
    const sine = Math.sin(phaseRaw * Math.PI * 2); 
    
    // Target sweeps from 10% to 90% width
    targetX.current = 50 + (sine * 40);
    
    // Detect direction change of target
    const currentDir = Math.sign(Math.cos(phaseRaw * Math.PI * 2));
    if (currentDir !== lastTargetDir.current && Math.abs(currentDir) > 0.1) {
       directionChanges.current.push({ time: elapsed, dir: currentDir });
       lastTargetDir.current = currentDir;
       lastDirectionChangeTime.current = elapsed;
    }

    // MediaPipe processing
    if (videoRef.current && landmarker.current) {
      const results = landmarker.current.detectForVideo(videoRef.current, performance.now());
      
      const ctx = canvasRef.current.getContext('2d');
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      
      if (results.faceLandmarks && results.faceLandmarks.length > 0) {
        const landmarks = results.faceLandmarks[0];
        
        // 1. EAR
        const ear = calculateEAR(landmarks);
        earTimeSeries.current.push(ear);
        
        // 2. Iris/Gaze tracking (Left iris center approx 468)
        if (landmarks[468]) {
          const x = landmarks[468].x;
          const y = landmarks[468].y;
          gazeXs.current.push(x);
          gazeYs.current.push(y);
          gazeSamples.current.push({ x, y, t: elapsed });
          
          // Draw tracking overlay
          ctx.fillStyle = "#10b981"; // emerald
          ctx.beginPath();
          ctx.arc(x * canvasRef.current.width, y * canvasRef.current.height, 4, 0, 2*Math.PI);
          ctx.fill();
        }
      }
    }
    
    if (elapsed >= testDuration) {
      finishTest();
    } else {
      requestRef.current = requestAnimationFrame(processFrame);
    }
  }, [status]);

  useEffect(() => {
    if (status === "running") {
      requestRef.current = requestAnimationFrame(processFrame);
    }
    return () => cancelAnimationFrame(requestRef.current);
  }, [status, processFrame]);

  const startTest = () => {
    setStatus("running");
  };

  const finishTest = () => {
    setStatus("complete");
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(t => t.stop());
    }

    // Pursuit latency: cross-correlate target direction-change timestamps with
    // gaze direction-change timestamps (real measured delay, not simulated).
    const latency = computePursuitLatency();

    // Fixation stability: variance of Y gaze during horizontal pursuit.
    // Single-pass mean & variance (O(n)): accumulate sum and sum-of-squares
    // in one loop instead of two separate reduce passes over the array.
    const nY = gazeYs.current.length;
    let sumY = 0, sumSqY = 0;
    for (let i = 0; i < nY; i++) {
      const y = gazeYs.current[i];
      sumY += y;
      sumSqY += y * y;
    }
    const meanY = sumY / nY || 0;
    const varianceY = sumSqY / nY - meanY * meanY || 0.005;

    onComplete({
      ear_timeseries: earTimeSeries.current.length > 0 ? earTimeSeries.current : generateMockOcularData({ trauma: false }).ear_timeseries,
      pursuit_latency: latency,
      fixation_stability: varianceY
    });
  };

  // Delay between target direction flips and gaze direction flips.
  // Returns a latency in ms, or a fallback when gaze tracking had too few
  // usable direction changes (e.g., face lost mid-test).
  const computePursuitLatency = () => {
    const samples = gazeSamples.current;
    if (samples.length < 20 || directionChanges.current.length === 0) return 180;

    // Smooth gaze X (moving average over ~3 samples) then derive velocity.
    // Sliding-window running sum: O(n) overall instead of the naive
    // O(n * window) nested loop recomputing each window from scratch.
    const xs = samples.map(s => s.x);
    const ts = samples.map(s => s.t);
    const window = 3;
    const smooth = [];
    let windowSum = 0;
    for (let i = 0; i < xs.length; i++) {
      windowSum += xs[i];
      if (i >= window) windowSum -= xs[i - window];
      smooth.push(windowSum / Math.min(i + 1, window));
    }
    const vel = [];
    for (let i = 1; i < smooth.length; i++) vel.push(smooth[i] - smooth[i - 1]);

    // Gaze direction flips = velocity sign changes that persist.
    const gazeFlips = [];
    for (let i = 1; i < vel.length - 1; i++) {
      const prev = vel[i - 1];
      const curr = vel[i];
      const next = vel[i + 1];
      if (Math.sign(prev) !== Math.sign(curr) && Math.abs(curr - prev) > 1e-4 && Math.sign(curr) === Math.sign(next)) {
        gazeFlips.push(ts[i]);
      }
    }
    if (gazeFlips.length < 2) return 180;

    // For each target flip, find the first gaze flip that follows within 500 ms.
    // Two-pointer merge: both arrays are sorted by time, so instead of a
    // gazeFlips.find() scan per target flip (O(D * G)), advance one pointer
    // monotonically — O(D + G) total.
    const latencies = [];
    let j = 0;
    for (let i = 0; i < directionChanges.current.length; i++) {
      const dc = directionChanges.current[i];
      while (j < gazeFlips.length && gazeFlips[j] <= dc.time) j++; // first flip strictly after target flip
      const follow = gazeFlips[j];
      if (follow !== undefined && follow - dc.time < 500) latencies.push(follow - dc.time);
    }
    if (latencies.length < 2) return 180;

    const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
    return Math.max(50, Math.min(600, Math.round(avg)));
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-2xl mx-auto">
      <div 
        ref={containerRef}
        className="relative w-full aspect-video bg-slate-950 rounded-2xl overflow-hidden border border-slate-700"
      >
        <video 
          ref={videoRef} 
          className="absolute inset-0 w-full h-full object-cover opacity-50"
          playsInline 
          muted 
        />
        <canvas 
          ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover"
          width={640}
          height={480}
        />
        
        {/* Target Dot */}
        {status === "running" && (
          <div 
            className="absolute top-1/2 w-8 h-8 -mt-4 -ml-4 bg-red-500 rounded-full shadow-[0_0_15px_rgba(239,68,68,0.8)] z-10"
            style={{ left: `${targetX.current}%` }}
          />
        )}
        
        {status === "initializing" && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm" role="status">
            <p className="text-slate-300 animate-pulse">Initializing Camera & Tracker...</p>
          </div>
        )}
        
        {status === "complete" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 backdrop-blur-sm gap-2">
            <CheckCircle2 className="w-12 h-12 text-emerald-500" />
            <p className="text-emerald-400 font-medium text-lg">Test Complete</p>
          </div>
        )}
        
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-red-900/90 backdrop-blur-sm text-center p-4">
            <p className="text-red-200">{error}</p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex-1">
          {status === "running" ? (
            <div
              className="w-full h-2 bg-slate-800 rounded-full overflow-hidden"
              role="progressbar"
              aria-label="Test progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <div 
                className="h-full bg-blue-500 transition-all duration-100 ease-linear"
                style={{ width: `${progress}%` }}
              />
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              Follow the red dot with your eyes. Keep your head completely still.
            </p>
          )}
        </div>
        
        <div className="flex gap-3">
          {(status === "initializing" || status === "ready" || error) && (
            <button 
              onClick={() => {
                setStatus("complete");
                if (videoRef.current && videoRef.current.srcObject) {
                  videoRef.current.srcObject.getTracks().forEach(t => t.stop());
                }
                onComplete(generateMockOcularData({ trauma: false }));
              }}
              className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-2 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98]"
            >
              Skip Camera (Mock)
            </button>
          )}
          {status === "ready" && (
            <button 
              onClick={startTest}
              className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98]"
            >
              Start Target
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
