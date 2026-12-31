import crypto from 'crypto';
import type { ChurchConfig, DonationRecord, GivingTier } from './store.ts';

export interface IntegrationStatus {
  id: string;
  name: string;
  configured: boolean;
  mode: 'live' | 'sandbox' | 'ready';
  provider: string;
  envVars: string[];
  description: string;
}

export interface PaymentIntentResult {
  provider: string;
  providerRef: string;
  mode: 'sandbox' | 'live';
  checkoutUrl: string | null;
  instructions: string;
  status: 'pending' | 'completed';
}

export interface CurrencyMeta {
  code: string;
  symbol: string;
  name: string;
  countries: string;
  presets: number[];
  decimals: number;
}

const PINNED_PRESETS: Record<string, number[]> = {
  USD: [3, 5, 12, 25, 50, 125, 250, 1250, 2500],
  UGX: [10000, 20000, 50000, 100000, 200000, 500000, 1000000, 5000000, 10000000],
  GBP: [3, 5, 10, 20, 40, 100, 200, 1000, 2000],
  EUR: [3, 5, 12, 25, 50, 120, 240, 1200, 2400],
  KES: [500, 1000, 2500, 5000, 10000, 25000, 50000, 150000, 325000],
  TZS: [10000, 20000, 50000, 100000, 200000, 500000, 1000000, 3500000, 7000000],
  RWF: [5000, 10000, 25000, 50000, 100000, 250000, 500000, 1800000, 3700000],
  NGN: [5000, 10000, 20000, 40000, 80000, 200000, 400000, 2000000, 4000000],
  GHS: [50, 100, 200, 400, 800, 2000, 4000, 20000, 40000],
  ZAR: [60, 100, 220, 450, 900, 2250, 4500, 22500, 45000],
  CAD: [4, 7, 17, 35, 70, 175, 350, 1750, 3500],
  AUD: [5, 8, 18, 38, 75, 190, 380, 1900, 3800],
};

const ZERO_DECIMAL_CURRENCIES = new Set([
  'UGX', 'KES', 'TZS', 'RWF', 'NGN', 'ZAR', 'JPY', 'KRW', 'VND', 'IDR', 'CLP', 'COP',
  'PYG', 'BIF', 'CDF', 'DJF', 'GNF', 'ISK', 'KMF', 'MGA', 'XAF', 'XOF', 'XPF', 'HUF',
  'LBP', 'IRR', 'IQD', 'MMK', 'UZS', 'KRW', 'TWD', 'MNT', 'LAK', 'KHR', 'SLL', 'SOS',
]);

