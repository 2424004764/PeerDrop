import { useState } from 'react';
import { Check, ChatText, Copy, X } from '@phosphor-icons/react';
import { useI18n } from '../i18n';
import { formatBytes } from '../lib/util';
import type { TextItem } from '../lib/protocol';
import { card } from './ui';

interface Props {
  items: TextItem[];
  onDismiss: (id: string) => void;
}

export function TextList({ items, onDismiss }: Props) {
  const { t, lang } = useI18n();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copy = async (item: TextItem) => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(item.text);
      ok = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = item.text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === item.id ? null : cur)), 1600);
    }
  };

  return (
    <section className="pd-rise space-y-2" aria-label="texts">
      <h2 className="sr-only">Text</h2>
      <ul className="space-y-2">
        {items.map((item) => {
          const time = new Date(item.time).toLocaleTimeString(lang === 'zh' ? 'zh-CN' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <li key={item.id} className={`${card} px-4 py-3`}>
              <div className="flex items-start gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-zinc-400">
                  <ChatText className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-100">
                    {item.text}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-zinc-500">
                    <span className="truncate">
                      {item.dir === 'in' ? t('from', { device: item.device }) : t('to', { device: item.device })}
                    </span>
                    <span className="shrink-0 font-mono">{time}</span>
                    <span className="shrink-0 font-mono">{formatBytes(item.text.length)}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => copy(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-zinc-300 transition hover:border-white/25 hover:text-white"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="size-3.5 text-emerald-300" />
                        {t('copied')}
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        {t('copyText')}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={t('dismiss')}
                    onClick={() => onDismiss(item.id)}
                    className="grid size-7 place-items-center rounded-lg text-zinc-600 transition hover:bg-white/[0.06] hover:text-zinc-300"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
