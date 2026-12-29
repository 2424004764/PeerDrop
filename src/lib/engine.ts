import { Peer } from 'peerjs';
import type { DataConnection, PeerOptions } from 'peerjs';
import { isBinary, MAX_TEXT_LEN, toUint8 } from './protocol';
import type { ControlMsg, TextItem, TransferItem } from './protocol';
import { streamFile } from './stream';
import { deviceLabel, downloadBlob, genId, genRoomId, isValidRoomId, sanitizeName } from './util';

type WaitResult = 'ready' | 'decline' | 'closed' | 'cancel';

interface Sink {
  connId: string;
  mode: 'blob' | 'fs';
  name: string;
  mime: string;
  parts: BlobPart[];
  writable: {
    write: (data: BufferSource) => Promise<void>;
    close: () => Promise<void>;
    abort: () => Promise<void>;
  } | null;
}

interface OutRec {
  file: File;
  connId: string;
}

export interface DeviceConn {
  id: string;
  device: string;
}

export interface Emitters {
  onPhase: (p: 'hosting' | 'joining' | 'connected') => void;
  onSignaling: (s: 'connecting' | 'open' | 'error') => void;
  onError: (key: string | null) => void;
  onCode: (code: string) => void;
  onRole: (r: 'host' | 'guest') => void;
  onDevices: (list: DeviceConn[]) => void;
  onAdd: (items: TransferItem[]) => void;
  onPatch: (tid: string, patch: Partial<TransferItem>) => void;
  onFail: (tids: string[], errKey: string) => void;
  onAddText: (items: TextItem[]) => void;
  onReset: () => void;
}

const DEFAULT_ICE: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3470' },
];

/** Build-time defaults: set VITE_ICE_SERVERS / VITE_SIGNALING_SERVER when deploying
 *  (e.g. Cloudflare Pages environment variables). Runtime overrides win over these. */
function envIceServers(): RTCIceServer[] | null {
  const raw = (import.meta.env?.VITE_ICE_SERVERS as string | undefined)?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as RTCIceServer[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    console.warn('[PeerDrop] ignoring invalid VITE_ICE_SERVERS');
    return null;
  }
}

function envSignaling(): Record<string, unknown> | null {
  const raw = (import.meta.env?.VITE_SIGNALING_SERVER as string | undefined)?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return typeof parsed === 'object' && parsed !== null ? parsed : null;
  } catch {
    console.warn('[PeerDrop] ignoring invalid VITE_SIGNALING_SERVER');
    return null;
  }
}

/**
 * Effective configuration, most specific wins:
 *   1. in-app settings panel → localStorage.peerdrop.ice / peerdrop.signal
 *   2. build-time env vars    → VITE_ICE_SERVERS / VITE_SIGNALING_SERVER
 *   3. defaults               → public STUN + PeerJS cloud signaling
 */
function peerOptions(): PeerOptions {
  const opts: Record<string, unknown> = {
    debug: 1,
    config: { iceServers: envIceServers() ?? DEFAULT_ICE, iceCandidatePoolSize: 4 },
  };
  const envSignal = envSignaling();
  if (envSignal) Object.assign(opts, envSignal);
  try {
    const signal = localStorage.getItem('peerdrop.signal');
    if (signal) Object.assign(opts, JSON.parse(signal) as object);
    const ice = localStorage.getItem('peerdrop.ice');
    if (ice) (opts.config as RTCConfiguration).iceServers = JSON.parse(ice) as RTCIceServer[];
  } catch {
    /* ignore malformed overrides */
  }
  return opts as PeerOptions;
}

export class Engine {
  private peer: Peer | null = null;
  private role: 'host' | 'guest' = 'host';
  private lastCode = '';
  private conns = new Map<string, DataConnection>();
  private labels = new Map<string, string>();
  private files = new Map<string, OutRec>();
  private aborts = new Map<string, AbortController>();
  private waiters = new Map<string, (v: WaitResult) => void>();
  private sinks = new Map<string, Sink>();
  private inAwait = new Map<string, string>();
  private activeIn = new Map<string, string>();
  private pumps = new Map<string, Promise<void>>();
  private prog = new Map<string, { transferred: number; speed: number }>();
  private blobs = new Map<string, Blob>();
  private hostAttempts = 0;
  private destroyed = false;

  constructor(private emit: Emitters) {}

