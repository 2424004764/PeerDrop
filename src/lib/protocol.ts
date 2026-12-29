/**
 * Wire protocol between two peers.
 *
 * Control messages are plain objects; file chunks are raw ArrayBuffers sent
 * back-to-back. Because each connection streams exactly one file at a time
 * (a sequential pump per connection), the receiver knows that every binary
 * message after a `ready` handshake belongs to the transfer it accepted.
 */

/** 64 KB: small enough for every browser's SCTP message limit. */
export const CHUNK_SIZE = 64 * 1024;
/** Stop reading from disk while this much is queued in the data channel. */
export const BUFFER_HIGH = 4 * 1024 * 1024;
/** Resume sending once the queue drains below this. */
export const BUFFER_LOW = 1 * 1024 * 1024;

export type ControlMsg =
  | { t: 'hello'; device: string }
  | { t: 'meta'; id: string; name: string; size: number; mime: string }
  | { t: 'ready'; id: string }
  | { t: 'decline'; id: string }
  | { t: 'abort'; id: string }
  | { t: 'end'; id: string }
  | { t: 'text'; id: string; text: string };

/** Hard cap for a single text message. */
export const MAX_TEXT_LEN = 50_000;

export interface TextItem {
  id: string;
  connId: string;
  device: string;
  text: string;
  dir: 'in' | 'out';
  time: number;
}

export type TransferStatus =
  | 'pending'
  | 'await'
  | 'active'
  | 'done'
  | 'declined'
  | 'aborted'
  | 'failed';

export interface TransferItem {
  id: string;
  connId: string;
  device: string;
  name: string;
  size: number;
  mime: string;
  dir: 'in' | 'out';
  status: TransferStatus;
  transferred: number;
  speed: number;
  /** Wall-clock time the transfer was queued / offered, epoch ms. */
  time: number;
  error?: string;
  /** Receiver only: the downloaded file is still in memory and can be saved again. */
  hasBlob?: boolean;
}

export function isBinary(data: unknown): data is ArrayBuffer | ArrayBufferView {
  return (
    data instanceof ArrayBuffer ||
    (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(data as object))
  );
}

export function toUint8(data: ArrayBuffer | ArrayBufferView): Uint8Array<ArrayBuffer> {
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(
    data.buffer as ArrayBuffer,
    data.byteOffset,
    data.byteLength,
  );
}
