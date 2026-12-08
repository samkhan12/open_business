import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Home,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  Ruler,
  Scissors,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  CENTRE_BRANCHES,
  FABRIC_CATALOG,
  GARMENT_TEMPLATES,
  LUCKNOW_SHOP_COORDS,
  MEASUREMENT_FIELDS,
  STEP2_CLOTH_CATEGORIES,
  STORE_CONTACT,
  STYLE_VISUAL_GUIDES,
  TIME_SLOTS,
} from '../data/catalog';
import { getTranslations } from '../i18n/translations';
import type {
  AppointmentBooking,
  AudienceGender,
  CustomStyleDetail,
  FabricItem,
  LanguageCode,
  LocationCoords,
  MeasurementProfile,
  OrderRecord,
  ServiceMode,
  TailoringCartItem,
} from '../types/atelier';
import { FabricImage, SwatchSquare } from './FabricArtwork';
import { GarmentArtwork } from './GarmentArtwork';
import { buildGoogleMapsPinUrl, LocationMapPicker, requestShopVisit } from './LocationMapPicker';
import { SketchAndPhotoPicker } from './SketchAndPhotoPicker';

export interface AssistantStudioPreset {
  gender: AudienceGender;
  garmentId: string;
  fabricId?: string;
  clothCategoryId?: string;
  ownFabricNote?: string;
  styleSelections?: Record<string, string>;
  customStyleDetails?: CustomStyleDetail[];
  monogram?: string;
  tailoringNotes?: string;
  stamp: number;
}

/** Owner clicked an Order / Ref link in the ledger: reload that saved request into the studio. */
export interface StudioResumeRequest {
  stamp: number;
  order?: OrderRecord;
  appointment?: AppointmentBooking;
}

interface ResumeData {
  item?: TailoringCartItem;
  gender?: AudienceGender;
  garmentId?: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  method?: TailoringCartItem['measurementMethod'];
  visitAddress?: string;
  visitCoords?: LocationCoords;
  visitDate?: string;
  visitSlot?: string;
  centreBranch?: string;
  tailorPreference?: 'master-cutter' | 'female-specialist' | 'any';
  step: 1 | 2 | 3 | 4 | 5;
}

interface ResumeInfo {
  label: string;
  order?: OrderRecord;
  items: { id: string; name: string }[];
  activeItemId?: string;
  partial: boolean;
}

