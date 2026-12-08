import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Globe, Home, MapPin, Menu, MessageCircle, PhoneCall, ShoppingBag, X } from 'lucide-react';
import { AppointmentsAndDesk } from './components/AppointmentsAndDesk';
import { BagDrawer } from './components/BagDrawer';
import { ClothVault } from './components/ClothVault';
import { buildGoogleMapsPinUrl, MapsRootProvider, VISIT_SHOP_EVENT, requestShopVisit } from './components/LocationMapPicker';
import { OwnerCredentialModal } from './components/OwnerCredentialManager';
import { QueryAssistant } from './components/QueryAssistant';
import { SocialIcons } from './components/SocialIcons';
import { ImambaraBanner } from './components/ImambaraBanner';
import { InstallApp } from './components/InstallApp';
import { type AssistantStudioPreset, type StudioResumeRequest, TailoringStudio } from './components/TailoringStudio';
import { FABRIC_CATALOG, GARMENT_TEMPLATES, LUCKNOW_SHOP_COORDS } from './data/catalog';
import { getLanguageMeta, getTranslations, SUPPORTED_LANGUAGES } from './i18n/translations';
import type {
  AppointmentBooking,
  AssistantClientAction,
  AtelierStatePayload,
  AudienceGender,
  CartItem,
  FabricItem,
  LanguageCode,
  LocationCoords,
  MeasurementProfile,
  OrderRecord,
  OrderStatus,
  OwnerAuthStatus,
  ServiceMode,
  TailoringCartItem,
} from './types/atelier';

