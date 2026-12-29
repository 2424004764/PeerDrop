import { useEffect, useMemo, useRef, useState } from 'react';
import { Engine, isValidRoomId } from '../lib/engine';
import type { DeviceConn } from '../lib/engine';
import type { TextItem, TransferItem } from '../lib/protocol';

export type Phase = 'hosting' | 'joining' | 'connected';
export type Signaling = 'connecting' | 'open' | 'error';

export interface PeerDropState {
  phase: Phase;
  signaling: Signaling;
  error: string | null;
  code: string;
  role: 'host' | 'guest';
  devices: DeviceConn[];
  transfers: TransferItem[];
  texts: TextItem[];
  sendFiles: (files: File[], targets: string[]) => void;
  sendText: (text: string, targets: string[]) => void;
  accept: (tid: string, name: string, mime: string) => void;
  decline: (tid: string) => void;
  cancel: (tid: string) => void;
  dismiss: (tid: string) => void;
  dismissText: (id: string) => void;
  saveAgain: (tid: string, name: string) => void;
  joinByCode: (raw: string) => boolean;
  disconnect: () => void;
  retry: () => void;
  newRoom: () => void;
}

export function usePeerDrop(): PeerDropState {
  const [phase, setPhase] = useState<Phase>('hosting');
  const [signaling, setSignaling] = useState<Signaling>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [role, setRole] = useState<'host' | 'guest'>('host');
  const [devices, setDevices] = useState<DeviceConn[]>([]);
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [texts, setTexts] = useState<TextItem[]>([]);

  const engineRef = useRef<Engine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new Engine({
      onPhase: setPhase,
      onSignaling: setSignaling,
      onError: setError,
      onCode: setCode,
      onRole: setRole,
      onDevices: setDevices,
      onAdd: (items) => setTransfers((ts) => [...items, ...ts]),
      onPatch: (tid, patch) =>
        setTransfers((ts) => ts.map((x) => (x.id === tid ? { ...x, ...patch } : x))),
      onFail: (tids, errKey) =>
        setTransfers((ts) =>
          ts.map((x) =>
            tids.includes(x.id) && (x.status === 'pending' || x.status === 'await' || x.status === 'active')
              ? { ...x, status: 'failed', error: errKey, speed: 0 }
              : x,
          ),
        ),
      onAddText: (items) =>
        setTexts((ts) => {
          const known = new Set(ts.map((x) => x.id));
          const fresh = items.filter((x) => !known.has(x.id));
          return fresh.length > 0 ? [...fresh, ...ts] : ts;
        }),
      onReset: () => {
        setTransfers([]);
        setDevices([]);
      },
    });
  }

  const engine = engineRef.current;

  useEffect(() => {
    if (!window.isSecureContext) {
      setSignaling('error');
      setError('httpsNote');
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id && isValidRoomId(id.toUpperCase())) engine.join(id.toUpperCase());
    else engine.host();

    const onUnload = () => engine.destroy();
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      engine.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Flush live transfer progress into React state a few times per second.
  useEffect(() => {
    const iv = window.setInterval(() => {
      setTransfers((ts) => {
        let changed = false;
        const next = ts.map((x) => {
          if (x.status !== 'active') return x;
          const p = engine.progressOf(x.id);
          if (!p || (p.transferred === x.transferred && p.speed === x.speed)) return x;
          changed = true;
          return { ...x, transferred: p.transferred, speed: p.speed };
        });
        return changed ? next : ts;
      });
    }, 250);
    return () => window.clearInterval(iv);
  }, []);

    const actions = useMemo(
      () => ({
        sendFiles: (files: File[], targets: string[]) => engine.sendFiles(files, targets),
        sendText: (text: string, targets: string[]) => engine.sendText(text, targets),
        accept: (tid: string, name: string, mime: string) => {
          void engine.accept(tid, name, mime);
        },
        decline: (tid: string) => engine.decline(tid),
        cancel: (tid: string) => engine.cancel(tid),
        dismiss: (tid: string) => setTransfers((ts) => ts.filter((x) => x.id !== tid)),
        dismissText: (id: string) => setTexts((ts) => ts.filter((x) => x.id !== id)),
        saveAgain: (tid: string, name: string) => engine.saveAgain(tid, name),
      joinByCode: (raw: string) => {
        const c = raw.trim().toUpperCase();
        if (!isValidRoomId(c)) return false;
        try {
          history.replaceState(null, '', `${window.location.pathname}?id=${c}`);
        } catch {
          /* ignore */
        }
        engine.join(c);
        return true;
      },
      disconnect: () => {
        if (role === 'guest') {
          try {
            history.replaceState(null, '', window.location.pathname);
          } catch {
            /* ignore */
          }
          engine.host();
        } else {
          engine.disconnect();
        }
      },
      retry: () => engine.retry(),
      newRoom: () => engine.host(),
    }),
    [engine, role],
  );

  return {
    phase,
    signaling,
    error,
    code,
    role,
    devices,
    transfers,
    texts,
    ...actions,
  };
}
