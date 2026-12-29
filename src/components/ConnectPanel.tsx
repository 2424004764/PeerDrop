import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowCounterClockwise, Check, Copy, QrCode, WarningCircle, X } from '@phosphor-icons/react';
import { useI18n } from '../i18n';
import { parseQrPairing, roomUrl } from '../lib/util';
import type { Signaling } from '../hooks/usePeerDrop';
import { btnGhost, btnPrimary, btnSmall, card } from './ui';
import { QrScanner } from './QrScanner';

type ScanError = { key: string; code: string };

interface Props {
  code: string;
  signaling: Signaling;
  onJoin: (code: string) => boolean;
  onRetry: () => void;
}

export function ConnectPanel({ code, signaling, onJoin, onRetry }: Props) {
  const { t } = useI18n();
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);
  const [manual, setManual] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<ScanError | null>(null);
  const [scanAttempt, setScanAttempt] = useState(0);

  const canScan =
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function';

  const openScanner = () => {
    setScanError(null);
    setScanAttempt((a) => a + 1);
    setScanning(true);
  };

  const retryScan = () => {
    setScanError(null);
    setScanAttempt((a) => a + 1);
  };

  const handleScanText = useCallback(
    (text: string) => {
      const parsed = parseQrPairing(text);
      if (!parsed) {
        setScanning(false);
        setScanError({ key: 'scanInvalid', code: 'unrecognized qr content' });
        return;
      }
      setScanning(false);
      onJoin(parsed);
    },
    [onJoin],
  );

  const handleScanError = useCallback((key: string, code: string) => {
    setScanError({ key, code });
  }, []);

  const copy = async (text: string, which: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const c = manual.trim().toUpperCase();
    if (!onJoin(c)) {
      setInvalid(true);
      return;
    }
    setManual('');
    setInvalid(false);
  };

  if (signaling === 'error') {
    return (
      <section className={`${card} pd-rise p-6 sm:p-8`}>
        <div className="flex flex-col items-start gap-4">
          <div className="grid size-11 place-items-center rounded-xl bg-rose-400/10 text-rose-300">
            <WarningCircle className="size-6" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{t('errTitle')}</h1>
            <p className="mt-1.5 max-w-[52ch] text-sm leading-relaxed text-zinc-400">
              {t('errServer')}
            </p>
          </div>
          <button type="button" className={btnPrimary} onClick={onRetry}>
            <ArrowCounterClockwise className="size-4" />
            {t('retry')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={`${card} pd-rise relative overflow-hidden`}>
      {scanning && (
        <div className="absolute inset-0 z-20 flex flex-col bg-[#0d1016]/95 p-5 backdrop-blur-sm sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#e4e4e7]">{t('scanConnect')}</h2>
            <button
              type="button"
              onClick={() => setScanning(false)}
              aria-label={t('close')}
              className="grid size-8 place-items-center rounded-lg text-[#a1a1aa] transition hover:bg-[#ffffff14] hover:text-[#f4f4f5]"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="relative mt-3 min-h-0 flex-1 overflow-hidden rounded-xl bg-black">
            {scanError ? (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-black/85 p-6 text-center">
                <WarningCircle className="size-8 text-rose-300" />
                <p className="max-w-[36ch] text-sm leading-relaxed text-zinc-100">{t(scanError.key)}</p>
                <p className="font-mono text-[10px] text-zinc-500">{scanError.code}</p>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setScanning(false)}
                    className={`${btnSmall} border border-white/15 text-zinc-300 hover:border-white/30`}
                  >
                    {t('close')}
                  </button>
                  <button type="button" onClick={retryScan} className={`${btnSmall} bg-emerald-400 text-emerald-950 hover:bg-[#6ee7b7]`}>
                    <ArrowCounterClockwise className="size-3.5" />
                    {t('retry')}
                  </button>
                </div>
              </div>
            ) : (
              <QrScanner key={scanAttempt} onResult={handleScanText} onError={handleScanError} />
            )}
            {!scanError && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="size-52 rounded-2xl border-2 border-[#ffffff40] shadow-[0_0_0_9999px_rgb(0_0_0/0.35)]" />
              </div>
            )}
          </div>
          <p className="mt-3 text-center text-sm text-[#a1a1aa]">{t('scanning')}</p>
        </div>
      )}

      <div className="grid items-center gap-8 p-6 sm:p-8 md:grid-cols-[auto_1fr] md:gap-10">
        <div className="mx-auto flex w-full max-w-[240px] flex-col items-center gap-4 md:w-auto">
          <div className="rounded-[20px] bg-[#ffffff] p-4 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.5)]">
            {signaling === 'open' ? (
              <QRCodeSVG
                value={roomUrl(code)}
                size={168}
                level="M"
                marginSize={2}
                bgColor="#ffffff"
                fgColor="#0a0c10"
                className="h-auto w-[168px] sm:w-[184px]"
              />
            ) : (
              <div className="grid h-[168px] w-[168px] place-items-center sm:h-[184px] sm:w-[184px]">
                <span className="pd-spin block size-8 rounded-full border-2 border-[#e4e4e7] border-t-[#10b981]" />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            {signaling === 'open' && <span className="pd-dot size-1.5 rounded-full bg-emerald-400" />}
            {signaling === 'open' ? t('waiting') : t('connectInit')}
          </div>
        </div>

        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-[28px]">
            {t('connectTitle')}
          </h1>
          <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-zinc-400">{t('connectSub')}</p>

          <ol className="mt-5 space-y-2.5">
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className="flex items-start gap-3 text-sm leading-relaxed text-zinc-300">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-[11px] font-semibold text-emerald-300">
                  {n}
                </span>
                {t(`step${n}`)}
              </li>
            ))}
          </ol>

          <div className="mt-6 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <div className="min-w-0">
                <div className="text-xs text-zinc-500">{t('codeLabel')}</div>
                <div className="mt-0.5 font-mono text-xl font-semibold tracking-[0.3em] text-emerald-300 sm:text-2xl">
                  {signaling === 'open' ? code : '········'}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={signaling !== 'open'}
                  className={`${btnGhost} px-3 py-1.5 text-xs`}
                  onClick={() => copy(code, 'code')}
                >
                  {copied === 'code' ? <Check className="size-3.5 text-emerald-300" /> : <Copy className="size-3.5" />}
                  {copied === 'code' ? t('copied') : t('copyCode')}
                </button>
                <button
                  type="button"
                  disabled={signaling !== 'open'}
                  className={`${btnGhost} px-3 py-1.5 text-xs`}
                  onClick={() => copy(roomUrl(code), 'link')}
                >
                  {copied === 'link' ? <Check className="size-3.5 text-emerald-300" /> : <Copy className="size-3.5" />}
                  {copied === 'link' ? t('copied') : t('copyLink')}
                </button>
              </div>
            </div>

            <div className="mt-4 border-t border-white/[0.06] pt-4">
              <div className="text-xs text-zinc-500">{t('codeHint')}</div>
              <form className="mt-2 flex flex-wrap gap-2" onSubmit={submit}>
                <input
                  value={manual}
                  onChange={(e) => {
                    setManual(e.target.value.toUpperCase());
                    setInvalid(false);
                  }}
                  maxLength={8}
                  spellCheck={false}
                  autoComplete="off"
                  aria-label={t('codePlaceholder')}
                  placeholder={t('codePlaceholder')}
                  className={`w-44 rounded-xl border bg-surface-inset px-3 py-2 font-mono text-sm uppercase tracking-[0.2em] text-zinc-100 outline-none transition placeholder:font-sans placeholder:tracking-normal placeholder:text-zinc-600 ${
                    invalid ? 'border-rose-400/60' : 'border-white/10 focus:border-emerald-400/60'
                  }`}
                />
                <button type="submit" className={btnPrimary}>
                  {t('join')}
                </button>
                {canScan && (
                  <button type="button" className={`${btnGhost} px-3 py-2`} onClick={openScanner}>
                    <QrCode className="size-4" />
                    {t('scanConnect')}
                  </button>
                )}
              </form>
              {(invalid || scanError) && (
                <div className="mt-1.5 text-xs text-rose-300">{t(invalid ? 'errRoom' : scanError!.key)}</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