const COUNTRY_KEYWORDS_BY_CURRENCY: Record<string, string> = {
  USD: 'United States America USA',
  UGX: 'Uganda Kampala',
  GBP: 'United Kingdom UK Britain England Scotland Wales',
  EUR: 'Europe Germany France Italy Spain Netherlands Belgium Portugal Ireland Austria Greece Finland',
  KES: 'Kenya Nairobi',
  TZS: 'Tanzania Dar es Salaam Zanzibar',
  RWF: 'Rwanda Kigali',
  BIF: 'Burundi Bujumbura',
  SSP: 'South Sudan Juba',
  ETB: 'Ethiopia Addis Ababa',
  NGN: 'Nigeria Lagos Abuja',
  GHS: 'Ghana Accra',
  ZAR: 'South Africa Johannesburg Cape Town',
  EGP: 'Egypt Cairo',
  MAD: 'Morocco Casablanca',
  DZD: 'Algeria Algiers',
  TND: 'Tunisia Tunis',
  XAF: 'Cameroon Gabon Congo Chad Central Africa',
  XOF: 'Senegal Ivory Coast Benin Togo Mali Burkina Faso Niger',
  ZMW: 'Zambia Lusaka',
  ZWL: 'Zimbabwe Harare',
  MWK: 'Malawi Lilongwe',
  MZN: 'Mozambique Maputo',
  BWP: 'Botswana Gaborone',
  NAD: 'Namibia Windhoek',
  AOA: 'Angola Luanda',
  CDF: 'DR Congo Kinshasa',
  CAD: 'Canada Toronto Vancouver',
  AUD: 'Australia Sydney Melbourne',
  NZD: 'New Zealand Auckland',
  INR: 'India Mumbai Delhi',
  PKR: 'Pakistan Karachi Lahore',
  BDT: 'Bangladesh Dhaka',
  LKR: 'Sri Lanka Colombo',
  NPR: 'Nepal Kathmandu',
  CNY: 'China Beijing Shanghai',
  HKD: 'Hong Kong',
  JPY: 'Japan Tokyo',
  KRW: 'South Korea Seoul',
  SGD: 'Singapore',
  MYR: 'Malaysia Kuala Lumpur',
  IDR: 'Indonesia Jakarta Bali',
  PHP: 'Philippines Manila',
  THB: 'Thailand Bangkok',
  VND: 'Vietnam Hanoi',
  TWD: 'Taiwan Taipei',
  AED: 'United Arab Emirates UAE Dubai Abu Dhabi',
  SAR: 'Saudi Arabia Riyadh',
  QAR: 'Qatar Doha',
  KWD: 'Kuwait',
  BHD: 'Bahrain',
  OMR: 'Oman Muscat',
  JOD: 'Jordan Amman',
  ILS: 'Israel Jerusalem Tel Aviv',
  TRY: 'Turkey Istanbul',
  CHF: 'Switzerland Zurich Geneva',
  SEK: 'Sweden Stockholm',
  NOK: 'Norway Oslo',
  DKK: 'Denmark Copenhagen',
  PLN: 'Poland Warsaw',
  CZK: 'Czech Republic Prague',
  HUF: 'Hungary Budapest',
  RON: 'Romania Bucharest',
  UAH: 'Ukraine Kyiv',
  BRL: 'Brazil Sao Paulo Rio',
  MXN: 'Mexico City',
  ARS: 'Argentina Buenos Aires',
  CLP: 'Chile Santiago',
  COP: 'Colombia Bogota',
  PEN: 'Peru Lima',
  JMD: 'Jamaica Kingston',
  TTD: 'Trinidad Tobago',
};

const COUNTRY_CODE_TO_CURRENCY: Record<string, string> = {
  US: 'USD', UG: 'UGX', GB: 'GBP', UK: 'GBP', KE: 'KES', TZ: 'TZS', RW: 'RWF',
  BI: 'BIF', SS: 'SSP', ET: 'ETB', NG: 'NGN', GH: 'GHS', ZA: 'ZAR', EG: 'EGP',
  MA: 'MAD', DZ: 'DZD', TN: 'TND', CM: 'XAF', GA: 'XAF', CG: 'XAF', TD: 'XAF',
  SN: 'XOF', CI: 'XOF', BJ: 'XOF', TG: 'XOF', ML: 'XOF', BF: 'XOF', NE: 'XOF',
  ZM: 'ZMW', ZW: 'ZWL', MW: 'MWK', MZ: 'MZN', BW: 'BWP', NA: 'NAD', AO: 'AOA',
  CD: 'CDF', CA: 'CAD', AU: 'AUD', NZ: 'NZD', IN: 'INR', PK: 'PKR', BD: 'BDT',
  LK: 'LKR', NP: 'NPR', CN: 'CNY', HK: 'HKD', JP: 'JPY', KR: 'KRW', SG: 'SGD',
  MY: 'MYR', ID: 'IDR', PH: 'PHP', TH: 'THB', VN: 'VND', TW: 'TWD', AE: 'AED',
  SA: 'SAR', QA: 'QAR', KW: 'KWD', BH: 'BHD', OM: 'OMR', JO: 'JOD', IL: 'ILS',
  TR: 'TRY', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK',
  HU: 'HUF', RO: 'RON', UA: 'UAH', BR: 'BRL', MX: 'MXN', AR: 'ARS', CL: 'CLP',
  CO: 'COP', PE: 'PEN', JM: 'JMD', TT: 'TTD',
  DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', BE: 'EUR', PT: 'EUR',
  IE: 'EUR', AT: 'EUR', GR: 'EUR', FI: 'EUR', LU: 'EUR', SK: 'EUR', SI: 'EUR',
  EE: 'EUR', LV: 'EUR', LT: 'EUR', CY: 'EUR', MT: 'EUR', HR: 'EUR',
};

