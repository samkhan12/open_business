import { useEffect, useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';

// Public GitHub Releases link, filled by the "Build Android app" workflow.
export const ANDROID_APK_URL =
  'https://github.com/samkhan12/open_business/releases/latest/download/idrisian-bros.apk';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

function AndroidIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M17.6 9.48l1.84-3.18a.64.64 0 0 0-1.1-.64l-1.87 3.24a11.43 11.43 0 0 0-8.94 0L5.66 5.66a.64.64 0 0 0-1.1.64L6.4 9.48A10.78 10.78 0 0 0 1 18h22a10.78 10.78 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z" />
    </svg>
  );
}

export function InstallApp() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showIosSteps, setShowIosSteps] = useState(false);

  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isStandalone || installed) return null;

  const install = async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    await promptEvent.userChoice;
    setPromptEvent(null);
  };

  const badgeSolidClass =
    'inline-flex items-center gap-3 rounded-xl border border-[#C5A572] bg-[#C5A572] px-4 py-2 text-left text-[#1B271F] transition hover:-translate-y-0.5 hover:bg-[#E5C99B]';

  return (
    <section
      aria-label="Get the Idrisian Bros app"
      className="mt-8 rounded-2xl border border-white/15 bg-white/5 p-5 text-xs text-[#F5F3F0]/85"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <Smartphone className="mt-0.5 h-5 w-5 text-[#E5C99B]" aria-hidden="true" />
          <div>
            <p className="font-display text-base font-semibold text-[#F5F3F0]">Get the Idrisian Bros app</p>
            <p className="mt-1 text-[#F5F3F0]/75">
              Book measurements, order cloth and reach us faster. Free, no app store needed.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {promptEvent && (
            <button type="button" onClick={install} className={badgeSolidClass}>
              <Download className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span className="leading-tight">
                <span className="block text-[10px] opacity-75">Add to home screen</span>
                <span className="block text-sm font-semibold">Install app</span>
              </span>
            </button>
          )}
          <a href={ANDROID_APK_URL} className={badgeSolidClass} rel="noopener">
            <AndroidIcon className="h-6 w-6 shrink-0" />
            <span className="leading-tight">
              <span className="block text-[10px] opacity-75">Download for</span>
              <span className="block text-sm font-semibold">Android (.apk)</span>
            </span>
          </a>
          {isIos && (
            <button type="button" onClick={() => setShowIosSteps((v) => !v)} className={badgeSolidClass}>
              <Share className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span className="leading-tight">
                <span className="block text-[10px] opacity-75">Add to home screen</span>
                <span className="block text-sm font-semibold">iPhone</span>
              </span>
            </button>
          )}
        </div>
      </div>

      {isIos && showIosSteps && (
        <ol className="mt-4 list-decimal space-y-1 pl-5 text-[#F5F3F0]/80">
          <li>Open this site in Safari.</li>
          <li>Tap the Share button at the bottom of the screen.</li>
          <li>Choose “Add to Home Screen”, then tap Add.</li>
        </ol>
      )}
      <p className="mt-3 text-[11px] text-[#F5F3F0]/60">
        Android: if your phone blocks the download, allow “Install unknown apps” for your browser once.
      </p>
    </section>
  );
}
