import React, { useEffect, useState } from 'react';
import { Calendar, Check, Download, Home, Lock, Mail, MapPin, Phone, Store, Trash2 } from 'lucide-react';
import { CENTRE_BRANCHES, LUCKNOW_SHOP_COORDS, STORE_CONTACT, TIME_SLOTS } from '../data/catalog';
import { getTranslations } from '../i18n/translations';
import type {
  AppointmentBooking,
  LanguageCode,
  LocationCoords,
  OrderRecord,
  OrderStatus,
  OwnerAuthStatus,
  ServiceMode,
} from '../types/atelier';
import { buildGoogleMapsPinUrl, LocationMapPicker, requestShopVisit } from './LocationMapPicker';
import { OwnerAuthGateCard, OwnerSessionBar } from './OwnerCredentialManager';

interface AppointmentsAndDeskProps {
  lang: LanguageCode;
  serviceMode: ServiceMode;
  shopVisitStamp?: number;
  isOwner: boolean;
  ownerToken: string | null;
  authStatus: OwnerAuthStatus | null;
  appointments: AppointmentBooking[];
  orders: OrderRecord[];
  onBookAppointment: (
    payload: Omit<AppointmentBooking, 'id' | 'bookingRef' | 'status' | 'createdAt'>
  ) => Promise<AppointmentBooking>;
  onUpdateAppointmentStatus: (id: string, status: AppointmentBooking['status']) => Promise<void>;
  onUpdateOrderStatus: (id: string, status: OrderStatus) => Promise<void>;
  onResumeOrder?: (order: OrderRecord) => void;
  onResumeAppointment?: (appt: AppointmentBooking) => void;
  onDeleteAppointment: (id: string) => Promise<void>;
  onOwnerLogin: (email: string, password: string) => Promise<void>;
  onOwnerSetup: (email: string, password: string) => Promise<void>;
  onOpenCredentialManager: () => void;
  onLockDesk: () => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Confirmed',
  'In-House Measurement Scheduled',
  'Centre Measurement Logged',
  'Cutting & Stitching',
  'Final Fitting',
  'Ready',
  'Delivered',
];

const ModeBadge: React.FC<{ mode: ServiceMode }> = ({ mode }) =>
  mode === 'online-home' ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#E7C777] bg-[#FFF3D6] px-2.5 py-1 text-[11px] font-semibold text-[#8A5A00]">
      <Home className="h-3 w-3" />
      Home Visit
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#9CCBB1] bg-[#E3F1E9] px-2.5 py-1 text-[11px] font-semibold text-[#1B5A3A]">
      <Store className="h-3 w-3" />
      Shop Visit
    </span>
  );

const modeBarClass = (mode: ServiceMode) =>
  mode === 'online-home' ? 'shadow-[inset_4px_0_0_#C5A572]' : 'shadow-[inset_4px_0_0_#2F6B4F]';

const ORDER_STAGE_TONES: Record<OrderStatus, string> = {
  Confirmed: 'border-blue-200 bg-blue-50 text-blue-800',
  'In-House Measurement Scheduled': 'border-amber-200 bg-amber-50 text-amber-800',
  'Centre Measurement Logged': 'border-cyan-200 bg-cyan-50 text-cyan-800',
  'Cutting & Stitching': 'border-violet-200 bg-violet-50 text-violet-800',
  'Final Fitting': 'border-purple-200 bg-purple-50 text-purple-800',
  Ready: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  Delivered: 'border-emerald-300 bg-emerald-100 text-emerald-900',
};

const ORDER_ROW_TONES: Record<OrderStatus, string> = {
  Confirmed: 'bg-blue-50/70 hover:bg-blue-100/80',
  'In-House Measurement Scheduled': 'bg-amber-50/70 hover:bg-amber-100/80',
  'Centre Measurement Logged': 'bg-cyan-50/70 hover:bg-cyan-100/80',
  'Cutting & Stitching': 'bg-violet-50/70 hover:bg-violet-100/80',
  'Final Fitting': 'bg-purple-50/70 hover:bg-purple-100/80',
  Ready: 'bg-indigo-50/70 hover:bg-indigo-100/80',
  Delivered: 'bg-emerald-100 hover:bg-emerald-200',
};

