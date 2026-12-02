import React, { useMemo, useState } from 'react';
import { Check, Minus, Plus, Ruler, Search, ShoppingBag, X } from 'lucide-react';
import {
  FABRIC_CATALOG,
  MENS_FABRIC_GUIDE,
  STYLE_CATEGORY_SHOWCASES,
  STYLE_VISUAL_GUIDES,
  WOMENS_FABRIC_GUIDE,
} from '../data/catalog';
import { getTranslations } from '../i18n/translations';
import type {
  AudienceGender,
  FabricCategory,
  FabricItem,
  LanguageCode,
  ServiceMode,
  StyleCategoryShowcase,
} from '../types/atelier';
import { FabricImage, SwatchSquare } from './FabricArtwork';

interface ClothVaultProps {
  lang: LanguageCode;
  serviceMode: ServiceMode;
  onAddClothToCart: (fabric: FabricItem, quantity: number) => void;
  onTailorWithFabric: (fabric: FabricItem) => void;
  onCustomizeCategory: (gender: AudienceGender, garmentId: string) => void;
}

const CATEGORY_TABS: { id: 'all' | FabricCategory; label: string }[] = [
  { id: 'all', label: 'All Samples' },
  { id: 'shirt', label: 'Shirt' },
  { id: 'pant', label: 'Pant' },
  { id: 'coat-blazer', label: 'Coat & Blazer' },
  { id: 'suit-safari', label: 'Suit & Safari' },
  { id: 'sherwani-kurta', label: 'Sherwani & Kurta' },
  { id: 'womenswear', label: 'Women’s Wear' },
];

