import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, Minus, Phone, Scissors, Trash2, Plus, X } from 'lucide-react';
import { CENTRE_BRANCHES, STORE_CONTACT } from '../data/catalog';
import { getTranslations } from '../i18n/translations';
import type { CartItem, LanguageCode, LocationCoords, OrderRecord, ServiceMode } from '../types/atelier';
import { buildGoogleMapsPinUrl, LocationMapPicker } from './LocationMapPicker';

interface BagDrawerProps {
  lang: LanguageCode;
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  serviceMode: ServiceMode;
  onUpdateClothQty: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onPlaceOrder: (payload: {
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
  }) => Promise<OrderRecord>;
}

function formatCartItemLines(item: CartItem): string {
  if (item.kind === 'cloth') {
    return `- Cloth Sample [${item.sampleCode}]: ${item.fabricName} (${item.mill}) — ${item.quantity} × ${item.unitLabel}`;
  }
  const styles = Object.entries(item.styleSelections || {})
    .map(([k, v]) => `  * ${k}: ${v}`)
    .join('\n');
  const customStyles = (item.customStyleDetails || [])
    .map((d) => `  * [Custom] ${d.category}: ${d.value}`)
    .join('\n');
  const measureSpecs = item.customMeasurements
    ? `  * Dimensions (${item.measurementUnit || 'in'}): ${Object.entries(item.customMeasurements)
        .map(([k, v]) => `${k}=${v}`)
        .join(', ')}`
    : item.measurementProfileName
      ? `  * Saved Profile: ${item.measurementProfileName}`
      : item.visitDate
        ? `  * Visit: ${item.visitDate} (${item.visitSlot || ''}) @ ${item.visitAddress || item.centreBranch || STORE_CONTACT.address}`
        : '';

  const genderText =
    item.gender === 'women' ? 'Womenswear' : item.gender === 'kids' ? 'Kidswear' : 'Menswear';

  return [
    `- Bespoke ${genderText}: ${item.garmentName}`,
    `  * Cloth Category / Choice: ${item.fabricName} (${item.fabricMeters}m)`,
    `  * Measurement Method: ${item.measurementMethod}`,
    styles,
    customStyles,
    item.sketchDataUrl ? `  * Drawn Sample Sketch: Attached` : '',
    item.referencePhotoDataUrl ? `  * Reference Photo: Attached (${item.referencePhotoName || 'photo'})` : '',
    item.locationCoords ? `  * Location Pin: ${buildGoogleMapsPinUrl(item.locationCoords)}` : '',
    item.monogram ? `  * Monogram: ${item.monogram}` : '',
    item.tailoringNotes ? `  * Notes: ${item.tailoringNotes}` : '',
    measureSpecs,
  ]
    .filter(Boolean)
    .join('\n');
}

