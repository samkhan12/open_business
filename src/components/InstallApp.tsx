import { useEffect, useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';

// Public GitHub Releases link, filled by the "Build Android app" workflow.
export const ANDROID_APK_URL =
  'https://github.com/samkhan12/open_business/releases/latest/download/idrisian-bros.apk';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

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

  const buttonClass =
    'inline-flex items-center gap-2 rounded-full border border-[#C5A572]/60 px-4 py-2 text-xs font-semibold text-[#F5F3F0] transition hover:bg-[#C5A572] hover:text-[#1B271F]';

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

        <div className="flex flex-wrap items-center gap-2">
          {promptEvent && (
            <button type="button" onClick={install} className={buttonClass}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Install app
            </button>
          )}
          <a href={ANDROID_APK_URL} className={buttonClass} rel="noopener">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download for Android (.apk)
          </a>
          {isIos && (
            <button type="button" onClick={() => setShowIosSteps((v) => !v)} className={buttonClass}>
              <Share className="h-3.5 w-3.5" aria-hidden="true" />
              Add to iPhone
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