interface TailoringStudioProps {
  lang: LanguageCode;
  serviceMode: ServiceMode;
  isOwner?: boolean;
  preselectedFabric: FabricItem | null;
  preselectedCategory: { gender: AudienceGender; garmentId: string } | null;
  preselectedProfile: MeasurementProfile | null;
  assistantPreset?: AssistantStudioPreset | null;
  showAllStamp?: number;
  homeVisitStamp?: number;
  resumeRequest?: StudioResumeRequest | null;
  profiles: MeasurementProfile[];
  onAddTailoringToCart: (item: TailoringCartItem) => void;
  onDirectSubmitRequest: (payload: {
    mode: ServiceMode;
    clientName: string;
    phone: string;
    email: string;
    address: string;
    locationCoords?: LocationCoords;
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

function mapFabricToClothCategoryId(fabric: FabricItem): string {
  const txt = `${fabric.name} ${fabric.composition} ${fabric.weave}`.toLowerCase();
  if (txt.includes('linen')) return 'cat-linen';
  if (txt.includes('cotton-silk') || txt.includes('chanderi')) return 'cat-khadi-cottonsilk';
  if (txt.includes('velvet')) return 'cat-velvet-corduroy';
  if (txt.includes('silk') || txt.includes('jamawar')) return 'cat-silk-brocade';
  if (txt.includes('cashmere') || txt.includes('tweed')) return 'cat-tweed-cashmere';
  if (txt.includes('chino')) return 'cat-chino-twill';
  if (txt.includes('tr blend') || txt.includes('terry')) return 'cat-polyester-tr';
  if (txt.includes('wool')) return 'cat-wool-suiting';
  if (txt.includes('crepe') || txt.includes('georgette')) return 'cat-georgette-crepe';
  return 'cat-cotton';
}

export const TailoringStudio: React.FC<TailoringStudioProps> = ({
  lang,
  serviceMode,
  isOwner = false,
  preselectedFabric,
  preselectedCategory,
  preselectedProfile,
  assistantPreset,
  showAllStamp = 0,
  homeVisitStamp = 0,
  resumeRequest = null,
  profiles,
  onAddTailoringToCart,
  onDirectSubmitRequest,
  onSaveProfile,
}) => {
  const t = getTranslations(lang);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5>(1);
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

  // true when the visitor arrived from a "Design for Men / Women / Kids / Design With This" button:
  // Step 1 then shows only that one outfit until they ask to see everything.
  const [focusedOnly, setFocusedOnly] = useState(false);
  const [garmentOccasion, setGarmentOccasion] = useState('All');
  const occasionFilters = ['All', 'Wedding', 'Festive', 'Office', 'Party', 'Everyday'];
  const occasionGarments = useMemo(() => {
    if (garmentOccasion === 'All') return genderGarments;
    const textFor = (g: (typeof GARMENT_TEMPLATES)[number]) => `${g.name} ${g.categoryLabel} ${g.description}`.toLowerCase();
    const matches: Record<string, (g: (typeof GARMENT_TEMPLATES)[number]) => boolean> = {
      Wedding: (g) => /bridal|wedding|sherwani|lehenga|indo-western|formal suit|tuxedo/.test(textFor(g)),
      Festive: (g) => /kurta|ethnic|sherwani|lehenga|choli|indo-western/.test(textFor(g)),
      Office: (g) => /shirt|trouser|pant|blazer|suit|coat|formal/.test(textFor(g)),
      Party: (g) => /party|dress|blazer|suit|sherwani|bridal|choli|indo-western/.test(textFor(g)),
      Everyday: (g) => /casual|daily|everyday|shirt|pant|kurti|top/.test(textFor(g)),
    };
    const filtered = genderGarments.filter(matches[garmentOccasion]);
    return filtered.length ? filtered : genderGarments;
  }, [genderGarments, garmentOccasion]);
  const visibleGarments = focusedOnly ? [selectedGarment] : occasionGarments;

  const [showAllVisualGuides, setShowAllVisualGuides] = useState(false);

  const relevantVisualGuides = useMemo(() => {
    if (showAllVisualGuides) return STYLE_VISUAL_GUIDES;
    const matched = STYLE_VISUAL_GUIDES.filter((g) =>
      g.relatedGarments.includes(selectedGarment.id)
    );
    return matched.length > 0 ? matched : [STYLE_VISUAL_GUIDES[0], STYLE_VISUAL_GUIDES[1]];
  }, [selectedGarment.id, showAllVisualGuides]);

  // Step 2: Cloth Category Only (no individual samples in Step 2)
  const [fabricSource, setFabricSource] = useState<'vault' | 'client-own'>('vault');
  const [selectedClothCatId, setSelectedClothCatId] = useState<string>(STEP2_CLOTH_CATEGORIES[0].id);
  const [ownFabricNote, setOwnFabricNote] = useState<string>('My Own Cloth (Stitch Only)');
  const [resumeInfo, setResumeInfo] = useState<ResumeInfo | null>(null);
  const [pendingResume, setPendingResume] = useState<ResumeData | null>(null);
  const pendingMeasuresRef = useRef<{ unit: 'in' | 'cm'; values: Record<string, number> } | null>(null);
  const [measureTick, setMeasureTick] = useState(0);
  const [clothSkipped, setClothSkipped] = useState(false);
  const [stylesSkipped, setStylesSkipped] = useState(false);

  const selectedClothCategory = useMemo(
    () => STEP2_CLOTH_CATEGORIES.find((c) => c.id === selectedClothCatId) || STEP2_CLOTH_CATEGORIES[0],
    [selectedClothCatId]
  );

  // Step 3: Styles + Drawing + Photo
  const [styleSelections, setStyleSelections] = useState<Record<string, string>>({});
  const [customStyleDetails, setCustomStyleDetails] = useState<CustomStyleDetail[]>([]);
  const [newStyleCategory, setNewStyleCategory] = useState<string>('Button Style / Color');
  const [newStyleValue, setNewStyleValue] = useState<string>('');
  const [monogram, setMonogram] = useState<string>('');
  const [tailoringNotes, setTailoringNotes] = useState<string>('');
  const [sketchDataUrl, setSketchDataUrl] = useState<string | undefined>(undefined);
  const [referencePhotoDataUrl, setReferencePhotoDataUrl] = useState<string | undefined>(undefined);
  const [referencePhotoName, setReferencePhotoName] = useState<string | undefined>(undefined);

  // Step 4: Measurements & Map Location
  const [measurementMethod, setMeasurementMethod] = useState<
    'online-in-house' | 'offline-centre' | 'saved-profile' | 'custom-entered'
  >(serviceMode === 'online-home' ? 'online-in-house' : 'offline-centre');

  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [unit, setUnit] = useState<'in' | 'cm'>('in');
  const [customMeasures, setCustomMeasures] = useState<Record<string, number>>({});
  const [saveProfileName, setSaveProfileName] = useState('');
  const [saveProfilePhone, setSaveProfilePhone] = useState('');

  const [visitDate, setVisitDate] = useState<string>('2026-12-01');
  const [visitSlot, setVisitSlot] = useState<string>(TIME_SLOTS[1]);
  const [visitAddress, setVisitAddress] = useState<string>('');
  const [visitCoords, setVisitCoords] = useState<LocationCoords | undefined>(undefined);
  const [centreBranch, setCentreBranch] = useState<string>(CENTRE_BRANCHES[0]);
  const [tailorPreference, setTailorPreference] = useState<'master-cutter' | 'female-specialist' | 'any'>(
    'master-cutter'
  );

  // Step 5: Final Review & Send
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
      setSelectedClothCatId(mapFabricToClothCategoryId(preselectedFabric));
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
        setSelectedGarmentId('men-blazer');
      } else if (preselectedFabric.category === 'suit-safari') {
        setGender('men');
        setSelectedGarmentId('men-2pc-suit');
      } else if (preselectedFabric.category === 'sherwani-kurta') {
        setGender('men');
        setSelectedGarmentId('men-sherwani');
      }
      setFocusedOnly(true);
      setClothSkipped(false);
      setActiveStep(1);
    }
  }, [preselectedFabric]);

  useEffect(() => {
    if (preselectedCategory) {
      setGender(preselectedCategory.gender);
      const resolvedId =
        preselectedCategory.garmentId === 'men-coat-blazer'
          ? 'men-coat'
          : preselectedCategory.garmentId === 'kids-shirt-pant'
            ? 'kids-shirt'
            : preselectedCategory.garmentId;
      setSelectedGarmentId(resolvedId);
      setFocusedOnly(true);
      setActiveStep(1);
    }
  }, [preselectedCategory]);

  useEffect(() => {
    if (!showAllStamp) return;
    setGender('men');
    setSelectedGarmentId('men-shirt');
    setFocusedOnly(false);
    setGarmentOccasion('All');
    setActiveStep(1);
  }, [showAllStamp]);

  useEffect(() => {
    if (!homeVisitStamp) return;
    setMeasurementMethod('online-in-house');
    setActiveStep(4);
  }, [homeVisitStamp]);

  useEffect(() => {
    if (preselectedProfile && isOwner) {
      setGender(preselectedProfile.gender);
      setMeasurementMethod('saved-profile');
      setSelectedProfileId(preselectedProfile.id);
      setActiveStep(4);
    }
  }, [preselectedProfile, isOwner]);

  useEffect(() => {
    if (!assistantPreset) return;
    setGender(assistantPreset.gender);
    setSelectedGarmentId(assistantPreset.garmentId);
    if (assistantPreset.ownFabricNote) {
      setFabricSource('client-own');
      setOwnFabricNote(assistantPreset.ownFabricNote);
    } else if (assistantPreset.clothCategoryId) {
      setFabricSource('vault');
      setSelectedClothCatId(assistantPreset.clothCategoryId);
    } else if (assistantPreset.fabricId) {
      const fab = FABRIC_CATALOG.find((f) => f.id === assistantPreset.fabricId);
      if (fab) {
        setFabricSource('vault');
        setSelectedClothCatId(mapFabricToClothCategoryId(fab));
      }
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
      if (isOwner && (prev === 'saved-profile' || prev === 'custom-entered')) return prev;
      return serviceMode === 'online-home' ? 'online-in-house' : 'offline-centre';
    });
  }, [serviceMode, isOwner]);

  const matchingProfiles = useMemo(
    () => profiles.filter((p) => p.gender === gender),
    [profiles, gender]
  );

  useEffect(() => {
    if (matchingProfiles.length > 0 && !matchingProfiles.some((p) => p.id === selectedProfileId)) {
      setSelectedProfileId(matchingProfiles[0].id);
    }
  }, [matchingProfiles, selectedProfileId]);

  // ---- Resume a saved / submitted request from the owner ledger ----
  const beginResume = (order?: OrderRecord, appt?: AppointmentBooking, itemId?: string) => {
    const items = (order?.items ?? []).filter((i): i is TailoringCartItem => i.kind === 'tailoring');
    let item = itemId ? items.find((i) => i.id === itemId) : undefined;
    if (!item && appt) item = items.find((i) => appt.garmentsInterested.includes(i.garmentName));
    if (!item) item = items[0];

    const base = {
      clientName: order?.clientName ?? appt?.clientName ?? '',
      clientPhone: order?.phone ?? appt?.phone ?? '',
      clientEmail: order?.email ?? appt?.email ?? '',
    };

    let data: ResumeData;
    if (item) {
      const known = GARMENT_TEMPLATES.some((g) => g.id === item!.garmentId && g.gender === item!.gender);
      data = {
        ...base,
        item,
        gender: item.gender,
        garmentId: known ? item.garmentId : undefined,
        method: item.measurementMethod,
        visitAddress: item.visitAddress ?? order?.address,
        visitCoords: item.locationCoords ?? order?.locationCoords,
        visitDate: item.visitDate,
        visitSlot: item.visitSlot,
        centreBranch: item.centreBranch ?? order?.centreBranch,
        tailorPreference: item.tailorPreference,
        step: 5,
      };
    } else if (appt) {
      const hasGarments = appt.garmentsInterested.length > 0;
      const tpl = hasGarments
        ? GARMENT_TEMPLATES.find((g) => g.gender === appt.gender && appt.garmentsInterested.includes(g.name))
        : undefined;
      data = {
        ...base,
        gender: tpl ? appt.gender : undefined,
        garmentId: tpl?.id,
        method: appt.mode === 'online-home' ? 'online-in-house' : 'offline-centre',
        visitAddress: appt.address,
        visitCoords: appt.locationCoords,
        visitDate: appt.preferredDate,
        visitSlot: appt.timeSlot,
        centreBranch: appt.centreBranch,
        tailorPreference: hasGarments ? appt.tailorPreference : undefined,
        step: 1,
      };
    } else {
      return;
    }

    setResumeInfo({
      label: order ? `Order ${order.orderNumber}` : `Appointment ${appt?.bookingRef}`,
      order,
      items: items.map((i) => ({ id: i.id, name: i.garmentName })),
      activeItemId: item?.id,
      partial: !item,
    });
    setDirectOrderResult(null);
    setDirectError('');
    setPendingResume(data);
    // Step 1: switch gender + outfit first; the data itself is applied once those settle (see effect below)
    if (data.gender) setGender(data.gender);
    if (data.garmentId) setSelectedGarmentId(data.garmentId);
    setFocusedOnly(false);
  };

  useEffect(() => {
    if (!resumeRequest) return;
    beginResume(resumeRequest.order, resumeRequest.appointment);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeRequest]);

  // Applies the saved data after the gender / outfit defaults effects above have run
  useEffect(() => {
    const d = pendingResume;
    if (!d) return;
    if (d.gender && gender !== d.gender) return;
    if (d.garmentId && selectedGarment.id !== d.garmentId) return;
    setPendingResume(null);

    setClientName(d.clientName);
    setClientPhone(d.clientPhone);
    setClientEmail(d.clientEmail);

    const wantsOwnerOnly = d.method === 'saved-profile' || d.method === 'custom-entered';
    const method =
      d.method && !(wantsOwnerOnly && !isOwner)
        ? d.method
        : serviceMode === 'online-home'
          ? 'online-in-house'
          : 'offline-centre';
    setMeasurementMethod(method);
    if (d.visitAddress !== undefined) setVisitAddress(d.visitAddress);
    if (d.visitCoords) setVisitCoords(d.visitCoords);
    if (d.visitDate) setVisitDate(d.visitDate);
    if (d.visitSlot) setVisitSlot(d.visitSlot);
    if (d.centreBranch && CENTRE_BRANCHES.includes(d.centreBranch)) setCentreBranch(d.centreBranch);
    if (d.tailorPreference) setTailorPreference(d.tailorPreference);

    const it = d.item;
    if (it) {
      // Cloth
      if (it.fabricName === 'Cloth to be decided at visit') {
        setClothSkipped(true);
      } else if (it.fabricSource === 'client-own') {
        setClothSkipped(false);
        setFabricSource('client-own');
        setOwnFabricNote(it.fabricName);
      } else {
        const cat = STEP2_CLOTH_CATEGORIES.find(
          (c) => c.name === (it.clothCategoryName || it.fabricName)
        );
        setClothSkipped(false);
        setFabricSource('vault');
        if (cat) setSelectedClothCatId(cat.id);
      }
      // Styles, drawing, photo, notes
      const savedNotes = it.tailoringNotes || '';
      const skipNote = 'Client skipped style selection — finalise styles with the tailor.';
      const skipped = Object.keys(it.styleSelections || {}).length === 0 && savedNotes.includes(skipNote);
      setStylesSkipped(skipped);
      if (!skipped && it.styleSelections) setStyleSelections({ ...it.styleSelections });
      setCustomStyleDetails(it.customStyleDetails ? [...it.customStyleDetails] : []);
      setSketchDataUrl(it.sketchDataUrl);
      setReferencePhotoDataUrl(it.referencePhotoDataUrl);
      setReferencePhotoName(it.referencePhotoName);
      setMonogram(it.monogram || '');
      setTailoringNotes(savedNotes.replace(skipNote, '').trim());
      // Sizes
      if (it.measurementProfileId) setSelectedProfileId(it.measurementProfileId);
      if (it.measurementMethod === 'custom-entered' && it.customMeasurements) {
        const u = it.measurementUnit || 'in';
        pendingMeasuresRef.current = { unit: u, values: { ...it.customMeasurements } };
        if (u !== unit) setUnit(u);
        setMeasureTick((n) => n + 1);
      }
    }
    setActiveStep(d.step);
  }, [pendingResume, gender, selectedGarment, isOwner, serviceMode, unit]);

  // Typed sizes must survive the "defaults for this outfit / unit" effect
  useEffect(() => {
    const pm = pendingMeasuresRef.current;
    if (pm && pm.unit === unit) {
      setCustomMeasures(pm.values);
      pendingMeasuresRef.current = null;
    }
  }, [unit, selectedGarment, measureTick]);

  const handleAddCustomStyle = () => {
    const cat = newStyleCategory.trim();
    const val = newStyleValue.trim();
    if (!cat || !val) return;
    setStylesSkipped(false);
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
      clothCategoryName: !clothSkipped && fabricSource === 'vault' ? selectedClothCategory.name : undefined,
      fabricName: clothSkipped
        ? 'Cloth to be decided at visit'
        : fabricSource === 'vault'
          ? selectedClothCategory.name
          : ownFabricNote || 'My Own Cloth (Stitch Only)',
      fabricMeters: selectedGarment.requiredMeters,
      styleSelections: stylesSkipped ? {} : { ...styleSelections },
      customStyleDetails: customStyleDetails.length > 0 ? [...customStyleDetails] : undefined,
      sketchDataUrl,
      referencePhotoDataUrl,
      referencePhotoName,
      monogram: monogram.trim() || undefined,
      tailoringNotes:
        [stylesSkipped ? 'Client skipped style selection — finalise styles with the tailor.' : '', tailoringNotes.trim()]
          .filter(Boolean)
          .join(' ') || undefined,
      measurementMethod,
      measurementProfileId: measurementMethod === 'saved-profile' ? profileIdToUse : undefined,
      measurementProfileName: measurementMethod === 'saved-profile' ? profileNameToUse : undefined,
      customMeasurements: measurementMethod === 'custom-entered' ? { ...customMeasures } : undefined,
      measurementUnit: measurementMethod === 'custom-entered' ? unit : undefined,
      visitAddress: measurementMethod === 'online-in-house' ? visitAddress.trim() : undefined,
      locationCoords:
        measurementMethod === 'online-in-house'
          ? visitCoords
          : measurementMethod === 'offline-centre'
            ? LUCKNOW_SHOP_COORDS
            : undefined,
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
      setDirectError('Please go to Step 4 to search or pin your home visit location on the map.');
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
        locationCoords:
          measurementMethod === 'online-in-house' ? visitCoords : LUCKNOW_SHOP_COORDS,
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

  const clothLabel = clothSkipped
    ? 'Skipped — decide at visit'
    : fabricSource === 'vault'
      ? selectedClothCategory.name
      : ownFabricNote || 'Own Cloth';

  const audienceDisplay =
    gender === 'men' ? t.mensCustomTab : gender === 'women' ? t.womensCustomTab : t.kidsCustomTab;

  const buildCustomMailto = (order?: OrderRecord) => {
    const presetLines = (stylesSkipped ? [] : Object.entries(styleSelections))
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
            ? `Home Visit on ${visitDate} (${visitSlot}) at ${visitAddress || 'Address TBD'}${visitCoords ? ` | Map Pin: ${buildGoogleMapsPinUrl(visitCoords)}` : ''}`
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
      `Category: ${gender === 'men' ? 'Men' : gender === 'women' ? 'Women' : 'Kids'}`,
      `Outfit: ${selectedGarment.name}`,
      `Cloth Category: ${clothLabel}`,
      `Cloth Needed: ~${selectedGarment.requiredMeters}m`,
      stylesSkipped ? `\nPicked Styles: Skipped — decide with tailor` : `\nPicked Styles:\n${presetLines}`,
      customLines ? `\nExtra Style Wishes:\n${customLines}` : '',
      sketchDataUrl ? `\nCustomer Sketch Attached: YES (viewable in Owner Ledger / Email attachment)` : '',
      referencePhotoDataUrl ? `\nUploaded Photo Attached: ${referencePhotoName || 'Yes'}` : '',
      monogram.trim() ? `\nName Initials (Monogram): ${monogram.trim()}` : '',
      tailoringNotes.trim() ? `\nExtra Notes: ${tailoringNotes.trim()}` : '',
      `\nMeasurement & Location Details:\n${measureLines}`,
    ]
      .filter(Boolean)
      .join('\n');

    return `mailto:${STORE_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const goPrev = () => setActiveStep((st) => (st > 1 ? ((st - 1) as 1 | 2 | 3 | 4 | 5) : st));
  const goNext = () => setActiveStep((st) => (st < 5 ? ((st + 1) as 1 | 2 | 3 | 4 | 5) : st));
  const canSkip = activeStep === 2 || activeStep === 3;
  const handleSkip = () => {
    if (activeStep === 2) setClothSkipped(true);
    if (activeStep === 3) setStylesSkipped(true);
    goNext();
  };

  const renderStepNav = (variant: 'top' | 'bottom') => (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 ${
        variant === 'top'
          ? 'rounded-xl border border-[#DCD6CC] bg-white px-3 py-2.5'
          : 'border-t border-[#DCD6CC] pt-4'
      }`}
    >
      <button
        type="button"
        disabled={activeStep === 1}
        onClick={goPrev}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#CEC7BA] bg-white px-3.5 py-2 text-xs font-semibold text-[#141916] hover:bg-[#ECE8E2] disabled:opacity-40"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Previous Step</span>
      </button>

      <span className="font-mono-tabular text-xs text-[#59605A]">Step {activeStep} of 5</span>

      <div className="flex items-center gap-2">
        {canSkip && (
          <button
            type="button"
            onClick={handleSkip}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CEC7BA] bg-[#F5F3F0] px-3.5 py-2 text-xs font-semibold text-[#474D48] hover:bg-[#ECE8E2]"
          >
            <span>Skip</span>
          </button>
        )}
        {activeStep < 5 ? (
          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B271F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#27392D]"
          >
            <span>{activeStep === 4 ? 'Review Final Step' : 'Next Step'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : variant === 'bottom' ? (
          <button
            type="button"
            onClick={() => {
              setFocusedOnly(false);
              setActiveStep(1);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CEC7BA] bg-white px-3.5 py-2 text-xs font-semibold text-[#141916] hover:bg-[#ECE8E2]"
          >
            <span>Start Another Outfit</span>
          </button>
        ) : null}
      </div>
    </div>
  );

  const STEPS: { num: 1 | 2 | 3 | 4 | 5; shortLabel: string; hint: string }[] = [
    { num: 1, shortLabel: '1. Outfit', hint: 'Men / Women / Kids' },
    { num: 2, shortLabel: '2. Cloth Type', hint: 'Cotton, Linen, Wool... (can skip)' },
    { num: 3, shortLabel: '3. Style & Draw', hint: 'Cuffs, Sketch, Photo (can skip)' },
    { num: 4, shortLabel: '4. Home Visit Or Shop Visit', hint: 'Measure & Location' },
    { num: 5, shortLabel: '5. Final Step', hint: 'Review & Send' },
  ];

  return (
    <section id="tailoring-studio" className="scroll-mt-16 border-t border-[#DCD6CC] bg-white py-8 text-[#141916] lg:py-10">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        {/* Header & Men / Women / Kids Switch */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCD6CC] pb-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#496851]">
              {t.studioEyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-[#141916] sm:text-4xl [text-wrap:balance]">
              {t.studioTitle}
            </h2>
          </div>

        </div>

        {/* Guided Stepper Bar (Step 1 -> Step 5 Final) */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STEPS.map((st) => {
            const isActive = activeStep === st.num;
            const isCompleted = activeStep > st.num;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => setActiveStep(st.num)}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  isActive
                    ? 'border-[#1B271F] bg-[#1B271F] text-white shadow-xs'
                    : isCompleted
                      ? 'border-[#1B271F]/40 bg-[#F5F3F0] text-[#141916]'
                      : 'border-[#DCD6CC] bg-white text-[#59605A] hover:bg-[#F5F3F0]'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono-tabular text-[11px] font-bold ${
                    isActive
                      ? 'bg-white text-[#1B271F]'
                      : isCompleted
                        ? 'bg-[#1B271F] text-white'
                        : 'bg-[#ECE8E2] text-[#474D48]'
                  }`}
                >
                  {isCompleted ? '✓' : st.num}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{st.shortLabel}</p>
                  <p className={`truncate text-[10px] ${isActive ? 'text-white/80' : 'text-[#6B7075]'}`}>
                    {st.hint}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Main 2-Column Studio Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Interactive Guided Step Panel */}
          <div className="space-y-6 lg:col-span-8">
            {renderStepNav('top')}

            {resumeInfo && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C5A572]/60 bg-[#FFF8E8] px-4 py-3 text-xs text-[#141916]">
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#1B271F]">
                    Resumed {resumeInfo.label}
                    {resumeInfo.partial ? ' — visit details only (no design was saved)' : ' — saved design loaded'}
                  </p>
                  <p className="text-[#59605A]">
                    Review or change anything, then send. Sending creates a new request; the original stays in the ledger.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {resumeInfo.items.length > 1 && (
                    <select
                      aria-label="Choose outfit in this order"
                      value={resumeInfo.activeItemId}
                      onChange={(e) => beginResume(resumeInfo.order, undefined, e.target.value)}
                      className="h-8 rounded-md border border-[#CEC7BA] bg-white px-2 text-xs font-medium"
                    >
                      {resumeInfo.items.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setResumeInfo(null)}
                    className="rounded-md border border-[#CEC7BA] bg-white px-2.5 py-1 font-semibold text-[#474D48] hover:bg-[#ECE8E2]"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* STEP 1: Pick Outfit */}
            {activeStep === 1 && (
              <div className="rounded-xl border border-[#DCD6CC] bg-[#F5F3F0]/60 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#141916]">
                      {t.step1Title} ({audienceDisplay})
                    </h3>
                    <p className="mt-0.5 text-xs text-[#59605A]">
                      Tap the outfit you want stitched. Use the Men / Women / Kids switch to change category.
                    </p>
                  </div>
                  <div
                    className="inline-flex flex-wrap rounded-lg border border-[#DCD6CC] bg-[#ECE8E2] p-1"
                    role="tablist"
                    aria-label="Men, Women or Kids Tailoring"
                  >
                    {(['men', 'women', 'kids'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        role="tab"
                        aria-selected={gender === g}
                        onClick={() => {
                          setGender(g);
                          setFocusedOnly(false);
                          setGarmentOccasion('All');
                        }}
                        className={`whitespace-nowrap shrink-0 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                          gender === g ? 'bg-[#1B271F] text-white' : 'text-[#474D48] hover:text-[#141916]'
                        }`}
                      >
                        {g === 'men' ? t.mensCustomTab : g === 'women' ? t.womensCustomTab : t.kidsCustomTab}
                      </button>
                    ))}
                  </div>
                </div>

                {!focusedOnly && (
                  <div className="mt-5 border-t border-[#DCD6CC] pt-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h4 className="text-sm font-semibold text-[#141916]">What would you like stitched?</h4>
                        <p className="mt-0.5 text-xs text-[#59605A]">Filter by occasion, then choose an outfit to customize.</p>
                      </div>
                      <div className="flex max-w-full gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter outfits by occasion">
                        {occasionFilters.map((occasion) => (
                          <button
                            key={occasion}
                            type="button"
                            aria-pressed={garmentOccasion === occasion}
                            onClick={() => setGarmentOccasion(occasion)}
                            className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${garmentOccasion === occasion ? 'border-[#1B271F] bg-[#1B271F] text-white' : 'border-[#DCD6CC] bg-white text-[#474D48] hover:border-[#1B271F]/50 hover:text-[#141916]'}`}
                          >
                            {occasion}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {focusedOnly && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1B271F]/25 bg-white px-3.5 py-2.5 text-xs text-[#141916]">
                    <span>
                      Showing only your selected outfit: <strong>{selectedGarment.name}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFocusedOnly(false)}
                      className="font-semibold text-[#1B271F] hover:underline"
                    >
                      Show all {audienceDisplay} outfits
                    </button>
                  </div>
                )}

                <div className={`mt-4 grid grid-cols-1 gap-4 ${focusedOnly ? 'sm:max-w-sm' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
                  {visibleGarments.map((garment) => {
                    const active = garment.id === selectedGarment.id;
                    return (
                      <button
                        key={garment.id}
                        type="button"
                        onClick={() => setSelectedGarmentId(garment.id)}
                        aria-pressed={active}
                        className={`group flex flex-col justify-between overflow-hidden rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                          active
                            ? 'border-[#1B271F] bg-white ring-1 ring-[#1B271F]'
                            : 'border-[#DCD6CC] bg-white hover:border-[#BDBDB5]'
                        }`}
                      >
                        <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#ECE8E2] transition-transform duration-300 group-hover:scale-[1.02]">
                          <GarmentArtwork garment={garment} className="h-full w-full" />
                        </div>
                        <div className="flex w-full flex-1 flex-col justify-between p-4">
                          <div className="w-full">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[11px] font-medium text-[#59605A]">{garment.categoryLabel}</p>
                              {active && (
                                <span className="rounded-full bg-[#1B271F] px-2 py-1 text-[10px] font-semibold text-white">Selected</span>
                              )}
                            </div>
                            <p className="mt-1 text-sm font-semibold text-[#141916]">{garment.name}</p>
                            <p className="mt-1.5 text-xs leading-relaxed text-[#59605A]">
                              {garment.description}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 2: Cloth Categories ONLY (Cotton, Polyester, Linen, Wool, etc. — No Individual Samples) */}
            {activeStep === 2 && (
              <div className="rounded-xl border border-[#DCD6CC] bg-[#F5F3F0]/60 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#141916]">
                      {t.step2Title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#59605A]">
                      Just pick your cloth type (Cotton, Linen, Polyester, Wool, Silk, etc.) — we bring exact color books &amp; swatches when we meet (~{selectedGarment.requiredMeters}m needed).
                    </p>
                  </div>
                  <div className="inline-flex rounded-lg border border-[#DCD6CC] bg-[#ECE8E2] p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setFabricSource('vault');
                        setClothSkipped(false);
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                        fabricSource === 'vault' ? 'bg-white text-[#141916] shadow-xs' : 'text-[#59605A]'
                      }`}
                    >
                      I Chose Cloth Category
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFabricSource('client-own');
                        setClothSkipped(false);
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                        fabricSource === 'client-own' ? 'bg-white text-[#141916] shadow-xs' : 'text-[#59605A]'
                      }`}
                    >
                      Use My Own Cloth
                    </button>
                  </div>
                </div>

                {clothSkipped && (
                  <p className="mt-4 rounded-lg border border-[#1B271F]/25 bg-white px-3.5 py-2.5 text-xs text-[#141916]">
                    You skipped this step — we will help you choose the cloth at your visit. Pick a category below any time to change that.
                  </p>
                )}

                {fabricSource === 'vault' ? (
                  <>
                    <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div className="overflow-hidden rounded-xl border border-[#DCD6CC] bg-white">
                        <div className="aspect-[16/9] w-full overflow-hidden bg-[#ECE8E2]">
                          <img
                            src="/assets/aistudio/Gemini_Generated_Image_foad5dfoad5dfoad__2__3430ad73.png"
                            alt="Pure Cotton, Polyester, TR Blend and Linen cloth swatch samples"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <p className="px-3.5 py-2 text-[11px] font-medium text-[#474D48]">
                          Everyday Cloths: Pure Cotton · Polyester · TR Blend · Linen
                        </p>
                      </div>
                      <div className="overflow-hidden rounded-xl border border-[#DCD6CC] bg-white">
                        <div className="aspect-[16/9] w-full overflow-hidden bg-[#ECE8E2]">
                          <img
                            src="/assets/aistudio/Gemini_Generated_Image_foad5dfoad5dfoad__3__6370e48e.png"
                            alt="Wool, Worsted Suiting, Silk, Brocade, Tweed and Cashmere cloth swatches"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <p className="px-3.5 py-2 text-[11px] font-medium text-[#474D48]">
                          Suiting &amp; Festive: Wool · Worsted Suiting · Silk · Brocade · Tweed · Cashmere
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {STEP2_CLOTH_CATEGORIES.map((cat) => {
                      const active = !clothSkipped && cat.id === selectedClothCategory.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setSelectedClothCatId(cat.id);
                            setClothSkipped(false);
                          }}
                          className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                            active
                              ? 'border-[#1B271F] bg-white ring-1 ring-[#1B271F]'
                              : 'border-[#DCD6CC] bg-white hover:border-[#BDBDB5]'
                          }`}
                        >
                          <SwatchSquare
                            swatchHex={cat.swatchHex}
                            secondaryHex={cat.secondaryHex}
                            pattern={cat.pattern}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-[#141916]">{cat.name}</p>
                              {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#1B271F]" />}
                            </div>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-[#59605A]">
                              {cat.simpleTagline}
                            </p>
                            <p className="mt-1.5 text-[11px] font-medium text-[#1B271F]">
                              Feels: {cat.feelsLike} · Best for: {cat.suitableFor.join(', ')}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                    </div>
                  </>
                ) : (
                  <div className="mt-4 rounded-xl border border-[#DCD6CC] bg-white p-4">
                    <label className="block text-xs font-semibold text-[#141916]">
                      Describe Your Own Cloth (We collect it at your home or you drop it at our Lucknow shop)
                    </label>
                    <input
                      type="text"
                      value={ownFabricNote}
                      onChange={(e) => {
                        setOwnFabricNote(e.target.value);
                        setClothSkipped(false);
                      }}
                      placeholder="e.g. My own cotton shirt piece / family suit cloth / bridal silk"
                      className="mt-2 h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-sm text-[#141916] focus:border-[#1B271F] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: Style Selections + Draw Sample & Photo Upload per category */}
            {activeStep === 3 && (
              <div className="rounded-xl border border-[#DCD6CC] bg-[#F5F3F0]/60 p-5 sm:p-6">
                <h3 className="text-sm font-semibold text-[#141916]">
                  {t.step3Title} ({audienceDisplay})
                </h3>
                <p className="mt-0.5 text-xs text-[#59605A]">
                  Choose collars, cuffs, pockets, or cuts below — and optionally draw your own sketch or upload a sample photo.
                </p>

                {stylesSkipped && (
                  <p className="mt-4 rounded-lg border border-[#1B271F]/25 bg-white px-3.5 py-2.5 text-xs text-[#141916]">
                    You skipped this step — styles will be finalised with the tailor. Change any option below to add your choices.
                  </p>
                )}

                {/* Visual Style Guide Inside Customizer (Collars, Cuffs, Coat Lapels, Pant Cuts & Ethnic Necks) */}
                <div className="mt-4 rounded-xl border border-[#DCD6CC] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#141916]">
                        {t.styleGuideTitle} ({t.visualRefTitle})
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#59605A]">{t.styleGuideDesc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAllVisualGuides((v) => !v)}
                      className="rounded-md border border-[#CEC7BA] bg-[#F5F3F0] px-2.5 py-1 text-[11px] font-semibold text-[#1B271F] hover:bg-[#ECE8E2]"
                    >
                      {showAllVisualGuides
                        ? 'Show Only This Outfit Guide'
                        : 'See All Collars, Cuffs, Lapels & Pant Cuts'}
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {relevantVisualGuides.map((guide) => (
                      <div
                        key={guide.id}
                        className="flex flex-col overflow-hidden rounded-lg border border-[#DCD6CC] bg-[#F5F3F0]"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-[#ECE8E2]">
                          <FabricImage
                            src={guide.imageUrl}
                            alt={guide.title}
                            swatchHex="#EAE3D2"
                            secondaryHex="#2D3035"
                            pattern="solid"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="p-3.5 text-xs">
                          <p className="font-semibold text-[#141916]">{guide.title}</p>
                          <p className="mt-0.5 text-[11px] text-[#59605A]">{guide.simpleSummary}</p>
                          <ul className="mt-2.5 space-y-1 border-t border-[#DCD6CC] pt-2 text-[11px]">
                            {guide.items.map((opt) => (
                              <li key={opt.name} className="leading-relaxed">
                                <span className="font-semibold text-[#141916]">{opt.name}: </span>
                                <span className="text-[#474D48]">{opt.plainMeaning}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {selectedGarment.styleGroups.map((group) => (
                    <div key={group.id}>
                      <label className="mb-1.5 block text-xs font-medium text-[#474D48]">
                        {group.label}
                      </label>
                      <select
                        value={styleSelections[group.id] || group.choices[0]}
                        onChange={(e) =>
                        {
                          setStylesSkipped(false);
                          setStyleSelections((prev) => ({ ...prev, [group.id]: e.target.value }));
                        }
                        }
                        className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs font-medium text-[#141916] focus:border-[#1B271F] focus:outline-none"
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
                <div className="mt-5 rounded-xl border border-[#DCD6CC] bg-white p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#141916]">
                    {t.addCustomStyleTitle}
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <select
                      value={newStyleCategory}
                      onChange={(e) => setNewStyleCategory(e.target.value)}
                      aria-label="Extra style type"
                      className="h-9 rounded-lg border border-[#CEC7BA] bg-[#F5F3F0] px-2.5 text-xs text-[#141916] sm:col-span-4 focus:border-[#1B271F] focus:outline-none"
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
                      className="h-9 rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs text-[#141916] sm:col-span-6 focus:border-[#1B271F] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomStyle}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#1B271F] px-3 text-xs font-semibold text-white hover:bg-[#27392D] sm:col-span-2"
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
                          className="flex items-center justify-between rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] px-3 py-2 text-xs"
                        >
                          <span>
                            <strong className="text-[#141916]">{item.category}:</strong>{' '}
                            <span className="text-[#474D48]">{item.value}</span>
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

                {/* Draw Sample & Upload Photo per category */}
                <SketchAndPhotoPicker
                  gender={gender}
                  garmentName={selectedGarment.name}
                  sketchDataUrl={sketchDataUrl}
                  referencePhotoDataUrl={referencePhotoDataUrl}
                  referencePhotoName={referencePhotoName}
                  onSketchChange={(d) => {
                    setStylesSkipped(false);
                    setSketchDataUrl(d);
                  }}
                  onPhotoChange={(dataUrl, name) => {
                    setStylesSkipped(false);
                    setReferencePhotoDataUrl(dataUrl);
                    setReferencePhotoName(name);
                  }}
                />

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#474D48]">
                      Name Initials / Label Inside (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={16}
                      value={monogram}
                      onChange={(e) => setMonogram(e.target.value)}
                      placeholder="e.g. A.K. on cuff or inside pocket"
                      className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs text-[#141916] focus:border-[#1B271F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#474D48]">
                      Any Special Stitch Request (Optional)
                    </label>
                    <input
                      type="text"
                      value={tailoringNotes}
                      onChange={(e) => setTailoringNotes(e.target.value)}
                      placeholder="e.g. Leave extra cloth inside seam for future loosening"
                      className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs text-[#141916] focus:border-[#1B271F] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: Measurements & Google Map Location */}
            {activeStep === 4 && (
              <div className="rounded-xl border border-[#DCD6CC] bg-[#F5F3F0]/60 p-5 sm:p-6">
                <h3 className="text-sm font-semibold text-[#141916]">
                  {t.step4Title}
                </h3>
                <p className="mt-0.5 text-xs text-[#59605A]">
                  Choose Home Visit or Shop Visit for your measurements, and pick your home or shop location on the map.
                </p>

                <div
                  className="mt-3 inline-flex flex-wrap rounded-lg border border-[#DCD6CC] bg-[#ECE8E2] p-1"
                  role="tablist"
                  aria-label="Men, Women or Kids for measurement"
                >
                  {(['men', 'women', 'kids'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      role="tab"
                      aria-selected={gender === g}
                      onClick={() => {
                        setGender(g);
                        setFocusedOnly(false);
                        setGarmentOccasion('All');
                      }}
                      className={`whitespace-nowrap rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                        gender === g ? 'bg-[#1B271F] text-white' : 'text-[#474D48] hover:text-[#141916]'
                      }`}
                    >
                      {g === 'men' ? t.mensCustomTab : g === 'women' ? t.womensCustomTab : t.kidsCustomTab}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      id: 'online-in-house' as const,
                      label: 'Home Visit',
                      sub: 'Tailor visits & measures at home',
                      icon: Home,
                    },
                    {
                      id: 'offline-centre' as const,
                      label: 'Shop Visit',
                      sub: 'Get measured at Lucknow shop',
                      icon: MapPin,
                    },
                    {
                      id: 'saved-profile' as const,
                      label: 'Saved Size',
                      sub: 'Use stored size card (Owner)',
                      icon: UserCheck,
                      ownerOnly: true,
                    },
                    {
                      id: 'custom-entered' as const,
                      label: 'Type My Sizes',
                      sub: 'Enter inches or cm directly (Owner)',
                      icon: Ruler,
                      ownerOnly: true,
                    },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const locked = Boolean(opt.ownerOnly) && !isOwner;
                    const active = !locked && measurementMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={locked}
                        aria-disabled={locked}
                        title={locked ? 'Available after owner login' : undefined}
                        onClick={() => setMeasurementMethod(opt.id)}
                        className={`flex flex-col rounded-xl border p-3.5 text-left transition-colors ${
                          locked
                            ? 'cursor-not-allowed border-[#DCD6CC] bg-[#ECE8E2]/60 text-[#8A8F8B] opacity-70'
                            : active
                              ? 'border-[#1B271F] bg-[#1B271F] text-white'
                              : 'border-[#DCD6CC] bg-white text-[#141916] hover:border-[#BDBDB5]'
                        }`}
                      >
                        {locked ? (
                          <Lock className="h-4 w-4 text-[#8A8F8B]" />
                        ) : (
                          <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-[#1B271F]'}`} />
                        )}
                        <span className="mt-2 text-xs font-semibold">{opt.label}</span>
                        <span className={`mt-0.5 text-[11px] ${active ? 'text-white/80' : locked ? 'text-[#8A8F8B]' : 'text-[#59605A]'}`}>
                          {locked ? 'Enabled after owner login' : opt.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {measurementMethod === 'online-in-house' && (
                  <div className="mt-4 space-y-4 rounded-xl border border-[#DCD6CC] bg-white p-4">
                    <div className="grid grid-cols-1 items-center gap-3 overflow-hidden rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] sm:grid-cols-12">
                      <div className="aspect-[16/10] w-full overflow-hidden bg-[#1A1815] sm:col-span-4 sm:aspect-auto sm:h-28">
                        <img
                          src="/assets/aistudio/pexels-shkrabaanthony-5264922_4c1c67b3.jpg"
                          alt="Master tailor taking sleeve and suit measurements in person"
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                      <div className="p-3 sm:col-span-8">
                        <p className="text-xs font-semibold text-[#141916]">
                          Home Measurement Service ({audienceDisplay})
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs text-[#474D48]">Preferred Date</label>
                        <input
                          type="date"
                          value={visitDate}
                          onChange={(e) => setVisitDate(e.target.value)}
                          className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-[#474D48]">Best Time</label>
                        <select
                          value={visitSlot}
                          onChange={(e) => setVisitSlot(e.target.value)}
                          className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <LocationMapPicker
                      mode="home-picker"
                      addressValue={visitAddress}
                      coordsValue={visitCoords}
                      onLocationChange={(addr, coords) => {
                        setVisitAddress(addr);
                        if (coords) setVisitCoords(coords);
                      }}
                      label="Search Your Address or Tap Map Pin for Home Visit"
                    />
                  </div>
                )}

                {measurementMethod === 'offline-centre' && (
                  <div className="mt-4 space-y-4 rounded-xl border border-[#DCD6CC] bg-white p-4">
                    <div className="grid grid-cols-1 items-center gap-3 overflow-hidden rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] sm:grid-cols-12">
                      <div className="aspect-[16/10] w-full overflow-hidden bg-[#1A1815] sm:col-span-4 sm:aspect-auto sm:h-28">
                        <img
                          src="/assets/aistudio/pexels-efilen-527573725-18311248_41347837.jpg"
                          alt="Idrisian Bros bespoke tailoring storefront in Lucknow"
                          className="h-full w-full object-cover object-center"
                        />
                      </div>
                      <div className="flex flex-col justify-between gap-2 p-3 sm:col-span-8">
                        <p className="text-xs font-semibold text-[#141916]">
                          Visit our shop Lucknow for Measurement &amp; Cloth Touch
                        </p>
                        <a
 href="#appointments-desk"
 onClick={(e) => {
 e.preventDefault();
 e.stopPropagation();
 requestShopVisit();
 }}
 className="inline-flex w-fit items-center gap-1 rounded-md border border-[#1B271F]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1B271F] hover:bg-[#ECE8E2]"
 >
                          <MapPin className="h-3 w-3" />
                          <span>Visit our shop Lucknow</span>
                        </a>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs text-[#474D48]">Shop Address</label>
                        <select
                          value={centreBranch}
                          onChange={(e) => setCentreBranch(e.target.value)}
                          className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                        >
                          {CENTRE_BRANCHES.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-[#474D48]">Visit Date</label>
                        <input
                          type="date"
                          value={visitDate}
                          onChange={(e) => setVisitDate(e.target.value)}
                          className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-[#474D48]">Time</label>
                        <select
                          value={visitSlot}
                          onChange={(e) => setVisitSlot(e.target.value)}
                          className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <LocationMapPicker mode="shop-view" />
                  </div>
                )}

                {measurementMethod === 'saved-profile' && (
                  <div className="mt-4 rounded-xl border border-[#DCD6CC] bg-white p-5">
                    {!isOwner ? (
                      <p className="text-xs text-[#59605A]">
                        Saved Fit Blocks are private to the shop owner (<span className="font-mono-tabular font-semibold text-[#1B271F]">khansamuel678@gmail.com</span>). Unlock Saved Fit Blocks below if you are the tailor/owner taking measurements, or pick Home Visit, Shop Visit, or Type My Sizes above.
                      </p>
                    ) : matchingProfiles.length === 0 ? (
                      <p className="text-xs text-[#59605A]">
                        No saved sizes yet for {gender}. Pick &ldquo;Type My Sizes&rdquo; or book a Home Visit.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        <label className="block text-xs font-semibold text-[#141916]">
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
                                    ? 'border-[#1B271F] bg-[#F5F3F0]'
                                    : 'border-[#DCD6CC] bg-white hover:bg-[#F5F3F0]'
                                }`}
                              >
                                <p className="text-xs font-semibold text-[#141916]">{prof.clientName}</p>
                                <p className="mt-0.5 text-[11px] text-[#59605A]">
                                  {prof.fitPreference} · {prof.source === 'in-house' ? 'Home Visit' : 'Shop'}
                                </p>
                                <p className="font-mono-tabular mt-1.5 text-[11px] text-[#1B271F]">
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
                  <div className="mt-4 space-y-4 rounded-xl border border-[#DCD6CC] bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#141916]">
                        Your Sizes for {selectedGarment.name}
                      </span>
                      <div className="inline-flex rounded-md border border-[#CEC7BA] bg-[#F5F3F0] p-0.5">
                        {(['in', 'cm'] as const).map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => setUnit(u)}
                            className={`rounded-xs px-2.5 py-1 text-xs font-medium ${
                              unit === u ? 'bg-[#1B271F] text-white' : 'text-[#59605A]'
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
                            <label className="mb-1 block text-xs font-medium text-[#141916]">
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
                              className="font-mono-tabular h-9 w-full rounded-lg border border-[#CEC7BA] bg-white px-2.5 text-xs text-[#141916] focus:border-[#1B271F] focus:outline-none"
                            />
                            <p className="mt-0.5 text-[10px] text-[#6B7075]">{def.hint}</p>
                          </div>
                        );
                      })}
                    </div>

                    {isOwner && (
                      <div className="grid grid-cols-1 gap-3 border-t border-[#DCD6CC] pt-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={saveProfileName}
                          onChange={(e) => setSaveProfileName(e.target.value)}
                          placeholder="Owner: Save these sizes to Fit Blocks (Client Name)"
                          className="h-9 rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                        />
                        <input
                          type="tel"
                          value={saveProfilePhone}
                          onChange={(e) => setSaveProfilePhone(e.target.value)}
                          placeholder="Client phone (if saving Fit Block)"
                          className="h-9 rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* STEP 5: Final Review & Send */}
            {activeStep === 5 && (
              <div className="space-y-5 rounded-xl border border-[#1B271F]/30 bg-[#F5F3F0] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD6CC] pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-[#1B271F]">
                      <CheckCircle2 className="h-4 w-4" />
                      <h3 className="text-sm font-semibold text-[#141916]">{t.step5Title}</h3>
                    </div>
                    <p className="mt-0.5 text-xs text-[#59605A]">
                      Double-check your choices below, add to bag if stitching more outfits, or send your tailoring request straight away.
                    </p>
                  </div>
                </div>

                {/* Final Review Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg border border-[#DCD6CC] bg-white p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#141916]">1. Outfit &amp; Cloth Category</span>
                      <button
                        type="button"
                        onClick={() => setActiveStep(1)}
                        className="text-[11px] font-semibold text-[#1B271F] hover:underline"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="text-[#474D48]">
                      <strong className="text-[#141916]">{audienceDisplay}:</strong> {selectedGarment.name}
                    </p>
                    <p className="text-[#474D48]">
                      <strong className="text-[#141916]">Cloth:</strong>{' '}
                      {clothLabel}
                    </p>
                    <p className="font-mono-tabular text-[#59605A]">
                      ~{selectedGarment.requiredMeters}m needed · Ready in ~{selectedGarment.estimatedDays} days
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#DCD6CC] bg-white p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#141916]">2. Size &amp; Location</span>
                      <button
                        type="button"
                        onClick={() => setActiveStep(4)}
                        className="text-[11px] font-semibold text-[#1B271F] hover:underline"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="text-[#474D48]">
                      <strong className="text-[#141916]">Method:</strong>{' '}
                      {measurementMethod === 'online-in-house'
                        ? 'Home Visit Measurement'
                        : measurementMethod === 'offline-centre'
                          ? 'Lucknow Shop Visit'
                          : measurementMethod === 'saved-profile'
                            ? 'Saved Fit Block'
                            : `Custom Entered (${unit})`}
                    </p>
                    {(measurementMethod === 'online-in-house' || measurementMethod === 'offline-centre') && (
                      <p className="text-[#474D48]">
                        {visitDate} · {visitSlot}
                      </p>
                    )}
                    {measurementMethod === 'online-in-house' && (
                      <p className="text-[#474D48]">
                        Address: {visitAddress || 'Not entered yet — click Edit above'}
                      </p>
                    )}
                    {visitCoords && measurementMethod === 'online-in-house' && (
                      <a
                        href={buildGoogleMapsPinUrl(visitCoords)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#1B271F] hover:underline"
                      >
                        <MapPin className="h-3 w-3" />
                        <span>View Pinned Map Location</span>
                      </a>
                    )}
                    {measurementMethod === 'offline-centre' && (
                      <a
 href="#appointments-desk"
 onClick={(e) => {
 e.preventDefault();
 e.stopPropagation();
 requestShopVisit();
 }}
 className="inline-flex items-center gap-1 font-semibold text-[#1B271F] hover:underline"
 >
                        <MapPin className="h-3 w-3" />
                        <span>Visit our shop Lucknow</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Sketch & Photo Attachments Preview */}
                {(sketchDataUrl || referencePhotoDataUrl) && (
                  <div className="rounded-lg border border-[#DCD6CC] bg-white p-4">
                    <div className="mb-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#141916]">Attached Drawing &amp; Reference Photo</span>
                      <button
                        type="button"
                        onClick={() => setActiveStep(3)}
                        className="text-[11px] font-semibold text-[#1B271F] hover:underline"
                      >
                        Change
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {sketchDataUrl && (
                        <div className="overflow-hidden rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] p-2">
                          <p className="mb-1 text-[11px] font-medium text-[#59605A]">Your Drawn Sketch</p>
                          <img
                            src={sketchDataUrl}
                            alt="Customer design sketch"
                            className="max-h-36 w-full rounded object-contain bg-white"
                          />
                        </div>
                      )}
                      {referencePhotoDataUrl && (
                        <div className="overflow-hidden rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] p-2">
                          <p className="mb-1 truncate text-[11px] font-medium text-[#59605A]">
                            Uploaded Photo ({referencePhotoName || 'Sample'})
                          </p>
                          <img
                            src={referencePhotoDataUrl}
                            alt="Uploaded reference photo"
                            className="max-h-36 w-full rounded object-contain bg-white"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Final Direct Send Form */}
                <form
                  onSubmit={handleRaiseRequestNow}
                  className="space-y-3 rounded-xl border border-[#DCD6CC] bg-white p-5"
                >
                  <p className="text-xs font-semibold text-[#141916]">
                    {t.raiseRequestTitle} ({STORE_CONTACT.email})
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Your full name *"
                      className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                    />
                    <input
                      type="tel"
                      required
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="Phone / WhatsApp *"
                      className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                    />
                    <input
                      type="email"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="Email (optional)"
                      className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                    />
                  </div>

                  {directError && (
                    <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {directError}
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={handleAddToBag}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#141916] bg-white px-4 py-2.5 text-xs font-semibold text-[#141916] transition-colors hover:bg-[#ECE8E2]"
                    >
                      <Calendar className="h-4 w-4" />
                      <span>{t.addToBagBtn}</span>
                    </button>

                    <button
                      type="submit"
                      disabled={submittingDirect}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B271F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#27392D] disabled:opacity-60"
                    >
                      <Mail className="h-4 w-4" />
                      <span>{submittingDirect ? t.submittingBtn : t.raiseRequestBtn}</span>
                    </button>
                  </div>
                </form>

                {directOrderResult && (
                  <div className="space-y-2 rounded-xl border border-[#1B271F]/30 bg-white p-4 text-xs">
                    <p className="font-semibold text-[#1B271F]">
                      Request {directOrderResult.orderNumber} Saved — Thank You!
                    </p>
                    <p className="text-[11px] text-[#474D48]">
                      {directOrderResult.emailDelivery?.note ||
                        `All style details, measurements, and attachments are saved for ${STORE_CONTACT.email}.`}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={buildCustomMailto(directOrderResult)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1B271F] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#27392D]"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Email Summary Now</span>
                      </a>
                      <a
                        href={`https://wa.me/918853584405?text=${encodeURIComponent(
                          `Hello Idrisian Bros, Custom Request ${directOrderResult.orderNumber} for ${selectedGarment.name} (${gender}) by ${directOrderResult.clientName} (${directOrderResult.phone}). Cloth: ${clothLabel}. Styles: ${stylesSkipped ? 'decide with tailor' : Object.values(styleSelections).join(', ')}.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#CEC7BA] px-3 py-2 text-[11px] font-semibold text-[#141916] hover:bg-[#ECE8E2]"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>Send on WhatsApp (8853584405)</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Guided Step Footer Navigation (Back / Skip / Next Step) */}
            {renderStepNav('bottom')}
          </div>

          {/* Right Sticky Live Summary Card */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-xl border border-[#DCD6CC] bg-[#F5F3F0] p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#DCD6CC] pb-4">
                <div>
                  <p className="text-xs text-[#59605A]">Your Live Design</p>
                  <h3 className="font-display text-2xl font-semibold text-[#141916]">
                    {selectedGarment.name}
                  </h3>
                </div>
                <Scissors className="h-5 w-5 text-[#1B271F]" />
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#59605A]">Category</dt>
                  <dd className="font-medium text-[#141916]">{audienceDisplay}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#59605A]">Cloth Type</dt>
                  <dd className="max-w-[180px] truncate font-medium text-[#141916]">
                    {clothLabel}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#59605A]">Cloth Needed</dt>
                  <dd className="font-mono-tabular font-medium text-[#141916]">
                    ~{selectedGarment.requiredMeters} meters
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#59605A]">Ready In</dt>
                  <dd className="font-mono-tabular font-medium text-[#141916]">
                    ~{selectedGarment.estimatedDays} days
                  </dd>
                </div>
              </dl>

              <div className="border-t border-[#DCD6CC] pt-3 text-xs">
                <p className="font-semibold text-[#141916]">Picked Styles</p>
                <ul className="mt-1.5 space-y-1 text-[#474D48]">
                  {stylesSkipped ? (
                    <li className="text-[#59605A]">• Skipped — decide with tailor</li>
                  ) : (
                    Object.entries(styleSelections).map(([k, v]) => <li key={k}>• {v}</li>)
                  )}
                  {customStyleDetails.map((d, idx) => (
                    <li key={`${d.category}-${idx}`}>
                      • <strong>{d.category}:</strong> {d.value}
                    </li>
                  ))}
                  {sketchDataUrl && <li className="text-[#1B271F] font-medium">• Drawn Sketch Attached</li>}
                  {referencePhotoDataUrl && (
                    <li className="text-[#1B271F] font-medium">
                      • Photo Attached ({referencePhotoName || 'Image'})
                    </li>
                  )}
                  {monogram.trim() && <li>• Initials: &ldquo;{monogram.trim()}&rdquo;</li>}
                  {tailoringNotes.trim() && <li>• Note: {tailoringNotes.trim()}</li>}
                </ul>
              </div>

              <div className="space-y-2 border-t border-[#DCD6CC] pt-4">
                {activeStep !== 5 && (
                  <button
                    type="button"
                    onClick={() => setActiveStep(5)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B271F] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#27392D]"
                  >
                    <span>Go to Final Step &amp; Send</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleAddToBag}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#141916] bg-white px-4 py-2.5 text-xs font-semibold text-[#141916] transition-colors hover:bg-[#ECE8E2]"
                >
                  <Calendar className="h-4 w-4" />
                  <span>{t.addToBagBtn}</span>
                </button>
              </div>

              {addedBanner && (
                <div className="flex items-center gap-2 rounded-lg border border-[#1B271F]/25 bg-white px-3 py-2 text-xs font-medium text-[#1B271F]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{addedBanner}</span>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};
