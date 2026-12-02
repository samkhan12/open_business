import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Home, Mail, MapPin, Phone, Plus, Ruler, Scissors, Trash2, UserCheck } from 'lucide-react';
import {
  CENTRE_BRANCHES,
  FABRIC_CATALOG,
  GARMENT_TEMPLATES,
  MEASUREMENT_FIELDS,
  STORE_CONTACT,
  STYLE_VISUAL_GUIDES,
  TIME_SLOTS,
} from '../data/catalog';
import { getTranslations } from '../i18n/translations';
import type {
  AudienceGender,
  CustomStyleDetail,
  FabricItem,
  LanguageCode,
  MeasurementProfile,
  OrderRecord,
  ServiceMode,
  TailoringCartItem,
} from '../types/atelier';
import { FabricImage, SwatchSquare } from './FabricArtwork';

export interface AssistantStudioPreset {
  gender: AudienceGender;
  garmentId: string;
  fabricId?: string;
  ownFabricNote?: string;
  styleSelections?: Record<string, string>;
  customStyleDetails?: CustomStyleDetail[];
  monogram?: string;
  tailoringNotes?: string;
  stamp: number;
}

interface TailoringStudioProps {
  lang: LanguageCode;
  serviceMode: ServiceMode;
  isOwner?: boolean;
  preselectedFabric: FabricItem | null;
  preselectedCategory: { gender: AudienceGender; garmentId: string } | null;
  preselectedProfile: MeasurementProfile | null;
  assistantPreset?: AssistantStudioPreset | null;
  profiles: MeasurementProfile[];
  onAddTailoringToCart: (item: TailoringCartItem) => void;
  onDirectSubmitRequest: (payload: {
    mode: ServiceMode;
    clientName: string;
    phone: string;
    email: string;
    address: string;
    centreBranch?: string;
    paymentMethod: 'Confirm at Centre' | 'Confirm on Call / Email' | 'Cash on Delivery';
    item: TailoringCartItem;
  }) => Promise<OrderRecord>;
  onSaveProfile: (profile: Omit<MeasurementProfile, 'id' | 'updatedAt'>) => Promise<MeasurementProfile>;
}

const CUSTOM_STYLE_CATEGORY_PRESETS = [
  'Button Style / Color',
  'Inner Lining Color / Cloth',
  'Pocket Style',
  'Piping / Embroidery',
  'Stole / Dupatta Finish',
  'Pant / Pajama Fit',
  'Blouse Back / Pads',
];

