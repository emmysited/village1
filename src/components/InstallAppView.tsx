import { useState } from 'react';
import { BookOpenCheck, Download, Share } from 'lucide-react';

interface InstallAppViewProps {
  isIOS: boolean;
  isInstallable: boolean;
  onInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  onContinue: () => void;
}

export function InstallAppView({
  isIOS,
  isInstallable,
  onInstall,
  onContinue,
}: InstallAppViewProps) {
  const [installing, setInstalling] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);

  async function handleInstallClick() {
    setShowManualHint(false);
    setInstalling(true);
    try {
      const outcome = await onInstall();
      if (outcome === 'accepted') {
        onContinue();
      } else if (outcome === 'unavailable') {
        setShowManualHint(true);
      }
    } finally {
      setInstalling(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-md bg-white border border-[#E2DFD7] rounded-2xl p-7 sm:p-9 shadow-sm text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#14532d] text-white flex items-center justify-center mx-auto mb-5">
          <BookOpenCheck className="w-9 h-9" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-[#18201D] leading-tight">
          Install the Village Register app
        </h1>

        <p className="text-sm sm:text-base text-[#55605B] mt-3">
          Add this register to your home screen so it opens quickly like a regular app.
        </p>

        <div className="mt-7">
          {isIOS ? (
            <div className="rounded-xl bg-[#F4F6F3] border border-[#DCE3DB] px-5 py-5 text-left flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#14532d] text-white flex items-center justify-center shrink-0 mt-0.5">
                <Share className="w-5 h-5" />
              </div>
              <p className="text-sm sm:text-base font-medium text-[#18201D] leading-relaxed">
                Tap the Share icon, then tap Add to Home Screen, then tap Add.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleInstallClick}
                disabled={installing}
                className="w-full min-h-[56px] px-6 py-4 rounded-xl bg-[#14532d] hover:bg-[#166534] active:scale-[0.99] disabled:opacity-60 text-white font-bold text-lg flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-sm"
              >
                <Download className="w-5 h-5" />
                <span>{installing ? 'Opening prompt...' : 'Install App'}</span>
              </button>

              {!isInstallable && showManualHint && (
                <p className="text-xs sm:text-sm text-[#55605B] leading-relaxed pt-1">
                  If your browser did not open the install popup, open your browser menu and choose{' '}
                  <span className="font-semibold text-[#18201D]">Install app</span> or{' '}
                  <span className="font-semibold text-[#18201D]">Add to Home screen</span>.
                </p>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="mt-6 inline-flex items-center justify-center min-h-[44px] px-4 text-sm font-medium text-[#55605B] hover:text-[#18201D] underline underline-offset-4 cursor-pointer"
        >
          Continue in browser
        </button>
      </div>
    </div>
  );
}
