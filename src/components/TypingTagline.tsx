import React, { useEffect, useState } from 'react';

const LINE_ONE = 'We are Idrisians';
const LINE_TWO = 'Your Fit, Your Style, Your Idrisians';
const TYPE_SPEED_MS = 70;
const PAUSE_BETWEEN_LINES_MS = 350;

/**
 * Typing tagline shown on the right, under the header.
 * Line one is bold and upright, line two is italic and gold.
 */
export function TypingTagline() {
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
    <span className="ml-0.5 inline-block w-[2px] animate-pulse bg-[#C5A572]" aria-hidden="true">
      &nbsp;
    </span>
  );

  return (
    <div className="border-b border-[#C5A572]/15 bg-[#1B271F]">
      <div className="mx-auto max-w-[1280px] px-6 py-2 text-right lg:px-8">
        {/* Screen readers get the full text at once; the typed text is decorative. */}
        <p className="sr-only">
          {LINE_ONE}. {LINE_TWO}
        </p>
        <div aria-hidden="true" className="font-display">
          <p className="min-h-[1.3em] text-2xl font-bold not-italic text-[#F5F3F0] sm:text-3xl lg:text-4xl">
            {lineOne}
            {typingLineOne && cursor}
          </p>
          <p className="min-h-[1.3em] text-xl font-medium italic text-[#C5A572] sm:text-2xl lg:text-3xl">
            {lineTwo}
            {typingLineTwo && cursor}
          </p>
        </div>
      </div>
    </div>
  );
}