  host(): void {
    this.teardown();
    this.role = 'host';
    this.emit.onRole('host');
    this.emit.onPhase('hosting');
    this.emit.onSignaling('connecting');
    this.emit.onError(null);
    this.spawn(genRoomId());
  }

  join(code: string): void {
    this.teardown();
    this.role = 'guest';
    this.lastCode = code;
    this.emit.onRole('guest');
    this.emit.onPhase('joining');
    this.emit.onSignaling('connecting');
    this.emit.onError(null);
    this.emit.onCode(code);

    const peer = new Peer(genId(), peerOptions());
    this.peer = peer;
    peer.on('open', () => {
      if (this.destroyed || this.peer !== peer) return;
      this.emit.onSignaling('open');
      const conn = peer.connect(code, { reliable: true });
      this.attach(conn, peer);
      window.setTimeout(() => {
        if (this.destroyed || this.peer !== peer) return;
        if (!conn.open && this.conns.size === 0) {
          this.emit.onSignaling('error');
          this.emit.onError('errIce');
        }
      }, 15_000);
    });
    peer.on('connection', (conn) => this.attach(conn, peer));
    peer.on('error', (err) => this.onPeerError(err, peer));
    peer.on('disconnected', () => {
      if (this.destroyed || this.peer !== peer) return;
      try {
        peer.reconnect();
      } catch {
        /* already destroyed */
      }
    });
  }

  retry(): void {
    if (this.role === 'guest' && this.lastCode) this.join(this.lastCode);
    else this.host();
  }

  sendFiles(files: File[], targetIds: string[]): void {
    const items: TransferItem[] = [];
    for (const connId of targetIds) {
      const conn = this.conns.get(connId);
      if (!conn || !conn.open) continue;
      const device = this.labels.get(connId) ?? connId;
      for (const file of files) {
        const tid = genId();
        this.files.set(tid, { file, connId });
        items.push({
          id: tid,
          connId,
          device,
          name: file.name,
          size: file.size,
          mime: file.type || 'application/octet-stream',
          dir: 'out',
          status: 'pending',
          transferred: 0,
          speed: 0,
          time: Date.now(),
        });
        this.enqueue(connId, tid);
      }
    }
    if (items.length > 0) this.emit.onAdd(items);
  }

  async accept(tid: string, name: string, mime: string): Promise<void> {
    const connId = this.inAwait.get(tid);
    const conn = connId ? this.conns.get(connId) : undefined;
    if (!connId || !conn) return;

    const sink: Sink = { connId, mode: 'blob', name, mime, parts: [], writable: null };
    const w = window as unknown as {
      showSaveFilePicker?: (o?: unknown) => Promise<{
        createWritable: () => Promise<Sink['writable']>;
      }>;
    };
    if (typeof w.showSaveFilePicker === 'function') {
      try {
        const handle = await w.showSaveFilePicker({ suggestedName: name });
        sink.writable = await handle.createWritable();
        sink.mode = 'fs';
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') {
          this.decline(tid);
          return;
        }
        /* picker failed → fall back to in-memory blob */
      }
    }

