import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, Image as ImageIcon, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { db, handleFirestoreError, OperationType, uploadImageToStorage } from '../../lib/firebase';
import { isValidPaymentNumber, mapFirestoreError } from '../../lib/validation';
import type {
  PaymentAccountType,
  PaymentMode,
  PaymentSettings,
  SiteSettings,
} from '../../types';
import { SmartImage } from '../SmartImage';

interface SiteSettingsTabProps {
  settings: SiteSettings;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

function buildSiteSettingsPayload(form: SiteSettings) {
  return {
    siteName: form.siteName.trim().slice(0, 60) || 'The ShopPlaza',
    logoUrl: (form.logoUrl || '').trim().slice(0, 1000),
    faviconUrl: (form.faviconUrl || '').trim().slice(0, 1000),
    primaryColor: /^#[0-9a-fA-F]{6}$/.test(form.primaryColor) ? form.primaryColor : '#16A34A',
    secondaryColor: /^#[0-9a-fA-F]{6}$/.test(form.secondaryColor) ? form.secondaryColor : '#15803D',
    currencySymbol: (form.currencySymbol || '৳').trim().slice(0, 6),
    announcementText: (form.announcementText || '').trim().slice(0, 160),
    tagline: (form.tagline || '').trim().slice(0, 240),
    showFeaturedSection: Boolean(form.showFeaturedSection),
    showLatestSection: Boolean(form.showLatestSection),
    showPopularSection: Boolean(form.showPopularSection),
    showOffersSection: Boolean(form.showOffersSection),
    shippingFeeStandard: Math.max(0, Math.min(50000, Number(form.shippingFeeStandard || 0))),
    freeShippingThreshold: Math.max(0, Math.min(1000000, Number(form.freeShippingThreshold || 0))),
    contactEmail: (form.contactEmail || '').trim().slice(0, 200),
    contactPhone: (form.contactPhone || '').trim().slice(0, 40),
    contactAddress: (form.contactAddress || '').trim().slice(0, 300),
    socialInstagram: (form.socialInstagram || '').trim().slice(0, 300),
    socialFacebook: (form.socialFacebook || '').trim().slice(0, 300),
    socialYoutube: (form.socialYoutube || '').trim().slice(0, 300),
    footerNote: (form.footerNote || '').trim().slice(0, 300),
    updatedAt: serverTimestamp(),
  };
}

export function SiteSettingsTab({ settings, notify }: SiteSettingsTabProps) {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const url = await uploadImageToStorage(file, 'branding');
      const nextForm = { ...form, logoUrl: url };
      setForm(nextForm);
      // Immediately persist so the whole site (Header, Footer, Admin, Favicon) updates live
      await setDoc(doc(db, 'settings', 'site'), buildSiteSettingsPayload(nextForm));
      notify('New logo uploaded & applied across the entire website!', 'success');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : mapFirestoreError(err, 'Logo upload failed.'),
        'error'
      );
      handleFirestoreError(err, OperationType.WRITE, 'settings/site');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    setSaving(true);
    try {
      const nextForm = { ...form, logoUrl: '' };
      setForm(nextForm);
      await setDoc(doc(db, 'settings', 'site'), buildSiteSettingsPayload(nextForm));
      notify('Logo reset to default badge across the site.', 'neutral');
    } catch (err) {
      notify(mapFirestoreError(err, 'Could not remove logo.'), 'error');
      handleFirestoreError(err, OperationType.WRITE, 'settings/site');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'site'), buildSiteSettingsPayload(form));
      notify('Website settings saved & published', 'success');
    } catch (err) {
      notify(mapFirestoreError(err, 'Could not save website settings.'), 'error');
      handleFirestoreError(err, OperationType.WRITE, 'settings/site');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div className="space-y-1">
        <h2 className="font-serif text-3xl text-[#0F3A2B]">Website Settings</h2>
        <p className="text-xs text-[#52665D]">
          Changes saved here automatically update the Header, Footer, Admin Panel, and browser tab icon.
        </p>
      </div>

      {/* Prominent Website Logo Card (Cloudinary Auto-Sync) */}
      <div className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#0E241C] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#16A34A]" />
              Website Logo
            </h3>
            <p className="text-xs text-[#52665D]">
              Upload a new logo via Cloudinary — it updates across the entire website automatically.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label className="inline-flex items-center justify-center gap-1.5 px-4 h-10 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              {uploadingLogo ? 'Uploading...' : 'Upload New Logo'}
              <input
                type="file"
                accept="image/*"
                disabled={uploadingLogo}
                onChange={handleLogoUpload}
                className="hidden"
              />
            </label>
            {form.logoUrl && (
              <button
                type="button"
                disabled={saving}
                onClick={handleRemoveLogo}
                aria-label="Remove logo"
                title="Reset to default logo"
                className="inline-flex items-center justify-center w-10 h-10 border border-[#E6E6E2] text-[#52665D] hover:text-[#9F3A2F] hover:border-[#9F3A2F] cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pt-2 border-t border-[#E6E6E2]">
          <div className="h-16 min-w-[140px] px-4 bg-[#F7F7F5] border border-[#E6E6E2] flex items-center justify-center gap-2.5">
            {form.logoUrl ? (
              <SmartImage
                src={form.logoUrl}
                alt={form.siteName}
                className="max-h-11 w-auto object-contain"
              />
            ) : (
              <>
                <span className="w-8 h-8 rounded-xl bg-[#16A34A] text-white flex items-center justify-center text-sm font-extrabold">
                  {form.siteName.charAt(0)}
                </span>
                <span className="text-sm font-extrabold text-[#0E241C]">{form.siteName}</span>
              </>
            )}
          </div>
          <div className="flex-1 w-full space-y-1">
            <span className="text-[11px] font-medium text-[#52665D]">
              Or paste a direct HTTPS logo URL
            </span>
            <input
              value={form.logoUrl}
              onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
              placeholder="https://res.cloudinary.com/..."
              className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs font-mono"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs font-medium text-[#5C7268]">Website Name</span>
            <input
              required
              value={form.siteName}
              onChange={(e) => setForm({ ...form, siteName: e.target.value })}
              className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#5C7268]">Currency Symbol</span>
            <input
              required
              maxLength={6}
              value={form.currencySymbol}
              onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
              className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm font-mono"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#5C7268]">Primary Color</span>
            <div className="flex gap-2">
              <input
                type="color"
                value={form.primaryColor}
                onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                className="w-10 h-10 border border-[#DCECE4] p-0.5 bg-white"
              />
              <input
                value={form.primaryColor}
                onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                className="flex-1 h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs font-mono"
              />
            </div>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#5C7268]">Secondary Color</span>
            <div className="flex gap-2">
              <input
                type="color"
                value={form.secondaryColor}
                onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })}
                className="w-10 h-10 border border-[#DCECE4] p-0.5 bg-white"
              />
              <input
                value={form.secondaryColor}
                onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })}
                className="flex-1 h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs font-mono"
              />
            </div>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-[#5C7268]">Announcement Bar Text</span>
          <input
            value={form.announcementText}
            onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
            className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-[#5C7268]">Brand Tagline</span>
          <input
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#5C7268]">Standard Shipping Fee</span>
            <input
              type="number"
              min={0}
              value={form.shippingFeeStandard}
              onChange={(e) => setForm({ ...form, shippingFeeStandard: Number(e.target.value) })}
              className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm font-mono"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#5C7268]">Free Shipping Threshold (0 = off)</span>
            <input
              type="number"
              min={0}
              value={form.freeShippingThreshold}
              onChange={(e) => setForm({ ...form, freeShippingThreshold: Number(e.target.value) })}
              className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-sm font-mono"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-5 text-xs text-[#0F3A2B]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.showFeaturedSection}
              onChange={(e) => setForm({ ...form, showFeaturedSection: e.target.checked })}
            />
            Show Featured
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.showOffersSection}
              onChange={(e) => setForm({ ...form, showOffersSection: e.target.checked })}
            />
            Show Special Offers
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.showPopularSection}
              onChange={(e) => setForm({ ...form, showPopularSection: e.target.checked })}
            />
            Show Popular
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.showLatestSection}
              onChange={(e) => setForm({ ...form, showLatestSection: e.target.checked })}
            />
            Show Latest
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#DCECE4]">
          <input
            value={form.contactEmail}
            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            placeholder="Contact email"
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs"
          />
          <input
            value={form.contactPhone}
            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
            placeholder="Contact phone"
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs font-mono"
          />
          <input
            value={form.contactAddress}
            onChange={(e) => setForm({ ...form, contactAddress: e.target.value })}
            placeholder="Showroom / office address"
            className="h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs sm:col-span-2"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold uppercase tracking-[0.06em] cursor-pointer disabled:opacity-50 transition-colors"
        >
          {saving ? 'Saving...' : 'Save Website Settings'}
        </button>
      </div>
    </form>
  );
}

