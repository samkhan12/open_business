import React from 'react';

/** Line-art of the Lucknow Imambara, shown above the "01. Design & Custom Stitching Studio" section. */
export function ImambaraBanner() {
  return (
    <section aria-label="Lucknow Imambara" className="border-t border-[#C5A572]/25 bg-[#1B271F] pt-8 lg:pt-12">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        <img
          src="/assets/imambara-lucknow.webp"
          alt="Gold line drawing of the Bara Imambara in Lucknow"
          loading="lazy"
          className="mx-auto block h-auto w-full max-w-[1100px] [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_100%)]"
        />
      </div>
    </section>
  );
}
