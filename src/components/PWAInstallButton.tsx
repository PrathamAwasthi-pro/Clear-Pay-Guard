import { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  label?: string;
}

export function PWAInstallButton({ label = 'Install App' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;
  if (!isInstallable && !isIOS) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isIOS) {
            setShowIOSGuide(true);
          } else {
            void install();
          }
        }}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-xs font-semibold text-[#1E3A5F] transition-colors hover:bg-[#EFF4F8] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <h2
                id="ios-install-title"
                className="font-display text-base font-semibold text-[#101828]"
              >
                Install ClearPay Guard on iPhone / iPad
              </h2>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install instructions"
                className="rounded-md p-1 text-[#667085] hover:bg-[#F2F4F7]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <ol className="mt-4 space-y-2.5 text-sm text-[#344054]">
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-semibold text-[#667085]">1.</span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Tap the Share button <Share className="h-3.5 w-3.5 text-[#1E3A5F]" aria-hidden="true" /> in Safari.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-semibold text-[#667085]">2.</span>
                <span>Scroll down and select &ldquo;Add to Home Screen&rdquo;.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-semibold text-[#667085]">3.</span>
                <span>Tap &ldquo;Add&rdquo; for offline pre-transaction fraud checks anytime.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162B47]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

interface OfflineIndicatorProps {
  message?: string;
}

export function OfflineIndicator({
  message = 'Offline mode — local fraud rules remain active',
}: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-xs font-medium text-[#92400E]"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