interface PaymentSettingsTabProps {
  settings: PaymentSettings;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const ACCOUNT_TYPES: PaymentAccountType[] = ['Personal', 'Agent', 'Merchant'];

export function PaymentSettingsTab({ settings, notify }: PaymentSettingsTabProps) {
  const [form, setForm] = useState<PaymentSettings>({
    ...settings,
    bkashAccountType: settings.bkashAccountType || 'Personal',
    nagadAccountType: settings.nagadAccountType || 'Personal',
    rocketAccountType: settings.rocketAccountType || 'Personal',
  });
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setForm({
      ...settings,
      bkashAccountType: settings.bkashAccountType || 'Personal',
      nagadAccountType: settings.nagadAccountType || 'Personal',
      rocketAccountType: settings.rocketAccountType || 'Personal',
    });
  }, [settings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const providers = [
      { key: 'bkash' as const, label: 'bKash', enabled: form.bkashEnabled, num: form.bkashNumber },
      { key: 'nagad' as const, label: 'Nagad', enabled: form.nagadEnabled, num: form.nagadNumber },
      { key: 'rocket' as const, label: 'Rocket', enabled: form.rocketEnabled, num: form.rocketNumber },
    ];

    for (const p of providers) {
      const trimmed = p.num.trim();
      if (trimmed && !isValidPaymentNumber(trimmed)) {
        const msg = `Please enter a valid ${p.label} mobile number (e.g. 017XXXXXXXX).`;
        setStatusMessage({ type: 'error', text: msg });
        notify(msg, 'error');
        return;
      }
      if (p.enabled && trimmed.length === 0) {
        const msg = `Enter a ${p.label} payment number or disable ${p.label} before saving.`;
        setStatusMessage({ type: 'error', text: msg });
        notify(msg, 'error');
        return;
      }
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'payments'), {
        codEnabled: Boolean(form.codEnabled),
        codInstructions: (form.codInstructions || '').trim().slice(0, 300),
        bkashEnabled: Boolean(form.bkashEnabled),
        bkashNumber: (form.bkashNumber || '').trim().slice(0, 32),
        bkashAccountType: form.bkashAccountType || 'Personal',
        bkashMode: form.bkashMode,
        bkashInstructions: (form.bkashInstructions || '').trim().slice(0, 300),
        nagadEnabled: Boolean(form.nagadEnabled),
        nagadNumber: (form.nagadNumber || '').trim().slice(0, 32),
        nagadAccountType: form.nagadAccountType || 'Personal',
        nagadMode: form.nagadMode,
        nagadInstructions: (form.nagadInstructions || '').trim().slice(0, 300),
        rocketEnabled: Boolean(form.rocketEnabled),
        rocketNumber: (form.rocketNumber || '').trim().slice(0, 32),
        rocketAccountType: form.rocketAccountType || 'Personal',
        rocketMode: form.rocketMode,
        rocketInstructions: (form.rocketInstructions || '').trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      const okMsg = 'Payment numbers & account types updated live on checkout!';
      setStatusMessage({ type: 'success', text: okMsg });
      notify(okMsg, 'success');
    } catch (err) {
      const errMsg = mapFirestoreError(err, 'Could not save payment settings.');
      setStatusMessage({ type: 'error', text: errMsg });
      notify(errMsg, 'error');
      handleFirestoreError(err, OperationType.WRITE, 'settings/payments');
    } finally {
      setSaving(false);
    }
  };

