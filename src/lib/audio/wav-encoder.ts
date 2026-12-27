/**
 * Encodes a mono/multi-channel AudioBuffer into a 16-bit PCM WAV Blob (16 kHz mono).
 */
export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = 1;
  const sampleRate = buffer.sampleRate;
  const channelData = buffer.getChannelData(0);
  const bytesPerSample = 2;
  const dataByteLength = channelData.length * bytesPerSample;
  const arrayBuffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(arrayBuffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, "data");
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < channelData.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, channelData[i]));
    view.setInt16(
      offset,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true
    );
    offset += 2;
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

function writeAscii(view: DataView, offset: number, value: string): void {
  for (let i = 0; i < value.length; i += 1) {
    view.setUint8(offset + i, value.charCodeAt(i));
  }
}

/**
 * Converts a browser MediaRecorder Blob (e.g. audio/webm;codecs=opus or audio/mp4)
 * into a compact 16 kHz mono WAV Blob for universal Saaras v4 compatibility.
 * Falls back to a MIME-normalized copy of the original Blob if Web Audio is unavailable.
 */
export async function convertRecordedBlobToWav(
  inputBlob: Blob
): Promise<{ blob: Blob; filename: string }> {
  const cleanMime = inputBlob.type.split(";")[0]?.trim().toLowerCase() || "audio/webm";
  const fallbackExt = cleanMime.includes("mp4")
    ? "m4a"
    : cleanMime.includes("ogg")
      ? "ogg"
      : cleanMime.includes("wav")
        ? "wav"
        : "webm";

  if (
    typeof window === "undefined" ||
    typeof AudioContext === "undefined" ||
    typeof OfflineAudioContext === "undefined"
  ) {
    return {
      blob: new Blob([inputBlob], { type: cleanMime }),
      filename: `memory.${fallbackExt}`,
    };
  }

  const audioCtx = new AudioContext();
  try {
    const arrayBuffer = await inputBlob.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);
    const targetSampleRate = 16_000;
    const targetFrameCount = Math.max(
      1,
      Math.ceil(decoded.duration * targetSampleRate)
    );

    const offline = new OfflineAudioContext(1, targetFrameCount, targetSampleRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);

    const rendered = await offline.startRendering();
    return {
      blob: encodeAudioBufferToWav(rendered),
      filename: "memory.wav",
    };
  } catch {
    return {
      blob: new Blob([inputBlob], { type: cleanMime }),
      filename: `memory.${fallbackExt}`,
    };
  } finally {
    await audioCtx.close().catch(() => {});
  }
}
