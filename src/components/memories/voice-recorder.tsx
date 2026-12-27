"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Loader2, Mic, RotateCcw, Square, Upload } from "lucide-react";
import { MAX_AUDIO_DURATION_SECONDS } from "@/lib/validations/memory";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface VoiceRecorderProps {
  relationshipId: string;
  languageCode: string;
  mode: "transcribe" | "codemix";
  onTranscribed: (result: {
    transcript: string;
    languageCode: string;
  }) => void;
}

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/ogg",
];

function pickSupportedMimeType(): string | null {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return null;
  }
  if (typeof MediaRecorder.isTypeSupported !== "function") {
    return "audio/webm";
  }
  for (const candidate of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }
  return null;
}

function subscribeNoop() {
  return () => {};
}

function getClientAudioCapability(): string | null {
  if (
    typeof window === "undefined" ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    return null;
  }
  return pickSupportedMimeType();
}

export function VoiceRecorder({
  relationshipId,
  languageCode,
  mode,
  onTranscribed,
}: VoiceRecorderProps) {
  const clientCapability = useSyncExternalStore(
    subscribeNoop,
    getClientAudioCapability,
    () => "__ssr__"
  );
  const isCheckingSupport = clientCapability === "__ssr__";
  const supportedMime = isCheckingSupport ? null : clientCapability;
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);
  const audioUrlRef = useRef<string | null>(null);

  const stopMediaTracks = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const revokeCurrentUrl = useCallback(() => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
      stopMediaTracks();
      revokeCurrentUrl();
    };
  }, [revokeCurrentUrl, stopMediaTracks]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    }
    setIsRecording(false);
    stopMediaTracks();
  }, [stopMediaTracks]);

  async function startRecording() {
    setError(null);
    revokeCurrentUrl();
    setAudioUrl(null);
    setAudioBlob(null);
    setElapsedSeconds(0);
    elapsedRef.current = 0;

    if (!navigator.mediaDevices?.getUserMedia || !supportedMime) {
      setError(
        "Microphone recording is unavailable in this browser. Use the typed memory box below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream, { mimeType: supportedMime });
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const recorded = new Blob(chunksRef.current, { type: supportedMime });
        chunksRef.current = [];
        stopMediaTracks();

        if (recorded.size === 0) {
          setError("No audio captured. Please try again or type your memory.");
          return;
        }

        const nextUrl = URL.createObjectURL(recorded);
        audioUrlRef.current = nextUrl;
        setAudioBlob(recorded);
        setAudioUrl(nextUrl);
      };

      recorder.start(250);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSeconds(elapsedRef.current);
        if (elapsedRef.current >= MAX_AUDIO_DURATION_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch (err) {
      stopMediaTracks();
      setIsRecording(false);
      setError(
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access or type your memory below."
          : "Could not access microphone. You can still type your memory below."
      );
    }
  }

  function handleReset() {
    setError(null);
    revokeCurrentUrl();
    setAudioUrl(null);
    setAudioBlob(null);
    setElapsedSeconds(0);
    elapsedRef.current = 0;
  }

  async function handleTranscribe() {
    if (!audioBlob) return;
    setError(null);
    setTranscribing(true);

    try {
      const formData = new FormData();
      const ext = audioBlob.type.includes("mp4")
        ? "m4a"
        : audioBlob.type.includes("ogg")
          ? "ogg"
          : "webm";
      formData.append("audio", audioBlob, `memory.${ext}`);
      formData.append(
        "duration_seconds",
        String(Math.max(1, elapsedSeconds || 1))
      );
      formData.append("language_code", languageCode);
      formData.append("mode", mode);
      if (relationshipId) {
        formData.append("relationship_id", relationshipId);
      }

      const response = await fetch("/api/ai/transcribe", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json();
      if (!response.ok) {
        setError(
          payload.error ??
            "Transcription failed. You can retry or type your memory below."
        );
        return;
      }

      if (!payload.transcript?.trim()) {
        setError(
          "Saaras did not detect clear speech in this clip. Try speaking closer to the mic or type below."
        );
        return;
      }

      onTranscribed({
        transcript: payload.transcript,
        languageCode: payload.language_code ?? languageCode,
      });
    } catch {
      setError(
        "Network error during transcription. Please retry or type your memory below."
      );
    } finally {
      setTranscribing(false);
    }
  }

  if (isCheckingSupport) {
    return (
      <div className="rounded-lg border p-4 text-sm text-muted-foreground">
        Checking microphone support...
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-amber-50/40 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">
            Voice memory (max {MAX_AUDIO_DURATION_SECONDS}s)
          </p>
          <p className="text-xs text-muted-foreground">
            Audio is transcribed with Saaras v4 and discarded immediately—never
            saved without your consent.
          </p>
        </div>
        <span className="font-mono text-xs rounded-md bg-background border px-2 py-1">
          {String(elapsedSeconds).padStart(2, "0")}s /{" "}
          {MAX_AUDIO_DURATION_SECONDS}s
        </span>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!supportedMime ? (
        <p className="text-xs text-muted-foreground">
          Browser microphone recording is not supported here. Please type your
          memory directly below.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {!isRecording && !audioBlob && (
            <Button type="button" onClick={startRecording}>
              <Mic className="mr-1.5 h-4 w-4" />
              Start recording
            </Button>
          )}

          {isRecording && (
            <Button
              type="button"
              variant="destructive"
              onClick={stopRecording}
            >
              <Square className="mr-1.5 h-4 w-4" />
              Stop recording
            </Button>
          )}

          {audioBlob && !isRecording && (
            <>
              <Button
                type="button"
                onClick={handleTranscribe}
                disabled={transcribing}
              >
                {transcribing ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-1.5 h-4 w-4" />
                )}
                {transcribing ? "Transcribing..." : "Transcribe with Saaras"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                disabled={transcribing}
              >
                <RotateCcw className="mr-1.5 h-4 w-4" />
                Re-record
              </Button>
            </>
          )}
        </div>
      )}

      {audioUrl && (
        <audio
          controls
          src={audioUrl}
          className="w-full h-10"
          aria-label="Recorded memory playback"
        />
      )}
    </div>
  );
}
