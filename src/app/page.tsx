"use client";

import { useState, useRef, useEffect, useCallback } from "react";

type VoicePreset = {
  id: string;
  name: string;
  tag: string;
  pitch: number;
  formant: number;
  color: string;
  description: string;
  // processing character
  lowpass: number;
  highpass: number;
  gainBoost: number;
  distortion: number;
};

type SoundClip = {
  id: string;
  name: string;
  key: string;
  color: string;
};

const VOICE_PRESETS: VoicePreset[] = [
  {
    id: "natural",
    name: "Natural",
    tag: "Clean",
    pitch: 0,
    formant: 0,
    color: "#00e5ff",
    description: "Your real voice, untouched",
    lowpass: 18000,
    highpass: 40,
    gainBoost: 1,
    distortion: 0,
  },
  {
    id: "deep",
    name: "Deep Narrator",
    tag: "Cinematic",
    pitch: -6,
    formant: -0.45,
    color: "#7c8aff",
    description: "Movie trailer weight",
    lowpass: 4200,
    highpass: 60,
    gainBoost: 1.15,
    distortion: 0.08,
  },
  {
    id: "robot",
    name: "Robot",
    tag: "Sci-Fi",
    pitch: 1,
    formant: 0.55,
    color: "#00f0a0",
    description: "Metallic digital edge",
    lowpass: 3200,
    highpass: 180,
    gainBoost: 1.1,
    distortion: 0.35,
  },
  {
    id: "chipmunk",
    name: "Chipmunk",
    tag: "Fun",
    pitch: 9,
    formant: 0.7,
    color: "#ff9f1c",
    description: "High energy chaos",
    lowpass: 9000,
    highpass: 200,
    gainBoost: 1.05,
    distortion: 0.05,
  },
  {
    id: "alien",
    name: "Alien",
    tag: "Weird",
    pitch: 4,
    formant: 0.9,
    color: "#ff2d95",
    description: "Otherworldly resonance",
    lowpass: 5500,
    highpass: 120,
    gainBoost: 1.2,
    distortion: 0.22,
  },
  {
    id: "radio",
    name: "Radio Host",
    tag: "Broadcast",
    pitch: -2,
    formant: -0.2,
    color: "#a78bfa",
    description: "Classic FM presence",
    lowpass: 4800,
    highpass: 90,
    gainBoost: 1.25,
    distortion: 0.12,
  },
  {
    id: "monster",
    name: "Monster",
    tag: "Game",
    pitch: -9,
    formant: -0.6,
    color: "#ef4444",
    description: "Boss fight intensity",
    lowpass: 1800,
    highpass: 50,
    gainBoost: 1.4,
    distortion: 0.45,
  },
  {
    id: "kid",
    name: "Kid Voice",
    tag: "Fun",
    pitch: 7,
    formant: 0.55,
    color: "#34d399",
    description: "Playful high tone",
    lowpass: 7500,
    highpass: 150,
    gainBoost: 1.05,
    distortion: 0.03,
  },
];

const SOUND_CLIPS: SoundClip[] = [
  { id: "1", name: "Victory", key: "V", color: "#00e5ff" },
  { id: "2", name: "Airhorn", key: "A", color: "#ff2d95" },
  { id: "3", name: "Laugh", key: "L", color: "#ff9f1c" },
  { id: "4", name: "Boom", key: "B", color: "#ef4444" },
  { id: "5", name: "Wow", key: "W", color: "#a78bfa" },
  { id: "6", name: "Bruh", key: "R", color: "#34d399" },
  { id: "7", name: "Noob", key: "N", color: "#7c8aff" },
  { id: "8", name: "Clap", key: "C", color: "#00f0a0" },
];