    this.inAwait.delete(tid);
    this.sinks.set(tid, sink);
    this.activeIn.set(connId, tid);
    this.prog.set(tid, { transferred: 0, speed: 0 });
    this.emit.onPatch(tid, { status: 'active' });
    this.safeSend(conn, { t: 'ready', id: tid });
  }

  decline(tid: string): void {
    const connId = this.inAwait.get(tid);
    this.inAwait.delete(tid);
    if (connId) {
      const conn = this.conns.get(connId);
      if (conn) this.safeSend(conn, { t: 'decline', id: tid });
    }
    this.emit.onPatch(tid, { status: 'declined', speed: 0 });
  }

  cancel(tid: string): void {
    const ac = this.aborts.get(tid);
    if (ac) {
      ac.abort();
      for (const [key, resolve] of this.waiters) {
        if (key.endsWith(`|${tid}`)) resolve('cancel');
      }
    } else if (this.files.has(tid)) {
      this.files.delete(tid);
      this.emit.onPatch(tid, { status: 'aborted', speed: 0 });
    }
  }

  saveAgain(tid: string, name: string): void {
    const blob = this.blobs.get(tid);
    if (blob) downloadBlob(blob, name);
  }

  sendText(text: string, targetIds: string[]): void {
    const clipped = text.slice(0, MAX_TEXT_LEN);
    if (!clipped.trim()) return;
    const items: TextItem[] = [];
    for (const connId of targetIds) {
      const conn = this.conns.get(connId);
      if (!conn || !conn.open) continue;
      const tid = genId();
      this.safeSend(conn, { t: 'text', id: tid, text: clipped });
      items.push({
        id: tid,
        connId,
        device: this.labels.get(connId) ?? connId,
        text: clipped,
        dir: 'out',
        time: Date.now(),
      });
    }
    if (items.length > 0) this.emit.onAddText(items);
  }

  /** Close every data connection; the host keeps its room and returns to the pairing screen. */
  disconnect(): void {
    for (const conn of [...this.conns.values()]) {
      try {
        conn.close();
      } catch {
        /* close handler cleans up */
      }
    }
    if (this.conns.size === 0 && this.role === 'host') this.emit.onPhase('hosting');
  }

  /** Live byte counters for active transfers, read by the UI flush timer. */
  progressOf(tid: string): { transferred: number; speed: number } | undefined {
    return this.prog.get(tid);
  }

  destroy(): void {
    this.destroyed = true;
    this.teardown();
  }

  // ---- internals ----

  private teardown(): void {
    for (const ac of this.aborts.values()) ac.abort();
    for (const resolve of this.waiters.values()) resolve('closed');
    for (const sink of this.sinks.values()) {
      if (sink.writable) sink.writable.abort().catch(() => undefined);
    }
    this.conns.clear();
    this.labels.clear();
    this.files.clear();
    this.aborts.clear();
    this.waiters.clear();
    this.sinks.clear();
    this.inAwait.clear();
    this.activeIn.clear();
    this.pumps.clear();
    this.prog.clear();
    this.blobs.clear();
    try {
      this.peer?.destroy();
    } catch {
      /* already destroyed */
    }
    this.peer = null;
    this.emit.onReset();
  }

  private spawn(id: string): void {
    const peer = new Peer(id, peerOptions());
    this.peer = peer;
    peer.on('open', () => {
      if (this.destroyed || this.peer !== peer) return;
      this.hostAttempts = 0;
      this.emit.onCode(id);
      this.emit.onSignaling('open');
    });
    peer.on('connection', (conn) => this.attach(conn, peer));
    peer.on('error', (err) => {
      if (this.destroyed || this.peer !== peer) return;
      const type = (err as { type?: string })?.type;
      if (type === 'unavailable-id') {
        try {
          peer.destroy();
        } catch {
          /* noop */
        }
        if (++this.hostAttempts <= 3) this.spawn(genRoomId());
        else {
          this.emit.onSignaling('error');
          this.emit.onError('errServer');
        }
        return;
      }
      this.onPeerError(err, peer);
    });
    peer.on('disconnected', () => {
      if (this.destroyed || this.peer !== peer) return;
      try {
        peer.reconnect();
      } catch {
        /* already destroyed */
      }
    });
  }

  private onPeerError(err: unknown, peer?: Peer): void {
    if (peer && this.peer !== peer) return; // stale instance after a reconnect/new room
    const type = (err as { type?: string })?.type;
    if (type === 'peer-unavailable') {
      this.emit.onSignaling('error');
      this.emit.onError('errRoom');
      return;
    }
    if (this.conns.size > 0) return; // transient, data channels still alive
    this.emit.onSignaling('error');
    this.emit.onError(
      type === 'browser-incompatible' ? 'errFallback' : 'errServer',
    );
  }

  private attach(conn: DataConnection, peer: Peer): void {
    conn.on('open', () => {
      if (this.destroyed || this.peer !== peer) return;
      this.conns.set(conn.peer, conn);
      this.safeSend(conn, { t: 'hello', device: deviceLabel() });
      this.emit.onDevices(this.deviceList());
      this.emit.onPhase('connected');
      this.emit.onError(null);
      this.emit.onSignaling('open');
    });
    conn.on('data', (raw: unknown) => this.onData(conn, raw));
    conn.on('close', () => this.onConnClosed(conn));
    conn.on('error', () => {
      /* 'close' fires alongside fatal data-channel errors */
    });
  }

  private onConnClosed(conn: DataConnection): void {
    if (!this.conns.has(conn.peer)) return;
    this.conns.delete(conn.peer);
    this.failConn(conn.peer, 'errNet');
    this.emit.onDevices(this.deviceList());
    if (this.conns.size === 0) {
      if (this.role === 'guest') {
        this.emit.onPhase('joining');
        this.emit.onSignaling('error');
        this.emit.onError('errNet');
      } else {
        this.emit.onPhase('hosting');
      }
    }
  }

  private failConn(connId: string, errKey: string): void {
    const failed: string[] = [];
    for (const [tid, rec] of this.files) {
      if (rec.connId === connId) {
        failed.push(tid);
        const ac = this.aborts.get(tid);
        if (ac) ac.abort();
        this.waiters.delete(`${connId}|${tid}`);
        this.files.delete(tid);
        this.aborts.delete(tid);
        this.prog.delete(tid);
      }
    }
    for (const [tid, sink] of this.sinks) {
      if (sink.connId === connId) {
        failed.push(tid);
        if (sink.writable) sink.writable.abort().catch(() => undefined);
        this.sinks.delete(tid);
        this.activeIn.delete(connId);
        this.prog.delete(tid);
      }
    }
    for (const [tid, cid] of this.inAwait) {
      if (cid === connId) {
        failed.push(tid);
        this.inAwait.delete(tid);
      }
    }
    if (failed.length > 0) this.emit.onFail(failed, errKey);
  }

  private deviceList(): DeviceConn[] {
    return [...this.conns.keys()].map((id) => ({
      id,
      device: this.labels.get(id) ?? id,
    }));
  }

  private safeSend(conn: DataConnection, msg: ControlMsg): void {
    try {
      if (conn.open) conn.send(msg);
    } catch {
      /* channel closing; close handler will clean up */
    }
  }

  private enqueue(connId: string, tid: string): void {
    const prev = this.pumps.get(connId) ?? Promise.resolve();
    const next = prev.then(() => this.pumpOne(connId, tid)).catch(() => undefined);
    this.pumps.set(connId, next);
  }

  private async pumpOne(connId: string, tid: string): Promise<void> {
    const rec = this.files.get(tid);
    const conn = this.conns.get(connId);
    if (!rec || !conn || !conn.open) {
      if (rec) {
        this.files.delete(tid);
        this.emit.onFail([tid], 'errNet');
      }
      return;
    }
    const ac = new AbortController();
    this.aborts.set(tid, ac);
    const key = `${connId}|${tid}`;
    try {
      this.emit.onPatch(tid, { status: 'await', device: this.labels.get(connId) ?? rec.connId });
      const answer = await new Promise<WaitResult>((resolve) => {
        this.waiters.set(key, resolve);
        this.safeSend(conn, {
          t: 'meta',
          id: tid,
          name: sanitizeName(rec.file.name),
          size: rec.file.size,
          mime: rec.file.type || 'application/octet-stream',
        });
      });
      if (answer !== 'ready') {
        if (answer === 'cancel' || ac.signal.aborted) {
          this.safeSend(conn, { t: 'abort', id: tid });
          this.emit.onPatch(tid, { status: 'aborted', speed: 0 });
        } else if (answer === 'decline') {
          this.emit.onPatch(tid, { status: 'declined', speed: 0 });
        } else {
          this.emit.onFail([tid], 'errNet');
        }
        return;
      }
      this.emit.onPatch(tid, { status: 'active' });
      this.prog.set(tid, { transferred: 0, speed: 0 });
      await streamFile({
        conn,
        file: rec.file,
        signal: ac.signal,
        onProgress: (transferred, speed) => this.prog.set(tid, { transferred, speed }),
      });
      this.safeSend(conn, { t: 'end', id: tid });
      this.emit.onPatch(tid, { status: 'done', transferred: rec.file.size, speed: 0 });
    } catch {
      this.safeSend(conn, { t: 'abort', id: tid });
      this.emit.onPatch(tid, {
        status: ac.signal.aborted ? 'aborted' : 'failed',
        error: ac.signal.aborted ? undefined : 'errNet',
        speed: 0,
      });
    } finally {
      this.waiters.delete(key);
      this.aborts.delete(tid);
      this.files.delete(tid);
      this.prog.delete(tid);
    }
  }

  private onData(conn: DataConnection, raw: unknown): void {
    if (isBinary(raw)) {
      this.feedChunk(conn.peer, toUint8(raw));
      return;
    }
    const msg = raw as ControlMsg;
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    switch (msg.t) {
      case 'hello': {
        if (typeof msg.device === 'string' && msg.device.length > 0) {
          this.labels.set(conn.peer, msg.device.slice(0, 64));
          this.emit.onDevices(this.deviceList());
        }
        break;
      }
      case 'meta': {
        const { id, name, size, mime } = msg;
        if (
          typeof id !== 'string' ||
          !/^[a-z0-9]{8,40}$/i.test(id) ||
          typeof name !== 'string' ||
          typeof size !== 'number' ||
          !(size >= 0) ||
          this.inAwait.has(id) ||
          this.sinks.has(id)
        ) {
          return;
        }
        this.inAwait.set(id, conn.peer);
        this.emit.onAdd([
          {
            id,
            connId: conn.peer,
            device: this.labels.get(conn.peer) ?? conn.peer,
            name: name.slice(0, 260),
            size: Math.min(size, Number.MAX_SAFE_INTEGER),
            mime: typeof mime === 'string' ? mime : 'application/octet-stream',
            dir: 'in',
            status: 'await',
            transferred: 0,
            speed: 0,
            time: Date.now(),
          },
        ]);
        break;
      }
      case 'ready':
        this.waiters.get(`${conn.peer}|${msg.id}`)?.('ready');
        break;
      case 'decline':
        this.waiters.get(`${conn.peer}|${msg.id}`)?.('decline');
        break;
      case 'abort':
        this.onRemoteAbort(conn.peer, msg.id);
        break;
      case 'end':
        this.onRemoteEnd(conn.peer, msg.id);
        break;
      case 'text': {
        if (
          typeof msg.id !== 'string' ||
          !/^[a-z0-9]{8,40}$/i.test(msg.id) ||
          typeof msg.text !== 'string'
        ) {
          return;
        }
        const text = msg.text.slice(0, MAX_TEXT_LEN);
        if (!text.trim()) return;
        this.emit.onAddText([
          {
            id: msg.id,
            connId: conn.peer,
            device: this.labels.get(conn.peer) ?? conn.peer,
            text,
            dir: 'in',
            time: Date.now(),
          },
        ]);
        break;
      }
    }
  }

  private feedChunk(connId: string, u8: Uint8Array<ArrayBuffer>): void {
    const tid = this.activeIn.get(connId);
    if (!tid) return;
    const sink = this.sinks.get(tid);
    if (!sink) return;
    const p = this.prog.get(tid) ?? { transferred: 0, speed: 0 };
    p.transferred += u8.byteLength;
    this.prog.set(tid, p);
    if (sink.mode === 'fs' && sink.writable) {
      sink.writable.write(u8).catch(() => undefined);
    } else {
      sink.parts.push(u8);
    }
  }

  private onRemoteAbort(connId: string, tid: string): void {
    if (this.inAwait.delete(tid)) {
      this.emit.onPatch(tid, { status: 'aborted', speed: 0 });
      return;
    }
    if (this.activeIn.get(connId) === tid) {
      this.discardSink(connId, tid);
      this.emit.onPatch(tid, { status: 'aborted', speed: 0 });
    }
  }

  private onRemoteEnd(connId: string, tid: string): void {
    if (this.activeIn.get(connId) !== tid) return;
    const sink = this.sinks.get(tid);
    if (!sink) return;
    const transferred = this.prog.get(tid)?.transferred ?? 0;
    this.cleanupIn(connId, tid);
    if (sink.mode === 'fs' && sink.writable) {
      sink.writable
        .close()
        .then(() => this.emit.onPatch(tid, { status: 'done', transferred, speed: 0, hasBlob: false }))
        .catch(() =>
          this.emit.onPatch(tid, {
            status: 'failed',
            error: 'errFallback',
            transferred,
            speed: 0,
          }),
        );
    } else {
      const blob = new Blob(sink.parts, { type: sink.mime || 'application/octet-stream' });
      sink.parts = [];
      this.blobs.set(tid, blob);
      while (this.blobs.size > 4) {
        const oldest = this.blobs.keys().next().value;
        if (oldest === undefined) break;
        this.blobs.delete(oldest);
      }
      downloadBlob(blob, sink.name);
      this.emit.onPatch(tid, { status: 'done', transferred, speed: 0, hasBlob: true });
    }
  }

  private discardSink(connId: string, tid: string): void {
    const sink = this.sinks.get(tid);
    if (sink?.writable) sink.writable.abort().catch(() => undefined);
    if (sink) sink.parts = [];
    this.sinks.delete(tid);
    this.activeIn.delete(connId);
    this.prog.delete(tid);
  }

  private cleanupIn(connId: string, tid: string): void {
    this.sinks.delete(tid);
    this.activeIn.delete(connId);
    this.prog.delete(tid);
  }
}

export { isValidRoomId };
