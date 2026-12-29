import { useEffect, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent } from 'react';
import { Check, Desktop, DeviceMobile, PaperPlaneTilt, Plugs, UploadSimple } from '@phosphor-icons/react';
import { useI18n } from '../i18n';
import { isMobileDevice } from '../lib/util';
import type { DeviceConn } from '../lib/engine';
import { card, btnGhost, btnPrimary } from './ui';

interface Props {
  devices: DeviceConn[];
  onFiles: (files: File[], targets: string[]) => void;
  onSendText: (text: string, targets: string[]) => void;
  onDisconnect: () => void;
}

export function ConnectedView({ devices, onFiles, onSendText, onDisconnect }: Props) {
  const { t } = useI18n();
  const [targets, setTargets] = useState<Set<string>>(() => new Set(devices.map((d) => d.id)));
  const [dragging, setDragging] = useState(false);
  const [draft, setDraft] = useState('');
  const dragDepth = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTargets((prev) => {
      const next = new Set<string>();
      let changed = false;
      for (const d of devices) {
        next.add(d.id);
        if (!prev.has(d.id)) changed = true;
      }
      return changed ? next : prev;
    });
  }, [devices]);

  const multi = devices.length > 1;
  const selected = devices.filter((d) => !multi || targets.has(d.id));

  const emit = (files: File[]) => {
    const list = [...files];
    if (list.length === 0 || selected.length === 0) return;
    onFiles(list, selected.map((d) => d.id));
  };

  const sendDraft = () => {
    const text = draft.trim();
    if (!text || selected.length === 0) return;
    onSendText(text, selected.map((d) => d.id));
    setDraft('');
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    emit(Array.from(e.dataTransfer.files));
  };

  const toggle = (id: string) => {
    setTargets((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section className="pd-rise space-y-5">
      <div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">{t('connectedTitle')}</h1>
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-40 pd-dot" />
              <span className="relative inline-flex size-2.5 rounded-full bg-emerald-400" />
            </span>
          </div>
          <button type="button" onClick={onDisconnect} className={`${btnGhost} shrink-0 px-3 py-1.5 text-xs`}>
            <Plugs className="size-3.5" />
            {t('disconnect')}
          </button>
        </div>
        <p className="mt-1 text-sm text-zinc-500">{t('connectedSub')}</p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {multi && <span className="mr-1 text-xs text-zinc-500">{t('sendTo')}</span>}
          {devices.map((d) => {
            const on = targets.has(d.id);
            const Icon = isMobileDevice(d.device) ? DeviceMobile : Desktop;
            if (!multi) {
              return (
                <span
                  key={d.id}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-sm text-zinc-200"
                >
                  <Icon className="size-4 text-zinc-400" />
                  {d.device}
                </span>
              );
            }
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => toggle(d.id)}
                aria-pressed={on}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition ${
                  on
                    ? 'border-emerald-400/50 bg-emerald-400/10 text-emerald-200'
                    : 'border-white/10 bg-white/[0.02] text-zinc-500 hover:border-white/20 hover:text-zinc-300'
                }`}
              >
                <Icon className="size-4" />
                {d.device}
                {on && <Check className="size-3.5" />}
              </button>
            );
          })}
        </div>
      </div>

      <label
        className={`${card} block cursor-pointer border-2 border-dashed transition-colors ${
          dragging
            ? 'border-emerald-400/70 bg-emerald-400/[0.06]'
            : 'border-white/[0.12] bg-white/[0.015] hover:border-white/25'
        }`}
        onDragEnter={(e) => {
          e.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="sr-only"
          aria-label={t('chooseFiles')}
          onChange={(e) => {
            emit(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        <div className="grid place-items-center gap-2.5 px-6 py-10 text-center sm:py-12">
          <div className="grid size-12 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
            <UploadSimple className="size-6" />
          </div>
          <div className="text-[15px] font-medium text-zinc-200">
            {t('dropTitle')}
            <span className="text-zinc-500">{t('dropOr')}</span>
          </div>
          <div className="max-w-[46ch] text-sm leading-relaxed text-zinc-500">{t('dropSub')}</div>
          <span className={`${btnPrimary} mt-1 pointer-events-none`}>{t('chooseFiles')}</span>
        </div>
      </label>

      <div className={`${card} p-4`}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && draft.trim()) {
              e.preventDefault();
              sendDraft();
            }
          }}
          maxLength={50_000}
          rows={3}
          aria-label={t('textPlaceholder')}
          placeholder={t('textPlaceholder')}
          className="w-full resize-y rounded-xl border border-white/[0.08] bg-surface-inset px-3 py-2.5 text-sm leading-relaxed text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-emerald-400/50"
        />
        <div className="mt-2.5 flex items-center justify-between gap-3">
          <span className="hidden text-[11px] text-zinc-600 sm:inline">{t('textShortcut')}</span>
          <button
            type="button"
            className={`${btnPrimary} ml-auto px-4 py-2`}
            disabled={!draft.trim()}
            onClick={sendDraft}
          >
            <PaperPlaneTilt className="size-4" />
            {t('textSend')}
          </button>
        </div>
      </div>
    </section>
  );
}