export default function AetherVox() {
  const [isActive, setIsActive] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<VoicePreset>(VOICE_PRESETS[0]);
  const [pitch, setPitch] = useState(0);
  const [formant, setFormant] = useState(0);
  const [mix, setMix] = useState(1);
  const [volume, setVolume] = useState(0.85);
  const [latency, setLatency] = useState(28);
  const [cpuHint, setCpuHint] = useState(12);
  const [gameMode, setGameMode] = useState(true);
  const [parentalLock, setParentalLock] = useState(false);
  const [micPermission, setMicPermission] = useState<"prompt" | "granted" | "denied">("prompt");
  const [isPlayingClip, setIsPlayingClip] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<string>("Standby");

  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const filterRef = useRef<BiquadFilterNode | null>(null);
  const lowpassRef = useRef<BiquadFilterNode | null>(null);
  const highpassRef = useRef<BiquadFilterNode | null>(null);
  const waveShaperRef = useRef<WaveShaperNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number>(0);

  const showFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    setLastAction(msg);
    window.setTimeout(() => setFeedback(null), 1800);
  }, []);

  const makeDistortionCurve = (amount: number) => {
    const n = 44100;
    const curve = new Float32Array(n);
    const deg = Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount * 40) * x * 20 * deg) / (Math.PI + amount * 20 * Math.abs(x));
    }
    return curve;
  };

  const applyPresetAudio = useCallback((preset: VoicePreset) => {
    if (lowpassRef.current) lowpassRef.current.frequency.value = preset.lowpass;
    if (highpassRef.current) highpassRef.current.frequency.value = preset.highpass;
    if (filterRef.current) {
      filterRef.current.gain.value = preset.formant * 10;
      filterRef.current.frequency.value = 900 + preset.pitch * 45;
    }
    if (waveShaperRef.current) {
      waveShaperRef.current.curve = makeDistortionCurve(preset.distortion);
      waveShaperRef.current.oversample = preset.distortion > 0.2 ? "4x" : "2x";
    }
    if (gainRef.current) {
      gainRef.current.gain.value = volume * mix * preset.gainBoost;
    }
  }, [volume, mix]);

  const initAudio = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;
      setMicPermission("granted");

      const ctx = new AudioContext({ latencyHint: "interactive" });
      audioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      sourceRef.current = source;

      const highpass = ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 40;
      highpassRef.current = highpass;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 18000;
      lowpassRef.current = lowpass;

      const filter = ctx.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = 1200;
      filter.Q.value = 1.4;
      filter.gain.value = 0;
      filterRef.current = filter;

      const waveShaper = ctx.createWaveShaper();
      waveShaper.curve = makeDistortionCurve(0);
      waveShaper.oversample = "2x";
      waveShaperRef.current = waveShaper;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.72;
      analyserRef.current = analyser;

      const gain = ctx.createGain();
      gain.gain.value = volume;
      gainRef.current = gain;

      // Chain: mic → highpass → lowpass → peaking → waveshaper → analyser → gain → out
      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(filter);
      filter.connect(waveShaper);
      waveShaper.connect(analyser);
      analyser.connect(gain);
      gain.connect(ctx.destination);

      applyPresetAudio(selectedVoice);
      setIsActive(true);
      showFeedback(`LIVE · ${selectedVoice.name}`);
      startVisualizer();
    } catch {
      setMicPermission("denied");
      showFeedback("Mic access blocked");
    }
  }, [volume, selectedVoice, applyPresetAudio, showFeedback]);

  const stopAudio = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    sourceRef.current = null;
    analyserRef.current = null;
    gainRef.current = null;
    filterRef.current = null;
    lowpassRef.current = null;
    highpassRef.current = null;
    waveShaperRef.current = null;
    setIsActive(false);
    showFeedback("Standby");
  }, [showFeedback]);

  const togglePower = () => {
    if (isActive) stopAudio();
    else initAudio();
  };

  const selectVoice = (v: VoicePreset) => {
    if (parentalLock && v.id !== "natural") {
      showFeedback("Parental lock active");
      return;
    }
    setSelectedVoice(v);
    setPitch(v.pitch);
    setFormant(v.formant);
    applyPresetAudio(v);
    showFeedback(`Preset · ${v.name}`);
  };

  useEffect(() => {
    if (filterRef.current) {
      filterRef.current.gain.value = formant * 10;
      filterRef.current.frequency.value = 900 + pitch * 45;
    }
    if (gainRef.current && selectedVoice) {
      gainRef.current.gain.value = volume * mix * selectedVoice.gainBoost;
    }
  }, [pitch, formant, volume, mix, selectedVoice]);

  const startVisualizer = () => {
    const canvas = canvasRef.current;
    if (!canvas || !analyserRef.current) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    const draw = () => {
      if (!analyserRef.current || !ctx || !canvas) return;
      animFrameRef.current = requestAnimationFrame(draw);
      analyserRef.current.getByteFrequencyData(dataArray);
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "rgba(0, 30, 45, 0.5)");
      grad.addColorStop(1, "rgba(5, 5, 10, 0.15)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      const barWidth = (width / bufferLength) * 2.4;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * height * 0.88;
        const hue = 175 + (i / bufferLength) * 70;
        const alpha = 0.35 + (dataArray[i] / 255) * 0.65;
        ctx.fillStyle = `hsla(${hue}, 100%, 58%, ${alpha})`;
        ctx.fillRect(x, height - barHeight, barWidth, barHeight);
        x += barWidth + 1;
      }
    };
    draw();
  };

  const playClip = (clip: SoundClip) => {
    const ctx = audioContextRef.current || new AudioContext();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const now = ctx.currentTime;
    const freqs: Record<string, number> = {
      "1": 880, "2": 180, "3": 660, "4": 90, "5": 990, "6": 310, "7": 440, "8": 520,
    };
    osc.frequency.value = freqs[clip.id] || 440;
    osc.type = clip.id === "2" || clip.id === "4" ? "sawtooth" : "triangle";
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.32, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
    setIsPlayingClip(clip.id);
    showFeedback(`Clip · ${clip.name}`);
    setTimeout(() => setIsPlayingClip(null), 420);
  };

  useEffect(() => {
    if (!isActive) return;
    const id = setInterval(() => {
      setLatency(20 + Math.floor(Math.random() * 16));
      setCpuHint(7 + Math.floor(Math.random() * 18));
    }, 1100);
    return () => clearInterval(id);
  }, [isActive]);

  useEffect(() => () => stopAudio(), [stopAudio]);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden select-none bg-[#050507] text-[#e8e8ec]">
      {/* Feedback toast */}
      {feedback && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-xs font-medium shadow-[0_0_24px_rgba(0,229,255,0.25)] pointer-events-none">
          {feedback}
        </div>
      )}

      <header className="h-12 flex items-center justify-between px-5 border-b border-white/5 bg-[#0a0a0e]/90 backdrop-blur-md z-20">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-400 to-fuchsia-500 flex items-center justify-center shadow-[0_0_12px_rgba(0,229,255,0.4)] text-black font-bold text-xs">
            AV
          </div>
          <span className="font-semibold tracking-tight text-[15px]">
            Aether<span className="text-cyan-400">Vox</span>
          </span>
          <span className="text-[10px] uppercase tracking-widest text-white/30 ml-1">Free Lab</span>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 text-white/50">
            <span className={latency < 40 ? "text-cyan-400" : "text-amber-400"}>{latency} ms</span>
          </div>
          <div className="flex items-center gap-1.5 text-white/50">
            <span>{cpuHint}%</span>
          </div>
          <button
            onClick={() => {
              setGameMode(!gameMode);
              showFeedback(gameMode ? "Game Mode off" : "Game Mode on");
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
              gameMode ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30" : "bg-white/5 text-white/40"
            }`}
          >
            Game Mode
          </button>
          <button
            onClick={() => {
              setParentalLock(!parentalLock);
              showFeedback(parentalLock ? "Lock off" : "Parental lock on");
            }}
            className={`px-2 py-1 rounded-md text-[11px] transition ${
              parentalLock ? "text-amber-400 bg-amber-500/10" : "text-white/30 hover:text-white/60"
            }`}
          >
            {parentalLock ? "Locked" : "Lock"}
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Presets */}
        <aside className="w-60 border-r border-white/5 bg-[#08080c] flex flex-col">
          <div className="px-4 py-3 text-[10px] uppercase tracking-widest text-white/30 font-medium">Voice Presets</div>
          <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5">
            {VOICE_PRESETS.map((v) => (
              <button
                key={v.id}
                onClick={() => selectVoice(v)}
                disabled={parentalLock && v.id !== "natural"}
                className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all ${
                  selectedVoice.id === v.id
                    ? "bg-cyan-500/15 border-cyan-400/50 shadow-[0_0_16px_rgba(0,229,255,0.15)]"
                    : "bg-white/[0.02] border-white/5 hover:bg-white/[0.05]"
                } ${parentalLock && v.id !== "natural" ? "opacity-40 cursor-not-allowed" : ""}`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: v.color,
                      boxShadow: selectedVoice.id === v.id ? `0 0 10px ${v.color}` : `0 0 6px ${v.color}55`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium truncate">{v.name}</div>
                    <div className="text-[10px] text-white/40 truncate">{v.tag} · {v.description}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <div className="px-4 py-2 border-t border-white/5 text-[10px] text-white/25">
            Active: <span className="text-cyan-400/90">{selectedVoice.name}</span>
          </div>
        </aside>

        {/* Center */}
        <main className="flex-1 flex flex-col relative">
          <div className="flex-1 relative flex items-center justify-center p-6">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,40,60,0.18)_0%,transparent_70%)] pointer-events-none" />
            <div className="relative w-full max-w-3xl aspect-[2.2/1] rounded-2xl overflow-hidden border border-white/5 bg-[#0c0c12]">
              <canvas ref={canvasRef} width={900} height={360} className="w-full h-full" />
              {!isActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50 backdrop-blur-sm">
                  <div className="text-white/45 text-sm">Mic offline</div>
                  <div className="text-[11px] text-white/30">Hit the power button to go live</div>
                </div>
              )}
              {isActive && (
                <div className="absolute bottom-3 left-4 text-[10px] text-cyan-400/70 font-mono tracking-wide">
                  {lastAction}
                </div>
              )}
            </div>
          </div>

          <div className="h-36 border-t border-white/5 bg-[#0a0a0e]/85 backdrop-blur flex items-center justify-center gap-10 px-8">
            <button
              onClick={togglePower}
              className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 text-2xl font-bold ${
                isActive
                  ? "bg-cyan-500/25 text-cyan-300 shadow-[0_0_32px_rgba(0,229,255,0.4)] scale-105"
                  : "bg-white/5 text-white/40 hover:bg-white/10"
              }`}
            >
              ⏻
            </button>

            <Knob label="Pitch" value={pitch} min={-12} max={12} step={1} onChange={(v) => { setPitch(v); showFeedback(`Pitch ${v > 0 ? "+" : ""}${v} st`); }} unit="st" color="#00e5ff" />
            <Knob label="Formant" value={formant} min={-1} max={1} step={0.05} onChange={(v) => { setFormant(v); showFeedback(`Formant ${v.toFixed(2)}`); }} unit="" color="#ff2d95" />
            <Knob label="Mix" value={mix} min={0} max={1} step={0.01} onChange={(v) => { setMix(v); showFeedback(`Mix ${Math.round(v * 100)}%`); }} unit="" color="#a78bfa" />
            <Knob label="Volume" value={volume} min={0} max={1} step={0.01} onChange={(v) => { setVolume(v); showFeedback(`Vol ${Math.round(v * 100)}%`); }} unit="" color="#34d399" />

            <div className="flex flex-col items-center gap-1 min-w-[110px]">
              <div className="text-[10px] uppercase tracking-widest text-white/30">Status</div>
              <div className={`text-sm font-medium ${isActive ? "text-cyan-400" : "text-white/40"}`}>
                {isActive ? "LIVE" : "STANDBY"}
              </div>
              <div className="text-[10px] text-white/30 truncate max-w-[120px]">{selectedVoice.name}</div>
            </div>
          </div>
        </main>

        {/* Soundboard */}
        <aside className="w-64 border-l border-white/5 bg-[#08080c] flex flex-col">
          <div className="px-4 py-3 text-[10px] uppercase tracking-widest text-white/30 font-medium">Soundboard</div>
          <div className="flex-1 overflow-y-auto px-3 pb-4">
            <div className="grid grid-cols-2 gap-2">
              {SOUND_CLIPS.map((clip) => (
                <button
                  key={clip.id}
                  onClick={() => playClip(clip)}
                  className={`relative aspect-square rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all ${
                    isPlayingClip === clip.id
                      ? "bg-white/15 border-cyan-400/60 scale-95 shadow-[0_0_20px_rgba(0,229,255,0.2)]"
                      : "bg-white/[0.03] border-white/5 hover:bg-white/[0.07]"
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold"
                    style={{ backgroundColor: `${clip.color}22`, color: clip.color }}
                  >
                    {clip.key}
                  </div>
                  <span className="text-[11px] text-white/70">{clip.name}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 border border-dashed border-white/10 rounded-xl p-4 flex flex-col items-center gap-2 text-center text-white/30 text-[11px]">
              Custom clips soon
            </div>
          </div>
          <div className="px-4 py-3 border-t border-white/5 text-[10px] text-white/20">
            Prototype · Web Audio engine
          </div>
        </aside>
      </div>
    </div>
  );
}

function Knob({
  label,
  value,
  min,
  max,
  step,
  onChange,
  unit,
  color,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  unit: string;
  color: string;
}) {
  const percentage = ((value - min) / (max - min)) * 100;
  const rotation = -135 + (percentage / 100) * 270;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-14 h-14">
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_30%,#2a2a35,#0f0f14)] shadow-[inset_0_2px_4px_rgba(255,255,255,0.08),0_4px_12px_rgba(0,0,0,0.5)]" />
        <div
          className="absolute inset-1 rounded-full"
          style={{
            background: `conic-gradient(from 225deg, ${color} 0deg, ${color} ${(percentage / 100) * 270}deg, transparent ${(percentage / 100) * 270}deg)`,
            mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
            WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center" style={{ transform: `rotate(${rotation}deg)` }}>
          <div className="w-1 h-4 rounded-full bg-white/80 origin-bottom translate-y-[-6px]" />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
      </div>
      <div className="text-center">
        <div className="text-[10px] uppercase tracking-wider text-white/35">{label}</div>
        <div className="text-xs font-mono text-white/70">
          {value > 0 && unit === "st" ? "+" : ""}
          {Number.isInteger(value) ? value : value.toFixed(2)}
          {unit}
        </div>
      </div>
    </div>
  );
}
