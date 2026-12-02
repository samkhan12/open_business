import React, { useState } from 'react';
import { ChevronDown, Mail, Phone } from 'lucide-react';
import { STORE_CONTACT } from '../data/catalog';
import { getTranslations } from '../i18n/translations';
import type { LanguageCode } from '../types/atelier';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-cloths',
    question: 'Can I buy uncut shirt cloth, pant cloth, or 3.5m suit packs without stitching?',
    answer:
      'Yes! You can buy soft Egyptian cotton for shirts, gabardine or TR cloth for pants, 3.5-meter boxed suit packs, or silk by the meter — even if you do not want stitching right now.',
  },
  {
    id: 'faq-inhouse',
    question: 'How does the Home Visit Measurement work for men and women?',
    answer:
      'When you pick Home Visit, our experienced tailor (or female tailor specialist for women) comes to your home or office at your chosen date and time with a measuring tape and cloth sample books. Your sizes stay saved for future orders.',
  },
  {
    id: 'faq-offline',
    question: 'Can I visit your Lucknow shop in person to touch the cloth and give my size?',
    answer: `Yes. Visit ${STORE_CONTACT.address} (open Mon–Sun, 10:30 AM – 8:30 PM) to touch full rolls of cloth, pick your style, and get measured right in our shop.`,
  },
  {
    id: 'faq-garments',
    question: 'Which outfits do you stitch for men and women?',
    answer:
      'For men: shirts, pants, coats, blazers, 2-piece & 3-piece suits, safari suits, sherwanis, and kurta pajamas. For women: shirts/tops, pants & wide palazzos, blazers & coats, kurtis, salwar & sharara suits, saree blouses, dresses, gowns, and bridal lehengas.',
  },
  {
    id: 'faq-cmt',
    question: 'Can I give my own cloth just for stitching?',
    answer:
      'Yes! In Step 2 of the Custom Stitch section, pick "Use My Own Cloth". You can drop your cloth at our Dandaiya Bazaar shop or give it to our tailor during your home visit.',
  },
  {
    id: 'faq-turnaround',
    question: 'How many days does stitching take, and do you fix minor fit changes?',
    answer:
      'Shirts and saree blouses usually take 7 days, pants and kurtis take 8–10 days, and coats, suits, sherwanis, and lehengas take 14–18 days. Free minor fit adjustments are included after delivery.',
  },
  {
    id: 'faq-contact',
    question: 'How do I reach Idrisian Bros quickly for an urgent order?',
    answer: `Every booking and design request is saved and routed to ${STORE_CONTACT.email}. For quick help or urgent wedding/event stitching, call or WhatsApp ${STORE_CONTACT.phone}.`,
  },
];

interface FaqSectionProps {
  lang: LanguageCode;
}

export const FaqSection: React.FC<FaqSectionProps> = ({ lang }) => {
  const t = getTranslations(lang);
  const [openId, setOpenId] = useState<string>('faq-cloths');

  return (
    <section id="faqs" className="border-t border-[#E2E2DE] bg-[#F7F7F5] py-16 lg:py-20">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left Header & Direct Contact Card */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
              {t.faqEyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-[#141517] sm:text-4xl [text-wrap:balance]">
              {t.faqTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4F5359]">
              {t.faqDesc}
            </p>

            <div className="mt-6 rounded-xl border border-[#E2E2DE] bg-white p-5 text-xs">
              <p className="font-semibold text-[#141517]">{t.faqDirectHelp}</p>
              <p className="mt-1 text-[#5C6066]">{STORE_CONTACT.address}</p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <a
                  href={`mailto:${STORE_CONTACT.email}?subject=${encodeURIComponent('Idrisian Bros — Customer Question')}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#162C25] px-3.5 py-2 font-semibold text-white hover:bg-[#1E3B32]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>{STORE_CONTACT.email}</span>
                </a>
                <a
                  href="tel:+918853584405"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4CE] bg-white px-3.5 py-2 font-mono-tabular font-semibold text-[#141517] hover:bg-[#EFEFED]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>{STORE_CONTACT.phone}</span>
                </a>
              </div>
            </div>
          </div>

          {/* Right Accordion */}
          <div className="divide-y divide-[#E2E2DE] rounded-xl border border-[#E2E2DE] bg-white lg:col-span-7">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? '' : item.id)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-[#F7F7F5]"
                  >
                    <span className="text-sm font-semibold text-[#141517]">{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#5C6066] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-xs leading-relaxed text-[#4F5359]">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