export const BagDrawer: React.FC<BagDrawerProps> = ({
  lang,
  open,
  onClose,
  items,
  serviceMode,
  onUpdateClothQty,
  onRemoveItem,
  onPlaceOrder,
}) => {
  const t = getTranslations(lang);
  const [checkoutMode, setCheckoutMode] = useState<ServiceMode>(serviceMode);
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [addressCoords, setAddressCoords] = useState<LocationCoords | undefined>(undefined);
  const [centreBranch, setCentreBranch] = useState(CENTRE_BRANCHES[0]);
  const [paymentMethod, setPaymentMethod] = useState<
    'Confirm at Centre' | 'Confirm on Call / Email' | 'Cash on Delivery'
  >(serviceMode === 'offline-centre' ? 'Confirm at Centre' : 'Confirm on Call / Email');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    setCheckoutMode(serviceMode);
    setPaymentMethod(serviceMode === 'offline-centre' ? 'Confirm at Centre' : 'Confirm on Call / Email');
  }, [serviceMode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!clientName.trim() || !phone.trim()) {
      setErrorMsg('Please enter client name and phone number.');
      return;
    }
    if (checkoutMode === 'online-home' && !address.trim()) {
      setErrorMsg('Please provide delivery / home-measurement street address or drop a map pin.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onPlaceOrder({
        mode: checkoutMode,
        clientName: clientName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address:
          checkoutMode === 'offline-centre'
            ? `${centreBranch} (In-Centre Pickup & Fitting)`
            : address.trim(),
        locationCoords: checkoutMode === 'online-home' ? addressCoords : undefined,
        centreBranch: checkoutMode === 'offline-centre' ? centreBranch : undefined,
        paymentMethod,
        subtotal: 0,
        fittingFee: 0,
        total: 0,
      });
      setConfirmedOrder(created);
      setClientName('');
      setPhone('');
      setEmail('');
      setAddress('');
      setAddressCoords(undefined);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  const buildOrderEmailHref = (order: OrderRecord) => {
    const itemLines = order.items.map(formatCartItemLines).join('\n\n');
    const subject = `New Sample & Tailoring Request ${order.orderNumber} — ${order.clientName}`;
    const body = [
      `Idrisian Bros — Request Ticket (${order.orderNumber})`,
      `Client: ${order.clientName}`,
      `Phone: ${order.phone}`,
      `Email: ${order.email || 'Not provided'}`,
      `Mode: ${order.mode === 'online-home' ? 'Online · Home Measure / Delivery' : 'Offline · Centre Visit'}`,
      `Address / Branch: ${order.address}`,
      order.locationCoords ? `Google Map Pin: ${buildGoogleMapsPinUrl(order.locationCoords)}` : '',
      `Confirmation Preference: ${order.paymentMethod}`,
      `\nRequested Samples & Customizations:\n${itemLines}`,
    ]
      .filter(Boolean)
      .join('\n');
    return `mailto:${STORE_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const buildOrderWhatsAppHref = (order: OrderRecord) => {
    const summary = order.items
      .map((i) => (i.kind === 'cloth' ? `${i.fabricName} (${i.sampleCode})` : `${i.garmentName} [${i.gender}]`))
      .join(', ');
    const msg = `Hello Idrisian Bros, Request ${order.orderNumber} from ${order.clientName} (${order.phone}). Items: ${summary}. Mode: ${order.mode === 'online-home' ? 'Home Service' : 'Centre Visit'}.`;
    return `https://wa.me/918853584405?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Request Bag"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#DCD6CC] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#DCD6CC] px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#141916]">{t.bagTitle}</h2>
            <p className="text-xs text-[#59605A]">
              <span className="font-mono-tabular">{items.length}</span>{' '}
              {items.length === 1 ? 'item' : 'items'} · Cloth samples &amp; custom outfits
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close bag"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCD6CC] text-[#141916] hover:bg-[#ECE8E2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {confirmedOrder ? (
            <div className="rounded-xl border border-[#1B271F]/20 bg-[#F5F3F0] p-6">
              <div className="flex items-center gap-2.5 text-[#1B271F]">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-sm font-semibold">
                  Request {confirmedOrder.orderNumber} Logged — {confirmedOrder.status}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#474D48]">
                Thank you, {confirmedOrder.clientName}.{' '}
                {confirmedOrder.emailDelivery?.sent
                  ? confirmedOrder.emailDelivery.note
                  : confirmedOrder.emailDelivery?.note ||
                    `All style details & cloth samples are saved to the database for ${STORE_CONTACT.email}.`}
              </p>

              <dl className="mt-4 space-y-2 border-t border-[#DCD6CC] pt-4 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#59605A]">Service Mode</dt>
                  <dd className="font-medium text-[#141916]">
                    {confirmedOrder.mode === 'online-home' ? 'Online · Home Service' : 'Offline · Centre Visit'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#59605A]">Confirmation</dt>
                  <dd className="font-medium text-[#141916]">{confirmedOrder.paymentMethod}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#59605A]">Items &amp; Styles</dt>
                  <dd className="font-mono-tabular font-semibold text-[#141916]">
                    {confirmedOrder.items.length} recorded
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex flex-col gap-2">
                <a
                  href={buildOrderEmailHref(confirmedOrder)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#1B271F] bg-white px-4 py-2.5 text-xs font-semibold text-[#1B271F] hover:bg-[#ECE8E2]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Email Full Details to {STORE_CONTACT.email}</span>
                </a>
                <a
                  href={buildOrderWhatsAppHref(confirmedOrder)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#CEC7BA] bg-white px-4 py-2.5 text-xs font-semibold text-[#141916] hover:bg-[#ECE8E2]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Send via WhatsApp ({STORE_CONTACT.phone})</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedOrder(null);
                    onClose();
                  }}
                  className="w-full rounded-lg bg-[#1B271F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#27392D]"
                >
                  Return to Idrisian Bros
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Scissors className="h-8 w-8 text-[#9CA0A6]" />
              <p className="mt-3 text-sm font-medium text-[#141916]">{t.bagEmptyTitle}</p>
              <p className="mt-1 max-w-xs text-xs text-[#59605A]">
                {t.bagEmptyDesc}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => {
                if (item.kind === 'cloth') {
                  const isMeter = item.unitLabel === 'meter sample';
                  const step = isMeter ? 0.5 : 1;
                  return (
                    <div key={item.id} className="rounded-xl border border-[#DCD6CC] bg-[#F5F3F0] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span
                            className="mt-0.5 h-8 w-8 shrink-0 rounded-md border border-black/15"
                            style={{ backgroundColor: item.swatchHex }}
                          />
                          <div>
                            <p className="font-mono-tabular text-xs text-[#59605A]">
                              Sample {item.sampleCode} · {item.mill}
                            </p>
                            <p className="text-sm font-semibold text-[#141916]">{item.fabricName}</p>
                            <p className="mt-0.5 text-xs text-[#474D48]">Unit: {item.unitLabel}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Remove ${item.fabricName}`}
                          className="text-[#6B7075] hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#DCD6CC] pt-3">
                        <div className="inline-flex items-center rounded-md border border-[#CEC7BA] bg-white">
                          <button
                            type="button"
                            onClick={() => onUpdateClothQty(item.id, -step)}
                            aria-label="Decrease cloth quantity"
                            className="flex h-7 w-7 items-center justify-center hover:bg-[#ECE8E2]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="font-mono-tabular px-2.5 text-xs font-medium">
                            {item.quantity} {isMeter ? 'm' : 'sample'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateClothQty(item.id, step)}
                            aria-label="Increase cloth quantity"
                            className="flex h-7 w-7 items-center justify-center hover:bg-[#ECE8E2]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="text-xs font-medium text-[#1B271F]">Sample Selected</span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={item.id} className="rounded-xl border border-[#DCD6CC] bg-[#F5F3F0] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs text-[#59605A]">
                          Bespoke {item.gender === 'men' ? 'Menswear' : item.gender === 'women' ? 'Womenswear' : 'Kidswear'} ·{' '}
                          {item.measurementMethod === 'online-in-house'
                            ? 'Online Home Measure'
                            : item.measurementMethod === 'offline-centre'
                              ? 'Centre Measurement'
                              : item.measurementMethod === 'saved-profile'
                                ? `Profile: ${item.measurementProfileName}`
                                : 'Custom Dimensions'}
                        </p>
                        <p className="text-sm font-semibold text-[#141916]">{item.garmentName}</p>
                        <p className="text-xs text-[#474D48]">
                          Cloth: {item.fabricName}{' '}
                          {item.fabricSource === 'vault' ? `(${item.fabricMeters}m)` : '(Client Fabric · CMT)'}
                        </p>

                        <div className="pt-1 text-xs text-[#474D48] space-y-0.5">
                          {Object.entries(item.styleSelections).map(([key, val]) => (
                            <p key={key}>
                              <span className="text-[#6B7075]">{key}:</span> {val}
                            </p>
                          ))}
                          {item.customStyleDetails?.map((d, idx) => (
                            <p key={`${d.category}-${idx}`} className="text-[#1B271F]">
                              <strong>{d.category}:</strong> {d.value}
                            </p>
                          ))}
                          {item.monogram && <p>Monogram: &ldquo;{item.monogram}&rdquo;</p>}
                          {item.tailoringNotes && <p>Notes: {item.tailoringNotes}</p>}
                        </div>

                        {(item.sketchDataUrl || item.referencePhotoDataUrl) && (
                          <div className="flex flex-wrap gap-2 pt-1.5">
                            {item.sketchDataUrl && (
                              <img
                                src={item.sketchDataUrl}
                                alt="Drawn sample sketch"
                                className="h-12 w-16 rounded border border-[#CEC7BA] bg-white object-contain"
                              />
                            )}
                            {item.referencePhotoDataUrl && (
                              <img
                                src={item.referencePhotoDataUrl}
                                alt="Reference photo"
                                className="h-12 w-16 rounded border border-[#CEC7BA] bg-white object-cover"
                              />
                            )}
                          </div>
                        )}

                        {item.visitDate && (
                          <p className="pt-1 text-xs font-medium text-[#1B271F]">
                            Visit: {item.visitDate} ({item.visitSlot})
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.garmentName}`}
                        className="text-[#6B7075] hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Checkout / Submit Request Form */}
              <form onSubmit={handleSubmit} className="mt-6 space-y-4 border-t border-[#DCD6CC] pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#59605A]">
                    Service Mode
                  </span>
                  <div className="inline-flex rounded-lg border border-[#DCD6CC] bg-[#ECE8E2] p-0.5">
                    <button
                      type="button"
                      onClick={() => setCheckoutMode('online-home')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        checkoutMode === 'online-home' ? 'bg-white text-[#141916] shadow-xs' : 'text-[#59605A]'
                      }`}
                    >
                      Online · Home
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutMode('offline-centre')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        checkoutMode === 'offline-centre' ? 'bg-white text-[#141916] shadow-xs' : 'text-[#59605A]'
                      }`}
                    >
                      Offline · Centre
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#474D48]">Client Full Name</label>
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="e.g. Rohan Verma"
                      className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-sm focus:border-[#1B271F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#474D48]">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-sm focus:border-[#1B271F] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#474D48]">
                    Email (Optional for copy &amp; updates)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-sm focus:border-[#1B271F] focus:outline-none"
                  />
                </div>

                {checkoutMode === 'online-home' ? (
                  <LocationMapPicker
                    mode="home-picker"
                    addressValue={address}
                    coordsValue={addressCoords}
                    onLocationChange={(addr, coords) => {
                      setAddress(addr);
                      setAddressCoords(coords);
                    }}
                    label="Delivery & Home-Measure Address (with Map Pin)"
                    placeholder="Search street, locality or tap map below..."
                    compact
                    required
                  />
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#474D48]">
                        Atelier Centre Branch
                      </label>
                      <select
                        value={centreBranch}
                        onChange={(e) => setCentreBranch(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#CEC7BA] bg-white px-3 text-sm focus:border-[#1B271F] focus:outline-none"
                      >
                        {CENTRE_BRANCHES.map((branch) => (
                          <option key={branch} value={branch}>
                            {branch}
                          </option>
                        ))}
                      </select>
                    </div>
                    <LocationMapPicker mode="shop-view" compact />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#474D48]">
                    Consultation &amp; Settlement Preference
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Confirm at Centre', 'Confirm on Call / Email', 'Cash on Delivery'] as const).map(
                      (method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors ${
                            paymentMethod === method
                              ? 'border-[#1B271F] bg-[#1B271F]/8 text-[#1B271F]'
                              : 'border-[#CEC7BA] bg-white text-[#474D48]'
                          }`}
                        >
                          {method}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {errorMsg && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#1B271F] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#27392D] disabled:opacity-60"
                >
                  {submitting ? t.submittingBtn : `${t.submitBagBtn} (${STORE_CONTACT.email})`}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
