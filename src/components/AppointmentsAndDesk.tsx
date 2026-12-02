import React, { useState } from 'react';
import { Calendar, Check, Download, Home, Lock, Mail, MapPin, Phone, Store, Trash2 } from 'lucide-react';
import { CENTRE_BRANCHES, GARMENT_TEMPLATES, STORE_CONTACT, TIME_SLOTS } from '../data/catalog';
import { getTranslations } from '../i18n/translations';
import type {
  AppointmentBooking,
  AudienceGender,
  LanguageCode,
  OrderRecord,
  OrderStatus,
  OwnerAuthStatus,
  ServiceMode,
} from '../types/atelier';
import { OwnerAuthGateCard, OwnerSessionBar } from './OwnerCredentialManager';

interface AppointmentsAndDeskProps {
  lang: LanguageCode;
  serviceMode: ServiceMode;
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
];

export const AppointmentsAndDesk: React.FC<AppointmentsAndDeskProps> = ({
  lang,
  serviceMode,
  isOwner,
  ownerToken,
  authStatus,
  appointments,
  orders,
  onBookAppointment,
  onUpdateAppointmentStatus,
  onUpdateOrderStatus,
  onDeleteAppointment,
  onOwnerLogin,
  onOwnerSetup,
  onOpenCredentialManager,
  onLockDesk,
}) => {
  const t = getTranslations(lang);
  const [activeTab, setActiveTab] = useState<'book' | 'centre-desk'>('book');
  const [apptFilter, setApptFilter] = useState<'all' | AppointmentBooking['status']>('all');
  const [bookingMode, setBookingMode] = useState<ServiceMode>(serviceMode);
  const [gender, setGender] = useState<AudienceGender>('men');
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [centreBranch, setCentreBranch] = useState(CENTRE_BRANCHES[0]);
  const [preferredDate, setPreferredDate] = useState('2026-12-01');
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [tailorPreference, setTailorPreference] = useState<'master-cutter' | 'female-specialist' | 'any'>(
    'master-cutter'
  );
  const [selectedGarments, setSelectedGarments] = useState<string[]>(['Two-Piece Bespoke Suit']);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastBooked, setLastBooked] = useState<AppointmentBooking | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const availableGarments = GARMENT_TEMPLATES.filter((g) => g.gender === gender);

  const buildAppointmentMailto = (appt: AppointmentBooking) => {
    const subject = `Appointment Request ${appt.bookingRef} — ${appt.clientName}`;
    const body = [
      `Idrisian Bros — Appointment Request (${appt.bookingRef})`,
      `Mode: ${appt.mode === 'online-home' ? 'Online · In-House Home Visit' : 'Offline · Centre Visit'}`,
      `Client: ${appt.clientName}`,
      `Phone: ${appt.phone}`,
      `Email: ${appt.email || 'N/A'}`,
      `Location: ${appt.mode === 'online-home' ? appt.address || 'N/A' : appt.centreBranch || STORE_CONTACT.address}`,
      `Date & Time: ${appt.preferredDate} (${appt.timeSlot})`,
      `Wardrobe: ${appt.gender === 'women' ? 'Womenswear' : 'Menswear'} (${appt.tailorPreference})`,
      `Garments: ${appt.garmentsInterested.join(', ') || 'General Fitting'}`,
      `Notes: ${appt.notes || 'None'}`,
    ].join('\n');
    return `mailto:${STORE_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const buildAppointmentWhatsApp = (appt: AppointmentBooking) => {
    const msg = `Hello Idrisian Bros, Appointment ${appt.bookingRef} for ${appt.clientName} (${appt.phone}) on ${appt.preferredDate} (${appt.timeSlot}). Mode: ${appt.mode === 'online-home' ? 'In-House Home Visit' : 'Centre Visit'}.`;
    return `https://wa.me/918853584405?text=${encodeURIComponent(msg)}`;
  };

  const toggleGarmentInterest = (name: string) => {
    setSelectedGarments((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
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
        email: email.trim(),
        address: bookingMode === 'online-home' ? address.trim() : undefined,
        centreBranch: bookingMode === 'offline-centre' ? centreBranch : undefined,
        preferredDate,
        timeSlot,
        gender,
        tailorPreference,
        garmentsInterested: selectedGarments,
        notes: notes.trim(),
      });
      setLastBooked(created);
      setClientName('');
      setPhone('');
      setEmail('');
      setAddress('');
      setNotes('');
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
    <section id="appointments-desk" className="border-t border-[#E2E2DE] bg-white py-16 lg:py-20">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#E2E2DE] pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
              {t.apptEyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-[#141517] sm:text-4xl [text-wrap:balance]">
              {t.apptTitle}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4F5359]">
              {t.apptDesc}
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#E2E2DE] bg-[#EFEFED] p-1 self-start">
            <button
              type="button"
              onClick={() => setActiveTab('book')}
              className={`whitespace-nowrap shrink-0 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'book' ? 'bg-[#162C25] text-white' : 'text-[#4F5359] hover:text-[#141517]'
              }`}
            >
              {t.bookVisitTab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('centre-desk')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'centre-desk'
                  ? 'bg-[#162C25] text-white'
                  : 'text-[#4F5359] hover:text-[#141517]'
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
            <form
              onSubmit={handleBookingSubmit}
              className="rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-6 lg:col-span-7 space-y-5"
            >
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setBookingMode('online-home')}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                    bookingMode === 'online-home'
                      ? 'border-[#162C25] bg-white'
                      : 'border-[#E2E2DE] bg-[#EFEFED]/60 hover:bg-white'
                  }`}
                >
                  <Home className="mt-0.5 h-4 w-4 shrink-0 text-[#162C25]" />
                  <div>
                    <p className="text-xs font-semibold text-[#141517]">Home Visit</p>
                    <p className="mt-0.5 text-[11px] text-[#5C6066]">
                      Tailor visits your home with cloth sample books &amp; tape
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setBookingMode('offline-centre')}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                    bookingMode === 'offline-centre'
                      ? 'border-[#162C25] bg-white'
                      : 'border-[#E2E2DE] bg-[#EFEFED]/60 hover:bg-white'
                  }`}
                >
                  <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#162C25]" />
                  <div>
                    <p className="text-xs font-semibold text-[#141517]">Shop Visit (Lucknow)</p>
                    <p className="mt-0.5 text-[11px] text-[#5C6066]">
                      Visit our shop to touch full cloth rolls &amp; get measured in person
                    </p>
                  </div>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4F5359]">Client Name</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Full name"
                    className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4F5359]">Phone</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4F5359]">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Optional"
                    className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                  />
                </div>
              </div>

              {bookingMode === 'online-home' ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4F5359]">
                    Residence / Office Address for In-House Measure
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Flat No, Street, Locality, Landmark"
                    className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4F5359]">Select Atelier Centre</label>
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
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4F5359]">Date</label>
                  <input
                    type="date"
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4F5359]">Time Slot</label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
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
                  <label className="mb-1 block text-xs font-medium text-[#4F5359]">Tailor Specialist</label>
                  <select
                    value={tailorPreference}
                    onChange={(e) =>
                      setTailorPreference(e.target.value as 'master-cutter' | 'female-specialist' | 'any')
                    }
                    className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                  >
                    <option value="master-cutter">Master Cutter (Menswear/Suits)</option>
                    <option value="female-specialist">Female Tailor Specialist</option>
                    <option value="any">Any Senior Tailor</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#4F5359]">Garments to Measure</span>
                  <div className="inline-flex rounded-md border border-[#E2E2DE] bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setGender('men');
                        setSelectedGarments(['Two-Piece Bespoke Suit']);
                      }}
                      className={`rounded-xs px-2.5 py-1 text-xs font-medium ${
                        gender === 'men' ? 'bg-[#162C25] text-white' : 'text-[#5C6066]'
                      }`}
                    >
                      Men
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGender('women');
                        setTailorPreference('female-specialist');
                        setSelectedGarments(['Tailored Blazer & Pant Set']);
                      }}
                      className={`rounded-xs px-2.5 py-1 text-xs font-medium ${
                        gender === 'women' ? 'bg-[#162C25] text-white' : 'text-[#5C6066]'
                      }`}
                    >
                      Women
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {availableGarments.map((g) => {
                    const checked = selectedGarments.includes(g.name);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleGarmentInterest(g.name)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#162C25] bg-[#162C25] text-white'
                            : 'border-[#D4D4CE] bg-white text-[#4F5359] hover:border-[#141517]'
                        }`}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#4F5359]">
                  Swatch Books / Fitting Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Bring navy worsted suiting, Giza poplin & bridal silk swatches"
                  className="h-10 w-full rounded-lg border border-[#D4D4CE] bg-white px-3 text-xs focus:border-[#162C25] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#162C25] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1E3B32] disabled:opacity-60"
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
                <div className="flex flex-col gap-3 rounded-lg border border-[#162C25]/30 bg-white px-4 py-3.5 text-xs text-[#141517]">
                  <div className="flex items-start gap-2 font-medium text-[#162C25]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p>
                        Appointment <strong className="font-mono-tabular">{lastBooked.bookingRef}</strong> saved to database.
                      </p>
                      <p className="mt-0.5 text-[11px] font-normal text-[#4F5359]">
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
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#162C25] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1E3B32]"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Send Email to {STORE_CONTACT.email}</span>
                    </a>
                    <a
                      href={buildAppointmentWhatsApp(lastBooked)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4CE] bg-[#F7F7F5] px-3 py-1.5 text-[11px] font-semibold text-[#141517] hover:bg-[#EFEFED]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>Send via WhatsApp (8853584405)</span>
                    </a>
                  </div>
                </div>
              )}
            </form>

            {/* Right: Offline Atelier Centre Info (Lucknow) */}
            <div className="space-y-4 lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-[#E2E2DE] bg-white">
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#161412]">
                  <img
                    src="/assets/aistudio/Luxury_Tailoring_Boutique_Interior_35bb7504.png"
                    alt="Idrisian Bros Tailoring reception desk, suited mannequins and suiting rolls at our Lucknow boutique"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="p-6">
                  <h3 className="font-display text-2xl font-semibold text-[#141517]">
                    Idrisian Bros · Lucknow Centre
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5C6066]">
                    Visit our tailoring centre in Lucknow to inspect uncut suiting, shirting, and suit-length bolts in person, or call ahead to schedule an in-house home visit.
                  </p>

                <div className="mt-5 space-y-4 border-t border-[#EFEFED] pt-5 text-xs">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#162C25]" />
                    <div>
                      <p className="font-semibold text-[#141517]">Store &amp; Tailoring Centre Address</p>
                      <p className="mt-0.5 leading-relaxed text-[#4F5359]">{STORE_CONTACT.address}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#162C25]" />
                    <div>
                      <p className="font-semibold text-[#141517]">Phone &amp; WhatsApp Desk</p>
                      <a
                        href={`tel:+${STORE_CONTACT.phone.replace(/[^0-9]/g, '')}`}
                        className="font-mono-tabular mt-0.5 inline-block text-sm font-semibold text-[#162C25] hover:underline"
                      >
                        {STORE_CONTACT.phone}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#162C25]" />
                    <div>
                      <p className="font-semibold text-[#141517]">Order &amp; Appointment Email</p>
                      <a
                        href={`mailto:${STORE_CONTACT.email}`}
                        className="mt-0.5 inline-block text-xs font-semibold text-[#162C25] hover:underline"
                      >
                        {STORE_CONTACT.email}
                      </a>
                      <p className="mt-1 text-[11px] text-[#5C6066]">
                        All online cloth orders, tailoring tickets, and measurement appointment requests are recorded in our centre database for {STORE_CONTACT.email}.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#E2E2DE] bg-[#F7F7F5] p-3.5 text-[11px] text-[#4F5359]">
                    <p className="font-semibold text-[#141517]">Centre Hours &amp; Benches</p>
                    <p className="font-mono-tabular mt-1">Mon – Sun · 10:30 AM – 8:30 PM</p>
                    <p className="mt-1">
                      Men’s Shirts, Trousers, Coats &amp; Suits · Full Womenswear Tailoring (Blazers, Dresses, Blouses, Kurtis &amp; Lehengas)
                    </p>
                  </div>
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

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E2DE] bg-[#F7F7F5] p-4">
              <div className="text-xs text-[#4F5359]">
                <span className="font-semibold text-[#141517]">Order &amp; Appointment Database</span> · Routed to{' '}
                <a href={`mailto:${STORE_CONTACT.email}`} className="font-medium text-[#162C25] hover:underline">
                  {STORE_CONTACT.email}
                </a>{' '}
                · Tel:{' '}
                <span className="font-mono-tabular font-medium text-[#141517]">{STORE_CONTACT.phone}</span>
              </div>
              <button
                type="button"
                onClick={handleExportDb}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4CE] bg-white px-3.5 py-2 text-xs font-semibold text-[#141517] hover:bg-[#EFEFED]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Database (JSON)</span>
              </button>
            </div>

            {/* Tailoring & Cloth Orders Table */}
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#141517]">
                  Active Cloth &amp; Tailoring Orders ({orders.length})
                </h3>
                <span className="text-xs text-[#5C6066]">Live status updates persist to server DB</span>
              </div>

              <div className="mt-3 overflow-x-auto rounded-xl border border-[#E2E2DE]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-[#E2E2DE] bg-[#F7F7F5] text-[#5C6066]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Order</th>
                      <th className="px-4 py-3 font-medium">Client</th>
                      <th className="px-4 py-3 font-medium">Mode</th>
                      <th className="px-4 py-3 font-medium">Items &amp; Style Details</th>
                      <th className="px-4 py-3 font-medium">Confirmation</th>
                      <th className="px-4 py-3 font-medium">Bench Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED] bg-white">
                    {orders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="font-mono-tabular whitespace-nowrap px-4 py-3.5 font-semibold text-[#141517]">
                          {ord.orderNumber}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-[#141517]">{ord.clientName}</div>
                          <div className="font-mono-tabular text-[11px] text-[#5C6066]">{ord.phone}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-[#4F5359]">
                          {ord.mode === 'online-home' ? 'Online · Home' : 'Offline · Centre'}
                        </td>
                        <td className="px-4 py-3.5 text-[#4F5359]">
                          <div className="space-y-1">
                            {ord.items.map((i) => {
                              if (i.kind === 'cloth') {
                                return (
                                  <div key={i.id}>
                                    <span className="font-medium text-[#141517]">{i.fabricName}</span>{' '}
                                    <span className="text-[11px] text-[#5C6066]">
                                      ({i.sampleCode ? `${i.sampleCode} · ` : ''}
                                      {i.quantity} {i.unitLabel})
                                    </span>
                                  </div>
                                );
                              }
                              const extraCount = (i.customStyleDetails || []).length;
                              return (
                                <div key={i.id}>
                                  <span className="font-medium text-[#141517]">{i.garmentName}</span>{' '}
                                  <span className="text-[11px] text-[#5C6066]">
                                    ({i.gender === 'women' ? 'Women' : 'Men'} · {i.fabricName}
                                    {extraCount > 0 ? ` · +${extraCount} custom styles` : ''})
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#4F5359]">
                          {ord.paymentMethod}
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`Status for ${ord.orderNumber}`}
                            value={ord.status}
                            onChange={(e) => onUpdateOrderStatus(ord.id, e.target.value as OrderStatus)}
                            className="h-8 rounded-md border border-[#D4D4CE] bg-[#F7F7F5] px-2 text-xs font-medium text-[#141517] focus:border-[#162C25] focus:outline-none"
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
                <h3 className="text-sm font-semibold text-[#141517]">
                  Appointment Requests Database ({appointments.length})
                </h3>
                <div className="inline-flex rounded-lg border border-[#E2E2DE] bg-[#EFEFED] p-0.5">
                  {(['all', 'Scheduled', 'Measured', 'Completed', 'Cancelled'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setApptFilter(f)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        apptFilter === f ? 'bg-white text-[#141517] shadow-xs' : 'text-[#5C6066]'
                      }`}
                    >
                      {f === 'all' ? 'All' : f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 overflow-x-auto rounded-xl border border-[#E2E2DE]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-[#E2E2DE] bg-[#F7F7F5] text-[#5C6066]">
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
                  <tbody className="divide-y divide-[#EFEFED] bg-white">
                    {appointments
                      .filter((a) => apptFilter === 'all' || a.status === apptFilter)
                      .map((appt) => (
                        <tr key={appt.id}>
                          <td className="font-mono-tabular whitespace-nowrap px-4 py-3.5 font-semibold text-[#141517]">
                            {appt.bookingRef}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-[#141517]">{appt.clientName}</div>
                            <div className="font-mono-tabular text-[11px] text-[#5C6066]">{appt.phone}</div>
                          </td>
                          <td className="px-4 py-3.5 text-[#4F5359]">
                            <div>
                              {appt.mode === 'online-home' ? 'Online Home Visit' : 'Offline Centre Table'} ·{' '}
                              {appt.gender === 'women' ? 'Women' : 'Men'}
                            </div>
                            <div className="truncate max-w-[220px] text-[11px] text-[#6B7075]">
                              {appt.mode === 'online-home' ? appt.address : appt.centreBranch}
                            </div>
                          </td>
                          <td className="font-mono-tabular whitespace-nowrap px-4 py-3.5 text-[#4F5359]">
                            <div>{appt.preferredDate}</div>
                            <div className="text-[11px] text-[#6B7075]">{appt.timeSlot}</div>
                          </td>
                          <td className="px-4 py-3.5 text-[#4F5359]">
                            {appt.garmentsInterested.join(', ') || 'General Fitting'}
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
                              className="h-8 rounded-md border border-[#D4D4CE] bg-[#F7F7F5] px-2 text-xs font-medium text-[#141517] focus:border-[#162C25] focus:outline-none"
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
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#162C25] hover:bg-[#EFEFED]"
                              >
                                <Mail className="h-3.5 w-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => handleResendSmtp(appt.id)}
                                disabled={resendingId === appt.id}
                                title="Retry server SMTP dispatch"
                                className="rounded-md border border-[#D4D4CE] px-2 py-1 text-[11px] font-medium text-[#141517] hover:bg-[#EFEFED] disabled:opacity-50"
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