export const TailoringStudio: React.FC<TailoringStudioProps> = ({
  lang,
  serviceMode,
  isOwner = false,
  preselectedFabric,
  preselectedCategory,
  preselectedProfile,
  assistantPreset,
  profiles,
  onAddTailoringToCart,
  onDirectSubmitRequest,
  onSaveProfile,
}) => {
  const t = getTranslations(lang);
  const [gender, setGender] = useState<AudienceGender>('men');
  const genderGarments = useMemo(
    () => GARMENT_TEMPLATES.filter((g) => g.gender === gender),
    [gender]
  );

  const [selectedGarmentId, setSelectedGarmentId] = useState<string>('men-shirt');
  const selectedGarment = useMemo(
    () => genderGarments.find((g) => g.id === selectedGarmentId) || genderGarments[0],
    [genderGarments, selectedGarmentId]
  );

  const relevantVisualGuides = useMemo(() => {
    const matched = STYLE_VISUAL_GUIDES.filter((g) =>
      g.relatedGarments.includes(selectedGarment.id)
    );
    return matched.length > 0 ? matched : [STYLE_VISUAL_GUIDES[0], STYLE_VISUAL_GUIDES[1]];
  }, [selectedGarment.id]);

  const [fabricSource, setFabricSource] = useState<'vault' | 'client-own'>('vault');
  const [selectedFabricId, setSelectedFabricId] = useState<string>(FABRIC_CATALOG[0].id);
  const [ownFabricNote, setOwnFabricNote] = useState<string>('My Own Cloth (Stitch Only)');
  const [styleSelections, setStyleSelections] = useState<Record<string, string>>({});

  // User-added extra style categories & details
  const [customStyleDetails, setCustomStyleDetails] = useState<CustomStyleDetail[]>([]);
  const [newStyleCategory, setNewStyleCategory] = useState<string>('Button Style / Color');
  const [newStyleValue, setNewStyleValue] = useState<string>('');
  const [monogram, setMonogram] = useState<string>('');
  const [tailoringNotes, setTailoringNotes] = useState<string>('');

  const [measurementMethod, setMeasurementMethod] = useState<
    'online-in-house' | 'offline-centre' | 'saved-profile' | 'custom-entered'
  >(serviceMode === 'online-home' ? 'online-in-house' : 'offline-centre');

  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [unit, setUnit] = useState<'in' | 'cm'>('in');
  const [customMeasures, setCustomMeasures] = useState<Record<string, number>>({});
  const [saveProfileName, setSaveProfileName] = useState('');
  const [saveProfilePhone, setSaveProfilePhone] = useState('');

  // Visit scheduling fields
  const [visitDate, setVisitDate] = useState<string>('2026-12-01');
  const [visitSlot, setVisitSlot] = useState<string>(TIME_SLOTS[1]);
  const [visitAddress, setVisitAddress] = useState<string>('');
  const [centreBranch, setCentreBranch] = useState<string>(CENTRE_BRANCHES[0]);
  const [tailorPreference, setTailorPreference] = useState<'master-cutter' | 'female-specialist' | 'any'>(
    'master-cutter'
  );

  // Direct email/request submission fields inside Customize section
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [submittingDirect, setSubmittingDirect] = useState(false);
  const [directOrderResult, setDirectOrderResult] = useState<OrderRecord | null>(null);
  const [directError, setDirectError] = useState('');
  const [addedBanner, setAddedBanner] = useState<string>('');

  useEffect(() => {
    const first = GARMENT_TEMPLATES.find((g) => g.gender === gender);
    if (first && !genderGarments.some((g) => g.id === selectedGarmentId)) {
      setSelectedGarmentId(first.id);
    }
    setTailorPreference(gender === 'women' ? 'female-specialist' : 'master-cutter');
  }, [gender, genderGarments, selectedGarmentId]);

  useEffect(() => {
    const defaults: Record<string, string> = {};
    for (const group of selectedGarment.styleGroups) {
      defaults[group.id] = group.choices[0];
    }
    setStyleSelections(defaults);

    const mDefaults: Record<string, number> = {};
    for (const key of selectedGarment.measurementKeys) {
      const def = MEASUREMENT_FIELDS[key];
      if (def) {
        mDefaults[key] = unit === 'in' ? def.defaultInches : Number((def.defaultInches * 2.54).toFixed(1));
      }
    }
    setCustomMeasures(mDefaults);
  }, [selectedGarment, unit]);

  useEffect(() => {
    if (preselectedFabric) {
      setFabricSource('vault');
      setSelectedFabricId(preselectedFabric.id);
      if (preselectedFabric.category === 'womenswear') {
        setGender('women');
      } else if (preselectedFabric.category === 'shirt') {
        setGender('men');
        setSelectedGarmentId('men-shirt');
      } else if (preselectedFabric.category === 'pant') {
        setGender('men');
        setSelectedGarmentId('men-pant');
      } else if (preselectedFabric.category === 'coat-blazer') {
        setGender('men');
        setSelectedGarmentId('men-coat-blazer');
      } else if (preselectedFabric.category === 'suit-safari') {
        setGender('men');
        setSelectedGarmentId('men-2pc-suit');
      } else if (preselectedFabric.category === 'sherwani-kurta') {
        setGender('men');
        setSelectedGarmentId('men-sherwani');
      }
    }
  }, [preselectedFabric]);

  useEffect(() => {
    if (preselectedCategory) {
      setGender(preselectedCategory.gender);
      setSelectedGarmentId(preselectedCategory.garmentId);
    }
  }, [preselectedCategory]);

  useEffect(() => {
    if (preselectedProfile) {
      setGender(preselectedProfile.gender);
      setMeasurementMethod('saved-profile');
      setSelectedProfileId(preselectedProfile.id);
    }
  }, [preselectedProfile]);

  useEffect(() => {
    if (!assistantPreset) return;
    setGender(assistantPreset.gender);
    setSelectedGarmentId(assistantPreset.garmentId);
    if (assistantPreset.ownFabricNote) {
      setFabricSource('client-own');
      setOwnFabricNote(assistantPreset.ownFabricNote);
    } else if (assistantPreset.fabricId) {
      setFabricSource('vault');
      setSelectedFabricId(assistantPreset.fabricId);
    }
    if (assistantPreset.styleSelections) {
      setStyleSelections((prev) => ({ ...prev, ...assistantPreset.styleSelections }));
    }
    if (assistantPreset.customStyleDetails) {
      setCustomStyleDetails(assistantPreset.customStyleDetails);
    }
    if (assistantPreset.monogram !== undefined) {
      setMonogram(assistantPreset.monogram);
    }
    if (assistantPreset.tailoringNotes !== undefined) {
      setTailoringNotes(assistantPreset.tailoringNotes);
    }
  }, [assistantPreset]);

  useEffect(() => {
    setMeasurementMethod((prev) => {
      if (prev === 'saved-profile' || prev === 'custom-entered') return prev;
      return serviceMode === 'online-home' ? 'online-in-house' : 'offline-centre';
    });
  }, [serviceMode]);

  const matchingProfiles = useMemo(
    () => profiles.filter((p) => p.gender === gender),
    [profiles, gender]
  );

  useEffect(() => {
    if (matchingProfiles.length > 0 && !matchingProfiles.some((p) => p.id === selectedProfileId)) {
      setSelectedProfileId(matchingProfiles[0].id);
    }
  }, [matchingProfiles, selectedProfileId]);

  const selectedFabric = useMemo(
    () => FABRIC_CATALOG.find((f) => f.id === selectedFabricId) || FABRIC_CATALOG[0],
    [selectedFabricId]
  );

  const handleAddCustomStyle = () => {
    const cat = newStyleCategory.trim();
    const val = newStyleValue.trim();
    if (!cat || !val) return;
    setCustomStyleDetails((prev) => [...prev, { category: cat, value: val }]);
    setNewStyleValue('');
  };

  const handleRemoveCustomStyle = (idx: number) => {
    setCustomStyleDetails((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildTailoringItem = async (): Promise<TailoringCartItem> => {
    let profileIdToUse = selectedProfileId;
    let profileNameToUse = matchingProfiles.find((p) => p.id === selectedProfileId)?.clientName;

    if (
      isOwner &&
      measurementMethod === 'custom-entered' &&
      saveProfileName.trim() &&
      saveProfilePhone.trim()
    ) {
      const saved = await onSaveProfile({
        clientName: saveProfileName.trim(),
        phone: saveProfilePhone.trim(),
        gender,
        unit,
        source: 'self',
        fitPreference: 'Tailored Classic',
        measurements: customMeasures,
        notes: `Saved while designing ${selectedGarment.name}.`,
      });
      profileIdToUse = saved.id;
      profileNameToUse = saved.clientName;
    }

    return {
      id: `tailor-${Date.now()}`,
      kind: 'tailoring',
      garmentId: selectedGarment.id,
      garmentName: selectedGarment.name,
      gender,
      fabricSource,
      fabricId: fabricSource === 'vault' ? selectedFabric.id : undefined,
      fabricName:
        fabricSource === 'vault'
          ? `${selectedFabric.name} (${selectedFabric.sampleCode})`
          : ownFabricNote || 'Own Cloth (Stitch Only)',
      fabricMeters: selectedGarment.requiredMeters,
      styleSelections: { ...styleSelections },
      customStyleDetails: customStyleDetails.length > 0 ? [...customStyleDetails] : undefined,
      monogram: monogram.trim() || undefined,
      tailoringNotes: tailoringNotes.trim() || undefined,
      measurementMethod,
      measurementProfileId: measurementMethod === 'saved-profile' ? profileIdToUse : undefined,
      measurementProfileName: measurementMethod === 'saved-profile' ? profileNameToUse : undefined,
      customMeasurements: measurementMethod === 'custom-entered' ? { ...customMeasures } : undefined,
      measurementUnit: measurementMethod === 'custom-entered' ? unit : undefined,
      visitAddress: measurementMethod === 'online-in-house' ? visitAddress.trim() : undefined,
      visitDate:
        measurementMethod === 'online-in-house' || measurementMethod === 'offline-centre'
          ? visitDate
          : undefined,
      visitSlot:
        measurementMethod === 'online-in-house' || measurementMethod === 'offline-centre'
          ? visitSlot
          : undefined,
      tailorPreference: measurementMethod === 'online-in-house' ? tailorPreference : undefined,
      centreBranch: measurementMethod === 'offline-centre' ? centreBranch : undefined,
    };
  };

  const handleAddToBag = async () => {
    const item = await buildTailoringItem();
    onAddTailoringToCart(item);
    setAddedBanner(`${selectedGarment.name} added to your Request Bag.`);
    window.setTimeout(() => setAddedBanner(''), 3000);
  };

  const handleRaiseRequestNow = async (e: React.FormEvent) => {
    e.preventDefault();
    setDirectError('');
    if (!clientName.trim() || !clientPhone.trim()) {
      setDirectError('Please enter your name and phone number first.');
      return;
    }
    if (measurementMethod === 'online-in-house' && !visitAddress.trim()) {
      setDirectError('Please enter your home or office address for the tailor visit.');
      return;
    }

    setSubmittingDirect(true);
    try {
      const item = await buildTailoringItem();
      const order = await onDirectSubmitRequest({
        mode: measurementMethod === 'offline-centre' ? 'offline-centre' : 'online-home',
        clientName: clientName.trim(),
        phone: clientPhone.trim(),
        email: clientEmail.trim(),
        address:
          measurementMethod === 'online-in-house'
            ? visitAddress.trim()
            : `${centreBranch} (Shop Visit Measurement)`,
        centreBranch: measurementMethod === 'offline-centre' ? centreBranch : undefined,
        paymentMethod:
          measurementMethod === 'offline-centre' ? 'Confirm at Centre' : 'Confirm on Call / Email',
        item,
      });
      setDirectOrderResult(order);
    } catch (err) {
      setDirectError(err instanceof Error ? err.message : 'Unable to send your request right now.');
    } finally {
      setSubmittingDirect(false);
    }
  };

  const buildCustomMailto = (order?: OrderRecord) => {
    const presetLines = Object.entries(styleSelections)
      .map(([k, v]) => `  - ${k}: ${v}`)
      .join('\n');
    const customLines = customStyleDetails
      .map((d) => `  - ${d.category}: ${d.value}`)
      .join('\n');
    const measureLines =
      measurementMethod === 'custom-entered'
        ? Object.entries(customMeasures)
            .map(([k, v]) => `${k}: ${v}${unit}`)
            .join(', ')
        : measurementMethod === 'saved-profile'
          ? `Saved Size Card: ${matchingProfiles.find((p) => p.id === selectedProfileId)?.clientName || selectedProfileId}`
          : measurementMethod === 'online-in-house'
            ? `Home Visit on ${visitDate} (${visitSlot}) at ${visitAddress || 'Address TBD'}`
            : `Shop Visit on ${visitDate} (${visitSlot}) at ${centreBranch}`;

    const subject = order
      ? `Custom Tailoring Request ${order.orderNumber} — ${selectedGarment.name} (${order.clientName})`
      : `Custom Tailoring Request — ${selectedGarment.name}`;

    const body = [
      `Idrisian Bros — Custom Tailoring Details`,
      order ? `Request ID: ${order.orderNumber}` : '',
      `Client: ${order?.clientName || clientName || 'N/A'}`,
      `Phone: ${order?.phone || clientPhone || 'N/A'}`,
      `Client Email: ${order?.email || clientEmail || 'N/A'}`,
      `For: ${gender === 'men' ? 'Men' : 'Women'}`,
      `Outfit: ${selectedGarment.name}`,
      `Cloth Choice: ${fabricSource === 'vault' ? `${selectedFabric.name} (${selectedFabric.sampleCode})` : ownFabricNote}`,
      `Cloth Needed: ${selectedGarment.requiredMeters}m`,
      `\nPicked Styles:\n${presetLines}`,
      customLines ? `\nExtra Style Wishes:\n${customLines}` : '',
      monogram.trim() ? `\nName Initials (Monogram): ${monogram.trim()}` : '',
      tailoringNotes.trim() ? `\nExtra Notes: ${tailoringNotes.trim()}` : '',
      `\nMeasurement Details:\n${measureLines}`,
    ]
      .filter(Boolean)
      .join('\n');

    return `mailto:${STORE_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <section id="tailoring-studio" className="border-t border-[#E2E2DE] bg-white py-16 lg:py-20">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        {/* Header & Gender Switch */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#E2E2DE] pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
              {t.studioEyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-[#141517] sm:text-4xl [text-wrap:balance]">
              {t.studioTitle}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4F5359]">
              {t.studioDesc}
            </p>
          </div>

          <div
            className="inline-flex rounded-lg border border-[#E2E2DE] bg-[#EFEFED] p-1 self-start"
            role="tablist"
            aria-label="Men or Women Tailoring"
          >
            <button
              type="button"
              role="tab"
              aria-selected={gender === 'men'}
              onClick={() => setGender('men')}
              className={`whitespace-nowrap shrink-0 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                gender === 'men' ? 'bg-[#162C25] text-white' : 'text-[#4F5359] hover:text-[#141517]'
              }`}
            >
              {t.mensCustomTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={gender === 'women'}
              onClick={() => setGender('women')}
              className={`whitespace-nowrap shrink-0 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                gender === 'women' ? 'bg-[#162C25] text-white' : 'text-[#4F5359] hover:text-[#141517]'
              }`}
            >
              {t.womensCustomTab}
            </button>
          </div>
        </div>

        {/* Main 2-Column Studio Grid */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Configuration Column */}
          <div className="space-y-8 lg:col-span-8">
            {/* Step 1: Garment Type */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6066]">
                {t.step1Title} ({gender === 'men' ? t.mensCustomTab : t.womensCustomTab})
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {genderGarments.map((garment) => {
                  const active = garment.id === selectedGarment.id;
                  return (
                    <button
                      key={garment.id}
                      type="button"
                      onClick={() => setSelectedGarmentId(garment.id)}
                      className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                        active
                          ? 'border-[#162C25] bg-[#162C25]/[0.04]'
                          : 'border-[#E2E2DE] bg-[#F7F7F5] hover:border-[#BDBDB5]'
                      }`}
                    >
                      <div>
                        <p className="text-[11px] text-[#5C6066]">{garment.categoryLabel}</p>
                        <p className="mt-1 text-sm font-semibold text-[#141517]">{garment.name}</p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#5C6066]">
                          {garment.description}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-[#E2E2DE] pt-2.5 text-xs">
                        <span className="font-mono-tabular text-[#162C25]">
                          ~{garment.requiredMeters}m cloth needed
                        </span>
                        <span className="font-mono-tabular text-[#5C6066]">
                          Ready in ~{garment.estimatedDays} days
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Cloth Sample Selection */}
            <div className="border-t border-[#EFEFED] pt-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6066]">
                  {t.step2Title} (~{selectedGarment.requiredMeters}m needed)
                </h3>
                <div className="inline-flex rounded-lg border border-[#E2E2DE] bg-[#EFEFED] p-0.5">
                  <button
                    type="button"
                    onClick={() => setFabricSource('vault')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                      fabricSource === 'vault' ? 'bg-white text-[#141517] shadow-xs' : 'text-[#5C6066]'
                    }`}
                  >
                    Choose From Our Cloths
                  </button>
                  <button
                    type="button"
                    onClick={() => setFabricSource('client-own')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                      fabricSource === 'client-own' ? 'bg-white text-[#141517] shadow-xs' : 'text-[#5C6066]'
                    }`}
                  >
                    Use My Own Cloth
                  </button>
                </div>
              </div>

              {fabricSource === 'vault' ? (
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {FABRIC_CATALOG.map((fab) => {
                    const active = fab.id === selectedFabric.id;
                    return (
                      <button
                        key={fab.id}
                        type="button"
                        onClick={() => setSelectedFabricId(fab.id)}
                        className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors ${
                          active
                            ? 'border-[#162C25] bg-[#162C25]/[0.04]'
                            : 'border-[#E2E2DE] bg-white hover:bg-[#F7F7F5]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <SwatchSquare
                            swatchHex={fab.swatchHex}
                            secondaryHex={fab.secondaryHex}
                            pattern={fab.pattern}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#141517]">{fab.name}</p>
                            <p className="truncate text-[11px] text-[#5C6066]">
                              {fab.sampleCode} · {fab.mill} · {fab.weave}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-4">
                  <label className="block text-xs font-medium text-[#4F5359]">
                    Tell us about your cloth (We collect it at home or you drop it at our Lucknow shop)
                  </label>
                  <input
                    type="text"
                    value={ownFabricNote}
                    onChange={(e) => setOwnFabricNote(e.target.value)}
                    placeholder="e.g. My own suit cloth / cotton shirt cloth / bridal silk"
                    className="mt-2 h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-sm text-[#141517] focus:border-[#162C25] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Step 3: Cut, Visual Reference Pictures & Style Details */}
            <div className="border-t border-[#EFEFED] pt-7">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6066]">
                {t.step3Title}
              </h3>

              {/* Picture Guide Right Inside Customizer */}
              <div className="mt-4 rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-4">
                <p className="text-xs font-semibold text-[#141517]">{t.visualRefTitle}</p>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {relevantVisualGuides.slice(0, 2).map((guide) => (
                    <div
                      key={guide.id}
                      className="flex flex-col overflow-hidden rounded-lg border border-[#E2E2DE] bg-white"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-[#EFEFED]">
                        <FabricImage
                          src={guide.imageUrl}
                          alt={guide.title}
                          swatchHex="#EAE3D2"
                          secondaryHex="#2D3035"
                          pattern="solid"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-3 text-xs">
                        <p className="font-semibold text-[#141517]">{guide.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#5C6066]">{guide.simpleSummary}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {selectedGarment.styleGroups.map((group) => (
                  <div key={group.id}>
                    <label className="mb-1.5 block text-xs font-medium text-[#4F5359]">{group.label}</label>
                    <select
                      value={styleSelections[group.id] || group.choices[0]}
                      onChange={(e) =>
                        setStyleSelections((prev) => ({ ...prev, [group.id]: e.target.value }))
                      }
                      className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs font-medium text-[#141517] focus:border-[#162C25] focus:outline-none"
                    >
                      {group.choices.map((choice) => (
                        <option key={choice} value={choice}>
                          {choice}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {/* Add Additional Custom Style Category */}
              <div className="mt-5 rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-4 space-y-3">
                <p className="text-xs font-semibold text-[#141517]">
                  {t.addCustomStyleTitle}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <select
                    value={newStyleCategory}
                    onChange={(e) => setNewStyleCategory(e.target.value)}
                    aria-label="Extra style type"
                    className="h-9 rounded-lg border border-[#D4D4CE] bg-white px-2.5 text-xs text-[#141517] sm:col-span-4 focus:border-[#162C25] focus:outline-none"
                  >
                    {CUSTOM_STYLE_CATEGORY_PRESETS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newStyleValue}
                    onChange={(e) => setNewStyleValue(e.target.value)}
                    placeholder="e.g. Brass buttons, green silk lining, light shoulder pad..."
                    className="h-9 rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs text-[#141517] sm:col-span-6 focus:border-[#162C25] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomStyle}
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#162C25] px-3 text-xs font-semibold text-white hover:bg-[#1E3B32] sm:col-span-2"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.addStyleBtn}</span>
                  </button>
                </div>

                {customStyleDetails.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {customStyleDetails.map((item, idx) => (
                      <div
                        key={`${item.category}-${idx}`}
                        className="flex items-center justify-between rounded-lg border border-[#E2E2DE] bg-white px-3 py-2 text-xs"
                      >
                        <span>
                          <strong className="text-[#141517]">{item.category}:</strong>{' '}
                          <span className="text-[#4F5359]">{item.value}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomStyle(idx)}
                          aria-label={`Remove ${item.category}`}
                          className="text-[#6B7075] hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#4F5359]">
                    Name Initials / Label Inside (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={monogram}
                    onChange={(e) => setMonogram(e.target.value)}
                    placeholder="e.g. A.K. on cuff or inside pocket"
                    className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs text-[#141517] focus:border-[#162C25] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#4F5359]">
                    Any Special Stitch Request (Optional)
                  </label>
                  <input
                    type="text"
                    value={tailoringNotes}
                    onChange={(e) => setTailoringNotes(e.target.value)}
                    placeholder="e.g. Leave extra cloth inside seam for future loosening"
                    className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs text-[#141517] focus:border-[#162C25] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Step 4: Dual-Mode Measurement Capture */}
            <div className="border-t border-[#EFEFED] pt-7">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6066]">
                {t.step4Title}
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    id: 'online-in-house' as const,
                    label: 'Home Visit',
                    sub: 'Tailor measures at home',
                    icon: Home,
                  },
                  {
                    id: 'offline-centre' as const,
                    label: 'Shop Visit',
                    sub: 'Measured at Lucknow shop',
                    icon: MapPin,
                  },
                  {
                    id: 'saved-profile' as const,
                    label: 'Saved Size',
                    sub: 'Use your stored size card',
                    icon: UserCheck,
                  },
                  {
                    id: 'custom-entered' as const,
                    label: 'Type My Sizes',
                    sub: 'Enter inches or cm now',
                    icon: Ruler,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = measurementMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMeasurementMethod(opt.id)}
                      className={`flex flex-col rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-[#162C25] bg-[#162C25] text-white'
                          : 'border-[#E2E2DE] bg-[#F7F7F5] text-[#141517] hover:border-[#BDBDB5]'
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-[#162C25]'}`} />
                      <span className="mt-2 text-xs font-semibold">{opt.label}</span>
                      <span className={`mt-0.5 text-[11px] ${active ? 'text-white/80' : 'text-[#5C6066]'}`}>
                        {opt.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {measurementMethod === 'online-in-house' && (
                <div className="mt-4 rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#141517]">
                      Home Measurement Service ({gender === 'women' ? 'Women’s Wear' : 'Men’s Wear'})
                    </p>
                    <span className="text-xs text-[#162C25]">
                      Tailor brings measuring tape &amp; cloth samples to your door
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs text-[#4F5359]">Preferred Date</label>
                      <input
                        type="date"
                        value={visitDate}
                        onChange={(e) => setVisitDate(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[#4F5359]">Best Time</label>
                      <select
                        value={visitSlot}
                        onChange={(e) => setVisitSlot(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[#4F5359]">Who Should Visit?</label>
                      <select
                        value={tailorPreference}
                        onChange={(e) =>
                          setTailorPreference(e.target.value as 'master-cutter' | 'female-specialist' | 'any')
                        }
                        className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                      >
                        <option value="female-specialist">Female Tailor Specialist (At Home)</option>
                        <option value="master-cutter">Senior Master Tailor</option>
                        <option value="any">Any Available Tailor</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#4F5359]">Your Full Street Address</label>
                    <input
                      type="text"
                      value={visitAddress}
                      onChange={(e) => setVisitAddress(e.target.value)}
                      placeholder="House/Flat No, street, area in Lucknow"
                      className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {measurementMethod === 'offline-centre' && (
                <div className="mt-4 rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-5 space-y-4">
                  <p className="text-xs font-semibold text-[#141517]">
                    Visit Our Shop for Measurement &amp; Cloth Touch
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs text-[#4F5359]">Shop Address</label>
                      <select
                        value={centreBranch}
                        onChange={(e) => setCentreBranch(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                      >
                        {CENTRE_BRANCHES.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[#4F5359]">Visit Date</label>
                      <input
                        type="date"
                        value={visitDate}
                        onChange={(e) => setVisitDate(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[#4F5359]">Time</label>
                      <select
                        value={visitSlot}
                        onChange={(e) => setVisitSlot(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {measurementMethod === 'saved-profile' && (
                <div className="mt-4 rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-5">
                  {!isOwner ? (
                    <p className="text-xs text-[#5C6066]">
                      Saved Fit Blocks for Men &amp; Women are private to the shop owner (<span className="font-mono-tabular font-semibold text-[#162C25]">khansamuel678@gmail.com</span>). Unlock Saved Fit Blocks below if you are the tailor/owner taking measurements, or choose Home Visit, Shop Visit, or Type My Sizes above.
                    </p>
                  ) : matchingProfiles.length === 0 ? (
                    <p className="text-xs text-[#5C6066]">
                      No saved sizes yet for {gender === 'men' ? 'men' : 'women'}. Pick "Type My Sizes" or book a Home Visit.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold text-[#141517]">
                        Pick Saved Size Card
                      </label>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {matchingProfiles.map((prof) => {
                          const active = prof.id === selectedProfileId;
                          return (
                            <button
                              key={prof.id}
                              type="button"
                              onClick={() => setSelectedProfileId(prof.id)}
                              className={`rounded-lg border p-3 text-left ${
                                active
                                  ? 'border-[#162C25] bg-white'
                                  : 'border-[#E2E2DE] bg-white/70 hover:bg-white'
                              }`}
                            >
                              <p className="text-xs font-semibold text-[#141517]">{prof.clientName}</p>
                              <p className="mt-0.5 text-[11px] text-[#5C6066]">
                                {prof.fitPreference} · {prof.source === 'in-house' ? 'Home Visit' : 'Shop'}
                              </p>
                              <p className="font-mono-tabular mt-1.5 text-[11px] text-[#162C25]">
                                Chest {prof.measurements.chest}
                                {prof.unit} · Waist {prof.measurements.waist}
                                {prof.unit} · Shoulder {prof.measurements.shoulder}
                                {prof.unit}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {measurementMethod === 'custom-entered' && (
                <div className="mt-4 rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#141517]">
                      Your Sizes for {selectedGarment.name}
                    </span>
                    <div className="inline-flex rounded-md border border-[#D4D4CE] bg-white p-0.5">
                      {(['in', 'cm'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setUnit(u)}
                          className={`rounded-xs px-2.5 py-1 text-xs font-medium ${
                            unit === u ? 'bg-[#162C25] text-white' : 'text-[#5C6066]'
                          }`}
                        >
                          {u === 'in' ? 'Inches' : 'cm'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {selectedGarment.measurementKeys.map((key) => {
                      const def = MEASUREMENT_FIELDS[key];
                      if (!def) return null;
                      return (
                        <div key={key}>
                          <label className="mb-1 block text-xs font-medium text-[#141517]">
                            {def.label} ({unit})
                          </label>
                          <input
                            type="number"
                            step="0.25"
                            min="5"
                            max="220"
                            value={customMeasures[key] ?? ''}
                            onChange={(e) =>
                              setCustomMeasures((prev) => ({
                                ...prev,
                                [key]: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="font-mono-tabular h-9 w-full rounded-lg border border-[#D4D4CE] bg-white px-2.5 text-xs text-[#141517] focus:border-[#162C25] focus:outline-none"
                          />
                          <p className="mt-0.5 text-[10px] text-[#6B7075]">{def.hint}</p>
                        </div>
                      );
                    })}
                  </div>

                  {isOwner && (
                    <div className="grid grid-cols-1 gap-3 border-t border-[#E2E2DE] pt-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={saveProfileName}
                        onChange={(e) => setSaveProfileName(e.target.value)}
                        placeholder="Owner: Save these sizes to Fit Blocks (Client Name)"
                        className="h-9 rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                      />
                      <input
                        type="tel"
                        value={saveProfilePhone}
                        onChange={(e) => setSaveProfilePhone(e.target.value)}
                        placeholder="Client phone (if saving Fit Block)"
                        className="h-9 rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Sticky Specification & Direct Request Email Card */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#E2E2DE] pb-4">
                <div>
                  <p className="text-xs text-[#5C6066]">Your Design Summary</p>
                  <h3 className="font-display text-2xl font-semibold text-[#141517]">
                    {selectedGarment.name}
                  </h3>
                </div>
                <Scissors className="h-5 w-5 text-[#162C25]" />
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C6066]">For</dt>
                  <dd className="font-medium text-[#141517]">
                    {gender === 'men' ? 'Men’s Wear' : 'Women’s Wear'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C6066]">Cloth</dt>
                  <dd className="max-w-[190px] truncate font-medium text-[#141517]">
                    {fabricSource === 'vault' ? selectedFabric.sampleCode : ownFabricNote || 'Own Cloth'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C6066]">Cloth Needed</dt>
                  <dd className="font-mono-tabular font-medium text-[#141517]">
                    {selectedGarment.requiredMeters} meters
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5C6066]">Ready In</dt>
                  <dd className="font-mono-tabular font-medium text-[#141517]">
                    ~{selectedGarment.estimatedDays} days
                  </dd>
                </div>
              </dl>

              <div className="border-t border-[#E2E2DE] pt-3 text-xs">
                <p className="font-semibold text-[#141517]">Chosen Style Details</p>
                <ul className="mt-1.5 space-y-1 text-[#4F5359]">
                  {Object.entries(styleSelections).map(([k, v]) => (
                    <li key={k}>• {v}</li>
                  ))}
                  {customStyleDetails.map((d, idx) => (
                    <li key={`${d.category}-${idx}`}>
                      • <strong>{d.category}:</strong> {d.value}
                    </li>
                  ))}
                  {monogram.trim() && <li>• Initials: "{monogram.trim()}"</li>}
                  {tailoringNotes.trim() && <li>• Note: {tailoringNotes.trim()}</li>}
                </ul>
              </div>

              <button
                type="button"
                onClick={handleAddToBag}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#141517] bg-white px-4 py-2.5 text-xs font-semibold text-[#141517] transition-colors hover:bg-[#EFEFED]"
              >
                <Calendar className="h-4 w-4" />
                <span>{t.addToBagBtn}</span>
              </button>

              {addedBanner && (
                <div className="flex items-center gap-2 rounded-lg border border-[#162C25]/25 bg-white px-3 py-2 text-xs font-medium text-[#162C25]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{addedBanner}</span>
                </div>
              )}

              {/* Direct Raise Request & Email Section */}
              <form onSubmit={handleRaiseRequestNow} className="space-y-3 border-t border-[#E2E2DE] pt-4">
                <p className="text-xs font-semibold text-[#141517]">
                  {t.raiseRequestTitle} ({STORE_CONTACT.email})
                </p>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Your full name"
                  className="h-9 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="Phone number"
                  className="h-9 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                />
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="Your email (optional)"
                  className="h-9 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                />

                {directError && (
                  <p className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
                    {directError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submittingDirect}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#162C25] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3B32] disabled:opacity-60"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>{submittingDirect ? t.submittingBtn : t.raiseRequestBtn}</span>
                </button>
              </form>

              {directOrderResult && (
                <div className="space-y-2 rounded-lg border border-[#162C25]/30 bg-white p-3.5 text-xs">
                  <p className="font-semibold text-[#162C25]">
                    Request {directOrderResult.orderNumber} Saved
                  </p>
                  <p className="text-[11px] text-[#4F5359]">
                    {directOrderResult.emailDelivery?.note ||
                      `All style details saved and ready to send to ${STORE_CONTACT.email}.`}
                  </p>
                  <div className="flex flex-col gap-1.5 pt-1">
                    <a
                      href={buildCustomMailto(directOrderResult)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#162C25] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#1E3B32]"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Email Full Style Details Now</span>
                    </a>
                    <a
                      href={`https://wa.me/918853584405?text=${encodeURIComponent(
                        `Hello Idrisian Bros, Custom Request ${directOrderResult.orderNumber} for ${selectedGarment.name} (${gender}) by ${directOrderResult.clientName} (${directOrderResult.phone}). Styles: ${Object.values(styleSelections).join(', ')}${customStyleDetails.length ? ', ' + customStyleDetails.map((d) => `${d.category}: ${d.value}`).join(', ') : ''}.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#D4D4CE] px-3 py-2 text-[11px] font-semibold text-[#141517] hover:bg-[#EFEFED]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>Send Details on WhatsApp (8853584405)</span>
                    </a>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};
