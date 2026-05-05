import { useCallback, useEffect, useRef, useState } from "react";
import { ASRTranscript } from "../types/asr";

export type UseDeepgramReturn = {
  isStreaming: boolean;
  transcript: string;
  lastResult: ASRTranscript | null;
  audioLevel: number;
  recordingTimeLeft: number;
  isFinalizing: boolean;
  start: () => Promise<void>;
  stop: () => void;
  finalize: () => Promise<string>;
  sendAudio: (data: ArrayBuffer | Blob) => void;
  prefetchToken: () => Promise<void>;
};

const MAX_RECORDING_SECONDS = 180;

// Lazily load the pipeline so the WASM/model download happens on first use.
let pipelinePromise: Promise<(audio: Float32Array, opts: any) => Promise<{ text: string }>> | null = null;

async function getTranscriber() {
  if (!pipelinePromise) {
    pipelinePromise = (async () => {
      const { pipeline, env } = await import("@xenova/transformers");
      env.allowLocalModels = false;
      // Use English-only tiny model (~77 MB, cached after first download)
      return pipeline("automatic-speech-recognition", "Xenova/whisper-tiny.en") as any;
    })();
  }
  return pipelinePromise;
}

async function audioBlobToFloat32(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const audioCtx = new AudioContext({ sampleRate: 16000 });
  const decoded = await audioCtx.decodeAudioData(arrayBuffer);
  await audioCtx.close();
  // Mix down to mono, already at 16 kHz due to AudioContext sampleRate
  const channel = decoded.getChannelData(0);
  return channel;
}

export const useDeepgram = (_model: string = "whisper-tiny.en"): UseDeepgramReturn => {
  const [isStreaming, setIsStreaming] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [lastResult, setLastResult] = useState<ASRTranscript | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [recordingTimeLeft, setRecordingTimeLeft] = useState(MAX_RECORDING_SECONDS);
  const [isFinalizing, setIsFinalizing] = useState(false);

  const chunksRef = useRef<Blob[]>([]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const tickerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finalizeResolveRef = useRef<((v: string) => void) | null>(null);

  const cleanupAudio = useCallback(() => {
    if (tickerRef.current) clearInterval(tickerRef.current);
    if (maxTimerRef.current) clearTimeout(maxTimerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (recorderRef.current?.state !== "inactive") recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioCtxRef.current?.close();
    streamRef.current = null;
    audioCtxRef.current = null;
    analyserRef.current = null;
  }, []);

  const stop = useCallback(() => {
    cleanupAudio();
    recorderRef.current = null;
    chunksRef.current = [];
    setIsStreaming(false);
    setAudioLevel(0);
    setIsFinalizing(false);
    setTranscript("");
    setRecordingTimeLeft(MAX_RECORDING_SECONDS);
  }, [cleanupAudio]);

  const start = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, sampleRate: 16000, echoCancellation: true, noiseSuppression: true },
    });
    streamRef.current = stream;
    chunksRef.current = [];
    setTranscript("");
    setRecordingTimeLeft(MAX_RECORDING_SECONDS);
    setIsStreaming(true);

    // Audio level monitoring
    const audioCtx = new AudioContext({ sampleRate: 16000 });
    const analyser = audioCtx.createAnalyser();
    audioCtx.createMediaStreamSource(stream).connect(analyser);
    analyser.fftSize = 256;
    audioCtxRef.current = audioCtx;
    analyserRef.current = analyser;
    const buf = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      analyser.getByteFrequencyData(buf);
      setAudioLevel(buf.reduce((a, b) => a + b, 0) / buf.length / 255);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    tickerRef.current = setInterval(() => {
      setRecordingTimeLeft((s) => {
        if (s <= 1) { stop(); return 0; }
        return s - 1;
      });
    }, 1000);
    maxTimerRef.current = setTimeout(stop, MAX_RECORDING_SECONDS * 1000);

    // Record to memory
    const recorder = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
    recorderRef.current = recorder;
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    recorder.start(100);

    // Prefetch model in background
    getTranscriber().catch(() => {});
  }, [stop]);

  const finalize = useCallback(async (): Promise<string> => {
    setIsFinalizing(true);
    cleanupAudio();

    // Collect remaining audio
    if (recorderRef.current?.state !== "inactive") {
      await new Promise<void>((res) => {
        recorderRef.current!.onstop = () => res();
        recorderRef.current!.stop();
      });
    }

    const chunks = chunksRef.current;
    chunksRef.current = [];
    recorderRef.current = null;
    setIsStreaming(false);
    setAudioLevel(0);
    setRecordingTimeLeft(MAX_RECORDING_SECONDS);

    if (chunks.length === 0) {
      setIsFinalizing(false);
      return "";
    }

    try {
      const blob = new Blob(chunks, { type: "audio/webm" });
      const float32 = await audioBlobToFloat32(blob);
      const transcriber = await getTranscriber();
      const result = await transcriber(float32, { language: "english", task: "transcribe" });
      const text = result.text?.trim() ?? "";
      setTranscript(text);
      setLastResult({ text, isFinal: true });
      setIsFinalizing(false);
      return text;
    } catch (err) {
      console.error("[useDeepgram] Transcription failed:", err);
      setIsFinalizing(false);
      return "";
    }
  }, [cleanupAudio]);

  const sendAudio = useCallback((_data: ArrayBuffer | Blob) => {
    // No-op: audio is collected via MediaRecorder internally
  }, []);

  const prefetchToken = useCallback(async () => {
    await getTranscriber().catch(() => {});
  }, []);

  useEffect(() => () => { stop(); }, [stop]);

  return {
    isStreaming,
    transcript,
    lastResult,
    audioLevel,
    recordingTimeLeft,
    isFinalizing,
    start,
    stop,
    finalize,
    sendAudio,
    prefetchToken,
  };
};

export default useDeepgram;
