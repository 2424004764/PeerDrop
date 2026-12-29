import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { X } from '@phosphor-icons/react';
import { useI18n } from '../i18n';
import { detectIcePreset, ICE_PRESETS, PRESET_DEFAULT } from '../lib/icePresets';
import type { IcePreset } from '../lib/icePresets';
import { testIceServers } from '../lib/turnTest';
import { btnGhost, btnPrimary } from './ui';

type TestState = { status: 'testing' | 'ok' | 'fail'; latencyMs?: number };
type Tab = 'presets' | 'custom';

const ICE_KEY = 'peerdrop.ice';
const SIGNAL_KEY = 'peerdrop.signal';

function parseJson(raw: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false };
  }
}

interface Props {
  onClose: () => void;
  /** Called after the config was saved or reset, so the app can re-pair with it. */
  onApply: () => void;
}

export function SettingsDialog({ onClose, onApply }: Props) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('presets');
  const [ice, setIce] = useState(() => localStorage.getItem(ICE_KEY) ?? '');
  const [signal, setSignal] = useState(() => localStorage.getItem(SIGNAL_KEY) ?? '');
  const [iceError, setIceError] = useState(false);
  const [signalError, setSignalError] = useState(false);
  const [presetId, setPresetId] = useState(() => detectIcePreset(localStorage.getItem(ICE_KEY) ?? ''));
  const [tests, setTests] = useState<Record<string, TestState>>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const runTest = (p: IcePreset) => {
    setTests((prev) => ({ ...prev, [p.id]: { status: 'testing' } }));
    let servers: RTCIceServer[] = [];
    try {
      servers = JSON.parse(p.json) as RTCIceServer[];
    } catch {
      /* preset json is static and always valid */
    }
    void testIceServers(servers).then((res) => {
      setTests((prev) => ({
        ...prev,
        [p.id]: res.ok ? { status: 'ok', latencyMs: res.latencyMs } : { status: 'fail' },
      }));
    });
  };

  const persist = (e: FormEvent) => {
    e.preventDefault();
    let valid = true;

    const iceRaw = ice.trim();
    if (iceRaw === '') {
      localStorage.removeItem(ICE_KEY);
      setIceError(false);
    } else {
      const parsed = parseJson(iceRaw);
      const isArray = parsed.ok && Array.isArray(parsed.value) && (parsed.value as unknown[]).length > 0;
      setIceError(!isArray);
      if (isArray) localStorage.setItem(ICE_KEY, iceRaw);
      valid = valid && isArray;
    }

    const signalRaw = signal.trim();
    if (signalRaw === '') {
      localStorage.removeItem(SIGNAL_KEY);
      setSignalError(false);
    } else {
      const parsed = parseJson(signalRaw);
      const isObj = parsed.ok && typeof parsed.value === 'object' && !Array.isArray(parsed.value);
      setSignalError(!isObj);
      if (isObj) localStorage.setItem(SIGNAL_KEY, signalRaw);
      valid = valid && isObj;
    }

    if (!valid) return;
    onClose();
    onApply();
  };

  const reset = () => {
    localStorage.removeItem(ICE_KEY);
    localStorage.removeItem(SIGNAL_KEY);
    setIce('');
    setSignal('');
    setIceError(false);
    setSignalError(false);
    onClose();
    onApply();
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'presets', label: t('tabPresets') },
    { id: 'custom', label: t('tabCustom') },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('settings')}
        className="flex max-h-[88dvh] w-full min-w-0 max-w-lg flex-col rounded-[20px] border border-white/[0.08] bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between px-5 pb-3 pt-5 sm:px-6">
          <h2 className="text-lg font-semibold tracking-tight text-zinc-50">{t('settings')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="grid size-8 place-items-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="shrink-0 px-5 sm:px-6">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-surface-inset p-1" role="tablist">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active ? 'bg-emerald-400/15 text-emerald-200' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={persist}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
            {tab === 'presets' ? (
              <div className="space-y-2" role="radiogroup" aria-label={t('iceLabel')}>
                {ICE_PRESETS.map((p) => {
                  const labels: Record<string, { label: string; desc: string }> = {
                    [PRESET_DEFAULT]: { label: t('presetDefault'), desc: t('descDefault') },
                    'openrelay-all': { label: t('presetOpenrelayAll'), desc: t('descOpenrelayAll') },
                    'openrelay-udp': { label: t('presetOpenrelayUdp'), desc: t('descOpenrelayUdp') },
                    'openrelay-tcp': { label: t('presetOpenrelayTcp'), desc: t('descOpenrelayTcp') },
                    'anyfirewall-tcp': { label: t('presetAnyfirewall'), desc: t('descAnyfirewall') },
                  };
                  const info = labels[p.id] ?? { label: p.id, desc: '' };
                  const active = presetId === p.id;
                  const test = tests[p.id];
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 transition ${
                        active
                          ? 'border-emerald-400/50 bg-emerald-400/[0.07]'
                          : 'border-white/[0.07] bg-white/[0.015] hover:border-white/20'
                      }`}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setIce(p.json);
                          setIceError(false);
                          setPresetId(p.id);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className={`text-sm font-medium ${active ? 'text-emerald-200' : 'text-zinc-300'}`}>
                          {info.label}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500">{info.desc}</div>
                      </button>
                      {test?.status === 'ok' && (
                        <span className="shrink-0 font-mono text-[11px] font-medium text-emerald-300">
                          ✓ {t('testOk')} · {test.latencyMs}ms
                        </span>
                      )}
                      {test?.status === 'fail' && (
                        <span className="shrink-0 text-[11px] font-medium text-rose-300">✗ {t('testFail')}</span>
                      )}
                      {p.hasTurn && (
                        <button
                          type="button"
                          onClick={() => runTest(p)}
                          disabled={test?.status === 'testing'}
                          className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-zinc-400 transition hover:border-white/25 hover:text-zinc-200 disabled:opacity-50"
                        >
                          {test?.status === 'testing' ? t('testing') : t('test')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="pd-ice" className="text-sm font-medium text-zinc-200">
                    {t('iceLabel')}
                  </label>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500">{t('iceHelp')}</p>
                  <textarea
                    id="pd-ice"
                    value={ice}
                    onChange={(e) => {
                      const next = e.target.value;
                      setIce(next);
                      setIceError(false);
                      setPresetId(detectIcePreset(next));
                    }}
                    rows={8}
                    spellCheck={false}
                    placeholder={t('icePlaceholder')}
                    className={`mt-2 w-full resize-y rounded-xl border bg-surface-inset px-3 py-2.5 font-mono text-xs leading-relaxed text-zinc-100 outline-none transition placeholder:text-zinc-600 ${
                      iceError ? 'border-rose-400/60' : 'border-white/10 focus:border-emerald-400/60'
                    }`}
                  />
                  {iceError && <p className="mt-1.5 text-xs text-rose-300">{t('invalidJson')}</p>}
                </div>

                <div>
                  <label htmlFor="pd-signal" className="text-sm font-medium text-zinc-200">
                    {t('signalLabel')}
                  </label>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500">{t('signalHelp')}</p>
                  <textarea
                    id="pd-signal"
                    value={signal}
                    onChange={(e) => {
                      setSignal(e.target.value);
                      setSignalError(false);
                    }}
                    rows={5}
                    spellCheck={false}
                    placeholder={t('signalPlaceholder')}
                    className={`mt-2 w-full resize-y rounded-xl border bg-surface-inset px-3 py-2.5 font-mono text-xs leading-relaxed text-zinc-100 outline-none transition placeholder:text-zinc-600 ${
                      signalError ? 'border-rose-400/60' : 'border-white/10 focus:border-emerald-400/60'
                    }`}
                  />
                  {signalError && <p className="mt-1.5 text-xs text-rose-300">{t('invalidJson')}</p>}
                </div>
              </>
            )}
          </div>

          <div className="shrink-0 space-y-2 border-t border-white/[0.06] px-5 py-4 sm:px-6">
            <p className="text-xs leading-relaxed text-zinc-500">
              {tab === 'presets' ? t('presetDisclaimer') : t('saveWarn')}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className={btnGhost} onClick={reset}>
                {t('resetDefaults')}
              </button>
              <button type="submit" className={btnPrimary}>
                {t('save')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
