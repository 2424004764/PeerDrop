import type { DataConnection } from 'peerjs';
import { BUFFER_HIGH, CHUNK_SIZE } from './protocol';
import { sleep } from './util';

/**
 * Streams a File over a WebRTC data channel in 64 KB chunks with
 * bufferedAmount backpressure. `onProgress` is throttled to ~5 Hz.
 */
export async function streamFile(opts: {
  conn: DataConnection;
  file: File;
  signal: AbortSignal;
  onProgress: (transferred: number, speed: number) => void;
}): Promise<void> {
  const { conn, file, signal } = opts;
  const dc: RTCDataChannel | undefined = (conn as unknown as {
    dataChannel?: RTCDataChannel;
  }).dataChannel;

  const total = file.size;
  let sent = 0;
  let speed = 0;
  let winT = performance.now();
  let winB = 0;
  let lastEmit = 0;

  const emit = (now: number, force = false) => {
    if (!force && now - lastEmit < 200) return;
    const dt = (now - winT) / 1000;
    if (dt >= 0.3) {
      const inst = (sent - winB) / dt;
      speed = speed === 0 ? inst : speed * 0.6 + inst * 0.4;
      winT = now;
      winB = sent;
    }
    lastEmit = now;
    opts.onProgress(sent, sent >= total ? 0 : speed);
  };

  while (sent < total) {
    if (signal.aborted) throw new DOMException('aborted', 'AbortError');
    if (dc) {
      if (dc.readyState !== 'open') throw new Error('data channel closed');
      if (dc.bufferedAmount > BUFFER_HIGH) {
        await sleep(20);
        continue;
      }
    }
    const buf = await file.slice(sent, sent + CHUNK_SIZE).arrayBuffer();
    if (signal.aborted) throw new DOMException('aborted', 'AbortError');
    conn.send(buf);
    sent += buf.byteLength;
    emit(performance.now());
  }
  emit(performance.now(), true);
}