const APPOINTMENT_STAGE_TONES: Record<AppointmentBooking['status'], string> = {
  Scheduled: 'border-amber-200 bg-amber-50 text-amber-800',
  Measured: 'border-sky-200 bg-sky-50 text-sky-800',
  Completed: 'border-blue-200 bg-blue-50 text-blue-800',
  Cancelled: 'border-rose-200 bg-rose-50 text-rose-800',
};

const APPOINTMENT_ROW_TONES: Record<AppointmentBooking['status'], string> = {
  Scheduled: 'bg-amber-50/70 hover:bg-amber-100/80',
  Measured: 'bg-sky-50/70 hover:bg-sky-100/80',
  Completed: 'bg-blue-100 hover:bg-blue-200',
  Cancelled: 'bg-rose-50/70 hover:bg-rose-100/80',
};

export const AppointmentsAndDesk: React.FC<AppointmentsAndDeskProps> = ({
  lang,
  serviceMode,
  shopVisitStamp = 0,
  isOwner,
  ownerToken,
  authStatus,
  appointments,
  orders,
  onBookAppointment,
  onUpdateAppointmentStatus,
  onUpdateOrderStatus,
  onResumeOrder,
  onResumeAppointment,
  onDeleteAppointment,
  onOwnerLogin,
  onOwnerSetup,
  onOpenCredentialManager,
  onLockDesk,
}) => {
  const t = getTranslations(lang);
  const [activeTab, setActiveTab] = useState<'book' | 'centre-desk'>('book');
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [apptFilter, setApptFilter] = useState<'all' | AppointmentBooking['status']>('all');
  const [bookingMode, setBookingMode] = useState<ServiceMode>(serviceMode);
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [addressCoords, setAddressCoords] = useState<LocationCoords | undefined>(undefined);
  const [centreBranch, setCentreBranch] = useState(CENTRE_BRANCHES[0]);
  const [preferredDate, setPreferredDate] = useState('2026-12-01');
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [lastBooked, setLastBooked] = useState<AppointmentBooking | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  // Keep the booking mode in sync with the hero Home / Shop Visit switch
  useEffect(() => {
    setBookingMode(serviceMode);
  }, [serviceMode]);

  // "Visit our shop Lucknow" from the hero card lands here with Shop Visit selected
  useEffect(() => {
    if (!shopVisitStamp) return;
    setActiveTab('book');
    setBookingMode('offline-centre');
  }, [shopVisitStamp]);

  const buildAppointmentMailto = (appt: AppointmentBooking) => {
    const subject = `Appointment Request ${appt.bookingRef} — ${appt.clientName}`;
    const body = [
      `Idrisian Bros — Appointment Request (${appt.bookingRef})`,
      `Mode: ${appt.mode === 'online-home' ? 'Online · In-House Home Visit' : 'Offline · Centre Visit'}`,
      `Client: ${appt.clientName}`,
      `Phone: ${appt.phone}`,
      appt.email ? `Email: ${appt.email}` : '',
      `Location: ${appt.mode === 'online-home' ? appt.address || 'N/A' : appt.centreBranch || STORE_CONTACT.address}`,
      appt.locationCoords ? `Google Map Pin: ${buildGoogleMapsPinUrl(appt.locationCoords)}` : '',
      `Date & Time: ${appt.preferredDate} (${appt.timeSlot})`,
      appt.garmentsInterested.length > 0 ? `Garments: ${appt.garmentsInterested.join(', ')}` : '',
      appt.notes ? `Notes: ${appt.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    return `mailto:${STORE_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const buildAppointmentWhatsApp = (appt: AppointmentBooking) => {
    const msg = `Hello Idrisian Bros, Appointment ${appt.bookingRef} for ${appt.clientName} (${appt.phone}) on ${appt.preferredDate} (${appt.timeSlot}). Mode: ${appt.mode === 'online-home' ? 'In-House Home Visit' : 'Centre Visit'}.`;
    return `https://wa.me/918853584405?text=${encodeURIComponent(msg)}`;
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !phone.trim()) return;
    setSubmitting(true);
    try {
      const created = await onBookAppointment({
        mode: bookingMode,
        clientName: clientName.trim(),
        phone: phone.trim(),
        email: '',
        address: bookingMode === 'online-home' ? address.trim() : undefined,
        locationCoords: bookingMode === 'online-home' ? addressCoords : LUCKNOW_SHOP_COORDS,
        centreBranch: bookingMode === 'offline-centre' ? centreBranch : undefined,
        preferredDate,
        timeSlot,
        gender: 'men',
        tailorPreference: 'any',
        garmentsInterested: [],
        notes: '',
      });
      setLastBooked(created);
      setClientName('');
      setPhone('');
      setAddress('');
      setAddressCoords(undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendSmtp = async (id: string) => {
    setResendingId(id);
    try {
      const res = await fetch(`/api/appointments/${id}/resend-email`, {
        method: 'POST',
        headers: ownerToken ? { Authorization: `Bearer ${ownerToken}` } : {},
      });
      if (res.ok) {
        const data = (await res.json()) as { appointment: AppointmentBooking };
        if (lastBooked?.id === id) {
          setLastBooked(data.appointment);
        }
      }
    } finally {
      setResendingId(null);
    }
  };

  const visibleOrders = orders.filter((o) => orderFilter === 'all' || o.status === orderFilter);
  const orderCount = (st: 'all' | OrderStatus) =>
    st === 'all' ? orders.length : orders.filter((o) => o.status === st).length;

  const handleExportDb = async () => {
    if (!ownerToken) return;
    const res = await fetch('/api/db/export', {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'idrisian-bros-db.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="appointments-desk" className="border-t border-[#DCD6CC] bg-white py-16 lg:py-20">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#DCD6CC] pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#59605A]">
              {t.apptEyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-[#141916] sm:text-4xl [text-wrap:balance]">
              {t.apptTitle}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#474D48]">
              {t.apptDesc}
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#DCD6CC] bg-[#ECE8E2] p-1 self-start">
            <button
              type="button"
              onClick={() => setActiveTab('book')}
              className={`whitespace-nowrap shrink-0 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'book' ? 'bg-[#1B271F] text-white' : 'text-[#474D48] hover:text-[#141916]'
              }`}
            >
              {t.bookVisitTab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('centre-desk')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'centre-desk'
                  ? 'bg-[#1B271F] text-white'
                  : 'text-[#474D48] hover:text-[#141916]'
              }`}
            >
              {!isOwner && <Lock className="h-3.5 w-3.5" />}
              <span>
                {t.shopLedgerTab}{' '}
                {isOwner ? `(${orders.length + appointments.length})` : '· Owner Only'}
              </span>
            </button>
          </div>
        </div>

        {activeTab === 'book' ? (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-7">
              <form
                onSubmit={handleBookingSubmit}
                className="rounded-xl border border-[#DCD6CC] bg-[#F5F3F0] p-6 space-y-5"
              >
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setBookingMode('online-home')}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                    bookingMode === 'online-home'
                      ? 'border-[#1B271F] bg-white'
                      : 'border-[#DCD6CC] bg-[#ECE8E2]/60 hover:bg-white'
                  }`}
                >
                  <Home className="mt-0.5 h-4 w-4 shrink-0 text-[#1B271F]" />
                  <div>
                    <p className="text-xs font-semibold text-[#141916]">Home Visit</p>
                    <p className="mt-0.5 text-[11px] text-[#59605A]">
                      Tailor visits your home with cloth sample books &amp; tape
                    </p>
                  </div>
                </button>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setBookingMode('offline-centre')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setBookingMode('offline-centre');
                    }
                  }}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                    bookingMode === 'offline-centre'
                      ? 'border-[#1B271F] bg-white'
                      : 'border-[#DCD6CC] bg-[#ECE8E2]/60 hover:bg-white'
                  }`}
                >
                  <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#1B271F]" />
                  <div>
                    <p className="text-xs font-semibold text-[#141916]">Visit Our Shop Lucknow</p>
                    <p className="mt-0.5 text-[11px] text-[#59605A]">
                      Visit our shop to touch full cloth rolls &amp; get measured in person
                    </p>
                    <a
 href="#appointments-desk"
 onClick={(e) => {
 e.preventDefault();
 e.stopPropagation();
 requestShopVisit();
 }}
 className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B271F] hover:underline"
 >
                      <MapPin className="h-3 w-3" />
                      <span>Visit our shop Lucknow</span>
                    </a>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#474D48]">Client Name</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Full name"
                    className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#474D48]">Phone</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                  />
                </div>
              </div>

              {bookingMode === 'online-home' ? (
                <LocationMapPicker
                  mode="home-picker"
                  addressValue={address}
                  coordsValue={addressCoords}
                  onLocationChange={(addr, coords) => {
                    setAddress(addr);
                    setAddressCoords(coords);
                  }}
                  label="Home / Office Address & Map Pin (In-House Visit)"
                  placeholder="Search your colony, street, or tap the map below..."
                  compact
                  required
                />
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#474D48]">Select Atelier Centre</label>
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
                  <LocationMapPicker mode="shop-view" compact />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#474D48]">Date</label>
                  <input
                    type="date"
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-xs focus:border-[#1B271F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#474D48]">Time Slot</label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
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

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B271F] px-4 py-3 text-sm font-semibold text-white hover:bg-[#27392D] disabled:opacity-60"
              >
                <Calendar className="h-4 w-4" />
                <span>
                  {submitting
                    ? t.submittingBtn
                    : bookingMode === 'online-home'
                      ? t.confirmHomeVisitBtn
                      : t.confirmShopVisitBtn}
                </span>
              </button>

              {lastBooked && (
                <div className="flex flex-col gap-3 rounded-lg border border-[#1B271F]/30 bg-white px-4 py-3.5 text-xs text-[#141916]">
                  <div className="flex items-start gap-2 font-medium text-[#1B271F]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p>
                        Appointment <strong className="font-mono-tabular">{lastBooked.bookingRef}</strong> saved to database.
                      </p>
                      <p className="mt-0.5 text-[11px] font-normal text-[#474D48]">
                        {lastBooked.emailDelivery?.sent
                          ? lastBooked.emailDelivery.note
                          : lastBooked.emailDelivery?.note ||
                            `Use the buttons below to send immediately to ${STORE_CONTACT.email} or WhatsApp ${STORE_CONTACT.phone}.`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={buildAppointmentMailto(lastBooked)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#1B271F] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#27392D]"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Send Email to {STORE_CONTACT.email}</span>
                    </a>
                    <a
                      href={buildAppointmentWhatsApp(lastBooked)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CEC7BA] bg-[#F5F3F0] px-3 py-1.5 text-[11px] font-semibold text-[#141916] hover:bg-[#ECE8E2]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>Send via WhatsApp (8853584405)</span>
                    </a>
                  </div>
                </div>
              )}
              </form>

              <section className="flex-1 rounded-xl border border-[#DCD6CC] bg-[#1B271F] p-6 text-[#F5EFE0]">
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[#D6A14C]">The Idrisi legacy</h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#F5EFE0]/90">
                      The Idrisi are hereditary tailors. Stitching has been the family&apos;s calling since very old times, a skill passed from father to son, with every generation adding its own eye for fabric, fit and finish.
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-[#F5EFE0]/90">
                      In 1960 that tradition took the form of Idrisian Bros: a cloth shop and tailoring house, serving families with fine fabrics and garments stitched to the customer&apos;s own measurements.
                    </p>
                  </div>

                  <div className="border-t border-[#F5EFE0]/15 pt-4">
                    <h3 className="font-display text-2xl font-semibold text-[#D6A14C]">Leading into the future</h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#F5EFE0]/90">
                      Today the business is led by <strong className="font-semibold text-[#F5EFE0]">Mr. Meraj Ahmad</strong>, one of the sons of the family. He carries forward the same values his forefathers built the name on: honest cloth, careful measurement and a perfect fit, while bringing the shop to customers in new ways, including home measurement visits.
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-[#F5EFE0]/90">
                      From suiting and shirting to festive wear for men, women and kids, we still cut every piece the way our family always has: for you, and only you.
                    </p>
                  </div>
                </div>
              </section>
            </div>

            {/* Right: Offline Atelier Centre Info (Lucknow) */}
            <div className="space-y-4 lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-[#DCD6CC] bg-white">
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#161412]">
                  <img
                    src="/assets/aistudio/Luxury_Tailoring_Boutique_Interior_35bb7504.png"
                    alt="Idrisian Bros Tailoring reception desk, suited mannequins and suiting rolls at our Lucknow boutique"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="p-6">
                  <h3 className="font-display text-2xl font-semibold text-[#141916]">
                    Idrisian Bros · Lucknow Centre
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#59605A]">
                    Visit our tailoring centre in Lucknow to inspect uncut suiting, shirting, and suit-length bolts in person, or call ahead to schedule an in-house home visit.
                  </p>

                <div className="mt-5 space-y-4 border-t border-[#ECE8E2] pt-5 text-xs">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1B271F]" />
                    <div>
                      <p className="font-semibold text-[#141916]">Store &amp; Tailoring Centre Address</p>
                      <p className="mt-0.5 leading-relaxed text-[#474D48]">{STORE_CONTACT.address}</p>
                      <a
 href="#appointments-desk"
 onClick={(e) => {
 e.preventDefault();
 e.stopPropagation();
 requestShopVisit();
 }}
 className="mt-1 inline-flex items-center gap-1 font-semibold text-[#1B271F] hover:underline"
 >
                        <span>Visit our shop Lucknow</span>
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#1B271F]" />
                    <div>
                      <p className="font-semibold text-[#141916]">Phone &amp; WhatsApp Desk</p>
                      <a
                        href={`tel:+${STORE_CONTACT.phone.replace(/[^0-9]/g, '')}`}
                        className="font-mono-tabular mt-0.5 inline-block text-sm font-semibold text-[#1B271F] hover:underline"
                      >
                        {STORE_CONTACT.phone}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#1B271F]" />
                    <div>
                      <p className="font-semibold text-[#141916]">Order &amp; Appointment Email</p>
                      <a
                        href={`mailto:${STORE_CONTACT.email}`}
                        className="mt-0.5 inline-block text-xs font-semibold text-[#1B271F] hover:underline"
                      >
                        {STORE_CONTACT.email}
                      </a>
                      <p className="mt-1 text-[11px] text-[#59605A]">
                        All online cloth orders, tailoring tickets, and measurement appointment requests are recorded in our centre database for {STORE_CONTACT.email}.
                      </p>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-[#DCD6CC] bg-[#F5F3F0]">
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-4 aspect-[4/3] overflow-hidden bg-[#161412]">
                        <img
                          src="/assets/aistudio/pexels-thiago-araujo-2158404975-35598778_52c5d73e.jpg"
                          alt="Tailoring and alterations bench with suiting fabric swatch books"
                          className="h-full w-full object-cover object-center"
                        />
                      </div>
                      <div className="col-span-8 p-3 text-[11px] text-[#474D48]">
                        <p className="font-semibold text-[#141916]">Centre Hours &amp; Benches</p>
                        <p className="font-mono-tabular mt-0.5">Daily except Wednesday · 9:00 AM – 10:00 PM</p>
                        <p className="mt-0.5">
                          Men’s, Women’s &amp; Kids’ Tailoring, Swatch Books &amp; Alterations
                        </p>
                      </div>
                    </div>
                  </div>

                  <LocationMapPicker mode="shop-view" compact />
                </div>
                </div>
              </div>
            </div>
          </div>
        ) : !isOwner ? (
          <OwnerAuthGateCard
            sectionTitle="Centre Ledger & Order Tracking"
            sectionHint="Live bespoke tailoring orders, home/shop measurement appointments, and client tracking records are visible only to the shop owner (khansamuel678@gmail.com)."
            authStatus={authStatus}
            onLogin={onOwnerLogin}
            onSetup={onOwnerSetup}
          />
        ) : (
          /* Tab 2: Live Centre Desk & Appointment Database (Owner Only) */
          <div className="mt-8 space-y-10">
            <OwnerSessionBar
              ownerEmail={authStatus?.ownerEmail || STORE_CONTACT.email}
              onOpenManager={onOpenCredentialManager}
              onLockDesk={onLockDesk}
            />

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCD6CC] bg-[#F5F3F0] p-4">
              <div className="text-xs text-[#474D48]">
                <span className="font-semibold text-[#141916]">Order &amp; Appointment Database</span> · Routed to{' '}
                <a href={`mailto:${STORE_CONTACT.email}`} className="font-medium text-[#1B271F] hover:underline">
                  {STORE_CONTACT.email}
                </a>{' '}
                · Tel:{' '}
                <span className="font-mono-tabular font-medium text-[#141916]">{STORE_CONTACT.phone}</span>
              </div>
              <button
                type="button"
                onClick={handleExportDb}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CEC7BA] bg-white px-3.5 py-2 text-xs font-semibold text-[#141916] hover:bg-[#ECE8E2]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Database (JSON)</span>
              </button>
            </div>

            {/* Tailoring & Cloth Orders Table */}
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#141916]">
                  Active Cloth &amp; Tailoring Orders ({visibleOrders.length}
                  {orderFilter !== 'all' ? ` of ${orders.length}` : ''})
                </h3>
                <span className="text-xs text-[#59605A]">Live status updates persist to server DB</span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1 rounded-lg border border-[#DCD6CC] bg-[#ECE8E2] p-0.5">
                  {(['all', ...ORDER_STATUSES] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setOrderFilter(f)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-opacity ${
                        f === 'all'
                          ? orderFilter === f
                            ? 'border-[#CEC7BA] bg-white text-[#141916] shadow-xs'
                            : 'border-transparent text-[#59605A] hover:text-[#141916]'
                          : `${ORDER_STAGE_TONES[f]} ${orderFilter === f ? 'shadow-xs ring-1 ring-inset ring-current' : 'opacity-80 hover:opacity-100'}`
                      }`}
                    >
                      {f === 'all' ? 'All' : f}{' '}
                      <span className="font-mono-tabular text-[10px] opacity-70">({orderCount(f)})</span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-[#59605A]">
                  <ModeBadge mode="online-home" />
                  <ModeBadge mode="offline-centre" />
                  <span>· Click an Order / Ref number to resume it in the Design Studio</span>
                </div>
              </div>

              <div className="mt-3 overflow-x-auto rounded-xl border border-[#DCD6CC]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-[#DCD6CC] bg-[#F5F3F0] text-[#59605A]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Order</th>
                      <th className="px-4 py-3 font-medium">Client</th>
                      <th className="px-4 py-3 font-medium">Mode</th>
                      <th className="px-4 py-3 font-medium">Items &amp; Style Details</th>
                      <th className="px-4 py-3 font-medium">Confirmation</th>
                      <th className="px-4 py-3 font-medium">Bench Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE8E2] bg-white">
                    {visibleOrders.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-xs text-[#59605A]">
                          No orders with status &ldquo;{orderFilter}&rdquo; yet.
                        </td>
                      </tr>
                    )}
                    {visibleOrders.map((ord) => (
                      <tr key={ord.id} className={ORDER_ROW_TONES[ord.status]}>
                        <td
                          className={`font-mono-tabular whitespace-nowrap px-4 py-3.5 font-semibold text-[#141916] ${modeBarClass(ord.mode)}`}
                        >
                          {ord.items.some((i) => i.kind === 'tailoring') && onResumeOrder ? (
                            <button
                              type="button"
                              onClick={() => onResumeOrder(ord)}
                              title="Resume this request in the Design Studio"
                              className="font-semibold text-[#1B271F] underline decoration-[#C5A572] underline-offset-2 hover:text-[#27392D]"
                            >
                              {ord.orderNumber}
                            </button>
                          ) : (
                            ord.orderNumber
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-[#141916]">{ord.clientName}</div>
                          <div className="font-mono-tabular text-[11px] text-[#59605A]">{ord.phone}</div>
                        </td>
                        <td className="px-4 py-3.5 text-[#474D48]">
                          <ModeBadge mode={ord.mode} />
                          {ord.locationCoords && (
                            <a
                              href={buildGoogleMapsPinUrl(ord.locationCoords)}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#1B271F] hover:underline"
                            >
                              <MapPin className="h-3 w-3" />
                              <span>Map Pin</span>
                            </a>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-[#474D48]">
                          <div className="space-y-1.5">
                            {ord.items.map((i) => {
                              if (i.kind === 'cloth') {
                                return (
                                  <div key={i.id}>
                                    <span className="font-medium text-[#141916]">{i.fabricName}</span>{' '}
                                    <span className="text-[11px] text-[#59605A]">
                                      ({i.sampleCode ? `${i.sampleCode} · ` : ''}
                                      {i.quantity} {i.unitLabel})
                                    </span>
                                  </div>
                                );
                              }
                              const extraCount = (i.customStyleDetails || []).length;
                              const genderLabel =
                                i.gender === 'women' ? 'Women' : i.gender === 'kids' ? 'Kids' : 'Men';
                              return (
                                <div key={i.id} className="space-y-1">
                                  <div>
                                    <span className="font-medium text-[#141916]">{i.garmentName}</span>{' '}
                                    <span className="text-[11px] text-[#59605A]">
                                      ({genderLabel} · {i.fabricName}
                                      {extraCount > 0 ? ` · +${extraCount} custom styles` : ''})
                                    </span>
                                  </div>
                                  {(i.sketchDataUrl || i.referencePhotoDataUrl || i.locationCoords) && (
                                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                      {i.sketchDataUrl && (
                                        <a
                                          href={i.sketchDataUrl}
                                          download={`sketch-${ord.orderNumber}.png`}
                                          className="inline-flex items-center gap-1.5 rounded border border-[#CEC7BA] bg-[#F5F3F0] px-1.5 py-0.5 text-[10px] font-medium text-[#141916] hover:bg-[#ECE8E2]"
                                        >
                                          <img
                                            src={i.sketchDataUrl}
                                            alt="Client sketch"
                                            className="h-6 w-6 rounded object-cover border border-[#DCD6CC] bg-white"
                                          />
                                          <span>Sketch</span>
                                        </a>
                                      )}
                                      {i.referencePhotoDataUrl && (
                                        <a
                                          href={i.referencePhotoDataUrl}
                                          download={i.referencePhotoName || `photo-${ord.orderNumber}.jpg`}
                                          className="inline-flex items-center gap-1.5 rounded border border-[#CEC7BA] bg-[#F5F3F0] px-1.5 py-0.5 text-[10px] font-medium text-[#141916] hover:bg-[#ECE8E2]"
                                        >
                                          <img
                                            src={i.referencePhotoDataUrl}
                                            alt="Client reference photo"
                                            className="h-6 w-6 rounded object-cover border border-[#DCD6CC] bg-white"
                                          />
                                          <span>Photo</span>
                                        </a>
                                      )}
                                      {i.locationCoords && (
                                        <a
                                          href={buildGoogleMapsPinUrl(i.locationCoords)}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1 text-[10px] font-medium text-[#1B271F] hover:underline"
                                        >
                                          <MapPin className="h-3 w-3" />
                                          <span>Item Pin</span>
                                        </a>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#474D48]">
                          {ord.paymentMethod}
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`Status for ${ord.orderNumber}`}
                            value={ord.status}
                            onChange={(e) => onUpdateOrderStatus(ord.id, e.target.value as OrderStatus)}
                            className={`h-8 rounded-md border px-2 text-xs font-medium transition-colors focus:outline-none ${ORDER_STAGE_TONES[ord.status]}`}
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Measurement Visits Database Table */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#141916]">
                  Appointment Requests Database ({appointments.length})
                </h3>
                <div className="inline-flex rounded-lg border border-[#DCD6CC] bg-[#ECE8E2] p-0.5">
                  {(['all', 'Scheduled', 'Measured', 'Completed', 'Cancelled'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setApptFilter(f)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-opacity ${
                        f === 'all'
                          ? apptFilter === f
                            ? 'border-[#CEC7BA] bg-white text-[#141916] shadow-xs'
                            : 'border-transparent text-[#59605A]'
                          : `${APPOINTMENT_STAGE_TONES[f]} ${apptFilter === f ? 'shadow-xs ring-1 ring-inset ring-current' : 'opacity-80 hover:opacity-100'}`
                      }`}
                    >
                      {f === 'all' ? 'All' : f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 overflow-x-auto rounded-xl border border-[#DCD6CC]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-[#DCD6CC] bg-[#F5F3F0] text-[#59605A]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Ref</th>
                      <th className="px-4 py-3 font-medium">Client</th>
                      <th className="px-4 py-3 font-medium">Service Type</th>
                      <th className="px-4 py-3 font-medium">Date &amp; Slot</th>
                      <th className="px-4 py-3 font-medium">Garments</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE8E2] bg-white">
                    {appointments
                      .filter((a) => apptFilter === 'all' || a.status === apptFilter)
                      .map((appt) => (
                        <tr key={appt.id} className={APPOINTMENT_ROW_TONES[appt.status]}>
                          <td
                            className={`font-mono-tabular whitespace-nowrap px-4 py-3.5 font-semibold text-[#141916] ${modeBarClass(appt.mode)}`}
                          >
                            {onResumeAppointment ? (
                              <button
                                type="button"
                                onClick={() => onResumeAppointment(appt)}
                                title="Resume this request in the Design Studio"
                                className="font-semibold text-[#1B271F] underline decoration-[#C5A572] underline-offset-2 hover:text-[#27392D]"
                              >
                                {appt.bookingRef}
                              </button>
                            ) : (
                              appt.bookingRef
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-[#141916]">{appt.clientName}</div>
                            <div className="font-mono-tabular text-[11px] text-[#59605A]">{appt.phone}</div>
                          </td>
                          <td className="px-4 py-3.5 text-[#474D48]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <ModeBadge mode={appt.mode} />
                              {appt.garmentsInterested.length > 0 && (
                                <span className="text-[11px] text-[#59605A]">
                                  {appt.gender === 'women' ? 'Women' : appt.gender === 'kids' ? 'Kids' : 'Men'}
                                </span>
                              )}
                            </div>
                            <div className="truncate max-w-[220px] text-[11px] text-[#6B7075]">
                              {appt.mode === 'online-home' ? appt.address : appt.centreBranch}
                            </div>
                            {appt.locationCoords && (
                              <a
                                href={buildGoogleMapsPinUrl(appt.locationCoords)}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#1B271F] hover:underline"
                              >
                                <MapPin className="h-3 w-3" />
                                <span>View Map Pin</span>
                              </a>
                            )}
                          </td>
                          <td className="font-mono-tabular whitespace-nowrap px-4 py-3.5 text-[#474D48]">
                            <div>{appt.preferredDate}</div>
                            <div className="text-[11px] text-[#6B7075]">{appt.timeSlot}</div>
                          </td>
                          <td className="px-4 py-3.5 text-[#474D48]">
                            {appt.garmentsInterested.join(', ') || 'Measurement visit'}
                          </td>
                          <td className="px-4 py-3.5">
                            <select
                              aria-label={`Status for ${appt.bookingRef}`}
                              value={appt.status}
                              onChange={(e) =>
                                onUpdateAppointmentStatus(
                                  appt.id,
                                  e.target.value as AppointmentBooking['status']
                                )
                              }
                              className={`h-8 rounded-md border px-2 text-xs font-medium transition-colors focus:outline-none ${APPOINTMENT_STAGE_TONES[appt.status]}`}
                            >
                              {(['Scheduled', 'Measured', 'Completed', 'Cancelled'] as const).map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <a
                                href={buildAppointmentMailto(appt)}
                                title={`Email ${STORE_CONTACT.email}`}
                                aria-label={`Send email for ${appt.bookingRef}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#1B271F] hover:bg-[#ECE8E2]"
                              >
                                <Mail className="h-3.5 w-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => handleResendSmtp(appt.id)}
                                disabled={resendingId === appt.id}
                                title="Retry server SMTP dispatch"
                                className="rounded-md border border-[#CEC7BA] px-2 py-1 text-[11px] font-medium text-[#141916] hover:bg-[#ECE8E2] disabled:opacity-50"
                              >
                                {resendingId === appt.id ? 'Sending' : 'SMTP'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteAppointment(appt.id)}
                                aria-label={`Delete appointment ${appt.bookingRef}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#6B7075] hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