const FALLBACK_RATES_PER_USD: Record<string, number> = {
  USD: 1, UGX: 4331, GBP: 0.78, EUR: 0.94, KES: 130, TZS: 2800, RWF: 1484,
  NGN: 1550, GHS: 15.5, ZAR: 18.2, CAD: 1.38, AUD: 1.53, NZD: 1.67, INR: 84,
  JPY: 154, CNY: 7.25, AED: 3.67, SAR: 3.75, BRL: 5.8, MXN: 20.1, PHP: 58,
  CHF: 0.88, SEK: 10.6, NOK: 10.9, DKK: 6.9, SGD: 1.34, HKD: 7.78, EGP: 49,
  ZMW: 27, ETB: 120,
};

const currencyDisplayNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'currency' });
  } catch {
    return null;
  }
})();

function getCurrencySymbol(code: string): string {
  try {
    const parts = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0);
    const sym = parts.find(p => p.type === 'currency')?.value;
    if (sym) return sym;
  } catch {}
  return code;
}

function niceRound(val: number): number {
  if (val <= 0) return 1;
  if (val < 10) return Math.max(1, Math.round(val));
  if (val < 50) return Math.round(val / 5) * 5;
  if (val < 200) return Math.round(val / 10) * 10;
  if (val < 1000) return Math.round(val / 50) * 50;
  if (val < 5000) return Math.round(val / 250) * 250;
  if (val < 25000) return Math.round(val / 1000) * 1000;
  if (val < 100000) return Math.round(val / 5000) * 5000;
  if (val < 500000) return Math.round(val / 10000) * 10000;
  return Math.round(val / 50000) * 50000;
}

export function buildCurrencyMeta(codeRaw: string, rates: Record<string, number>): CurrencyMeta {
  const code = (codeRaw || 'USD').toUpperCase();
  const rate = rates[code] || FALLBACK_RATES_PER_USD[code] || 1;
  let presets = PINNED_PRESETS[code];
  if (!presets) {
    const usdSteps = [3, 5, 12, 25, 50, 125, 250, 1250, 2500];
    const generated = usdSteps.map(u => niceRound(u * rate));
    const unique = Array.from(new Set(generated)).filter(n => n > 0);
    presets = unique.length >= 3 ? unique : usdSteps.map(u => Math.max(1, Math.round(u * rate)));
  }
  const decimals = ZERO_DECIMAL_CURRENCIES.has(code) || rate >= 50 ? 0 : 2;
  let name = code;
  try {
    name = currencyDisplayNames?.of(code) || code;
  } catch {}
  return {
    code,
    symbol: getCurrencySymbol(code),
    name,
    countries: COUNTRY_KEYWORDS_BY_CURRENCY[code] || '',
    presets,
    decimals,
  };
}

export function resolveCurrencyForCountry(countryCode: string): string | null {
  const c = (countryCode || '').trim().toUpperCase();
  if (!c || c === 'ZZ' || c === 'XX') return null;
  return COUNTRY_CODE_TO_CURRENCY[c] || null;
}

let fxCache: { rates: Record<string, number>; updatedAt: string; fetchedMs: number; source: 'live' | 'fallback' } | null = null;
const FX_TTL_MS = 6 * 60 * 60 * 1000;

