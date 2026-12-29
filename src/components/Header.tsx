import { GlobeSimple, Lightning, SlidersHorizontal } from '@phosphor-icons/react';
import { useI18n } from '../i18n';

interface Props {
  onOpenSettings: () => void;
}

export function Header({ onOpenSettings }: Props) {
  const { t, lang, setLang } = useI18n();
  return (
    <header className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-emerald-950">
          <Lightning weight="fill" className="size-5" />
        </div>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight">PeerDrop</div>
          <div className="text-[11px] text-zinc-500">{t('tagline')}</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={t('settings')}
          title={t('settings')}
          className="grid size-9 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-zinc-300 transition hover:border-white/25 hover:text-white"
        >
          <SlidersHorizontal className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
        >
          <GlobeSimple className="size-3.5" />
          {t('langBtn')}
        </button>
      </div>
    </header>
  );
}
