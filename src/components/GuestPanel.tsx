import { ArrowCounterClockwise, HouseSimple, WarningCircle } from '@phosphor-icons/react';
import { useI18n } from '../i18n';
import { btnGhost, btnPrimary, card } from './ui';

interface Props {
  code: string;
  error: string | null;
  onRetry: () => void;
  onHome: () => void;
}

export function GuestPanel({ code, error, onRetry, onHome }: Props) {
  const { t } = useI18n();

  if (error) {
    return (
      <section className={`${card} pd-rise p-6 sm:p-8`}>
        <div className="flex flex-col items-start gap-4">
          <div className="grid size-11 place-items-center rounded-xl bg-rose-400/10 text-rose-300">
            <WarningCircle className="size-6" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{t('errTitle')}</h1>
            <p className="mt-1.5 max-w-[52ch] text-sm leading-relaxed text-zinc-400">
              {t(
                ['errRoom', 'errIce', 'errNet', 'errServer', 'errFallback', 'httpsNote'].includes(error)
                  ? error
                  : 'errFallback',
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} onClick={onRetry}>
              <ArrowCounterClockwise className="size-4" />
              {t('retry')}
            </button>
            <button type="button" className={btnGhost} onClick={onHome}>
              <HouseSimple className="size-4" />
              {t('backHome')}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={`${card} pd-rise p-8 sm:p-10`}>
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="pd-spin block size-10 rounded-full border-2 border-white/10 border-t-emerald-400" />
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-100">
            {t('joining')} <span className="font-mono tracking-[0.2em] text-emerald-300">{code}</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{t('joiningSub')}</p>
        </div>
      </div>
    </section>
  );
}