export async function getUsdFxRates(): Promise<{
  rates: Record<string, number>;
  updatedAt: string;
  source: 'live' | 'fallback';
}> {
  if (fxCache && Date.now() - fxCache.fetchedMs < FX_TTL_MS) {
    return { rates: fxCache.rates, updatedAt: fxCache.updatedAt, source: fxCache.source };
  }
  try {
    const resp = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: AbortSignal.timeout(5000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { result?: string; rates?: Record<string, number> };
      if (data.rates && typeof data.rates === 'object') {
        const merged: Record<string, number> = {};
        for (const [k, v] of Object.entries(data.rates)) {
          const code = k.toUpperCase();
          const num = Number(v);
          if (/^[A-Z]{3}$/.test(code) && Number.isFinite(num) && num > 0) {
            merged[code] = num;
          }
        }
        merged.USD = 1;
        fxCache = { rates: merged, updatedAt: new Date().toISOString(), fetchedMs: Date.now(), source: 'live' };
        return { rates: fxCache.rates, updatedAt: fxCache.updatedAt, source: 'live' };
      }
    }
  } catch {
    // Use fallback table when offline
  }
  const now = new Date().toISOString();
  if (!fxCache) {
    fxCache = { rates: { ...FALLBACK_RATES_PER_USD }, updatedAt: now, fetchedMs: Date.now() - FX_TTL_MS + 5 * 60 * 1000, source: 'fallback' };
  }
  return { rates: fxCache.rates, updatedAt: fxCache.updatedAt, source: fxCache.source };
}

export function getAllWorldCurrencies(rates: Record<string, number>): CurrencyMeta[] {
  const priority = ['USD', 'UGX', 'GBP', 'EUR', 'KES', 'TZS', 'RWF', 'NGN', 'GHS', 'ZAR', 'CAD', 'AUD'];
  const allCodes = Object.keys(rates).filter(c => /^[A-Z]{3}$/.test(c));
  const sorted = [
    ...priority.filter(c => allCodes.includes(c)),
    ...allCodes.filter(c => !priority.includes(c)).sort(),
  ];
  return sorted.map(code => buildCurrencyMeta(code, rates));
}

export const SUPPORTED_CURRENCIES: CurrencyMeta[] = getAllWorldCurrencies(FALLBACK_RATES_PER_USD);

export function convertToUsd(amount: number, currency: string, rates: Record<string, number>): number {
  const code = (currency || 'USD').toUpperCase();
  if (code === 'USD') return Math.max(1, Math.round(amount * 100) / 100);
  const perUsd = rates[code] || FALLBACK_RATES_PER_USD[code] || 1;
  const usd = amount / perUsd;
  return Math.max(1, Math.round(usd * 100) / 100);
}

export function getPaymentProviderName(): 'whop' | 'sandbox' {
  if (process.env.WHOP_API_KEY) return 'whop';
  return 'sandbox';
}

export function getReturnUrl(baseUrl: string, reference: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/#/give?status=thank-you&ref=${encodeURIComponent(reference)}`;
}