export const ClothVault: React.FC<ClothVaultProps> = ({
  lang,
  serviceMode,
  onAddClothToCart,
  onTailorWithFabric,
  onCustomizeCategory,
}) => {
  const t = getTranslations(lang);
  const [guideAudience, setGuideAudience] = useState<AudienceGender>('men');
  const [activeCategory, setActiveCategory] = useState<'all' | FabricCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFabric, setSelectedFabric] = useState<FabricItem | null>(null);
  const [modalQty, setModalQty] = useState<number>(1);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const filteredFabrics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FABRIC_CATALOG.filter((item) => {
      const catMatch = activeCategory === 'all' || item.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.mill.toLowerCase().includes(q) ||
        item.composition.toLowerCase().includes(q) ||
        item.colorName.toLowerCase().includes(q) ||
        item.sampleCode.toLowerCase().includes(q) ||
        item.recommendedFor.some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery]);

  const handleQuickAdd = (fabric: FabricItem, qty: number) => {
    onAddClothToCart(fabric, qty);
    setJustAddedId(fabric.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === fabric.id ? null : curr));
    }, 1400);
  };

  const openDetailModal = (fabric: FabricItem) => {
    setSelectedFabric(fabric);
    setModalQty(1);
  };

  const guideItems = guideAudience === 'men' ? MENS_FABRIC_GUIDE : WOMENS_FABRIC_GUIDE;

  return (
    <section id="cloth-vault" className="border-t border-[#E2E2DE] bg-[#F7F7F5] py-16 lg:py-20">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        {/* Part A: 4 Main Style & Category Showcases */}
        <div className="border-b border-[#E2E2DE] pb-12">
          <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
            {t.clothSectionEyebrow}
          </p>
          <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-[#141517] sm:text-4xl [text-wrap:balance]">
            {t.clothSectionTitle}
          </h2>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#4F5359]">
            {t.clothSectionDesc}
          </p>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {STYLE_CATEGORY_SHOWCASES.map((cat: StyleCategoryShowcase) => (
              <article
                key={cat.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E2E2DE] bg-white"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFEFED]">
                  <FabricImage
                    src={cat.imageUrl}
                    alt={`${cat.title} cloth and style samples`}
                    swatchHex="#2D3035"
                    secondaryHex="#182235"
                    pattern="twill"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <p className="text-xs text-[#5C6066]">
                      {cat.subtitle} · {cat.audience}
                    </p>
                    <h3 className="font-display mt-1 text-2xl font-semibold text-[#141517]">
                      {cat.title}
                    </h3>

                    <div className="mt-4 space-y-2.5 text-xs">
                      <div>
                        <span className="font-semibold text-[#141517]">{t.fabricsAvailableLabel} </span>
                        <span className="text-[#4F5359]">{cat.fabricsIncluded.join(' · ')}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-[#141517]">{t.stylesAvailableLabel} </span>
                        <span className="text-[#4F5359]">{cat.stylesIncluded.join(' · ')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-[#EFEFED] pt-4">
                    <button
                      type="button"
                      onClick={() => onCustomizeCategory('men', cat.targetGarmentId)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#162C25] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3B32]"
                    >
                      <Ruler className="h-3.5 w-3.5" />
                      <span>{t.customizeMenBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onCustomizeCategory(
                          'women',
                          cat.id === 'showcase-shirts'
                            ? 'women-shirt'
                            : cat.id === 'showcase-pants'
                              ? 'women-pant'
                              : cat.id === 'showcase-suits'
                                ? 'women-suit-safari'
                                : 'women-sherwani-indo'
                        )
                      }
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4D4CE] bg-white px-3.5 py-2 text-xs font-semibold text-[#141517] hover:bg-[#EFEFED]"
                    >
                      <span>{t.customizeWomenBtn}</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Part B: Visual Style Guide (Collars, Cuffs, Lapels, Pants & Ethnic Necks with Pictures) */}
        <div className="mt-14 border-b border-[#E2E2DE] pb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
              {t.styleGuideEyebrow}
            </p>
            <h3 className="font-display mt-1 text-2xl font-semibold text-[#141517] sm:text-3xl [text-wrap:balance]">
              {t.styleGuideTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4F5359]">
              {t.styleGuideDesc}
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {STYLE_VISUAL_GUIDES.map((guide) => (
              <article
                key={guide.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E2E2DE] bg-white"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFEFED]">
                  <FabricImage
                    src={guide.imageUrl}
                    alt={`${guide.title} visual style reference`}
                    swatchHex="#D4CDC1"
                    secondaryHex="#2D3035"
                    pattern="solid"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h4 className="font-display text-xl font-semibold text-[#141517]">{guide.title}</h4>
                  <p className="mt-1 text-xs text-[#5C6066]">{guide.simpleSummary}</p>
                  <ul className="mt-4 space-y-2 border-t border-[#EFEFED] pt-3 text-xs">
                    {guide.items.map((opt) => (
                      <li key={opt.name} className="leading-relaxed">
                        <span className="font-semibold text-[#141517]">{opt.name}: </span>
                        <span className="text-[#4F5359]">{opt.plainMeaning}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Part C: Easy Fabric Index by Outfit (Men & Women) */}
        <div className="mt-14 border-b border-[#E2E2DE] pb-12">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
                {t.fabricIndexEyebrow}
              </p>
              <h3 className="font-display mt-1 text-2xl font-semibold text-[#141517] sm:text-3xl">
                {t.fabricIndexTitle}
              </h3>
            </div>
            <div className="inline-flex rounded-lg border border-[#E2E2DE] bg-[#EFEFED] p-1 self-start">
              <button
                type="button"
                onClick={() => setGuideAudience('men')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold ${
                  guideAudience === 'men' ? 'bg-[#162C25] text-white' : 'text-[#4F5359]'
                }`}
              >
                {t.mensFabricsTab}
              </button>
              <button
                type="button"
                onClick={() => setGuideAudience('women')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-xs font-semibold ${
                  guideAudience === 'women' ? 'bg-[#162C25] text-white' : 'text-[#4F5359]'
                }`}
              >
                {t.womensFabricsTab}
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {guideItems.map((entry) => (
              <div key={entry.garment} className="rounded-xl border border-[#E2E2DE] bg-white p-5">
                <h4 className="text-sm font-semibold text-[#141517]">{entry.garment}</h4>
                <p className="mt-2 text-xs leading-relaxed text-[#162C25]">
                  {entry.fabrics.join(' · ')}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#5C6066]">{entry.notes}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Part D: Cloth Samples Grid (Zero Prices — Samples Only) */}
        <div className="mt-14 flex flex-col justify-between gap-6 border-b border-[#E2E2DE] pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
              {t.sampleVaultEyebrow}
            </p>
            <h3 className="font-display mt-1 text-2xl font-semibold text-[#141517] sm:text-3xl">
              {t.sampleVaultTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4F5359]">
              {t.sampleVaultDesc}
            </p>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7075]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label="Search cloth samples"
              className="h-10 w-full rounded-lg border border-[#D8D8D2] bg-white pr-3 pl-9 text-sm text-[#141517] placeholder:text-[#7A7E85] focus:border-[#162C25] focus:outline-none sm:w-64"
            />
          </div>
        </div>

        {/* Cloth & Swatch Texture Spotlight */}
        <div className="mt-6 grid grid-cols-1 overflow-hidden rounded-xl border border-[#E2E2DE] bg-white lg:grid-cols-12">
          <div className="lg:col-span-7 bg-[#1A1815]">
            <img
              src="/assets/aistudio/f3-dXy0daxqJjaghXVVlBKUrYWMEqeLJ1rR_rLh4GZsvnrnGxCDVDYNPG8VFqJC9T7AKPQnjNW_GgpyQcEjfS_lsamr5QMDKIhF69wVcfAO8tN-gPWl0r1xJZFuws0_MMJCF3F7rY_r-kKJF8hhUAynigIkQq8DLO9Ihg8WAfwHv3t4kYsJOiO0nhCT4fD5k_848cd866.jpeg"
              alt="Idrisian Bros suiting wool, pinstripe fabric rolls, cotton-linen bolts, swatch books and hand-basted coat canvas"
              className="h-full w-full object-contain bg-[#161412]"
            />
          </div>
          <div className="flex flex-col justify-between p-6 lg:col-span-5 lg:p-7">
            <div>
              <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
                Cloth &amp; Swatch Table
              </p>
              <h4 className="font-display mt-1.5 text-2xl font-semibold text-[#141517]">
                Touch the Weave Before You Cut
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-[#4F5359]">
                Pick from Italian worsted pinstripes, cool cotton &amp; pure linen bolts, textured tweed &amp; cashmere, or structured suit canvas. Pick free cloth samples below to examine at home during your tailor visit, or see full uncut bolts at our Lucknow showroom.
              </p>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#EFEFED] pt-4 text-xs">
              <div>
                <p className="font-semibold text-[#141517]">Suiting &amp; Blazer Rolls</p>
                <p className="mt-0.5 text-[#5C6066]">Worsted wool, checks, hopsack &amp; 3.5m suit lengths</p>
              </div>
              <div>
                <p className="font-semibold text-[#141517]">Shirting &amp; Summer Cloths</p>
                <p className="mt-0.5 text-[#5C6066]">Egyptian cotton, crisp linen &amp; silk-cotton blends</p>
              </div>
            </div>
          </div>
        </div>

        {/* Sample Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E2DE] bg-[#EFEFED] p-1"
            role="tablist"
            aria-label="Cloth Sample Categories"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-white text-[#141517] shadow-xs'
                      : 'text-[#555960] hover:text-[#141517]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-[#5C6066]">
            {t.showingLabel}{' '}
            <span className="font-mono-tabular font-medium text-[#141517]">{filteredFabrics.length}</span>{' '}
            {t.samplesWord} ·{' '}
            {serviceMode === 'online-home' ? t.homeVisitSampleNote : t.shopVisitSampleNote}
          </p>
        </div>

        {/* 3-Column Sample Grid (No Prices) */}
        {filteredFabrics.length === 0 ? (
          <div className="mt-10 rounded-xl border border-[#E2E2DE] bg-white p-12 text-center">
            <p className="text-base font-medium text-[#141517]">No cloth samples match "{searchQuery}"</p>
            <p className="mt-1 text-sm text-[#5C6066]">
              Try clearing your filter or searching for cotton, linen, pant cloth, wool, or silk.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="mt-4 rounded-lg border border-[#D4D4CE] px-4 py-2 text-xs font-medium text-[#141517] hover:bg-[#EFEFED]"
            >
              Show All Samples
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredFabrics.map((fabric) => {
              const isAdded = justAddedId === fabric.id;
              return (
                <article
                  key={fabric.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#E2E2DE] bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => openDetailModal(fabric)}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFEFED] text-left focus:outline-none"
                    aria-label={`Inspect sample ${fabric.name}`}
                  >
                    <FabricImage
                      src={fabric.imageUrl}
                      alt={fabric.name}
                      swatchHex={fabric.swatchHex}
                      secondaryHex={fabric.secondaryHex}
                      pattern={fabric.pattern}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5C6066]">
                      <span className="truncate">
                        <span className="font-mono-tabular font-medium text-[#141517]">{fabric.sampleCode}</span> · {fabric.mill} ·{' '}
                        <span className="font-mono-tabular">{fabric.weightGsm} GSM</span>
                      </span>
                      <SwatchSquare
                        swatchHex={fabric.swatchHex}
                        secondaryHex={fabric.secondaryHex}
                        pattern={fabric.pattern}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => openDetailModal(fabric)}
                      className="mt-2 text-left text-base font-semibold leading-snug text-[#141517] hover:text-[#162C25]"
                    >
                      {fabric.name}
                    </button>

                    <p className="mt-1.5 text-xs leading-relaxed text-[#5C6066]">
                      {fabric.composition} · {fabric.weave} · Good for {fabric.recommendedFor.join(', ')}
                    </p>

                    <div className="mt-auto pt-4">
                      <div className="flex items-center justify-between border-t border-[#EFEFED] pt-3 text-xs">
                        <span className="font-medium text-[#162C25]">Sample · {fabric.colorName}</span>
                        <span className="font-mono-tabular text-[#5C6066]">{fabric.widthInches}" wide</span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleQuickAdd(fabric, 1)}
                          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4D4CE] bg-white px-3 py-2.5 text-xs font-medium text-[#141517] transition-colors hover:bg-[#EFEFED]"
                        >
                          {isAdded ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#162C25]" />
                              <span>{t.sampleAddedBtn}</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>{t.requestSampleBtn}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onTailorWithFabric(fabric)}
                          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#162C25] px-3 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#1E3B32]"
                        >
                          <Ruler className="h-3.5 w-3.5" />
                          <span>{t.customizeStyleBtn}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Price-Free Sample Detail Modal */}
      {selectedFabric && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fabric-modal-title"
        >
          <div className="relative grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-xl border border-[#E2E2DE] bg-white shadow-xl md:grid-cols-2">
            <button
              type="button"
              onClick={() => setSelectedFabric(null)}
              aria-label="Close cloth sample detail"
              className="absolute top-4 right-4 z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E2DE] bg-white text-[#141517] hover:bg-[#EFEFED]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="aspect-[4/3] bg-[#EFEFED] md:aspect-auto md:h-full">
              <FabricImage
                src={selectedFabric.imageUrl}
                alt={selectedFabric.name}
                swatchHex={selectedFabric.swatchHex}
                secondaryHex={selectedFabric.secondaryHex}
                pattern={selectedFabric.pattern}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-col justify-between p-6 lg:p-8">
              <div>
                <p className="text-xs text-[#5C6066]">
                  Sample {selectedFabric.sampleCode} · {selectedFabric.mill}
                </p>
                <h3
                  id="fabric-modal-title"
                  className="font-display mt-1 text-2xl font-semibold text-[#141517]"
                >
                  {selectedFabric.name}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#4F5359]">
                  {selectedFabric.description}
                </p>

                <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-[#EFEFED] py-4 text-xs">
                  <div>
                    <dt className="text-[#6B7075]">Material</dt>
                    <dd className="mt-0.5 font-medium text-[#141517]">{selectedFabric.composition}</dd>
                  </div>
                  <div>
                    <dt className="text-[#6B7075]">Thickness &amp; Width</dt>
                    <dd className="font-mono-tabular mt-0.5 font-medium text-[#141517]">
                      {selectedFabric.weightGsm} GSM · {selectedFabric.widthInches}" wide
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6B7075]">Feel &amp; Shade</dt>
                    <dd className="mt-0.5 flex items-center gap-2 font-medium text-[#141517]">
                      <SwatchSquare
                        swatchHex={selectedFabric.swatchHex}
                        secondaryHex={selectedFabric.secondaryHex}
                        pattern={selectedFabric.pattern}
                      />
                      <span>{selectedFabric.weave} · {selectedFabric.colorName}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6B7075]">Best For</dt>
                    <dd className="mt-0.5 font-medium text-[#141517]">
                      {selectedFabric.recommendedFor.join(', ')}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#4F5359]">
                    How Many Samples ({selectedFabric.unitLabel})
                  </span>

                  <div className="inline-flex items-center rounded-lg border border-[#D4D4CE]">
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease sample quantity"
                      className="flex h-9 w-9 items-center justify-center text-[#141517] hover:bg-[#EFEFED]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-tabular min-w-[3.5rem] text-center text-xs font-medium text-[#141517]">
                      {modalQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => Math.min(10, q + 1))}
                      aria-label="Increase sample quantity"
                      className="flex h-9 w-9 items-center justify-center text-[#141517] hover:bg-[#EFEFED]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      onAddClothToCart(selectedFabric, modalQty);
                      setSelectedFabric(null);
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#141517] bg-white px-4 py-3 text-xs font-semibold text-[#141517] hover:bg-[#EFEFED]"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>{t.requestSampleBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const fab = selectedFabric;
                      setSelectedFabric(null);
                      onTailorWithFabric(fab);
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#162C25] px-4 py-3 text-xs font-semibold text-white hover:bg-[#1E3B32]"
                  >
                    <Ruler className="h-4 w-4" />
                    <span>{t.customizeStyleBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