const LUCKNOW_SHOP_DIRECTIONS_URL =
  'https://www.google.com/maps/dir/26.9336656,80.970006/Krishna+Complex,+Dandiya+Bazar,+Aliganj,+Lucknow,+Uttar+Pradesh+226021/@26.9097123,80.9439916,14z/data=!3m1!4b1!4m10!4m9!1m1!4e1!1m5!1m1!1s0x399957d84ad969cb:0xf5470500c240884f!2m2!1d80.9554806!2d26.8862026!3e0?entry=ttu&g_ep=EgoyMDI2MTIwMi4wIKXMDSoASAFQAw%3D%3D';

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
  const [clothGalleryAudience, setClothGalleryAudience] = useState<AudienceGender>('men');
  const [bagOpen, setBagOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const [profiles, setProfiles] = useState<MeasurementProfile[]>([]);
  const [appointments, setAppointments] = useState<AppointmentBooking[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingState, setLoadingState] = useState(true);
  const atelierRevisionRef = useRef('');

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
  // Bumped whenever the visitor wants the full studio (all outfits) instead of one pre-picked outfit
  const [studioShowAllStamp, setStudioShowAllStamp] = useState(0);
  const [homeVisitStudioStamp, setHomeVisitStudioStamp] = useState(0);
  // Bumped when the visitor taps "Visit our shop Lucknow" so the booking desk switches to Shop Visit
  const [shopVisitStamp, setShopVisitStamp] = useState(0);
  // Set when the owner clicks an Order / Ref link in the ledger: the Design Studio reloads that saved request
  const [resumeRequest, setResumeRequest] = useState<StudioResumeRequest | null>(null);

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
        atelierRevisionRef.current = data.revision || '';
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

  useEffect(() => {
    if (!ownerToken) return;
    const refreshVisibleOwnerLedger = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch('/api/state/revision', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
        if (!response.ok) return;
        const latest = (await response.json()) as { revision?: string };
        if (latest.revision && latest.revision !== atelierRevisionRef.current) {
          await fetchAtelierState(ownerToken);
        }
      } catch {
        // The next interval will retry if the connection is temporarily unavailable.
      }
    };
    const interval = window.setInterval(refreshVisibleOwnerLedger, 15_000);
    document.addEventListener('visibilitychange', refreshVisibleOwnerLedger);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshVisibleOwnerLedger);
    };
  }, [ownerToken, fetchAtelierState]);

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
    setPreselectedFabric({ ...fabric });
    document.getElementById('tailoring-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCustomizeCategory = (gender: AudienceGender, garmentId: string) => {
    setPreselectedCategory({ gender, garmentId });
    document.getElementById('tailoring-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleShowFullStudio = () => {
    setPreselectedCategory(null);
    setStudioShowAllStamp(Date.now());
    setMobileMenuOpen(false);
    window.setTimeout(() => {
      document.getElementById('tailoring-studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleHomeVisitStudio = () => {
    setServiceMode('online-home');
    setHomeVisitStudioStamp(Date.now());
    setMobileMenuOpen(false);
    window.setTimeout(() => {
      document.getElementById('tailoring-studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleVisitShopLucknow = () => {
    setServiceMode('offline-centre');
    setShopVisitStamp(Date.now());
    setMobileMenuOpen(false);
    window.setTimeout(() => {
      document.getElementById('appointments-desk')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  useEffect(() => {
    const onVisitShop = () => handleVisitShopLucknow();
    window.addEventListener(VISIT_SHOP_EVENT, onVisitShop);
    return () => window.removeEventListener(VISIT_SHOP_EVENT, onVisitShop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollToStudio = () => {
    window.setTimeout(() => {
      document.getElementById('tailoring-studio')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  // Appointments created from a studio request carry "Linked to Request SB-26-XXXX" in their notes
  const findLinkedOrder = (appt: AppointmentBooking): OrderRecord | undefined => {
    const match = /Request\s+(SB-\d+-\d+)/.exec(appt.notes || '');
    return match ? orders.find((o) => o.orderNumber === match[1]) : undefined;
  };

  const handleResumeOrder = (order: OrderRecord) => {
    setPreselectedCategory(null);
    setResumeRequest({ stamp: Date.now(), order });
    scrollToStudio();
  };

  const handleResumeAppointment = (appt: AppointmentBooking) => {
    setPreselectedCategory(null);
    setResumeRequest({ stamp: Date.now(), appointment: appt, order: findLinkedOrder(appt) });
    scrollToStudio();
  };

  const handleBrowseAudience = (audience: AudienceGender) => {
    setClothGalleryAudience(audience);
    setMobileMenuOpen(false);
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

      // Measurement visit finished -> move the linked tailoring order on to Cutting & Stitching
      if (status === 'Completed') {
        const linked = findLinkedOrder(data.appointment);
        if (
          linked &&
          ['Confirmed', 'In-House Measurement Scheduled', 'Centre Measurement Logged'].includes(linked.status)
        ) {
          await handleUpdateOrderStatus(linked.id, 'Cutting & Stitching');
        }
      }
    }
  };

  const handlePlaceOrder = async (payload: {
    mode: ServiceMode;
    clientName: string;
    phone: string;
    email: string;
    address: string;
    locationCoords?: LocationCoords;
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
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to place request');
    }
    const data = (await res.json()) as { order: OrderRecord };
    setCart([]);
    await fetchAtelierState().catch(() => {});
    return data.order;
  };

  const handleDirectSubmitRequest = async (payload: {
    mode: ServiceMode;
    clientName: string;
    phone: string;
    email: string;
    address: string;
    locationCoords?: LocationCoords;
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
        locationCoords: payload.locationCoords,
        centreBranch: payload.centreBranch,
        paymentMethod: payload.paymentMethod,
        subtotal: 0,
        fittingFee: 0,
        total: 0,
        items: [payload.item],
      }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to submit tailoring request');
    }
    const data = (await res.json()) as { order: OrderRecord };
    await fetchAtelierState().catch(() => {});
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
    <MapsRootProvider>
      <div className="min-h-screen bg-[#F5F3F0] text-[#141916]">
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        {/* Strict 3-Zone Top Navigation Bar (Deep Savile Forest Green) */}
      <header className="sticky top-0 z-40 border-b border-[#C5A572]/25 bg-[#1B271F]/95 text-[#F5F3F0] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-6 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="font-display text-2xl font-semibold tracking-tight text-[#F5F3F0] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
          >
            Idrisian <span className="text-[#C5A572]">Bros</span>
          </a>

          {/* Zone 2: 5 concise single-line text links with champagne underline */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#F5F3F0]/85"
            aria-label="Primary Navigation"
          >
            <a
              href="#cloth-category-gallery"
              onClick={() => handleBrowseAudience('men')}
              className="nav-link-editorial hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.navMen}
            </a>
            <a
              href="#cloth-category-gallery"
              onClick={() => handleBrowseAudience('women')}
              className="nav-link-editorial hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.navWomen}
            </a>
            <a
              href="#cloth-category-gallery"
              onClick={() => handleBrowseAudience('kids')}
              className="nav-link-editorial hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.navKids}
            </a>
            <a
              href="#tailoring-studio"
              onClick={handleShowFullStudio}
              className="nav-link-editorial hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.navTailoring}
            </a>
            <a
              href="#appointments-desk"
              className="nav-link-editorial hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.navVisit}
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#F5F3F0] px-4 py-2 text-xs font-semibold text-[#1B271F] shadow-xs transition-colors hover:bg-[#E7D3B0] hover:text-[#111914] whitespace-nowrap shrink-0"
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
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C5A572]/35 bg-[#111914]/60 text-[#F5F3F0] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav className="border-t border-[#C5A572]/20 bg-[#1B271F] px-6 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-[#F5F3F0]">
              <a
                href="#cloth-category-gallery"
                onClick={() => handleBrowseAudience('men')}
                className="hover:text-[#E5C99B]"
              >
                {t.navMen}
              </a>
              <a
                href="#cloth-category-gallery"
                onClick={() => handleBrowseAudience('women')}
                className="hover:text-[#E5C99B]"
              >
                {t.navWomen}
              </a>
              <a
                href="#cloth-category-gallery"
                onClick={() => handleBrowseAudience('kids')}
                className="hover:text-[#E5C99B]"
              >
                {t.navKids}
              </a>
              <a
                href="#tailoring-studio"
                onClick={handleShowFullStudio}
                className="hover:text-[#E5C99B]"
              >
                {t.navTailoring}
              </a>
              <a
                href="#appointments-desk"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#E5C99B]"
              >
                {t.navVisit}
              </a>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Imambara animation: first thing under the header, followed by the showroom image and form */}
        <ImambaraBanner />

        {/* Hero Top Section with Full Uncropped Showroom Motion & Deep Forest Contrast */}
        <section className="relative overflow-hidden border-b border-[#C5A572]/25 bg-[#111914]">
          <img
            src="/assets/aistudio/bgimage_6aae7081.png"
            alt="Idrisian Bros bespoke tailoring showroom with tailored suits and suiting cloth shelves"
            className="animate-hero-kenburns pointer-events-none absolute inset-0 h-full w-full origin-top object-contain sm:origin-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111914]/55 via-[#1B271F]/20 to-[#111914]/45"
          />
          <div
            aria-hidden="true"
            className="animate-atelier-sheen pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_65%_35%,rgba(197,165,114,0.16),transparent_60%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-24 bg-gradient-to-b from-[#111914] to-transparent"
          />

          <div className="relative z-10 mx-auto max-w-[1280px] px-6 py-10 lg:px-8 lg:py-12">
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
              {/* Left Frosted Savile Forest Glass Copy, Language Switcher & Service Mode Control */}
              <div className="animate-hero-reveal flex flex-col justify-between rounded-3xl border border-[#C5A572]/35 bg-[#111914]/72 p-4 text-[#F5F3F0] shadow-[0_24px_70px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-6 lg:col-span-6 lg:p-8">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#E5C99B] [text-shadow:0_1px_6px_rgba(0,0,0,0.75)]">
                      {t.heroEyebrow}
                    </p>

                    {/* Globalization Multi-Language Switcher */}
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5A572]/35 bg-[#111914]/70 px-2.5 py-1">
                      <Globe className="h-3.5 w-3.5 text-[#E5C99B] shrink-0" />
                      <label htmlFor="site-lang-top" className="sr-only">
                        {t.languageLabel}
                      </label>
                      <select
                        id="site-lang-top"
                        value={lang}
                        onChange={(e) => setLang(e.target.value as LanguageCode)}
                        className="bg-transparent text-xs font-semibold text-[#F5F3F0] focus:outline-none cursor-pointer"
                      >
                        {SUPPORTED_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code} className="bg-[#1B271F] text-[#F5F3F0]">
                            {l.nativeLabel} ({l.label})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <h1
                    className="font-display mt-3 font-semibold leading-[1.08] tracking-tight text-[#F5F3F0] [text-shadow:0_2px_14px_rgba(0,0,0,0.75)] [text-wrap:balance]"
                    style={{ fontSize: 'clamp(2.05rem, 3.4vw, 3.1rem)' }}
                  >
                    {t.heroTitle}
                  </h1>
                  {/* Measurement and contact options */}
                  <div className="mt-6 rounded-2xl border border-[#C5A572]/45 bg-[#111914]/78 p-4 shadow-[0_18px_50px_rgba(0,0,0,0.32)] backdrop-blur-xl sm:p-5">
                    <div className="mb-3 flex items-center gap-3">
                      <span className="font-mono-tabular text-[10px] font-semibold tracking-[0.16em] text-[#E5C99B]">01 / VISIT</span>
                      <span className="h-px w-8 bg-[#C5A572]/50" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#F5F3F0]/85">{t.serviceModeTitle}</p>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={handleHomeVisitStudio}
                        aria-pressed={serviceMode === 'online-home'}
                        className={`group flex min-h-[68px] items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-200 hover:border-[#E5C99B]/70 ${
                          serviceMode === 'online-home'
                            ? 'border-[#E5C99B] bg-[#E5C99B]/15 text-white'
                            : 'border-white/20 bg-white/[0.03] text-white hover:bg-white/[0.07]'
                        }`}
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${serviceMode === 'online-home' ? 'border-[#E5C99B]/60 bg-[#E5C99B] text-[#1B271F]' : 'border-white/20 bg-white/5 text-[#E5C99B] group-hover:border-[#E5C99B]/60'}`}>
                          <Home className="h-4 w-4" />
                        </span>
                        <span className="text-xs font-semibold leading-snug">{t.homeVisitBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleVisitShopLucknow}
                        aria-pressed={serviceMode === 'offline-centre'}
                        className={`group flex min-h-[68px] items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-200 hover:border-[#E5C99B]/70 ${
                          serviceMode === 'offline-centre'
                            ? 'border-[#E5C99B] bg-[#E5C99B]/15 text-white'
                            : 'border-white/20 bg-white/[0.03] text-white hover:bg-white/[0.07]'
                        }`}
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${serviceMode === 'offline-centre' ? 'border-[#E5C99B]/60 bg-[#E5C99B] text-[#1B271F]' : 'border-white/20 bg-white/5 text-[#E5C99B] group-hover:border-[#E5C99B]/60'}`}>
                          <MapPin className="h-4 w-4" />
                        </span>
                        <span className="text-xs font-semibold leading-snug">{t.shopVisitBtn}</span>
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-1 items-center gap-2 text-xs text-[#F5F3F0]/90 sm:grid-cols-[minmax(0,1fr)_auto]" aria-live="polite">
                      <a
                        href={LUCKNOW_SHOP_DIRECTIONS_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap font-semibold text-[#E5C99B] transition-colors hover:text-white sm:justify-self-end"
                      >
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>Shop directions</span>
                      </a>
                    </div>
                    <div className="mt-3 border-t border-white/15 pt-3">
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#F5F3F0]/80">Prefer to talk or chat?</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <a href="https://wa.me/917355993314" target="_blank" rel="noreferrer" className="inline-flex min-h-[54px] items-center gap-2.5 rounded-xl border border-white/20 bg-white/[0.06] px-3.5 py-2.5 text-[13px] font-semibold text-[#F5F3F0] transition-colors hover:border-[#E5C99B]/60 hover:bg-white/[0.1]">
                        <MessageCircle className="h-4 w-4 text-[#E5C99B]" />
                        <span className="flex min-w-0 flex-1 flex-col items-start">
                          <span>Connect with a Designer</span>
                        </span>
                      </a>
                      <a href="tel:+918853584405" className="inline-flex min-h-[54px] items-center gap-2.5 rounded-xl border border-white/20 bg-white/[0.06] px-3.5 py-2.5 text-[13px] font-semibold text-[#F5F3F0] transition-colors hover:border-[#E5C99B]/60 hover:bg-white/[0.1]">
                        <PhoneCall className="h-4 w-4 text-[#E5C99B]" />
                        <span className="flex min-w-0 flex-1 flex-col items-start">
                          <span>Call with Master</span>
                        </span>
                      </a>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <a
                    href="#tailoring-studio"
                    onClick={handleShowFullStudio}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#F5F3F0] px-5 py-3 text-sm font-semibold text-[#1B271F] shadow-md transition-colors hover:bg-[#E7D3B0]"
                  >
                    <span>{t.ctaStartDesign}</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#cloth-category-gallery"
                    className="inline-flex items-center gap-2 rounded-lg border border-[#C5A572]/45 bg-[#111914]/55 px-5 py-3 text-sm font-semibold text-[#F5F3F0] transition-colors hover:border-[#C5A572] hover:bg-[#1B271F]/80"
                  >
                    <span>{t.ctaBrowseCloths}</span>
                  </a>
                </div>
              </div>

            </div>

            {/* 4-Column Translucent Service Strip below Hero Split */}
            <div className="animate-hero-reveal-delay-2 mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { num: '01.', title: t.pillar1Title, body: t.pillar1Body },
                { num: '02.', title: t.pillar2Title, body: t.pillar2Body },
                { num: '03.', title: t.pillar3Title, body: t.pillar3Body },
                { num: '04.', title: t.pillar4Title, body: t.pillar4Body },
              ].map((item) => (
                <div
                  key={item.num}
                  className="rounded-xl border border-[#C5A572]/25 bg-[#1B271F]/68 p-4 text-[#F5F3F0] backdrop-blur-[4px] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C5A572]/60 hover:bg-[#1B271F]/80"
                >
                  <p className="font-mono-tabular text-xs font-medium text-[#E5C99B]">{item.num}</p>
                  <h2 className="mt-1 text-sm font-semibold text-[#F5F3F0] [text-shadow:0_1px_6px_rgba(0,0,0,0.7)]">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#F5F3F0]/85">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 1: Bespoke Tailoring Process (Step 1 -> Step 5) */}
        <TailoringStudio
          lang={lang}
          serviceMode={serviceMode}
          isOwner={Boolean(ownerToken && authStatus?.authenticated)}
          preselectedFabric={preselectedFabric}
          preselectedCategory={preselectedCategory}
          preselectedProfile={preselectedProfile}
          assistantPreset={assistantPreset}
          showAllStamp={studioShowAllStamp}
          homeVisitStamp={homeVisitStudioStamp}
          resumeRequest={resumeRequest}
          profiles={profiles}
          onAddTailoringToCart={handleAddTailoringToCart}
          onDirectSubmitRequest={handleDirectSubmitRequest}
          onSaveProfile={handleSaveProfile}
        />

        {/* Section 2: Cloths, Categories & Samples */}
        <ClothVault
          lang={lang}
          serviceMode={serviceMode}
          categoryGalleryTab={clothGalleryAudience}
          onChangeCategoryGalleryTab={setClothGalleryAudience}
          onAddClothToCart={handleAddClothToCart}
          onTailorWithFabric={handleTailorWithFabric}
          onCustomizeCategory={handleCustomizeCategory}
        />

        {/* Section 3: Appointments & Offline Centre Desk (Ledger Tab is Owner Only) */}
        {loadingState ? (
          <section className="border-t border-[#DCD6CC] bg-white py-16 text-[#141916]">
            <div className="mx-auto max-w-[1280px] px-6 text-sm text-[#474D48] lg:px-8">
              Loading tailoring desk...
            </div>
          </section>
        ) : (
          <AppointmentsAndDesk
            lang={lang}
            serviceMode={serviceMode}
            shopVisitStamp={shopVisitStamp}
            onResumeOrder={handleResumeOrder}
            onResumeAppointment={handleResumeAppointment}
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
      </main>

      {/* Deep Savile Forest Footer with Cream Ink & Champagne Gold Accents */}
      <footer className="border-t border-[#C5A572]/25 bg-[#1B271F] py-12 text-[#F5F3F0]">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
          {/* About Us: short history, link to the full story page, and social icons */}
          <div
            id="about-us"
            className="mb-10 flex flex-col gap-5 border-b border-white/15 pb-8 text-left md:flex-row md:items-center md:gap-10"
          >
            <a
              href="/about-history.html"
              className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.12em] text-[#C5A572] hover:opacity-80"
            >
              About Us <span aria-hidden="true">&rarr;</span>
            </a>

            <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-[#C5A572]">
              <a
                href="#cloth-category-gallery"
                onClick={() => handleBrowseAudience('men')}
                className="nav-link-editorial hover:opacity-80"
              >
                {t.navMen}
              </a>
              <a
                href="#cloth-category-gallery"
                onClick={() => handleBrowseAudience('women')}
                className="nav-link-editorial hover:opacity-80"
              >
                {t.navWomen}
              </a>
              <a
                href="#cloth-category-gallery"
                onClick={() => handleBrowseAudience('kids')}
                className="nav-link-editorial hover:opacity-80"
              >
                {t.navKids}
              </a>
              <a href="#tailoring-studio" onClick={handleShowFullStudio} className="nav-link-editorial hover:opacity-80">
                {t.navTailoring}
              </a>
              <a href="#appointments-desk" className="nav-link-editorial hover:opacity-80">
                {t.navVisit}
              </a>
            </nav>

            {/* Social icons on the right side of the footer */}
            <div className="md:ml-auto">
              <SocialIcons />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 text-xs text-[#F5F3F0]/75 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div>
                <span className="font-display text-lg font-semibold text-[#F5F3F0]">
                  Idrisian <span className="text-[#C5A572]">Bros</span>
                </span>
                <span className="mx-2 text-[#C5A572]" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#F5F3F0]/85">{t.footerTagline}</span>
              </div>
              <p className="text-xs text-[#F5F3F0]/80">
                Idrisian Bros, Krishna Complex, Dandaiya Bazaar, Lucknow, 226024 ·{' '}
                <a
 href="#appointments-desk"
 onClick={(e) => {
 e.preventDefault();
 e.stopPropagation();
 requestShopVisit();
 }}
 className="inline-flex items-center gap-1 font-semibold text-[#E5C99B] hover:text-white hover:underline"
 >
                  <MapPin className="h-3 w-3" />
                  <span>Visit our shop Lucknow</span>
                </a>{' '}
                ·{' '}
                <a href="tel:+918853584405" className="font-mono-tabular font-medium text-[#F5F3F0] hover:text-[#E5C99B] hover:underline">
                  91-8853584405
                </a>{' '}
                ·{' '}
                <a href="mailto:khansamuel678@gmail.com" className="font-medium text-[#F5F3F0] hover:text-[#E5C99B] hover:underline">
                  khansamuel678@gmail.com
                </a>
              </p>
            </div>
          </div>

          <InstallApp />

          {/* Bottom Copyright & Language Bar */}
          <div className="mt-8 flex flex-col justify-between gap-4 border-t border-white/15 pt-6 text-xs text-[#F5F3F0]/75 sm:flex-row sm:items-center">
            <p>
              &copy; {new Date().getFullYear()} <strong className="font-semibold text-[#F5F3F0]">Idrisian Bros</strong>.{' '}
              {t.footerCopyright}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-[#E5C99B]" />
              <span className="font-medium text-[#F5F3F0]">{t.languageLabel}:</span>
              <div className="inline-flex flex-wrap items-center gap-1">
                {SUPPORTED_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLang(l.code)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      lang === l.code
                        ? 'border-[#C5A572] bg-[#F5F3F0] text-[#1B271F]'
                        : 'border-white/20 bg-[#111914]/50 text-[#F5F3F0]/85 hover:border-[#C5A572]/60 hover:text-white'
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
    </MapsRootProvider>
  );
}

export default App;
