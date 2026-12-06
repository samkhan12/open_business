import React, { useEffect, useState } from 'react';

const LINE_ONE = 'We are Idrisians';
const LINE_TWO = 'Your Fit, Your Style, Your Idrisians';
const TYPE_SPEED_MS = 70;
const PAUSE_BETWEEN_LINES_MS = 350;

/**
 * Typing tagline shown over the hero background image, top right.
 * Line one is bold and upright, line two is italic and gold.
 */
export function TypingTagline({ className = '' }: { className?: string }) {
  const [count, setCount] = useState(0);
  const total = LINE_ONE.length + LINE_TWO.length;

  useEffect(() => {
    if (count >= total) return;
    const delay = count === LINE_ONE.length ? PAUSE_BETWEEN_LINES_MS : TYPE_SPEED_MS;
    const timer = window.setTimeout(() => setCount((c) => c + 1), delay);
    return () => window.clearTimeout(timer);
  }, [count, total]);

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
    <div
      className={`rounded-xl border border-[#C5A572]/30 bg-[#111914]/60 px-5 py-3 text-right backdrop-blur-[4px] ${className}`}
    >
      {/* Screen readers get the full text at once; the typed text is decorative. */}
      <p className="sr-only">
        {LINE_ONE}. {LINE_TWO}
      </p>
      <div aria-hidden="true" className="font-display [text-shadow:0_2px_10px_rgba(0,0,0,0.9)]">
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
