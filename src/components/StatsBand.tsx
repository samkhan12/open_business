import React from 'react';

const STATS = [
  { value: '20,000+', label: 'Bespoke Outfits Crafted' },
  { value: '98%', label: 'First-Time Fit Accuracy' },
  { value: '1,000+', label: 'Premium Fabric Swatches' },
  { value: '98.5%', label: 'On-Time Event Delivery' },
];

/** Trust numbers shown between the page sections and the booking appointment form. */
export function StatsBand() {
  return (
    <section aria-label="Idrisian Bros in numbers" className="border-t border-[#C5A572]/25 bg-[#1B271F] py-12">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        <dl className="grid grid-cols-2 gap-8 text-center lg:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label}>
              <dt className="sr-only">{s.label}</dt>
              <dd className="font-display text-4xl font-bold text-[#C5A572] sm:text-5xl">{s.value}</dd>
              <p aria-hidden="true" className="mt-2 text-xs font-medium uppercase tracking-[0.1em] text-[#F5F3F0]/85 sm:text-sm">
                {s.label}
              </p>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
