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

function AppleIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M16.37 12.62c-.02-2.2 1.8-3.26 1.88-3.31-1.02-1.5-2.6-1.7-3.17-1.73-1.35-.14-2.63.8-3.31.8-.69 0-1.74-.78-2.86-.76-1.47.02-2.82.86-3.58 2.17-1.53 2.65-.39 6.57 1.1 8.72.73 1.05 1.6 2.23 2.74 2.19 1.1-.04 1.52-.71 2.85-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.4 1.2-2.46-.03-.01-2.3-.88-2.36-3.47zM14.2 6.1c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.69-.92 2.68.97.08 1.96-.5 2.56-1.23z" />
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
          <button
            type="button"
            onClick={() => setShowIosSteps((v) => !v)}
            aria-expanded={showIosSteps}
            aria-controls="ios-install-steps"
            className={badgeSolidClass}
          >
            <AppleIcon className="h-6 w-6 shrink-0" />
            <span className="leading-tight">
              <span className="block text-[10px] opacity-75">Get it on</span>
              <span className="block text-sm font-semibold">iPhone &amp; iPad (iOS)</span>
            </span>
          </button>
        </div>
      </div>

      {showIosSteps && (
        <div id="ios-install-steps" className="mt-4 rounded-xl border border-white/10 bg-black/10 p-4">
          <p className="mb-2 flex items-center gap-2 font-semibold text-[#F5F3F0]">
            <Share className="h-4 w-4 text-[#E5C99B]" aria-hidden="true" />
            Install on iPhone or iPad
            {!isIos && <span className="font-normal text-[#F5F3F0]/60">(open this site on your iPhone first)</span>}
          </p>
          <ol className="list-decimal space-y-1 pl-5 text-[#F5F3F0]/80">
            <li>Open this website in Safari (iOS 16.4+ also works in Chrome and Edge).</li>
            <li>Tap the Share button (the square with an up arrow).</li>
            <li>Scroll down and choose “Add to Home Screen”.</li>
            <li>Tap Add. The Idrisian Bros icon now opens the app full screen, like any other app.</li>
          </ol>
        </div>
      )}
      <p className="mt-3 text-[11px] text-[#F5F3F0]/60">
        Android: if your phone blocks the download, allow “Install unknown apps” for your browser once.
      </p>
    </section>
  );
}
