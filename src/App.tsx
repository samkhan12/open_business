import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Globe, Home, MapPin, Menu, ShoppingBag, X } from 'lucide-react';
import { AppointmentsAndDesk } from './components/AppointmentsAndDesk';
import { BagDrawer } from './components/BagDrawer';
import { ClothVault } from './components/ClothVault';
import { FaqSection } from './components/FaqSection';
import { MeasurementVault } from './components/MeasurementVault';
import { OwnerCredentialModal } from './components/OwnerCredentialManager';
import { QueryAssistant } from './components/QueryAssistant';
import { type AssistantStudioPreset, TailoringStudio } from './components/TailoringStudio';
import { FABRIC_CATALOG, GARMENT_TEMPLATES } from './data/catalog';
import { getLanguageMeta, getTranslations, SUPPORTED_LANGUAGES } from './i18n/translations';
import type {
  AppointmentBooking,
  AssistantClientAction,
  AtelierStatePayload,
  AudienceGender,
  CartItem,
  FabricItem,
  LanguageCode,
  MeasurementProfile,
  OrderRecord,
  OrderStatus,
  OwnerAuthStatus,
  ServiceMode,
  TailoringCartItem,
} from './types/atelier';

export function App() {
  const [lang, setLang] = useState<LanguageCode>(() => {
    try {
      const saved = window.localStorage.getItem('idrisian_lang');
      if (saved === 'en' || saved === 'hi' || saved === 'ur' || saved === 'ar') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const t = getTranslations(lang);
  const langMeta = getLanguageMeta(lang);

  const [serviceMode, setServiceMode] = useState<ServiceMode>('online-home');
  const [bagOpen, setBagOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profiles, setProfiles] = useState<MeasurementProfile[]>([]);
  const [appointments, setAppointments] = useState<AppointmentBooking[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingState, setLoadingState] = useState(true);

  // Owner session token stored strictly in React memory (never localStorage/sessionStorage)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<OwnerAuthStatus | null>(null);
  const [credentialModalOpen, setCredentialModalOpen] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [preselectedFabric, setPreselectedFabric] = useState<FabricItem | null>(null);
  const [preselectedCategory, setPreselectedCategory] = useState<{
    gender: AudienceGender;
    garmentId: string;
  } | null>(null);
  const [preselectedProfile, setPreselectedProfile] = useState<MeasurementProfile | null>(null);
  const [assistantPreset, setAssistantPreset] = useState<AssistantStudioPreset | null>(null);

  useEffect(() => {
    document.documentElement.lang = langMeta.code;
    document.documentElement.dir = langMeta.dir;
    try {
      window.localStorage.setItem('idrisian_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, langMeta]);

  const fetchAuthStatus = useCallback(async (tokenOverride?: string | null) => {
    const activeToken = tokenOverride !== undefined ? tokenOverride : ownerToken;
    try {
      const res = await fetch('/api/auth/status', {
        headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
      });
      if (res.ok) {
        const status = (await res.json()) as OwnerAuthStatus;
        setAuthStatus(status);
        if (!status.authenticated && activeToken) {
          setOwnerToken(null);
        }
      }
    } catch {
      // ignore network error on initial check
    }
  }, [ownerToken]);

  const fetchAtelierState = useCallback(
    async (tokenOverride?: string | null) => {
      const activeToken = tokenOverride !== undefined ? tokenOverride : ownerToken;
      try {
        const res = await fetch('/api/state', {
          headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
        });
        if (!res.ok) return;
        const data = (await res.json()) as AtelierStatePayload;
        setProfiles(data.profiles || []);
        setAppointments(data.appointments || []);
        setOrders(data.orders || []);
      } finally {
        setLoadingState(false);
      }
    },
    [ownerToken]
  );

  useEffect(() => {
    fetchAuthStatus();
    fetchAtelierState();
  }, [fetchAuthStatus, fetchAtelierState]);

  const handleOwnerLogin = async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as { token?: string; status?: OwnerAuthStatus; error?: string };
    if (!res.ok || !data.token) {
      throw new Error(data.error || 'Invalid owner credentials.');
    }
    setOwnerToken(data.token);
    if (data.status) setAuthStatus(data.status);
    await fetchAtelierState(data.token);
  };

  const handleOwnerSetup = async (email: string, password: string) => {
    const res = await fetch('/api/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as { token?: string; status?: OwnerAuthStatus; error?: string };
    if (!res.ok || !data.token) {
      throw new Error(data.error || 'Failed to save owner credentials.');
    }
    setOwnerToken(data.token);
    if (data.status) setAuthStatus(data.status);
    await fetchAtelierState(data.token);
  };

  const handleChangeOwnerPassword = async (currentPassword: string, newPassword: string) => {
    if (!ownerToken) throw new Error('Not signed in.');
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = (await res.json()) as { token?: string; status?: OwnerAuthStatus; error?: string };
    if (!res.ok || !data.token) {
      throw new Error(data.error || 'Could not update password.');
    }
    setOwnerToken(data.token);
    if (data.status) setAuthStatus(data.status);
  };

  const handleLockDesk = () => {
    setOwnerToken(null);
    setProfiles([]);
    setAppointments([]);
    setOrders([]);
    setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
  };

  const handleRevokeAllSessions = async () => {
    if (ownerToken) {
      await fetch('/api/auth/revoke-sessions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
    }
    handleLockDesk();
  };

  useEffect(() => {
    const currentUrl = `${window.location.origin}${window.location.pathname}`;
    const heroImageUrl = `${window.location.origin}/src/assets/images/hero_bespoke_atelier_1795897611779.jpg`;

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = currentUrl;

    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = currentUrl;

    const ogImage = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
    if (ogImage) ogImage.content = heroImageUrl;

    const twitterImage = document.querySelector<HTMLMetaElement>('meta[name="twitter:image"]');
    if (twitterImage) twitterImage.content = heroImageUrl;
  }, []);

  const handleAddClothToCart = (fabric: FabricItem, quantity: number) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.kind === 'cloth' && i.fabricId === fabric.id);
      if (existing && existing.kind === 'cloth') {
        return prev.map((i) =>
          i.id === existing.id && i.kind === 'cloth'
            ? { ...i, quantity: Number((i.quantity + quantity).toFixed(1)) }
            : i
        );
      }
      return [
        ...prev,
        {
          id: `cloth-${fabric.id}-${Date.now()}`,
          kind: 'cloth',
          fabricId: fabric.id,
          sampleCode: fabric.sampleCode,
          fabricName: fabric.name,
          mill: fabric.mill,
          unitLabel: fabric.unitLabel,
          quantity,
          swatchHex: fabric.swatchHex,
        },
      ];
    });
  };

  const handleTailorWithFabric = (fabric: FabricItem) => {
    setPreselectedFabric(fabric);
    document.getElementById('tailoring-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCustomizeCategory = (gender: AudienceGender, garmentId: string) => {
    setPreselectedCategory({ gender, garmentId });
    document.getElementById('tailoring-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleApplyProfileToStudio = (profile: MeasurementProfile) => {
    setPreselectedProfile(profile);
    document.getElementById('tailoring-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleAddTailoringToCart = (item: TailoringCartItem) => {
    setCart((prev) => [...prev, item]);
  };

  const handleUpdateClothQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== itemId || item.kind !== 'cloth') return item;
          const nextQty = Number((item.quantity + delta).toFixed(1));
          return nextQty <= 0 ? null : { ...item, quantity: nextQty };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleSaveProfile = async (
    payload: Omit<MeasurementProfile, 'id' | 'updatedAt'>
  ): Promise<MeasurementProfile> => {
    const res = await fetch('/api/profiles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(ownerToken ? { Authorization: `Bearer ${ownerToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      throw new Error(err.error || 'Owner authentication required.');
    }
    const data = (await res.json()) as { profile: MeasurementProfile };
    setProfiles((prev) => [data.profile, ...prev.filter((p) => p.id !== data.profile.id)]);
    return data.profile;
  };

  const handleDeleteProfile = async (id: string) => {
    if (!ownerToken) return;
    const res = await fetch(`/api/profiles/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    if (res.ok) {
      setProfiles((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const handleBookAppointment = async (
    payload: Omit<AppointmentBooking, 'id' | 'bookingRef' | 'status' | 'createdAt'>
  ): Promise<AppointmentBooking> => {
    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { appointment: AppointmentBooking };
    if (ownerToken) {
      setAppointments((prev) => [data.appointment, ...prev]);
    }
    return data.appointment;
  };

  const handleUpdateAppointmentStatus = async (
    id: string,
    status: AppointmentBooking['status']
  ) => {
    if (!ownerToken) return;
    const res = await fetch(`/api/appointments/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const data = (await res.json()) as { appointment: AppointmentBooking };
      setAppointments((prev) => prev.map((a) => (a.id === id ? data.appointment : a)));
    }
  };

  const handlePlaceOrder = async (payload: {
    mode: ServiceMode;
    clientName: string;
    phone: string;
    email: string;
    address: string;
    centreBranch?: string;
    paymentMethod: 'Confirm at Centre' | 'Confirm on Call / Email' | 'Cash on Delivery';
    subtotal: number;
    fittingFee: number;
    total: number;
  }): Promise<OrderRecord> => {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, items: cart }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      throw new Error(err.error || 'Failed to place request');
    }
    const data = (await res.json()) as { order: OrderRecord };
    setCart([]);
    await fetchAtelierState();
    return data.order;
  };

  const handleDirectSubmitRequest = async (payload: {
    mode: ServiceMode;
    clientName: string;
    phone: string;
    email: string;
    address: string;
    centreBranch?: string;
    paymentMethod: 'Confirm at Centre' | 'Confirm on Call / Email' | 'Cash on Delivery';
    item: TailoringCartItem;
  }): Promise<OrderRecord> => {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: payload.mode,
        clientName: payload.clientName,
        phone: payload.phone,
        email: payload.email,
        address: payload.address,
        centreBranch: payload.centreBranch,
        paymentMethod: payload.paymentMethod,
        subtotal: 0,
        fittingFee: 0,
        total: 0,
        items: [payload.item],
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      throw new Error(err.error || 'Failed to submit tailoring request');
    }
    const data = (await res.json()) as { order: OrderRecord };
    await fetchAtelierState();
    return data.order;
  };

  const handleUpdateOrderStatus = async (id: string, status: OrderStatus) => {
    if (!ownerToken) return;
    const res = await fetch(`/api/orders/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const data = (await res.json()) as { order: OrderRecord };
      setOrders((prev) => prev.map((o) => (o.id === id ? data.order : o)));
    }
  };

  const handleDeleteAppointment = async (id: string) => {
    if (!ownerToken) return;
    const res = await fetch(`/api/appointments/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    if (res.ok) {
      setAppointments((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const handleExecuteAssistantActions = useCallback(
    (actions: AssistantClientAction[]) => {
      for (const action of actions) {
        if (action.type === 'set_language') {
          setLang(action.lang);
        } else if (action.type === 'set_service_mode') {
          setServiceMode(action.mode);
        } else if (action.type === 'navigate') {
          if (action.target === 'bag') {
            setBagOpen(true);
          } else {
            document.getElementById(action.target)?.scrollIntoView({ behavior: 'smooth' });
          }
        } else if (action.type === 'add_cloth') {
          const fab = FABRIC_CATALOG.find((f) => f.id === action.fabricId);
          if (fab) {
            handleAddClothToCart(fab, action.quantity);
          }
        } else if (action.type === 'customize_garment') {
          const template =
            GARMENT_TEMPLATES.find((g) => g.id === action.garmentId) || GARMENT_TEMPLATES[0];
          const fab = action.fabricId
            ? FABRIC_CATALOG.find((f) => f.id === action.fabricId)
            : FABRIC_CATALOG[0];

          const defaultStyles: Record<string, string> = {};
          for (const grp of template.styleGroups) {
            defaultStyles[grp.id] = action.styleSelections?.[grp.id] || grp.choices[0];
          }

          if (action.addToBag) {
            handleAddTailoringToCart({
              id: `tailor-${Date.now()}`,
              kind: 'tailoring',
              garmentId: template.id,
              garmentName: template.name,
              gender: action.gender,
              fabricSource: action.ownFabricNote ? 'client-own' : 'vault',
              fabricId: action.ownFabricNote ? undefined : fab?.id,
              fabricName: action.ownFabricNote
                ? action.ownFabricNote
                : fab
                  ? `${fab.name} (${fab.sampleCode})`
                  : 'Default Cloth Sample',
              fabricMeters: template.requiredMeters,
              styleSelections: defaultStyles,
              customStyleDetails: action.customStyleDetails,
              monogram: action.monogram,
              tailoringNotes: action.tailoringNotes,
              measurementMethod: serviceMode === 'online-home' ? 'online-in-house' : 'offline-centre',
            });
          } else {
            setAssistantPreset({
              gender: action.gender,
              garmentId: template.id,
              fabricId: action.fabricId,
              ownFabricNote: action.ownFabricNote,
              styleSelections: action.styleSelections,
              customStyleDetails: action.customStyleDetails,
              monogram: action.monogram,
              tailoringNotes: action.tailoringNotes,
              stamp: Date.now(),
            });
            document.getElementById('tailoring-studio')?.scrollIntoView({ behavior: 'smooth' });
          }
        }
      }
    },
    [serviceMode]
  );

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#141517]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E2E2DE] bg-[#F7F7F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-6 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="font-display text-2xl font-semibold tracking-tight text-[#141517] whitespace-nowrap shrink-0"
          >
            Idrisian Bros
          </a>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4F5359]"
            aria-label="Primary Navigation"
          >
            <a href="#cloth-vault" className="hover:text-[#141517] transition-colors whitespace-nowrap shrink-0">
              {t.navCloths}
            </a>
            <a href="#tailoring-studio" className="hover:text-[#141517] transition-colors whitespace-nowrap shrink-0">
              {t.navTailoring}
            </a>
            <a href="#measurement-vault" className="hover:text-[#141517] transition-colors whitespace-nowrap shrink-0">
              {t.navSizes}
            </a>
            <a href="#appointments-desk" className="hover:text-[#141517] transition-colors whitespace-nowrap shrink-0">
              {t.navVisit}
            </a>
            <a href="#faqs" className="hover:text-[#141517] transition-colors whitespace-nowrap shrink-0">
              {t.navHelp}
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#162C25] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E3B32] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>
                {t.bagLabel} (<span className="font-mono-tabular">{cart.length}</span>)
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4D4CE] bg-white text-[#141517] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav className="border-t border-[#E2E2DE] bg-white px-6 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-[#141517]">
              <a href="#cloth-vault" onClick={() => setMobileMenuOpen(false)}>
                {t.navCloths}
              </a>
              <a href="#tailoring-studio" onClick={() => setMobileMenuOpen(false)}>
                {t.navTailoring}
              </a>
              <a href="#measurement-vault" onClick={() => setMobileMenuOpen(false)}>
                {t.navSizes}
              </a>
              <a href="#appointments-desk" onClick={() => setMobileMenuOpen(false)}>
                {t.navVisit}
              </a>
              <a href="#faqs" onClick={() => setMobileMenuOpen(false)}>
                {t.navHelp}
              </a>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero Top Section with Full Uncropped Bespoke Showroom Background */}
        <section className="relative overflow-hidden border-b border-[#2A221B] bg-[#120D09]">
          <img
            src="/assets/aistudio/bgimage_6aae7081.png"
            alt="Idrisian Bros bespoke tailoring showroom with tailored suits and suiting cloth shelves"
            className="pointer-events-none absolute inset-0 h-full w-full object-contain object-top sm:object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#120D09]/25"
          />

          <div className="relative z-10 mx-auto max-w-[1280px] px-6 py-10 lg:px-8 lg:py-12">
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
              {/* Left Translucent Copy, Language Switcher & Service Mode Control */}
              <div className="flex flex-col justify-between rounded-xl border border-white/25 bg-[#120D09]/45 p-6 text-white shadow-2xl backdrop-blur-[3px] sm:p-8 lg:col-span-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-medium tracking-[0.08em] uppercase text-amber-200 [text-shadow:0_1px_6px_rgba(0,0,0,0.75)]">
                      {t.heroEyebrow}
                    </p>

                    {/* Globalization Multi-Language Switcher */}
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-[#120D09]/60 px-2.5 py-1">
                      <Globe className="h-3.5 w-3.5 text-amber-200 shrink-0" />
                      <label htmlFor="site-lang-top" className="sr-only">
                        {t.languageLabel}
                      </label>
                      <select
                        id="site-lang-top"
                        value={lang}
                        onChange={(e) => setLang(e.target.value as LanguageCode)}
                        className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
                      >
                        {SUPPORTED_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code} className="bg-[#161412] text-white">
                            {l.nativeLabel} ({l.label})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <h1
                    className="font-display mt-3 font-semibold leading-[1.08] tracking-tight text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.75)] [text-wrap:balance]"
                    style={{ fontSize: 'clamp(2.05rem, 3.4vw, 3.1rem)' }}
                  >
                    {t.heroTitle}
                  </h1>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/95 [text-shadow:0_1px_8px_rgba(0,0,0,0.8)] sm:text-base">
                    {t.heroSubtitle}
                  </p>

                  {/* Dual-Mode Service Switcher */}
                  <div className="mt-6 rounded-xl border border-white/25 bg-[#120D09]/40 p-4">
                    <p className="text-xs font-semibold text-amber-100">{t.serviceModeTitle}</p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setServiceMode('online-home')}
                        className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                          serviceMode === 'online-home'
                            ? 'border-amber-300/80 bg-[#162C25]/90 text-white'
                            : 'border-white/30 bg-[#120D09]/45 text-white/90 hover:bg-white/15'
                        }`}
                      >
                        <Home className="h-4 w-4 shrink-0" />
                        <span>{t.homeVisitBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setServiceMode('offline-centre')}
                        className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                          serviceMode === 'offline-centre'
                            ? 'border-amber-300/80 bg-[#162C25]/90 text-white'
                            : 'border-white/30 bg-[#120D09]/45 text-white/90 hover:bg-white/15'
                        }`}
                      >
                        <MapPin className="h-4 w-4 shrink-0" />
                        <span>{t.shopVisitBtn}</span>
                      </button>
                    </div>
                    <p className="mt-2.5 text-xs text-white/85">
                      {serviceMode === 'online-home' ? t.homeVisitDesc : t.shopVisitDesc}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <a
                    href="#tailoring-studio"
                    className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-5 py-3 text-sm font-semibold text-[#141517] shadow-md transition-colors hover:bg-amber-50"
                  >
                    <span>{t.ctaStartDesign}</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#cloth-vault"
                    className="inline-flex items-center gap-2 rounded-lg border border-white/35 bg-[#120D09]/45 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/15"
                  >
                    <span>{t.ctaBrowseCloths}</span>
                  </a>
                </div>
              </div>

              {/* Right Unobstructed View of the Showroom */}
              <div className="flex min-h-[200px] flex-col justify-end p-2 lg:col-span-6 lg:min-h-[380px] lg:items-end">
                <div className="max-w-sm rounded-lg border border-white/25 bg-[#120D09]/55 px-4 py-3 text-white backdrop-blur-[3px]">
                  <p className="text-[11px] font-medium tracking-[0.08em] uppercase text-amber-200">
                    Idrisian Bros · Lucknow Showroom
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-white/90">
                    Dandaiya Bazaar, Sharma Market · Custom Suiting, Shirting, Coats &amp; Ceremonial Wear
                  </p>
                </div>
              </div>
            </div>

            {/* 4-Column Translucent Service Strip below Hero Split */}
            <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { num: '01.', title: t.pillar1Title, body: t.pillar1Body },
                { num: '02.', title: t.pillar2Title, body: t.pillar2Body },
                { num: '03.', title: t.pillar3Title, body: t.pillar3Body },
                { num: '04.', title: t.pillar4Title, body: t.pillar4Body },
              ].map((item) => (
                <div
                  key={item.num}
                  className="rounded-xl border border-white/25 bg-[#120D09]/45 p-4 text-white backdrop-blur-[3px]"
                >
                  <p className="font-mono-tabular text-xs font-medium text-amber-200">{item.num}</p>
                  <h2 className="mt-1 text-sm font-semibold text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.7)]">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-white/85">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 1: Cloth Vault & Visual Style Guide */}
        <ClothVault
          lang={lang}
          serviceMode={serviceMode}
          onAddClothToCart={handleAddClothToCart}
          onTailorWithFabric={handleTailorWithFabric}
          onCustomizeCategory={handleCustomizeCategory}
        />

        {/* Section 2: Bespoke Tailoring Studio */}
        <TailoringStudio
          lang={lang}
          serviceMode={serviceMode}
          isOwner={Boolean(ownerToken && authStatus?.authenticated)}
          preselectedFabric={preselectedFabric}
          preselectedCategory={preselectedCategory}
          preselectedProfile={preselectedProfile}
          assistantPreset={assistantPreset}
          profiles={profiles}
          onAddTailoringToCart={handleAddTailoringToCart}
          onDirectSubmitRequest={handleDirectSubmitRequest}
          onSaveProfile={handleSaveProfile}
        />

        {/* Section 3: Saved Measurement Vault (Owner Only) */}
        <MeasurementVault
          lang={lang}
          isOwner={Boolean(ownerToken && authStatus?.authenticated)}
          authStatus={authStatus}
          profiles={profiles}
          onSaveProfile={handleSaveProfile}
          onDeleteProfile={handleDeleteProfile}
          onApplyProfileToStudio={handleApplyProfileToStudio}
          onOwnerLogin={handleOwnerLogin}
          onOwnerSetup={handleOwnerSetup}
          onOpenCredentialManager={() => setCredentialModalOpen(true)}
          onLockDesk={handleLockDesk}
        />

        {/* Section 4: Appointments & Offline Centre Desk (Ledger Tab is Owner Only) */}
        {loadingState ? (
          <section className="border-t border-[#E2E2DE] bg-white py-16">
            <div className="mx-auto max-w-[1280px] px-6 text-sm text-[#5C6066] lg:px-8">
              Loading tailoring desk...
            </div>
          </section>
        ) : (
          <AppointmentsAndDesk
            lang={lang}
            serviceMode={serviceMode}
            isOwner={Boolean(ownerToken && authStatus?.authenticated)}
            ownerToken={ownerToken}
            authStatus={authStatus}
            appointments={appointments}
            orders={orders}
            onBookAppointment={handleBookAppointment}
            onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onDeleteAppointment={handleDeleteAppointment}
            onOwnerLogin={handleOwnerLogin}
            onOwnerSetup={handleOwnerSetup}
            onOpenCredentialManager={() => setCredentialModalOpen(true)}
            onLockDesk={handleLockDesk}
          />
        )}

        {/* Section 5: Frequently Asked Questions */}
        <FaqSection lang={lang} />
      </main>

      {/* Clean Architectural Footer with Copyright & Language Switcher */}
      <footer className="border-t border-[#E2E2DE] bg-[#F7F7F5] py-10">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 text-xs text-[#5C6066] lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div>
                <span className="font-display text-base font-semibold text-[#141517]">Idrisian Bros</span>
                <span className="mx-2" aria-hidden="true">
                  ·
                </span>
                <span>{t.footerTagline}</span>
              </div>
              <p className="text-xs text-[#4F5359]">
                Idrisian Bros, Dandaiya Bazaar, Sharma Market Lucknow, 226021 ·{' '}
                <a href="tel:+918853584405" className="font-mono-tabular font-medium text-[#141517] hover:underline">
                  91-8853584405
                </a>{' '}
                ·{' '}
                <a href="mailto:khansamuel678@gmail.com" className="font-medium text-[#141517] hover:underline">
                  khansamuel678@gmail.com
                </a>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <a href="#cloth-vault" className="hover:text-[#141517]">
                {t.navCloths}
              </a>
              <a href="#tailoring-studio" className="hover:text-[#141517]">
                {t.navTailoring}
              </a>
              <a href="#measurement-vault" className="hover:text-[#141517]">
                {t.navSizes}
              </a>
              <a href="#appointments-desk" className="hover:text-[#141517]">
                {t.navVisit}
              </a>
              <a href="#faqs" className="hover:text-[#141517]">
                {t.navHelp}
              </a>
            </div>
          </div>

          {/* Bottom Copyright & Language Bar */}
          <div className="mt-8 flex flex-col justify-between gap-4 border-t border-[#E2E2DE] pt-6 text-xs text-[#5C6066] sm:flex-row sm:items-center">
            <p>
              &copy; {new Date().getFullYear()} <strong className="font-semibold text-[#141517]">Idrisian Bros</strong>.{' '}
              {t.footerCopyright}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-[#162C25]" />
              <span className="font-medium text-[#141517]">{t.languageLabel}:</span>
              <div className="inline-flex flex-wrap items-center gap-1">
                {SUPPORTED_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLang(l.code)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      lang === l.code
                        ? 'border-[#162C25] bg-[#162C25] text-white'
                        : 'border-[#D4D4CE] bg-white text-[#4F5359] hover:text-[#141517]'
                    }`}
                  >
                    {l.nativeLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Slide-Over Bag & Checkout Drawer */}
      <BagDrawer
        lang={lang}
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        items={cart}
        serviceMode={serviceMode}
        onUpdateClothQty={handleUpdateClothQty}
        onRemoveItem={handleRemoveCartItem}
        onPlaceOrder={handlePlaceOrder}
      />

      {/* Full-Capability AI Assistant */}
      <QueryAssistant
        lang={lang}
        serviceMode={serviceMode}
        ownerToken={ownerToken}
        cartCount={cart.length}
        cartSummary={cart.map((c) => (c.kind === 'cloth' ? `${c.fabricName} (${c.quantity})` : c.garmentName))}
        onExecuteActions={handleExecuteAssistantActions}
        onRefreshState={() => fetchAtelierState()}
      />

      {/* Owner Credential Manager Modal */}
      <OwnerCredentialModal
        open={credentialModalOpen}
        onClose={() => setCredentialModalOpen(false)}
        authStatus={authStatus}
        onChangePassword={handleChangeOwnerPassword}
        onRevokeAllSessions={handleRevokeAllSessions}
        onSignOut={handleLockDesk}
      />
    </div>
  );
}

export default App;
