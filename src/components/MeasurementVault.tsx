import React, { useState } from 'react';
import { Check, Lock, Plus, Ruler, Trash2, User } from 'lucide-react';
import { MEASUREMENT_FIELDS } from '../data/catalog';
import { getTranslations } from '../i18n/translations';
import type { AudienceGender, LanguageCode, MeasurementProfile, OwnerAuthStatus } from '../types/atelier';
import { OwnerAuthGateCard, OwnerSessionBar } from './OwnerCredentialManager';

interface MeasurementVaultProps {
  lang: LanguageCode;
  isOwner: boolean;
  authStatus: OwnerAuthStatus | null;
  profiles: MeasurementProfile[];
  onSaveProfile: (profile: Omit<MeasurementProfile, 'id' | 'updatedAt'>) => Promise<MeasurementProfile>;
  onDeleteProfile: (id: string) => Promise<void>;
  onApplyProfileToStudio: (profile: MeasurementProfile) => void;
  onOwnerLogin: (email: string, password: string) => Promise<void>;
  onOwnerSetup: (email: string, password: string) => Promise<void>;
  onOpenCredentialManager: () => void;
  onLockDesk: () => void;
}

const MEN_KEYS = ['neck', 'chest', 'waist', 'hip', 'shoulder', 'sleeve', 'jacketLength', 'outseam', 'inseam', 'thigh'];
const WOMEN_KEYS = ['chest', 'waist', 'hip', 'shoulder', 'sleeve', 'jacketLength', 'outseam', 'inseam', 'armhole', 'frontNeckDepth', 'backNeckDepth', 'apexToApex'];
const KID_KEYS = ['neck', 'chest', 'waist', 'hip', 'shoulder', 'sleeve', 'jacketLength', 'outseam'];

