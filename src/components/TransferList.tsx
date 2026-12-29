import { useMemo } from 'react';
import { CheckCircle, DownloadSimple, File, UploadSimple, WarningCircle, X } from '@phosphor-icons/react';
import { useI18n } from '../i18n';
import { formatBytes, formatEta, formatSpeed } from '../lib/util';
import type { TransferItem, TransferStatus } from '../lib/protocol';
import { btnPrimarySmall, btnSmall, card } from './ui';

interface Props {
  items: TransferItem[];
  onAccept: (tid: string, name: string, mime: string) => void;
  onDecline: (tid: string) => void;
  onCancel: (tid: string) => void;
  onDismiss: (tid: string) => void;
  onSaveAgain: (tid: string, name: string) => void;
}

function statusText(item: TransferItem, t: (k: string, v?: Record<string, string | number>) => string) {
  switch (item.status) {
    case 'pending':
      return t('stPending');
    case 'await':
      return item.dir === 'out' ? t('stAwaitOut') : t('stAwait');
    case 'active':
      return t('stActive');
    case 'done':
      return t('stDone');
    case 'declined':
      return t('stDeclined');
    case 'aborted':
      return t('stAborted');
    case 'failed':
      return t('stFailed');
  }
}

/** Settled transfers sink below the ones that still need attention. */
function isSettled(status: TransferStatus): boolean {
  return status === 'done' || status === 'declined' || status === 'aborted' || status === 'failed';
}

function statusClass(status: TransferStatus): string {
  if (status === 'done') return 'text-emerald-300';
  if (status === 'failed' || status === 'declined') return 'text-rose-300';
  if (status === 'active') return 'text-emerald-300';
  return 'text-zinc-400';
}

export function TransferList({ items, onAccept, onDecline, onCancel, onDismiss, onSaveAgain }: Props) {
  const { t, lang } = useI18n();
  const sorted = useMemo(() => {
    const open = items.filter((x) => !isSettled(x.status));
    const settled = items.filter((x) => isSettled(x.status));
    return [...open, ...settled];
  }, [items]);

  return (
    <section className="pd-rise" aria-label="transfers">
      <h2 className="sr-only">Transfers</h2>
      <ul className="space-y-2">
        {sorted.map((item) => {
          const pct = item.size > 0 ? Math.min(100, (item.transferred / item.size) * 100) : 100;
          const settled = isSettled(item.status);
          const etaSec = item.speed > 0 ? (item.size - item.transferred) / item.speed : Infinity;
          const time = new Date(item.time).toLocaleTimeString(lang === 'zh' ? 'zh-CN' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <li key={item.id} className={`${card} relative overflow-hidden px-4 py-3`}>
              <div className="flex items-start gap-3">
                <div
                  className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                    item.status === 'failed' || item.status === 'declined'
                      ? 'bg-rose-400/10 text-rose-300'
                      : item.status === 'done'
                        ? 'bg-emerald-400/10 text-emerald-300'
                        : 'bg-white/[0.05] text-zinc-400'
                  }`}
                >
                  {item.dir === 'in' ? (
                    <DownloadSimple className="size-5" />
                  ) : (
                    <UploadSimple className="size-5" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="truncate text-sm font-medium text-zinc-100" title={item.name}>
                      <File className="mr-1.5 inline size-3.5 shrink-0 text-zinc-500" />
                      {item.name}
                    </div>
                    <div className="shrink-0 font-mono text-xs text-zinc-500">{formatBytes(item.size)}</div>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2 text-xs text-zinc-500">
                      <span className="truncate">
                        {item.dir === 'in' ? t('from', { device: item.device }) : t('to', { device: item.device })}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-zinc-600">{time}</span>
                    </div>
                    <div className="shrink-0 font-mono text-xs">
                      {item.status === 'active' ? (
                        <span className="text-emerald-300">
                          {formatSpeed(item.speed)}
                          {Number.isFinite(etaSec) && (
                            <span className="text-zinc-500"> · {t('eta', { t: formatEta(etaSec) })}</span>
                          )}
                        </span>
                      ) : item.status === 'await' && item.dir === 'in' ? null : (
                        <span className={statusClass(item.status)}>{statusText(item, t)}</span>
                      )}
                    </div>
                  </div>

                  {(item.status === 'active' || item.status === 'done') && (
                    <div
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(pct)}
                    >
                      <div
                        className={`relative h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-[width] duration-300 ${
                          item.status === 'active' ? 'overflow-hidden' : ''
                        }`}
                        style={{ width: `${item.status === 'done' ? 100 : pct}%` }}
                      >
                        {item.status === 'active' && <span className="pd-sheen absolute inset-0" />}
                      </div>
                    </div>
                  )}

                  {item.status === 'await' && item.dir === 'in' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-zinc-400">{t('incomingHint')}</span>
                      <span className="flex-1" />
                      <button
                        type="button"
                        className={`${btnSmall} bg-zinc-800 text-zinc-300 hover:bg-zinc-700`}
                        onClick={() => onDecline(item.id)}
                      >
                        {t('decline')}
                      </button>
                      <button
                        type="button"
                        className={btnPrimarySmall}
                        onClick={() => onAccept(item.id, item.name, item.mime)}
                      >
                        {t('accept')}
                      </button>
                    </div>
                  )}

                  {item.status === 'done' && item.dir === 'in' && item.hasBlob && (
                    <div className="mt-2">
                      <button
                        type="button"
                        className={`${btnSmall} border border-white/10 text-zinc-300 hover:border-white/25 hover:text-white`}
                        onClick={() => onSaveAgain(item.id, item.name)}
                      >
                        {t('saveAgain')}
                      </button>
                    </div>
                  )}

                  {item.status === 'failed' && item.error && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-rose-300/90">
                      <WarningCircle className="size-3.5" />
                      {t(item.error)}
                    </div>
                  )}
                </div>

                {item.status === 'active' || item.status === 'await' || item.status === 'pending' ? (
                  <button
                    type="button"
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200"
                    aria-label={t('cancel')}
                    onClick={() => onCancel(item.id)}
                  >
                    <X className="size-4" />
                  </button>
                ) : (
                  settled && (
                    <button
                      type="button"
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-600 transition hover:bg-white/[0.06] hover:text-zinc-300"
                      aria-label={t('dismiss')}
                      onClick={() => onDismiss(item.id)}
                    >
                      <X className="size-4" />
                    </button>
                  )
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-zinc-600">
        <CheckCircle className="size-3.5" />
        {t('privacy')}
      </div>
    </section>
  );
}
