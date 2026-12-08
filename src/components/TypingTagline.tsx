import React, { useEffect, useState } from 'react';

const LINE_ONE = 'We are Idrisians';
const LINE_TWO = 'Your Fit, Your Style, Your Idrisians';
const TYPE_SPEED_MS = 70;
const PAUSE_BETWEEN_LINES_MS = 350;

/**
 * Typing tagline (used at the top of the Imambara story section).
 * Line one is bold and upright, line two is italic and gold.
 */
export function TypingTagline({ className = '', align = 'right', onComplete }: {
  className?: string;
  align?: 'right' | 'center';
  onComplete?: () => void;
}) {
  const [count, setCount] = useState(0);
  const total = LINE_ONE.length + LINE_TWO.length;

  useEffect(() => {
    if (count >= total) return;
    const delay = count === LINE_ONE.length ? PAUSE_BETWEEN_LINES_MS : TYPE_SPEED_MS;
    const timer = window.setTimeout(() => setCount((c) => c + 1), delay);
    return () => window.clearTimeout(timer);
  }, [count, total]);

  useEffect(() => {
    if (count >= total) onComplete?.();
  }, [count, total, onComplete]);

  const lineOne = LINE_ONE.slice(0, Math.min(count, LINE_ONE.length));
  const lineTwo = LINE_TWO.slice(0, Math.max(0, count - LINE_ONE.length));
  const typingLineOne = count < LINE_ONE.length;
  const typingLineTwo = count >= LINE_ONE.length && count < total;

  const cursor = (
    <span className="ml-0.5 inline-block w-[2px] animate-pulse bg-[#E5C99B]" aria-hidden="true">
      &nbsp;
    </span>
  );

  return (
    <div className={`${align === 'center' ? 'text-center' : 'text-right'} ${className}`}>
      {/* Screen readers get the full text at once; the typed text is decorative. */}
      <p className="sr-only">
        {LINE_ONE}. {LINE_TWO}
      </p>
      <div aria-hidden="true" className="font-display">
        <p className="min-h-[1.3em] text-3xl font-bold not-italic text-[#F5F3F0] sm:text-4xl lg:text-5xl">
          {lineOne}
          {typingLineOne && cursor}
        </p>
        <p className="min-h-[1.3em] text-xl font-semibold italic text-[#F0D9A8] sm:text-2xl lg:text-3xl">
          {lineTwo}
          {typingLineTwo && cursor}
        </p>
      </div>
    </div>
  );
}

/** Reveals the family story after the tagline, holds it for ten seconds, then dissolves it. */
export function MagicStoryCopy({ started, className = '' }: { started: boolean; className?: string }) {
  const [phase, setPhase] = useState<'waiting' | 'appearing' | 'holding' | 'disappearing' | 'gone'>('waiting');

  useEffect(() => {
    if (started && phase === 'waiting') setPhase('appearing');
  }, [started, phase]);

  useEffect(() => {
    if (phase === 'appearing') {
      const timer = window.setTimeout(() => setPhase('holding'), 900);
      return () => window.clearTimeout(timer);
    }
    if (phase === 'holding') {
      const timer = window.setTimeout(() => setPhase('disappearing'), 10_000);
      return () => window.clearTimeout(timer);
    }
    if (phase === 'disappearing') {
      const timer = window.setTimeout(() => setPhase('gone'), 1_200);
      return () => window.clearTimeout(timer);
    }
  }, [phase]);

  const phaseClass = phase === 'appearing'
    ? 'story-copy-appear'
    : phase === 'holding'
      ? 'story-copy-hold'
      : phase === 'disappearing'
        ? 'story-copy-disappear'
        : 'story-copy-hidden';

  return (
    <p className={`${className} ${phaseClass}`} aria-live="polite">
      Idrisian Bros has been providing cloth and custom tailoring since 1960. Our craft is older than our shop:
      it is a trade that has been in our family for generations.
    </p>
  );
}
