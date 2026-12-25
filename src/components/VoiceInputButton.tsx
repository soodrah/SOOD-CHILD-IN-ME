import { Loader2, Mic, Square, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface VoiceInputButtonProps {
  /** Receives transcribed text (append to existing field value). */
  onTranscript: (text: string) => void;
  /** Optional toast/status callback. */
  onNotify?: (msg: string) => void;
  /** Button label when idle (defaults to compact icon-only). */
  label?: string;
  /** Accessible title/aria-label. */
  ariaLabel?: string;
  /** Optional extra classes for idle button styling. */
  className?: string;
  /** Disable while parent form is submitting. */
  disabled?: boolean;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export function VoiceInputButton({
  onTranscript,
  onNotify,
  label,
  ariaLabel = 'Narrate with microphone',
  className = '',
  disabled = false,
}: VoiceInputButtonProps) {
  const [state, setState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);

  const cleanupMedia = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore teardown errors
        }
      }
      cleanupMedia();
    };
  }, []);

  const transcribeBlob = async (blob: Blob, mimeType: string) => {
    if (blob.size === 0) {
      onNotify?.('No audio was captured. Please try speaking again.');
      setState('idle');
      return;
    }
    setState('transcribing');
    try {
      const cleanType = (mimeType || blob.type || 'audio/webm').split(';')[0].trim();
      const resp = await fetch('/api/studio/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': cleanType || 'audio/webm' },
        body: blob,
      });
      const data = (await resp.json().catch(() => ({}))) as {
        transcript?: string;
        error?: string;
      };
      if (!resp.ok || !data.transcript) {
        throw new Error(data.error || 'Could not transcribe recording.');
      }
      onTranscript(data.transcript);
      onNotify?.('Voice narration transcribed!');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Transcription failed. Please try again.',
      );
    } finally {
      setState('idle');
      setElapsedSec(0);
    }
  };

  const handleStart = async () => {
    if (disabled || state !== 'idle') return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify?.(
        'Microphone recording is not supported in this browser. Try Chrome, Safari, or Edge—or upload a voice memo.',
      );
      return;
    }
    cancelledRef.current = false;
    chunksRef.current = [];
    setElapsedSec(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64_000 })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const chosenMime = recorder.mimeType || mimeType || 'audio/webm';
        const finalChunks = chunksRef.current;
        chunksRef.current = [];
        cleanupMedia();
        if (cancelledRef.current) {
          setState('idle');
          setElapsedSec(0);
          return;
        }
        const blob = new Blob(finalChunks, { type: chosenMime });
        void transcribeBlob(blob, chosenMime);
      };

      recorderRef.current = recorder;
      recorder.start(1000);
      setState('recording');
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      cleanupMedia();
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow mic permission in your browser bar and try again.'
          : 'Could not start microphone. Check that a mic is connected.';
      onNotify?.(msg);
      setState('idle');
    }
  };

  const handleStopAndTranscribe = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      cancelledRef.current = false;
      recorderRef.current.stop();
    }
  };

  const handleCancel = () => {
    cancelledRef.current = true;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      cleanupMedia();
      setState('idle');
      setElapsedSec(0);
    }
  };

  if (state === 'recording') {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FDF2F2] border border-[#F2B8B5] text-[#B42318] text-xs font-medium shrink-0">
        <span className="w-2 h-2 rounded-full bg-[#B42318] animate-pulse" />
        <span className="font-mono tabular-nums">{formatTimer(elapsedSec)}</span>
        <button
          type="button"
          onClick={handleStopAndTranscribe}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#B42318] text-white hover:bg-[#912018] transition-colors whitespace-nowrap"
          aria-label="Stop recording and transcribe"
        >
          <Square className="w-2.5 h-2.5 fill-current" />
          Done
        </button>
        <button
          type="button"
          onClick={handleCancel}
          className="p-0.5 rounded hover:bg-[#F9DADA] text-[#B42318]"
          aria-label="Cancel recording"
          title="Cancel"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  if (state === 'transcribing') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EAF1EF] border border-[#C6DBD5] text-[#1F4E46] text-xs font-medium whitespace-nowrap shrink-0">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        Transcribing...
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleStart()}
      disabled={disabled}
      title={ariaLabel}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-[#1F4E46] hover:border-[#1F4E46] hover:bg-[#EAF1EF] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 ${
        label ? 'px-3 py-2 text-xs font-medium' : 'p-2.5'
      } ${className}`}
    >
      <Mic className="w-4 h-4" />
      {label && <span>{label}</span>}
    </button>
  );
}