export function appendCheckoutParams(rawUrl: string, params: Record<string, string>): string {
  try {
    const u = new URL(rawUrl);
    for (const [k, v] of Object.entries(params)) {
      if (v) u.searchParams.set(k, v);
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

export async function createWhopPaymentIntent(
  donation: Pick<
    DonationRecord,
    'reference' | 'amount' | 'currency' | 'method' | 'fund' | 'donorEmail' | 'donorName'
  >,
  tier: GivingTier | null,
  config: ChurchConfig,
  baseUrl: string,
  amountUsdOverride?: number
): Promise<PaymentIntentResult> {
  const provider = getPaymentProviderName();
  const providerRef = `WHOP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const returnUrl = getReturnUrl(baseUrl, donation.reference);
  const amountUsd = Math.max(
    1,
    Math.round((amountUsdOverride && amountUsdOverride > 0 ? amountUsdOverride : donation.amount) * 100) / 100
  );
  const companyId = (process.env.WHOP_COMPANY_ID || config.whopCompanyId || '').trim();
  const apiKey = (process.env.WHOP_API_KEY || '').trim();

  const metadata = {
    reference: donation.reference,
    fund: donation.fund,
    donor_name: donation.donorName,
    donor_email: donation.donorEmail,
    display_currency: donation.currency,
    display_amount: String(donation.amount),
    amount_usd: amountUsd.toFixed(2),
    ...(tier?.id ? { tier_id: tier.id } : {}),
  };

  // 1) If WHOP_API_KEY is set and a Whop plan_id is mapped to this preset tier, create checkout from it.
  if (apiKey && tier?.whopProductId) {
    try {
      const resp = await fetch('https://api.whop.com/api/v1/checkout_configurations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          plan_id: tier.whopProductId,
          redirect_url: returnUrl,
          metadata,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { id?: string; purchase_url?: string; url?: string };
        const checkoutUrl = data.purchase_url || data.url || null;
        if (checkoutUrl) {
          return {
            provider: 'whop',
            providerRef: data.id || providerRef,
            mode: 'live',
            checkoutUrl,
            status: 'pending',
            instructions: `Redirecting to Whop Checkout for $${amountUsd.toFixed(2)} USD (${donation.currency} ${donation.amount.toLocaleString()}).`,
          };
        }
      }
    } catch {
      // Fall through to inline USD checkout below
    }
  }

  // 2) Auto-match the exact created Whop product/plan by price (USD or matching currency)
  if (apiKey && companyId) {
    try {
      const plansRes = await listWhopPlans(companyId);
      const validPlans = (plansRes.plans || []).filter(p => p.amount > 0);
      if (validPlans.length) {
        const oneTimePlans = validPlans.filter(p => p.frequency === 'one-time');
        const pool = oneTimePlans.length ? oneTimePlans : validPlans;
        // First prefer an exact currency+amount match
        let matched = pool.find(
          p => p.currency === donation.currency && Math.abs(p.amount - donation.amount) < 0.01
        );
        // Otherwise pick the USD plan closest to the converted USD amount
        if (!matched) {
          const usdPool = pool.filter(p => p.currency === 'USD');
          const candidates = usdPool.length ? usdPool : pool;
          matched = candidates.slice().sort((a, b) => Math.abs(a.amount - amountUsd) - Math.abs(b.amount - amountUsd))[0];
        }
        if (matched) {
          try {
            const resp = await fetch('https://api.whop.com/api/v1/checkout_configurations', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                plan_id: matched.id,
                redirect_url: returnUrl,
                metadata,
              }),
              signal: AbortSignal.timeout(8000),
            });
            if (resp.ok) {
              const data = (await resp.json()) as { id?: string; purchase_url?: string; url?: string };
              const checkoutUrl = data.purchase_url || data.url || null;
              if (checkoutUrl) {
                return {
                  provider: 'whop',
                  providerRef: data.id || providerRef,
                  mode: 'live',
                  checkoutUrl,
                  status: 'pending',
                  instructions: `Redirecting to secure card checkout for ${donation.currency} ${donation.amount.toLocaleString()} (≈ $${matched.amount.toFixed(2)} ${matched.currency}).`,
                };
              }
            }
          } catch {
            // Fall through to matched plan direct checkout URL below
          }
          if (matched.checkoutUrl && /^https?:\/\//i.test(matched.checkoutUrl)) {
            const checkoutUrl = appendCheckoutParams(matched.checkoutUrl, {
              redirect_url: returnUrl,
              email: donation.donorEmail || '',
              metadata_reference: donation.reference,
              metadata_fund: donation.fund,
            });
            return {
              provider: 'whop',
              providerRef: matched.id || providerRef,
              mode: 'live',
              checkoutUrl,
              status: 'pending',
              instructions: `Redirecting to secure card checkout for ${donation.currency} ${donation.amount.toLocaleString()} (≈ $${matched.amount.toFixed(2)} ${matched.currency}).`,
            };
          }
        }
      }
    } catch {
      // Fall through to fallback paths
    }
  }

  // 3) Fallback to direct Whop Checkout URL if configured on a matching tier
  if (tier?.whopCheckoutUrl && /^https?:\/\//i.test(tier.whopCheckoutUrl)) {
    const checkoutUrl = appendCheckoutParams(tier.whopCheckoutUrl, {
      metadata_reference: donation.reference,
      metadata_fund: donation.fund,
      email: donation.donorEmail || '',
      redirect_url: returnUrl,
    });
    return {
      provider: 'whop',
      providerRef,
      mode: provider === 'whop' ? 'live' : 'sandbox',
      checkoutUrl,
      status: 'pending',
      instructions: `Redirecting to Whop Checkout for $${amountUsd.toFixed(2)} USD (${donation.currency} ${donation.amount.toLocaleString()}).`,
    };
  }

  if (apiKey) {
    return {
      provider: 'whop',
      providerRef,
      mode: 'live',
      checkoutUrl: null,
      status: 'pending',
      instructions: `Thank you! Your gift pledge of ${donation.currency} ${donation.amount.toLocaleString()} for ${donation.fund} has been recorded (Reference: ${donation.reference}). You can complete your gift via bank transfer, mobile money, or the church office.`,
    };
  }

  return {
    provider: 'whop-preview',
    providerRef,
    mode: 'sandbox',
    checkoutUrl: null,
    status: 'pending',
    instructions: `Thank you! Your gift of ${donation.currency} ${donation.amount.toLocaleString()} for ${donation.fund} has been recorded (Reference: ${donation.reference}). Online card checkout is currently being finalized—our church office can assist on WhatsApp, or you may give directly via bank transfer or mobile money.`,
  };
}

export async function checkWhopConnection(): Promise<{
  connected: boolean;
  status: number;
  message: string;
  sampleCount?: number;
}> {
  const key = process.env.WHOP_API_KEY || '';
  if (!key) {
    return {
      connected: false,
      status: 0,
      message: 'WHOP_API_KEY is not set in Settings > Secrets yet.',
    };
  }
  try {
    const resp = await fetch('https://api.whop.com/api/v1/payments?first=1', {
      method: 'GET',
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) {
      return {
        connected: false,
        status: resp.status,
        message: `Whop API returned HTTP ${resp.status}. Verify your WHOP_API_KEY and permissions.`,
      };
    }
    const data = (await resp.json()) as { data?: unknown[] };
    return {
      connected: true,
      status: resp.status,
      sampleCount: Array.isArray(data.data) ? data.data.length : 0,
      message: 'Whop API connected successfully.',
    };
  } catch (err: any) {
    return {
      connected: false,
      status: 0,
      message: err?.message || 'Could not reach Whop API.',
    };
  }
}

export interface WhopPlanItem {
  id: string;
  productId: string;
  title: string;
  amount: number;
  currency: string;
  frequency: 'one-time' | 'monthly';
  checkoutUrl: string;
}

let whopPlansCache: { cacheKey: string; fetchedAt: number; plans: WhopPlanItem[] } | null = null;
const WHOP_PLANS_CACHE_TTL_MS = 60 * 1000;

export async function listWhopPlans(companyIdOverride?: string): Promise<{
  ok: boolean;
  status: number;
  plans: WhopPlanItem[];
  message: string;
}> {
  const key = (process.env.WHOP_API_KEY || '').trim();
  const companyId = (companyIdOverride || process.env.WHOP_COMPANY_ID || '').trim();
  if (!key) {
    return {
      ok: false,
      status: 0,
      plans: [],
      message: 'WHOP_API_KEY is not set.',
    };
  }
  const cacheKey = `${companyId}:${key.slice(-8)}`;
  if (whopPlansCache && whopPlansCache.cacheKey === cacheKey && Date.now() - whopPlansCache.fetchedAt < WHOP_PLANS_CACHE_TTL_MS) {
    return {
      ok: true,
      status: 200,
      plans: whopPlansCache.plans,
      message: `Loaded ${whopPlansCache.plans.length} plan(s) from Whop.`,
    };
  }
  try {
    const qs = new URLSearchParams({ first: '100' });
    if (companyId) qs.set('account_id', companyId);
    const resp = await fetch(`https://api.whop.com/api/v1/plans?${qs.toString()}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        plans: [],
        message: `Whop API returned HTTP ${resp.status} when reading plans.`,
      };
    }
    const json = (await resp.json()) as { data?: Array<Record<string, any>> };
    const raw = Array.isArray(json.data) ? json.data : [];
    const plans: WhopPlanItem[] = raw.map(p => {
      const priceVal = Number(p.initial_price ?? p.renewal_price ?? 0);
      const currency = String(p.currency || 'USD').toUpperCase();
      const freq: 'one-time' | 'monthly' =
        String(p.plan_type || '').toLowerCase() === 'renewal' || Number(p.billing_period) > 0
          ? 'monthly'
          : 'one-time';
      const title =
        String(p.title || p.name || p.product?.title || p.product?.name || `Whop Plan ${p.id || ''}`).trim();
      const checkoutUrl = String(p.purchase_url || p.direct_link || p.checkout_url || '');
      return {
        id: String(p.id || ''),
        productId: String(p.product_id || p.product?.id || ''),
        title,
        amount: Number.isFinite(priceVal) ? priceVal : 0,
        currency,
        frequency: freq,
        checkoutUrl,
      };
    }).filter(p => Boolean(p.id));
    whopPlansCache = { cacheKey, fetchedAt: Date.now(), plans };
    return {
      ok: true,
      status: resp.status,
      plans,
      message: plans.length
        ? `Loaded ${plans.length} plan(s) from Whop.`
        : 'Connected to Whop, but no plans were found yet.',
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      plans: [],
      message: err?.message || 'Could not reach Whop API.',
    };
  }
}