export const MeasurementVault: React.FC<MeasurementVaultProps> = ({
  lang,
  isOwner,
  authStatus,
  profiles,
  onSaveProfile,
  onDeleteProfile,
  onApplyProfileToStudio,
  onOwnerLogin,
  onOwnerSetup,
  onOpenCredentialManager,
  onLockDesk,
}) => {
  const t = getTranslations(lang);
  const [filterGender, setFilterGender] = useState<'all' | AudienceGender>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // New profile state
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<AudienceGender>('men');
  const [unit, setUnit] = useState<'in' | 'cm'>('in');
  const [source, setSource] = useState<'in-house' | 'centre' | 'self'>('in-house');
  const [fitPreference, setFitPreference] = useState<'Slim' | 'Tailored Classic' | 'Relaxed Drape'>('Tailored Classic');
  const [notes, setNotes] = useState('');
  const [values, setValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const [k, def] of Object.entries(MEASUREMENT_FIELDS)) {
      initial[k] = def.defaultInches;
    }
    return initial;
  });
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  const visibleProfiles = profiles.filter((p) => filterGender === 'all' || p.gender === filterGender);
  const activeKeys = gender === 'men' ? MEN_KEYS : gender === 'women' ? WOMEN_KEYS : KID_KEYS;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !phone.trim()) return;
    setSaving(true);
    try {
      const subset: Record<string, number> = {};
      for (const k of activeKeys) {
        subset[k] = values[k] ?? MEASUREMENT_FIELDS[k].defaultInches;
      }
      await onSaveProfile({
        clientName: clientName.trim(),
        phone: phone.trim(),
        gender,
        unit,
        source,
        fitPreference,
        measurements: subset,
        notes: notes.trim(),
      });
      setClientName('');
      setPhone('');
      setNotes('');
      setShowCreateForm(false);
      setSavedToast('Measurement profile recorded.');
      window.setTimeout(() => setSavedToast(''), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="measurement-vault" className="border-t border-[#E2E2DE] bg-[#F7F7F5] py-16 lg:py-20">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-[#E2E2DE] pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
              {t.sizesEyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-[#141517] sm:text-4xl [text-wrap:balance]">
              {t.sizesTitle}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4F5359]">
              {t.sizesDesc}
            </p>
          </div>

          {isOwner ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg border border-[#E2E2DE] bg-[#EFEFED] p-1">
                {(['all', 'men', 'women', 'kids'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterGender(tab)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                      filterGender === tab ? 'bg-white text-[#141517] shadow-xs' : 'text-[#5C6066]'
                    }`}
                  >
                    {tab === 'all' ? 'All' : tab === 'men' ? 'Men' : tab === 'women' ? 'Women' : 'Kids'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#162C25] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3B32]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showCreateForm ? t.closeFormBtn : t.newSizeBtn}</span>
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#D4D4CE] bg-white px-3.5 py-2 text-xs font-semibold text-[#141517]">
              <Lock className="h-3.5 w-3.5 text-[#162C25]" />
              <span>Owner Only · {authStatus?.ownerEmail || 'khansamuel678@gmail.com'}</span>
            </div>
          )}
        </div>

        {savedToast && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#162C25]/25 bg-white px-3.5 py-2 text-xs font-medium text-[#162C25]">
            <Check className="h-4 w-4" />
            <span>{savedToast}</span>
          </div>
        )}

        {/* Master Fitting Reference */}
        <div className="mt-8 grid grid-cols-1 overflow-hidden rounded-xl border border-[#E2E2DE] bg-white lg:grid-cols-12">
          <div className="bg-[#EFEFED] lg:col-span-5">
            <img
              src="/assets/aistudio/Ct3F4gBe6fYKKg7m8hHvVyGSnXa9LsQ9pHIxt61AywC_fI6QoadaPCCbCzV_AUQhRiGZrPFal55ulcxewcbClAkxR-0zGvgxKQ-GCzR4AraLKWH2Qv7ohxXmF5orkkS_4vcqNPnZOZK9fWZP1hyXCcegRupLE-M8SEjSOmJLTTubg3zphNYZ6E4UK6LlZI65_de79d93b.jpeg"
              alt="Idrisian Bros master tailor measuring sleeve length for a bespoke three-piece navy suit"
              className="h-full max-h-[340px] w-full object-cover object-top"
            />
          </div>
          <div className="flex flex-col justify-between p-6 lg:col-span-7 lg:p-8">
            <div>
              <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#5C6066]">
                Precision Fitting · Home &amp; Showroom
              </p>
              <h3 className="font-display mt-1.5 text-2xl font-semibold text-[#141517]">
                One Saved Size Card Covers Future Orders
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#4F5359]">
                Whether our master cutter visits your home or measures you at our Dandaiya Bazaar desk, we check shoulder slope, posture, and sleeve pitch to the fraction of an inch—then store your card so re-ordering shirts, pants, coats, or ethnic wear takes one click.
              </p>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#EFEFED] pt-4 text-xs sm:grid-cols-3">
              <div>
                <p className="font-semibold text-[#141517]">Home Visit Tape</p>
                <p className="mt-0.5 text-[#5C6066]">Measured comfortably at your home for men &amp; women</p>
              </div>
              <div>
                <p className="font-semibold text-[#141517]">Shop Fitting Desk</p>
                <p className="mt-0.5 text-[#5C6066]">Full trial &amp; chalk marking at Dandaiya Bazaar, Lucknow</p>
              </div>
              <div>
                <p className="font-semibold text-[#141517]">Women’s Care</p>
                <p className="mt-0.5 text-[#5C6066]">Dedicated female specialist for blouses, suits &amp; kurtis</p>
              </div>
            </div>
          </div>
        </div>

        {!isOwner ? (
          <OwnerAuthGateCard
            sectionTitle="Saved Fit Blocks for Men, Women & Kids"
            sectionHint="Client measurements, posture notes, and saved fit blocks are private to the shop owner (khansamuel678@gmail.com) at measurement time and for order tracking."
            authStatus={authStatus}
            onLogin={onOwnerLogin}
            onSetup={onOwnerSetup}
          />
        ) : (
          <>
            <OwnerSessionBar
              ownerEmail={authStatus?.ownerEmail || 'khansamuel678@gmail.com'}
              onOpenManager={onOpenCredentialManager}
              onLockDesk={onLockDesk}
            />

            {showCreateForm && (
          <form
            onSubmit={handleSave}
            className="mt-6 rounded-xl border border-[#E2E2DE] bg-white p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFEFED] pb-4">
              <h3 className="text-sm font-semibold text-[#141517]">Log Client Measurement Block</h3>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-[#E2E2DE] bg-[#EFEFED] p-0.5">
                  <button
                    type="button"
                    onClick={() => setGender('men')}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      gender === 'men' ? 'bg-white text-[#141517] shadow-xs' : 'text-[#5C6066]'
                    }`}
                  >
                    Men
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('women')}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      gender === 'women' ? 'bg-white text-[#141517] shadow-xs' : 'text-[#5C6066]'
                    }`}
                  >
                    Women
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('kids')}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      gender === 'kids' ? 'bg-white text-[#141517] shadow-xs' : 'text-[#5C6066]'
                    }`}
                  >
                    Kids
                  </button>
                </div>
                <div className="inline-flex rounded-lg border border-[#E2E2DE] bg-[#EFEFED] p-0.5">
                  <button
                    type="button"
                    onClick={() => setUnit('in')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                      unit === 'in' ? 'bg-white text-[#141517] shadow-xs' : 'text-[#5C6066]'
                    }`}
                  >
                    in
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnit('cm')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                      unit === 'cm' ? 'bg-white text-[#141517] shadow-xs' : 'text-[#5C6066]'
                    }`}
                  >
                    cm
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#4F5359]">Client Name</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Full name"
                  className="h-10 w-full rounded-lg border border-[#D4D4CE] px-3 text-xs focus:border-[#162C25] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#4F5359]">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91..."
                  className="h-10 w-full rounded-lg border border-[#D4D4CE] px-3 text-xs focus:border-[#162C25] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#4F5359]">Capture Mode</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as 'in-house' | 'centre' | 'self')}
                  className="h-10 w-full rounded-lg border border-[#D4D4CE] px-3 text-xs focus:border-[#162C25] focus:outline-none"
                >
                  <option value="in-house">Online · In-House Visit</option>
                  <option value="centre">Offline · Centre Studio</option>
                  <option value="self">Client Self-Entered</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#4F5359]">Fit Allowance</label>
                <select
                  value={fitPreference}
                  onChange={(e) =>
                    setFitPreference(e.target.value as 'Slim' | 'Tailored Classic' | 'Relaxed Drape')
                  }
                  className="h-10 w-full rounded-lg border border-[#D4D4CE] px-3 text-xs focus:border-[#162C25] focus:outline-none"
                >
                  <option value="Slim">Slim Contoured</option>
                  <option value="Tailored Classic">Tailored Classic</option>
                  <option value="Relaxed Drape">Relaxed Drape</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {activeKeys.map((key) => {
                const def = MEASUREMENT_FIELDS[key];
                return (
                  <div key={key}>
                    <label className="mb-1 block text-[11px] font-medium text-[#4F5359]">
                      {def.label} ({unit})
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      value={values[key] ?? def.defaultInches}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [key]: parseFloat(e.target.value) || 0 }))
                      }
                      className="font-mono-tabular h-9 w-full rounded-lg border border-[#D4D4CE] px-2.5 text-xs focus:border-[#162C25] focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#4F5359]">
                Posture &amp; Cutter Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Shoulder slope, armhole ease, blouse padding, trouser rise notes..."
                className="h-10 w-full rounded-lg border border-[#D4D4CE] px-3 text-xs focus:border-[#162C25] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg border border-[#D4D4CE] px-4 py-2 text-xs font-medium text-[#4F5359] hover:bg-[#EFEFED]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#162C25] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3B32]"
              >
                {saving ? 'Saving...' : 'Save Measurement Block'}
              </button>
            </div>
          </form>
        )}

        {/* Saved Profiles Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {visibleProfiles.map((prof) => (
            <article
              key={prof.id}
              className="flex flex-col justify-between rounded-xl border border-[#E2E2DE] bg-white p-6"
            >
              <div>
                <div className="flex items-start justify-between gap-4 border-b border-[#EFEFED] pb-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFEFED] text-[#162C25]">
                      <User className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs text-[#5C6066]">
                        {prof.gender === 'men'
                          ? 'Menswear'
                          : prof.gender === 'women'
                            ? 'Womenswear'
                            : 'Kidswear'}{' '}
                        · {prof.fitPreference} ·{' '}
                        {prof.source === 'in-house'
                          ? 'In-House Visit'
                          : prof.source === 'centre'
                            ? 'Centre Fitting'
                            : 'Self Record'}
                      </p>
                      <h3 className="text-base font-semibold text-[#141517]">{prof.clientName}</h3>
                      <p className="font-mono-tabular text-xs text-[#5C6066]">{prof.phone}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onApplyProfileToStudio(prof)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#162C25] px-3 py-1.5 text-xs font-semibold text-[#162C25] hover:bg-[#162C25] hover:text-white transition-colors"
                    >
                      <Ruler className="h-3.5 w-3.5" />
                      <span>{t.useSizeBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(prof.id)}
                      aria-label={`Delete fit block for ${prof.clientName}`}
                      title="Delete fit block"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7075] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-x-4 gap-y-2.5 sm:grid-cols-4">
                  {Object.entries(prof.measurements).map(([k, val]) => {
                    const label = MEASUREMENT_FIELDS[k]?.label || k;
                    return (
                      <div key={k} className="rounded-lg bg-[#F7F7F5] px-2.5 py-2">
                        <dt className="truncate text-[11px] text-[#5C6066]">{label}</dt>
                        <dd className="font-mono-tabular mt-0.5 text-xs font-semibold text-[#141517]">
                          {val} {prof.unit}
                        </dd>
                      </div>
                    );
                  })}
                </dl>

                {prof.notes && (
                  <p className="mt-4 text-xs leading-relaxed text-[#4F5359]">
                    <span className="font-semibold text-[#141517]">Cutter Note:</span> {prof.notes}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
          </>
        )}
      </div>
    </section>
  );
};