  const mfsConfigs = [
    {
      id: 'bkash' as const,
      label: 'bKash',
      accent: 'text-[#C2185B]',
      badgeBg: 'bg-[#FDF2F8] border-[#FBCFE8]',
    },
    {
      id: 'nagad' as const,
      label: 'Nagad',
      accent: 'text-[#C2410C]',
      badgeBg: 'bg-[#FFF7ED] border-[#FED7AA]',
    },
    {
      id: 'rocket' as const,
      label: 'Rocket',
      accent: 'text-[#6D28D9]',
      badgeBg: 'bg-[#F5F3FF] border-[#DDD6FE]',
    },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div className="space-y-1">
        <h2 className="font-serif text-3xl text-[#0F3A2B]">Payment Number Management</h2>
        <p className="text-xs text-[#52665D]">
          Configure bKash, Nagad, and Rocket numbers and account types. Saved changes appear immediately on customer checkout.
        </p>
      </div>

      {/* Cash on Delivery */}
      <div className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2.5 text-sm font-bold text-[#0E241C] cursor-pointer">
            <input
              type="checkbox"
              checked={form.codEnabled}
              onChange={(e) => setForm({ ...form, codEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#16A34A]"
            />
            Cash on Delivery
          </label>
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
              form.codEnabled
                ? 'bg-[#ECFDF3] text-[#15803D]'
                : 'bg-[#F7F7F5] text-[#52665D]'
            }`}
          >
            {form.codEnabled ? 'Enabled' : 'Disabled'}
          </span>
        </div>
        <input
          value={form.codInstructions}
          onChange={(e) => setForm({ ...form, codInstructions: e.target.value })}
          placeholder="Instructions shown for Cash on Delivery"
          className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs focus:outline-none focus:border-[#16A34A]"
        />
      </div>

      {/* bKash, Nagad, Rocket Dynamic Cards */}
      <div className="space-y-4">
        {mfsConfigs.map(({ id, label, accent, badgeBg }) => {
          const enabledKey = `${id}Enabled` as const;
          const numberKey = `${id}Number` as const;
          const typeKey = `${id}AccountType` as const;
          const modeKey = `${id}Mode` as const;
          const instKey = `${id}Instructions` as const;
          const enabled = Boolean(form[enabledKey]);
          const accountType = form[typeKey] || 'Personal';
          const numberVal = form[numberKey] || '';

          return (
            <div
              key={id}
              className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E6E2] pb-3.5">
                <div className="flex items-center gap-3">
                  <span
                    className={`px-3 py-1 rounded-full border text-xs font-extrabold ${badgeBg} ${accent}`}
                  >
                    {label}
                  </span>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E241C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => setForm({ ...form, [enabledKey]: e.target.checked })}
                      className="w-4 h-4 accent-[#16A34A]"
                    />
                    {enabled ? 'Enabled on Checkout' : 'Disabled'}
                  </label>
                </div>

                <select
                  value={form[modeKey]}
                  onChange={(e) => setForm({ ...form, [modeKey]: e.target.value as PaymentMode })}
                  aria-label={`${label} verification mode`}
                  className="h-9 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs font-medium"
                >
                  <option value="manual_reference">Manual Verification (TrxID)</option>
                  <option value="merchant_pending">Merchant Gateway Pending</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#52665D]">Account Type</span>
                  <div className="grid grid-cols-3 gap-2">
                    {ACCOUNT_TYPES.map((type) => {
                      const active = accountType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setForm({ ...form, [typeKey]: type })}
                          className={`h-10 border text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#16A34A] text-white border-[#16A34A]'
                              : 'bg-[#F7F7F5] text-[#0E241C] border-[#E6E6E2] hover:border-[#16A34A]'
                          }`}
                        >
                          {type}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#52665D]">
                    {label} Mobile Number
                  </span>
                  <input
                    type="tel"
                    value={numberVal}
                    onChange={(e) => setForm({ ...form, [numberKey]: e.target.value })}
                    placeholder="01XXXXXXXXX"
                    className="w-full h-10 px-3.5 bg-[#F7F7F5] border border-[#DCECE4] text-sm font-mono font-semibold text-[#0E241C] focus:outline-none focus:border-[#16A34A]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#52665D]">
                  Customer Payment Instructions
                </span>
                <input
                  value={form[instKey]}
                  onChange={(e) => setForm({ ...form, [instKey]: e.target.value })}
                  maxLength={300}
                  className="w-full h-10 px-3 bg-[#F7F7F5] border border-[#DCECE4] text-xs focus:outline-none focus:border-[#16A34A]"
                />
              </label>

              {/* Live Customer Preview */}
              {enabled && (
                <div className="p-3.5 bg-[#F7F7F5] border border-[#E6E6E2] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0E241C]">
                    Customer Sees: <span className={accent}>{label} Payment</span> ·{' '}
                    <span className="text-[#52665D]">Account Type:</span> {accountType}
                  </span>
                  <span className="font-mono font-bold text-[#15803D]">
                    {numberVal.trim() || 'No number entered yet'}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-[#E6E6E2] soft-card-shadow p-4 flex items-start gap-3 text-xs text-[#52665D]">
        <ShieldAlert className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Only public receiving payment numbers and account types are saved in Firestore. Secret merchant API keys must stay strictly on a backend server.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`p-4 border text-xs font-semibold flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-[#ECFDF3] border-[#BBF7D0] text-[#15803D]'
              : 'bg-[#9F3A2F]/10 border-[#9F3A2F]/30 text-[#9F3A2F]'
          }`}
        >
          {statusMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="px-7 py-3 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold uppercase tracking-[0.06em] cursor-pointer disabled:opacity-50 transition-colors"
      >
        {saving ? 'Saving...' : 'Save & Update Payment Numbers'}
      </button>
    </form>
  );
}