/**
 * Verifies Whop webhook signatures (supports Standard Webhooks format:
 * webhook-id, webhook-timestamp, webhook-signature with base64 HMAC-SHA256,
 * plus plain hex HMAC-SHA256 header fallback).
 */
export function verifyWhopWebhookSignature(
  rawBody: string,
  headers: Record<string, string | string[] | undefined>
): boolean {
  const secretRaw = process.env.WHOP_WEBHOOK_SECRET || '';
  if (!secretRaw) return false;

  const svixId = String(headers['webhook-id'] || headers['svix-id'] || '');
  const svixTs = String(headers['webhook-timestamp'] || headers['svix-timestamp'] || '');
  const svixSig = String(headers['webhook-signature'] || headers['svix-signature'] || '');

  // Standard Webhooks (Whop default: ws_... / whsec_... base64 key)
  if (svixId && svixTs && svixSig) {
    // Reject timestamps older than 5 minutes to prevent replay attacks
    const tsSec = Number(svixTs);
    if (!Number.isFinite(tsSec) || Math.abs(Date.now() / 1000 - tsSec) > 300) {
      return false;
    }
    const stripped = secretRaw.replace(/^(whsec_|ws_)/, '');
    const keyBytes = secretRaw.startsWith('whsec_')
      ? Buffer.from(stripped, 'base64')
      : Buffer.from(secretRaw, 'utf8');
    const signedPayload = `${svixId}.${svixTs}.${rawBody}`;
    const expectedB64 = crypto.createHmac('sha256', keyBytes).update(signedPayload).digest('base64');
    const candidates = svixSig
      .split(' ')
      .map(part => part.replace(/^v\d+,/, '').trim())
      .filter(Boolean);
    return candidates.some(cand => {
      const a = Buffer.from(expectedB64, 'utf8');
      const b = Buffer.from(cand, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    });
  }

  // Fallback: direct hex HMAC header (x-whop-signature / x-webhook-signature)
  const directSig = String(headers['x-whop-signature'] || headers['x-webhook-signature'] || '').trim();
  if (!directSig) return false;
  const expectedHex = crypto.createHmac('sha256', secretRaw).update(rawBody).digest('hex');
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(directSig, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function queueEmailNotification(payload: {
  to: string;
  subject: string;
  text: string;
  type: 'prayer' | 'donation' | 'rsvp' | 'contact' | 'newsletter' | 'ministry' | 'story' | 'appointment';
}): { queued: boolean; provider: string } {
  const hasResend = Boolean(process.env.RESEND_API_KEY);
  const provider = hasResend ? 'resend' : 'console-preview';
  if (!hasResend) {
    return { queued: true, provider };
  }
  return { queued: true, provider };
}

export function getNextSundayIso(): { iso: string; label: string } {
  const now = new Date();
  const next = new Date(now);
  const day = now.getDay();
  const daysUntilSunday = day === 0 && now.getHours() < 11 ? 0 : (7 - day) % 7 || 7;
  next.setDate(now.getDate() + daysUntilSunday);
  next.setHours(9, 0, 0, 0);
  return {
    iso: next.toISOString(),
    label: next.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + ' at 9:00 AM',
  };
}

export function getIntegrationStatuses(config: ChurchConfig): IntegrationStatus[] {
  const hasWhopKey = Boolean(process.env.WHOP_API_KEY);
  const hasWhopSecret = Boolean(process.env.WHOP_WEBHOOK_SECRET);
  const tiersWithLinks = (config.givingTiers || []).filter(t => t.whopCheckoutUrl || t.whopProductId).length;
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const hasYoutube = Boolean(config.youtubeChannelId || process.env.YOUTUBE_CHANNEL_ID);
  const hasEmail = Boolean(process.env.RESEND_API_KEY);
  const hasAdminEnv = Boolean(process.env.ADMIN_PASSCODE);

  return [
    {
      id: 'payments',
      name: 'Whop Giving & Card Checkout',
      configured: hasWhopKey || tiersWithLinks > 0,
      mode: hasWhopKey && hasWhopSecret ? 'live' : tiersWithLinks > 0 ? 'ready' : 'sandbox',
      provider: hasWhopKey
        ? hasWhopSecret
          ? 'Whop Live + Webhook'
          : 'Whop API (Add Webhook Secret)'
        : tiersWithLinks > 0
          ? `${tiersWithLinks} Whop Links Attached`
          : 'Whop Preview Mode',
      envVars: ['WHOP_API_KEY', 'WHOP_WEBHOOK_SECRET', 'WHOP_COMPANY_ID'],
      description: 'Processes card giving via Whop preset product checkout links and confirms receipts automatically via /api/webhooks/whop.',
    },
    {
      id: 'gemini',
      name: 'AI Church Assistant',
      configured: hasGemini,
      mode: hasGemini ? 'live' : 'ready',
      provider: hasGemini ? 'Gemini API' : 'Local Site Search Fallback',
      envVars: ['GEMINI_API_KEY'],
      description: 'Answers visitor questions using live church data from this store.',
    },
    {
      id: 'youtube',
      name: 'Livestream & Video Library',
      configured: hasYoutube,
      mode: hasYoutube ? 'live' : 'ready',
      provider: hasYoutube ? 'YouTube Live Embed' : 'Placeholder Player Ready',
      envVars: ['YOUTUBE_CHANNEL_ID', 'YOUTUBE_API_KEY'],
      description: 'Embeds live Sunday broadcasts and sermon replays automatically once channel ID is set.',
    },
    {
      id: 'email',
      name: 'Email Notifications & Receipts',
      configured: hasEmail,
      mode: hasEmail ? 'live' : 'ready',
      provider: hasEmail ? 'Resend' : 'Preview Queue',
      envVars: ['RESEND_API_KEY', 'NOTIFICATION_FROM_EMAIL'],
      description: 'Sends donation receipts, RSVP confirmations, appointment updates, prayer alerts, and contact messages.',
    },
    {
      id: 'admin',
      name: 'Office Admin Passcode',
      configured: hasAdminEnv,
      mode: hasAdminEnv ? 'live' : 'ready',
      provider: hasAdminEnv ? 'Environment Secret' : 'First-Run Setup Claim',
      envVars: ['ADMIN_PASSCODE'],
      description: 'Protects giving records, Whop tiers, songs, sermons, events, private prayer requests, appointments, and site settings.',
    },
  ];
}
