import { useEffect, useRef, useState } from 'react';
import { usePeerDrop } from './hooks/usePeerDrop';
import { useI18n } from './i18n';
import { Header } from './components/Header';
import { ConnectPanel } from './components/ConnectPanel';
import { GuestPanel } from './components/GuestPanel';
import { ConnectedView } from './components/ConnectedView';
import { TransferList } from './components/TransferList';
import { TextList } from './components/TextList';
import { SettingsDialog } from './components/SettingsDialog';

export default function App() {
  const pd = usePeerDrop();
  const { t } = useI18n();
  const connected = pd.phase === 'connected';
  const [settingsOpen, setSettingsOpen] = useState(false);
  const transferRef = useRef<HTMLDivElement>(null);
  const seenTransfers = useRef<Set<string>>(new Set());

  // New transfers land at the top of the list; if the list is scrolled out of
  // view, nudge the page so incoming requests are never missed.
  useEffect(() => {
    const seen = seenTransfers.current;
    const fresh = pd.transfers.filter((x) => !seen.has(x.id));
    seen.clear();
    for (const x of pd.transfers) seen.add(x.id);
    if (fresh.length === 0 || !transferRef.current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    transferRef.current.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  }, [pd.transfers]);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header onOpenSettings={() => setSettingsOpen(true)} />

      {settingsOpen && (
        <SettingsDialog
          onClose={() => setSettingsOpen(false)}
          onApply={() => {
            setSettingsOpen(false);
            if (pd.role === 'guest') pd.retry();
            else pd.newRoom();
          }}
        />
      )}

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        {pd.error === 'httpsNote' ? (
          <GuestPanel code={pd.code} error="httpsNote" onRetry={pd.retry} onHome={() => (window.location.href = window.location.pathname)} />
        ) : connected ? (
          <ConnectedView
            devices={pd.devices}
            onFiles={(files, targets) => pd.sendFiles(files, targets)}
            onSendText={(text, targets) => pd.sendText(text, targets)}
            onDisconnect={pd.disconnect}
          />
        ) : pd.role === 'guest' ? (
          <GuestPanel
            code={pd.code}
            error={pd.error}
            onRetry={pd.retry}
            onHome={() => (window.location.href = window.location.pathname)}
          />
        ) : (
          <ConnectPanel code={pd.code} signaling={pd.signaling} onJoin={pd.joinByCode} onRetry={pd.retry} />
        )}

        {(pd.texts.length > 0 || pd.transfers.length > 0) && (
          <div className="mt-5">
            {/* Capped, internally-scrolling area: the drop zone above never moves,
                newest items stay at the top of the list. */}
            <div
              ref={transferRef}
              className="pd-scroll -mr-1 max-h-[min(52vh,30rem)] space-y-5 overflow-y-auto pr-1"
            >
              {pd.texts.length > 0 && <TextList items={pd.texts} onDismiss={pd.dismissText} />}
              {pd.transfers.length > 0 && (
                <TransferList
                  items={pd.transfers}
                  onAccept={(tid, name, mime) => pd.accept(tid, name, mime)}
                  onDecline={pd.decline}
                  onCancel={pd.cancel}
                  onDismiss={pd.dismiss}
                  onSaveAgain={pd.saveAgain}
                />
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="mx-auto w-full max-w-3xl px-4 pb-10 pt-2 sm:px-6">
        <div className="border-t border-white/[0.06] pt-5">
          <p className="max-w-[70ch] text-xs leading-relaxed text-zinc-500">{t('privacy')}</p>
        </div>
      </footer>
    </div>
  );
}
