import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  DATA_DIR,
  buildChurchKnowledge,
  generateAppointmentRef,
  generateDonationRef,
  loadStore,
  saveStore,
  type Appointment,
  type ChurchEvent,
  type ContactMessage,
  type DonationRecord,
  type EventRsvp,
  type GivingTier,
  type Leader,
  type Member,
  type Ministry,
  type MinistrySignup,
  type NewsletterSubscriber,
  type PrayerRequest,
  type Sermon,
  type Story,
  type VideoItem,
  type WhatsAppGroup,
  type WorshipSong,
} from './server/store.ts';
import {
  buildCurrencyMeta,
  convertToUsd,
  createWhopPaymentIntent,
  getAllWorldCurrencies,
  getNextSundayIso,
  getUsdFxRates,
  queueEmailNotification,
  resolveCurrencyForCountry,
  verifyWhopWebhookSignature,
} from './server/providers.ts';

dotenv.config();

const CURRENT_DIR =
  typeof __dirname !== 'undefined'
    ? __dirname
    : import.meta.url
      ? path.dirname(fileURLToPath(import.meta.url))
      : process.cwd();

export const app = express();
const PORT = Number(process.env.PORT) || 3000;

const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Larger limit strictly scoped to admin media upload endpoint (supports photos, audio, and live videos)
app.use('/api/admin/upload', express.json({ limit: '40mb' }));

// Capture raw body for payment webhook signature verification
app.use(
  express.json({
    limit: '1mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  })
);

// Safely serve admin-uploaded thumbnails and audio files
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  },
  express.static(UPLOADS_DIR, { dotfiles: 'ignore', fallthrough: false })
);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// --- Helpers & Security ---
const sessions = new Map<string, { expiresAt: number }>();
const revokedTokens = new Set<string>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

function sessionSigningSecret(): string {
  return (
    (process.env.SESSION_SECRET || '').trim() ||
    (process.env.ADMIN_PASSCODE || '').trim() ||
    (process.env.WHOP_API_KEY || '').trim() ||
    'ministry-church-session-key'
  );
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanEmail(val: unknown): string {
  const s = cleanText(val, 160).toLowerCase();
  if (!s) return '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
}

function cleanHttpUrl(val: unknown): string {
  const s = cleanText(val, 500);
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return '';
  } catch {
    return '';
  }
}

function cleanMediaUrl(val: unknown): string {
  const s = cleanText(val, 500);
  if (!s) return '';
  if (!s.includes('..') && /^\/(?:uploads|assets)\/[a-zA-Z0-9._\/-]+$/.test(s)) return s;
  return cleanHttpUrl(s);
}

function extractYouTubeVideoId(url: string): string {
  if (!url) return '';
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex(p => p === 'embed' || p === 'live' || p === 'shorts' || p === 'v');
      if (markerIdx >= 0 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    // Fall back to direct ID check
    if (/^[a-zA-Z0-9_-]{11}$/.test(url.trim())) return url.trim();
  }
  return '';
}

function toYouTubeEmbedUrl(url: string): string {
  const id = extractYouTubeVideoId(url);
  return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0` : '';
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { salt: useSalt, hash: derived };
}

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function safeEqualText(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function issueSessionToken(): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(16).toString('base64url');
  const payload = `${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', sessionSigningSecret()).update(payload).digest('base64url');
  const token = `${payload}.${sig}`;
  sessions.set(token, { expiresAt: exp });
  return token;
}

function pruneSessions(): void {
  const now = Date.now();
  for (const [k, v] of sessions.entries()) {
    if (v.expiresAt <= now) sessions.delete(k);
  }
}

function verifyStatelessSessionToken(token: string): boolean {
  if (revokedTokens.has(token)) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Date.now() || !nonce || !sig) return false;
  const payload = `${expStr}.${nonce}`;
  const expected = crypto.createHmac('sha256', sessionSigningSecret()).update(payload).digest('base64url');
  return safeEqualText(sig, expected);
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction): void {
  pruneSessions();
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  const token = header.slice(7).trim();
  if (revokedTokens.has(token)) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  const session = sessions.get(token);
  if (session && session.expiresAt > Date.now()) {
    next();
    return;
  }
  if (verifyStatelessSessionToken(token)) {
    const exp = Number(token.split('.')[0]);
    sessions.set(token, { expiresAt: exp });
    next();
    return;
  }
  sessions.delete(token);
  res.status(401).json({ error: 'Session expired. Please sign in again.' });
}

function publicLiveStatus(config: {
  youtubeChannelId?: string;
  featuredVideoUrl?: string;
  featuredTiktokUrl?: string;
  liveScheduled?: boolean;
  liveStreamUrl?: string;
  liveTitle?: string;
  livePlatform?: string;
  liveTimeLabel?: string;
}) {
  const effectiveId = config.youtubeChannelId || process.env.YOUTUBE_CHANNEL_ID || '';
  const featuredEmbedUrl = toYouTubeEmbedUrl(config.featuredVideoUrl || '');
  const liveVideoEmbedUrl = toYouTubeEmbedUrl(config.liveStreamUrl || '');
  const next = getNextSundayIso();
  const hasChannel = Boolean(effectiveId);
  return {
    configured: hasChannel || Boolean(featuredEmbedUrl) || Boolean(config.liveStreamUrl),
    isLiveReady: hasChannel || Boolean(config.liveScheduled && config.liveStreamUrl),
    channelId: effectiveId,
    liveEmbedUrl:
      (config.liveScheduled && liveVideoEmbedUrl) ||
      (hasChannel ? `https://www.youtube.com/embed/live_stream?channel=${encodeURIComponent(effectiveId)}` : ''),
    videosEmbedUrl:
      featuredEmbedUrl ||
      (hasChannel ? `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(effectiveId.replace(/^UC/, 'UU'))}` : ''),
    featuredVideoUrl: config.featuredVideoUrl || '',
    featuredEmbedUrl,
    featuredTiktokUrl: config.featuredTiktokUrl || '',
    liveScheduled: Boolean(config.liveScheduled && config.liveStreamUrl),
    liveStreamUrl: config.liveStreamUrl || '',
    liveTitle: config.liveTitle || 'Sunday Morning Worship',
    livePlatform: config.livePlatform || 'YouTube',
    liveTimeLabel: config.liveTimeLabel || next.label,
    nextServiceIso: next.iso,
    nextServiceLabel: config.liveTimeLabel || next.label,
  };
}

// --- Public Read Endpoints ---
const onlyPublished = <T extends { status?: string }>(items: T[]): T[] =>
  (items || []).filter(item => item.status !== 'draft');

app.get('/api/bootstrap', (_req, res) => {
  const store = loadStore();
  res.json({
    config: store.config,
    leaders: onlyPublished(store.leaders),
    members: onlyPublished(store.members),
    stories: store.stories.filter(s => s.status === 'approved'),
    sermons: onlyPublished(store.sermons),
    songs: onlyPublished(store.songs || []),
    videos: onlyPublished(store.videos),
    events: onlyPublished(store.events),
    ministries: onlyPublished(store.ministries),
    liveStatus: publicLiveStatus(store.config),
  });
});

app.get('/api/events', (_req, res) => {
  const store = loadStore();
  res.json({ events: onlyPublished(store.events) });
});

app.get('/api/sermons', (_req, res) => {
  const store = loadStore();
  res.json({ sermons: onlyPublished(store.sermons) });
});

app.get('/api/songs', (_req, res) => {
  const store = loadStore();
  res.json({ songs: onlyPublished(store.songs || []) });
});

// Online worship song sourcing via free iTunes Search API (no API key needed)
app.get('/api/songs/search', async (req, res) => {
  try {
    const rawQ = cleanText(req.query.q, 80);
    const term = rawQ || 'gospel worship';
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=12`;
    const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(7000) });
    if (!r.ok) {
      res.status(502).json({ error: 'Online song catalog is temporarily unavailable.' });
      return;
    }
    const json = (await r.json()) as { results?: Array<Record<string, any>> };
    const results = (json.results || []).map(item => {
      const ms = Number(item.trackTimeMillis) || 0;
      const mins = Math.floor(ms / 60000);
      const secs = Math.floor((ms % 60000) / 1000);
      const art = typeof item.artworkUrl100 === 'string'
        ? item.artworkUrl100.replace('100x100bb', '600x600bb')
        : '';
      return {
        externalId: String(item.trackId || ''),
        title: cleanText(item.trackName, 120) || 'Worship Song',
        artist: cleanText(item.artistName, 100) || 'Worship Artist',
        album: cleanText(item.collectionName, 100) || '',
        duration: ms ? `${mins}:${String(secs).padStart(2, '0')}` : '4:00',
        thumbnailUrl: cleanHttpUrl(art),
        audioUrl: cleanHttpUrl(item.previewUrl),
        videoUrl: '',
        lyricsUrl: cleanHttpUrl(item.trackViewUrl),
        notes: 'Sourced from online worship catalog (30s preview).',
      };
    });
    res.json({ results, query: term });
  } catch (err: any) {
    res.status(502).json({ error: 'Could not search online worship library right now.' });
  }
});

app.get('/api/videos', (_req, res) => {
  const store = loadStore();
  res.json({ videos: onlyPublished(store.videos) });
});

app.get('/api/live/status', (_req, res) => {
  const store = loadStore();
  res.json(publicLiveStatus(store.config));
});

app.get('/api/prayers/wall', (_req, res) => {
  const store = loadStore();
  const wall = store.prayers
    .filter(p => !p.isPrivate)
    .slice(0, 40)
    .map(p => ({
      id: p.id,
      name: p.name || 'Anonymous',
      category: p.category,
      request: p.request,
      amenCount: p.amenCount,
      status: p.status,
      createdAt: p.createdAt,
    }));
  res.json({ prayers: wall });
});

// --- Public Write Endpoints ---
app.post('/api/prayers', (req, res) => {
  const store = loadStore();
  const name = cleanText(req.body?.name, 80);
  const contact = cleanText(req.body?.contact, 120);
  const category = cleanText(req.body?.category, 40) || 'General';
  const request = cleanText(req.body?.request, 1200);
  const isPrivate = Boolean(req.body?.private ?? req.body?.isPrivate);

  if (request.length < 5) {
    res.status(400).json({ error: 'Please write a short prayer request (at least 5 characters).' });
    return;
  }

  const item: PrayerRequest = {
    id: crypto.randomUUID(),
    name: name || 'Anonymous',
    contact,
    category,
    request,
    isPrivate,
    amenCount: 0,
    status: 'open',
    createdAt: new Date().toISOString(),
  };

  store.prayers.unshift(item);
  saveStore(store);

  queueEmailNotification({
    to: store.config.email,
    subject: `New ${isPrivate ? 'private ' : ''}prayer request (${category})`,
    text: `${item.name}: ${item.request}`,
    type: 'prayer',
  });

  const prayerWhatsapp = (store.config.prayerWhatsapp || store.config.phonePrimary || '').replace(/[^\d]/g, '');
  res.status(201).json({
    prayer: {
      id: item.id,
      name: item.name,
      category: item.category,
      request: item.request,
      isPrivate: item.isPrivate,
      amenCount: item.amenCount,
      status: item.status,
      createdAt: item.createdAt,
    },
    prayerWhatsapp,
    message: isPrivate
      ? 'Thank you. Your private prayer request has been sent to the church office and is ready for WhatsApp.'
      : 'Thank you. Your prayer request has been received and is ready to share on WhatsApp.',
  });
});

app.post('/api/prayers/:id/amen', (req, res) => {
  const store = loadStore();
  const item = store.prayers.find(p => p.id === req.params.id && !p.isPrivate);
  if (!item) {
    res.status(404).json({ error: 'Prayer request not found.' });
    return;
  }
  item.amenCount = (item.amenCount || 0) + 1;
  saveStore(store);
  res.json({ id: item.id, amenCount: item.amenCount });
});

app.post('/api/events/:id/rsvp', (req, res) => {
  const store = loadStore();
  const event = store.events.find(e => e.id === req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }

  const name = cleanText(req.body?.name, 100);
  const email = cleanEmail(req.body?.email);
  const phone = cleanText(req.body?.phone, 40);
  const guestsRaw = Number(req.body?.guests);
  const guests = Number.isFinite(guestsRaw) ? Math.max(1, Math.min(20, Math.floor(guestsRaw))) : 1;
  const note = cleanText(req.body?.note, 400);

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (!email && !phone) {
    res.status(400).json({ error: 'Please provide an email address or phone number.' });
    return;
  }

  const rsvp: EventRsvp = {
    id: crypto.randomUUID(),
    eventId: event.id,
    eventTitle: event.title,
    name,
    email,
    phone,
    guests,
    note,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };

  store.rsvps.unshift(rsvp);
  event.rsvpCount += guests;
  saveStore(store);

  queueEmailNotification({
    to: email || store.config.email,
    subject: `Registration confirmed: ${event.title}`,
    text: `Hi ${name}, your registration for ${guests} seat(s) at ${event.title} (${event.dateLabel}) is confirmed.`,
    type: 'rsvp',
  });

  res.status(201).json({ rsvp, rsvpCount: event.rsvpCount });
});

app.post('/api/sermons/:id/play', (req, res) => {
  const store = loadStore();
  const sermon = store.sermons.find(s => s.id === req.params.id);
  if (!sermon) {
    res.status(404).json({ error: 'Sermon not found.' });
    return;
  }
  sermon.plays = (sermon.plays || 0) + 1;
  saveStore(store);
  res.json({ id: sermon.id, plays: sermon.plays });
});

app.post('/api/ministries/:id/join', (req, res) => {
  const store = loadStore();
  const ministry = store.ministries.find(m => m.id === req.params.id || m.slug === req.params.id);
  if (!ministry) {
    res.status(404).json({ error: 'Ministry not found.' });
    return;
  }
  const name = cleanText(req.body?.name, 100);
  const email = cleanEmail(req.body?.email);
  const phone = cleanText(req.body?.phone, 40);
  const note = cleanText(req.body?.note, 400);

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your name.' });
    return;
  }
  if (!email && !phone) {
    res.status(400).json({ error: 'Please enter a phone number or email address.' });
    return;
  }

  const signup: MinistrySignup = {
    id: crypto.randomUUID(),
    ministryId: ministry.id,
    ministryTitle: ministry.title,
    name,
    email,
    phone,
    note,
    createdAt: new Date().toISOString(),
  };

  store.ministrySignups.unshift(signup);
  saveStore(store);

  queueEmailNotification({
    to: store.config.email,
    subject: `New ministry interest: ${ministry.title}`,
    text: `${name} (${phone || email}) wants to join ${ministry.title}. ${note}`,
    type: 'ministry',
  });

  res.status(201).json({
    signup,
    message: `Thank you, ${name}. The ${ministry.title} ministry team will reach out soon.`,
  });
});

app.post('/api/stories', (req, res) => {
  const store = loadStore();
  const name = cleanText(req.body?.name, 100);
  const detail = cleanText(req.body?.detail, 80) || 'Church member';
  const quote = cleanText(req.body?.quote, 180);
  const storyText = cleanText(req.body?.body, 2500);

  if (name.length < 2 || quote.length < 5 || storyText.length < 20) {
    res.status(400).json({ error: 'Please provide your name, a short headline quote, and your testimony.' });
    return;
  }

  const story: Story = {
    id: crypto.randomUUID(),
    name,
    detail,
    quote,
    body: storyText.split(/\n+/).map(s => s.trim()).filter(Boolean),
    photoUrl: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80',
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  store.stories.unshift(story);
  saveStore(store);

  queueEmailNotification({
    to: store.config.email,
    subject: `New testimony submitted by ${name}`,
    text: `${quote}\n\n${storyText}`,
    type: 'story',
  });

  res.status(201).json({
    message: 'Thank you for sharing your story. It has been sent to the church office for review before publishing.',
  });
});

// --- Donations & Whop Checkout ---
function getPublicBaseUrl(req: express.Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) return envUrl.replace(/\/+$/, '');
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

app.get('/api/fx', async (req, res) => {
  const fx = await getUsdFxRates();
  const countryHeader = String(
    req.headers['cf-ipcountry'] ||
    req.headers['x-appengine-country'] ||
    req.headers['x-vercel-ip-country'] ||
    ''
  ).trim().toUpperCase();
  const langHeader = String(req.headers['accept-language'] || '');
  const langRegionMatch = langHeader.match(/-[A-Z]{2}\b/i);
  const langCountry = langRegionMatch ? langRegionMatch[0].slice(1).toUpperCase() : '';
  const detectedCurrency =
    resolveCurrencyForCountry(countryHeader) ||
    resolveCurrencyForCountry(langCountry) ||
    'USD';
  res.json({
    base: 'USD',
    detectedCurrency,
    rates: fx.rates,
    currencies: getAllWorldCurrencies(fx.rates),
    updatedAt: fx.updatedAt,
    source: fx.source,
  });
});

app.post('/api/donations/intent', async (req, res) => {
  const store = loadStore();
  const tierId = cleanText(req.body?.tierId, 60);
  const reqCurrency = cleanText(req.body?.currency, 10).toUpperCase();
  const reqAmount = Number(req.body?.amount);
  const activeTiers = (store.config.givingTiers || []).filter(t => t.active);
  const selectedTier = tierId ? (activeTiers.find(t => t.id === tierId) || null) : null;

  const fx = await getUsdFxRates();
  const currencyMeta = reqCurrency && fx.rates[reqCurrency]
    ? buildCurrencyMeta(reqCurrency, fx.rates)
    : null;

  let amount = 0;
  let currency = 'USD';
  let frequency: DonationRecord['frequency'] = 'one-time';
  let tierLabel = '';

  if (currencyMeta && Number.isFinite(reqAmount) && reqAmount > 0) {
    // Allow preset amounts for the selected currency (or matching active tier)
    const isAllowedPreset =
      currencyMeta.presets.some(p => Math.abs(p - reqAmount) < 0.01) ||
      Boolean(selectedTier && Math.abs(selectedTier.amount - reqAmount) < 0.01);
    if (!isAllowedPreset) {
      res.status(400).json({ error: 'Please select one of the preset giving amounts.' });
      return;
    }
    amount = reqAmount;
    currency = currencyMeta.code;
    tierLabel = currencyMeta.decimals === 0
      ? `${currencyMeta.code} ${Math.round(amount).toLocaleString()}`
      : `${currencyMeta.symbol}${amount.toFixed(currencyMeta.decimals)}`;
    if (selectedTier) frequency = selectedTier.frequency || 'one-time';
  } else if (selectedTier) {
    amount = selectedTier.amount;
    currency = (selectedTier.currency || store.config.currency || 'USD').toUpperCase();
    frequency = selectedTier.frequency || 'one-time';
    tierLabel = selectedTier.label || `${currency} ${amount.toLocaleString()}`;
  } else {
    res.status(400).json({ error: 'Please choose a currency and preset giving amount.' });
    return;
  }

  const amountUsd = convertToUsd(amount, currency, fx.rates);

  const fund = cleanText(req.body?.fund, 80) || store.config.givingFunds[0]?.name || 'General Tithe & Offering';
  const donorName = cleanText(req.body?.donorName, 100) || 'Generous Giver';
  const donorEmail = cleanEmail(req.body?.donorEmail);
  const method: DonationRecord['method'] = 'Card';

  const reference = generateDonationRef();
  const intent = await createWhopPaymentIntent(
    {
      reference,
      amount,
      currency,
      method,
      fund,
      donorName,
      donorEmail,
    },
    selectedTier,
    store.config,
    getPublicBaseUrl(req),
    amountUsd
  );

  const donation: DonationRecord = {
    id: crypto.randomUUID(),
    reference,
    amount,
    currency,
    fund,
    frequency,
    method,
    donorName,
    donorEmail,
    donorPhone: '',
    provider: intent.provider,
    providerRef: intent.providerRef,
    mode: intent.mode,
    status: intent.status,
    createdAt: new Date().toISOString(),
  };

  store.donations.unshift(donation);
  saveStore(store);

  res.status(201).json({
    donation: {
      reference: donation.reference,
      amount: donation.amount,
      currency: donation.currency,
      amountUsd,
      fund: donation.fund,
      frequency: donation.frequency,
      method: donation.method,
      donorName: donation.donorName,
      provider: donation.provider,
      providerRef: donation.providerRef,
      mode: donation.mode,
      status: donation.status,
      createdAt: donation.createdAt,
    },
    tierLabel,
    amountUsd,
    fxSource: fx.source,
    checkoutUrl: intent.checkoutUrl,
    instructions: intent.instructions,
  });
});

app.post('/api/donations/:ref/confirm', (req, res) => {
  const store = loadStore();
  const ref = cleanText(req.params.ref, 40);
  const donation = store.donations.find(d => d.reference === ref);
  if (!donation) {
    res.status(404).json({ error: 'Donation reference not found.' });
    return;
  }

  // Only allow self-confirmation in sandbox mode; live mode must confirm via signed webhook
  if (donation.mode === 'live' && donation.status !== 'completed') {
    res.status(409).json({
      error: 'Awaiting payment gateway confirmation webhook.',
      status: donation.status,
    });
    return;
  }

  if (donation.status !== 'completed') {
    donation.status = 'completed';
    donation.confirmedAt = new Date().toISOString();
    saveStore(store);

    queueEmailNotification({
      to: donation.donorEmail || store.config.email,
      subject: `Ministry Church Receipt ${donation.reference}`,
      text: `Thank you ${donation.donorName} for your ${donation.frequency} gift of ${donation.currency} ${donation.amount.toLocaleString()} toward ${donation.fund}.`,
      type: 'donation',
    });
  }

  res.json({
    receipt: {
      reference: donation.reference,
      amount: donation.amount,
      currency: donation.currency,
      fund: donation.fund,
      frequency: donation.frequency,
      method: donation.method,
      donorName: donation.donorName,
      mode: donation.mode,
      status: donation.status,
      confirmedAt: donation.confirmedAt,
    },
  });
});

app.get('/api/donations/:ref/receipt', (req, res) => {
  const store = loadStore();
  const donation = store.donations.find(d => d.reference === req.params.ref);
  if (!donation) {
    res.status(404).json({ error: 'Receipt not found.' });
    return;
  }
  res.json({
    receipt: {
      reference: donation.reference,
      amount: donation.amount,
      currency: donation.currency,
      fund: donation.fund,
      frequency: donation.frequency,
      method: donation.method,
      donorName: donation.donorName,
      mode: donation.mode,
      status: donation.status,
      createdAt: donation.createdAt,
      confirmedAt: donation.confirmedAt,
    },
  });
});

// Whop payment webhook endpoint (Standard Webhooks signature verification)
app.post('/api/webhooks/whop', (req: any, res) => {
  const rawBody = typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(req.body || {});
  if (!process.env.WHOP_WEBHOOK_SECRET) {
    res.status(503).json({ error: 'WHOP_WEBHOOK_SECRET is not configured yet.' });
    return;
  }
  if (!verifyWhopWebhookSignature(rawBody, req.headers)) {
    res.status(401).json({ error: 'Invalid Whop webhook signature.' });
    return;
  }

  const evt = req.body || {};
  const action = cleanText(evt.type || evt.action || '', 60).toLowerCase();
  const data = evt.data || evt;
  const metadata = data?.metadata || {};
  const reference = cleanText(
    metadata.reference || data?.reference || evt.reference || '',
    60
  );
  const whopId = cleanText(data?.id || '', 80);

  const store = loadStore();
  let donation = reference ? store.donations.find(d => d.reference === reference) : undefined;
  if (!donation && whopId) {
    donation = store.donations.find(d => d.providerRef === whopId);
  }
  if (!donation) {
    // Acknowledge unrecognized events cleanly so Whop stops retrying non-donation events
    res.status(200).json({ ok: true, ignored: true, action });
    return;
  }

  if (
    action === 'payment.succeeded' ||
    action === 'membership.activated' ||
    action === 'membership.went_valid' ||
    action === 'invoice.paid'
  ) {
    donation.status = 'completed';
    donation.confirmedAt = new Date().toISOString();
    if (whopId) donation.providerRef = whopId;
    queueEmailNotification({
      to: donation.donorEmail || store.config.email,
      subject: `Ministry Church Receipt ${donation.reference}`,
      text: `Thank you ${donation.donorName} for your gift of ${donation.currency} ${donation.amount.toLocaleString()} toward ${donation.fund}.`,
      type: 'donation',
    });
  } else if (
    action === 'payment.failed' ||
    action === 'refund.created' ||
    action === 'membership.deactivated'
  ) {
    donation.status = 'failed';
  }

  saveStore(store);
  res.json({ ok: true, action, reference: donation.reference, status: donation.status });
});

// --- Appointments ---
const ALLOWED_MEETING_TYPES: Array<Appointment['meetingType']> = ['In-person', 'Phone call', 'WhatsApp / Video'];

function makeServerWaLink(phone: string, fallbackUrl: string, text: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  const base = digits ? `https://wa.me/${digits}` : (fallbackUrl || 'https://wa.me/256700000001');
  return `${base}?text=${encodeURIComponent(text)}`;
}

function findLeaderByHint(store: ReturnType<typeof loadStore>, hint: string): { name: string; phone: string } {
  const cleaned = cleanText(hint, 100);
  if (!cleaned) {
    const first = store.leaders[0];
    return first
      ? { name: first.name, phone: first.phone || store.config.phonePrimary }
      : { name: 'Church Office', phone: store.config.phoneOffice || store.config.phonePrimary };
  }
  const low = cleaned.toLowerCase();
  if (low.includes('office') || low.includes('admin')) {
    return { name: 'Church Office', phone: store.config.phoneOffice || store.config.phonePrimary };
  }
  const match =
    store.leaders.find(l => l.name.toLowerCase() === low) ||
    store.leaders.find(l => l.name.toLowerCase().includes(low) || low.includes(l.name.toLowerCase())) ||
    store.leaders.find(l => {
      const words = l.name.toLowerCase().split(/\s+/).filter(w => w.length >= 3 && !w.startsWith('rev') && !w.startsWith('pastor') && !w.startsWith('fr'));
      return words.some(w => low.includes(w));
    });
  if (match) return { name: match.name, phone: match.phone || store.config.phonePrimary };
  const first = store.leaders[0];
  return first
    ? { name: first.name, phone: first.phone || store.config.phonePrimary }
    : { name: 'Church Office', phone: store.config.phoneOffice || store.config.phonePrimary };
}

function createAppointmentRecord(
  store: ReturnType<typeof loadStore>,
  input: Record<string, unknown>
): { ok: true; appointment: Appointment; leaderPhone: string; whatsappUrl: string } | { ok: false; error: string } {
  const name = cleanText(input?.name, 100);
  const email = cleanEmail(input?.email);
  const phone = cleanText(input?.phone, 40);
  const rawLeader = cleanText(input?.leader, 100);
  const resolvedLeader = rawLeader
    ? findLeaderByHint(store, rawLeader)
    : (store.leaders[0]
        ? { name: store.leaders[0].name, phone: store.leaders[0].phone || store.config.phonePrimary }
        : { name: 'Church Office', phone: store.config.phoneOffice || store.config.phonePrimary });
  const leader = resolvedLeader.name;
  const leaderPhone = resolvedLeader.phone;
  const topic = cleanText(input?.topic, 100) || 'Pastoral counsel';
  const preferredDate = cleanText(input?.preferredDate, 32);
  const preferredTime = cleanText(input?.preferredTime, 32);
  const meetingTypeRaw = cleanText(input?.meetingType, 30);
  const meetingType: Appointment['meetingType'] = ALLOWED_MEETING_TYPES.includes(meetingTypeRaw as Appointment['meetingType'])
    ? (meetingTypeRaw as Appointment['meetingType'])
    : 'In-person';
  const note = cleanText(input?.note, 600);

  if (name.length < 2) return { ok: false, error: 'Please enter your full name.' };
  if (!phone && !email) return { ok: false, error: 'Please provide a phone/WhatsApp number or email address.' };
  if (!preferredDate || !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
    return { ok: false, error: 'Please choose a preferred date.' };
  }
  if (!preferredTime) return { ok: false, error: 'Please choose a preferred time slot.' };

  const appointment: Appointment = {
    id: crypto.randomUUID(),
    reference: generateAppointmentRef(),
    name,
    email,
    phone,
    leader,
    topic,
    preferredDate,
    preferredTime,
    meetingType,
    note,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  store.appointments.unshift(appointment);
  saveStore(store);

  queueEmailNotification({
    to: email || store.config.email,
    subject: `Appointment request ${appointment.reference}: ${topic}`,
    text: `${name} requested a ${meetingType} appointment with ${leader} on ${preferredDate} at ${preferredTime}. Contact: ${phone || email}.`,
    type: 'appointment',
  });

  const waText = `Hello ${leader}, I just booked an appointment (${appointment.reference}) for ${topic} on ${preferredDate} at ${preferredTime} (${meetingType}). My name is ${name}.`;
  const whatsappUrl = makeServerWaLink(leaderPhone, store.config.whatsappPrimary, waText);

  return { ok: true, appointment, leaderPhone, whatsappUrl };
}

app.post('/api/appointments', (req, res) => {
  const store = loadStore();
  const result = createAppointmentRecord(store, req.body || {});
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({
    appointment: result.appointment,
    whatsappUrl: result.whatsappUrl,
    message: `Thank you, ${result.appointment.name}. Your appointment request (${result.appointment.reference}) has been received. The church office will confirm your time shortly.`,
  });
});

// --- Contact & Newsletter ---
app.post('/api/contact', (req, res) => {
  const store = loadStore();
  const name = cleanText(req.body?.name, 100);
  const email = cleanEmail(req.body?.email);
  const phone = cleanText(req.body?.phone, 40);
  const subject = cleanText(req.body?.subject, 100) || 'General inquiry';
  const message = cleanText(req.body?.message, 1500);

  if (name.length < 2 || message.length < 5) {
    res.status(400).json({ error: 'Please enter your name and message.' });
    return;
  }
  if (!email && !phone) {
    res.status(400).json({ error: 'Please enter an email address or phone number so we can reply.' });
    return;
  }

  const item: ContactMessage = {
    id: crypto.randomUUID(),
    name,
    email,
    phone,
    subject,
    message,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  store.contacts.unshift(item);
  saveStore(store);

  queueEmailNotification({
    to: store.config.email,
    subject: `Contact message: ${subject}`,
    text: `${name} (${email || phone}): ${message}`,
    type: 'contact',
  });

  res.status(201).json({ message: 'Thank you for reaching out. The church office will get back to you shortly.' });
});

app.post('/api/newsletter', (req, res) => {
  const store = loadStore();
  const email = cleanEmail(req.body?.email);
  const name = cleanText(req.body?.name, 80);

  if (!email) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const exists = store.newsletter.some(s => s.email === email);
  if (!exists) {
    const sub: NewsletterSubscriber = {
      id: crypto.randomUUID(),
      name,
      email,
      createdAt: new Date().toISOString(),
    };
    store.newsletter.unshift(sub);
    saveStore(store);
  }

  res.status(201).json({ message: exists ? 'You are already subscribed to church updates.' : 'Thank you! You are subscribed to weekly updates.' });
});

// --- AI Assistant (live knowledge + in-chat appointment booking actions) ---
const BOOKING_TOPICS_LIST = [
  'Pastoral counsel',
  'Prayer & healing',
  'Marriage / pre-marital',
  'Child dedication / baptism',
  'New member welcome',
  'General office visit',
];
const BOOKING_TIMES_LIST = ['9:00 AM', '10:30 AM', '12:00 PM', '2:00 PM', '3:30 PM', '5:00 PM'];

app.post('/api/chat', async (req, res) => {
  try {
    const question = cleanText(req.body?.question, 500);
    if (!question) {
      res.status(400).json({ error: 'Question is required' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server' });
      return;
    }

    const store = loadStore();
    const knowledge = buildChurchKnowledge(store);
    const leaderNames = [...store.leaders.map(l => `${l.name} (${l.role})`), 'Church Office (Administration & general visits)'].join(', ');
    const todayIso = new Date().toISOString().slice(0, 10);

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const safeHistory = rawHistory
      .map((item: any) => ({
        role: item?.role === 'assistant' ? 'assistant' : 'user',
        text: cleanText(item?.text, 400),
      }))
      .filter((item: { text: string }) => Boolean(item.text));

    const inputSteps = safeHistory.length
      ? [
          ...safeHistory.map((h: { role: string; text: string }) => ({
            type: h.role === 'assistant' ? ('model_output' as const) : ('user_input' as const),
            content: [{ type: 'text' as const, text: h.text }],
          })),
          { type: 'user_input' as const, content: [{ type: 'text' as const, text: question }] },
        ]
      : question;

    const tools = [
      {
        type: 'function' as const,
        name: 'start_appointment_booking',
        description:
          'Open the interactive appointment booking card right inside the chat so the user can choose any missing details and submit a real appointment. Call this whenever the user wants to book, schedule, or request an appointment/meeting with a pastor, leader, or the church office, unless they have already provided all required details (name, phone or email, date, and time).',
        parameters: {
          type: 'object',
          properties: {
            leader: { type: 'string', description: `Leader or office name if mentioned. Available: ${leaderNames}` },
            topic: { type: 'string', description: `Reason for visit if mentioned. Options: ${BOOKING_TOPICS_LIST.join(', ')}` },
            preferredDate: { type: 'string', description: `ISO date YYYY-MM-DD if mentioned. Today is ${todayIso}.` },
            preferredTime: { type: 'string', description: `Preferred time if mentioned. Slots: ${BOOKING_TIMES_LIST.join(', ')}` },
            meetingType: { type: 'string', description: 'Meeting format if mentioned: In-person, Phone call, or WhatsApp / Video.' },
            name: { type: 'string', description: 'User full name if mentioned.' },
            phone: { type: 'string', description: 'User phone/WhatsApp number if mentioned.' },
            email: { type: 'string', description: 'User email address if mentioned.' },
            note: { type: 'string', description: 'Short note about their visit if mentioned.' },
          },
        },
      },
      {
        type: 'function' as const,
        name: 'create_appointment',
        description:
          'Actually book and save a real appointment immediately in the church system. ONLY call this when the user has already provided their full name, phone or email, preferred date (YYYY-MM-DD), and preferred time.',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Full name of the person booking.' },
            phone: { type: 'string', description: 'Phone or WhatsApp number.' },
            email: { type: 'string', description: 'Email address (optional if phone provided).' },
            leader: { type: 'string', description: `Leader or office name. Available: ${leaderNames}` },
            topic: { type: 'string', description: `Reason for visit. Options: ${BOOKING_TOPICS_LIST.join(', ')}` },
            preferredDate: { type: 'string', description: `Preferred date in YYYY-MM-DD format. Today is ${todayIso}.` },
            preferredTime: { type: 'string', description: `Preferred time slot. Slots: ${BOOKING_TIMES_LIST.join(', ')}` },
            meetingType: { type: 'string', description: 'In-person, Phone call, or WhatsApp / Video.' },
            note: { type: 'string', description: 'Optional short note.' },
          },
          required: ['name', 'preferredDate', 'preferredTime'],
        },
      },
    ];

    const interaction = await Promise.race([
      ai.interactions.create({
        model: 'gemini-helium',
        input: inputSteps,
        tools,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        system_instruction: `You are the knowledgeable, welcoming, and action-capable AI assistant for ${store.config.name}.
Today's date is ${todayIso}.
Available leaders for appointments: ${leaderNames}.
Available appointment time slots: ${BOOKING_TIMES_LIST.join(', ')}.
Available appointment reasons: ${BOOKING_TOPICS_LIST.join(', ')}.

Live church knowledge base:
${knowledge}

Guidelines:
1. Provide accurate, clear, and warm answers directly addressing the user's question in 2 to 3 concise sentences.
2. When the user wants to book, schedule, or meet with a pastor/leader/office, DO NOT give instructions to go find a button or page — call start_appointment_booking immediately (pre-filling any details they already mentioned), or call create_appointment if they already gave their name, phone/email, date, and time.
3. If asked about giving or donations, mention the Donate button and Give page (#/give), where givers pick a preset amount and pay securely by card via Whop checkout.
4. If asked about WhatsApp groups, mention the church WhatsApp groups in the WhatsApp button or Contact page (#/p/contact).
5. If asked about YouTube or TikTok, share the links from the Watch page (#/live) or footer.
6. If asked about prayer, invite them to submit a request on the Prayer page (#/prayer) or message the priests on WhatsApp.
7. If asked about events, mention upcoming dates and that they can register on the Events page (#/p/events).
8. Maintain a warm, friendly, pastoral tone. Never mention AI model details.`,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Chat response timed out')), 15000)
      ),
    ]);

    const functionCalls = (interaction.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> =>
        step.type === 'function_call'
    );

    if (functionCalls.length > 0) {
      const call = functionCalls[0];
      const args = (call.arguments && typeof call.arguments === 'object') ? (call.arguments as Record<string, unknown>) : {};

      if (call.name === 'create_appointment') {
        const result = createAppointmentRecord(store, args);
        if (result.ok) {
          const a = result.appointment;
          res.json({
            answer: `I've saved your request with ${a.leader} for ${a.preferredDate} at ${a.preferredTime}. Let me open WhatsApp so you can send your confirmation message.`,
            action: {
              type: 'appointment_booked',
              appointment: a,
              whatsappUrl: result.whatsappUrl,
            },
          });
          return;
        }
        // Missing/invalid field — open the full booking modal pre-filled
        const resolved = args.leader ? findLeaderByHint(store, String(args.leader)) : null;
        res.json({
          answer: `Let me open the appointment booking for you with your details filled in...`,
          action: {
            type: 'start_booking',
            prefill: {
              leader: resolved ? resolved.name : '',
              topic: cleanText(args.topic, 100),
              preferredDate: cleanText(args.preferredDate, 32),
              preferredTime: cleanText(args.preferredTime, 32),
              meetingType: cleanText(args.meetingType, 30),
              name: cleanText(args.name, 100),
              phone: cleanText(args.phone, 40),
              email: cleanEmail(args.email),
              note: cleanText(args.note, 600),
            },
          },
        });
        return;
      }

      if (call.name === 'start_appointment_booking') {
        const resolved = args.leader ? findLeaderByHint(store, String(args.leader)) : null;
        res.json({
          answer: resolved
            ? `Let me open the appointment booking with ${resolved.name} for you...`
            : `Let me open the appointment booking for you...`,
          action: {
            type: 'start_booking',
            prefill: {
              leader: resolved ? resolved.name : '',
              topic: cleanText(args.topic, 100),
              preferredDate: cleanText(args.preferredDate, 32),
              preferredTime: cleanText(args.preferredTime, 32),
              meetingType: cleanText(args.meetingType, 30),
              name: cleanText(args.name, 100),
              phone: cleanText(args.phone, 40),
              email: cleanEmail(args.email),
              note: cleanText(args.note, 600),
            },
          },
        });
        return;
      }
    }

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'No answer returned from assistant.' });
      return;
    }

    res.json({ answer });
  } catch (err: any) {
    console.error('Gemini error:', err);
    res.status(500).json({ error: err?.message || 'Failed to generate response' });
  }
});

// --- Office / Admin Auth & Endpoints ---
app.get('/api/admin/status', (_req, res) => {
  const store = loadStore();
  const envConfigured = Boolean((process.env.ADMIN_PASSCODE || '').trim());
  const claimed = Boolean(store.adminAuth);
  res.json({
    envConfigured,
    claimed,
    needsSetup: !envConfigured && !claimed,
  });
});

app.post('/api/admin/setup', (req, res) => {
  const store = loadStore();
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass || store.adminAuth) {
    res.status(403).json({ error: 'Admin access is already configured.' });
    return;
  }
  const password = cleanText(req.body?.password, 128);
  if (password.length < 4) {
    res.status(400).json({ error: 'Choose a password with at least 4 characters.' });
    return;
  }
  const hashed = hashPassword(password);
  store.adminAuth = { ...hashed, claimedAt: new Date().toISOString() };
  saveStore(store);

  const token = issueSessionToken();
  res.status(201).json({ token, message: 'Office password saved. You are now signed in.' });
});

app.post('/api/admin/login', (req, res) => {
  const store = loadStore();
  const password = cleanText(req.body?.password, 128);
  if (!password) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }

  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass) {
    if (!safeEqualText(password, envPass)) {
      res.status(401).json({ error: 'Incorrect password.' });
      return;
    }
    res.json({ token: issueSessionToken() });
    return;
  }

  if (!store.adminAuth) {
    res.status(409).json({ error: 'Office password has not been set up yet.' });
    return;
  }

  const attempt = hashPassword(password, store.adminAuth.salt);
  if (!safeEqualHex(attempt.hash, store.adminAuth.hash)) {
    res.status(401).json({ error: 'Incorrect password.' });
    return;
  }

  res.json({ token: issueSessionToken() });
});

app.post('/api/admin/logout', (req, res) => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    sessions.delete(token);
    revokedTokens.add(token);
  }
  res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const store = loadStore();
  const totalGiven = store.donations
    .filter(d => d.status === 'completed')
    .reduce((sum, d) => sum + d.amount, 0);
  res.json({
    summary: {
      totalGiven,
      currency: store.config.currency,
      donationsCount: store.donations.length,
      prayersCount: store.prayers.length,
      openPrayersCount: store.prayers.filter(p => p.status === 'open').length,
      rsvpsCount: store.rsvps.length,
      appointmentsCount: store.appointments.length,
      pendingAppointmentsCount: store.appointments.filter(a => a.status === 'pending').length,
      messagesCount: store.contacts.length,
      subscribersCount: store.newsletter.length,
      ministrySignupsCount: store.ministrySignups.length,
    },
    pageDrafts: store.pageDrafts || {},
    config: store.config,
    donations: store.donations,
    appointments: store.appointments,
    prayers: store.prayers,
    rsvps: store.rsvps,
    events: store.events,
    sermons: store.sermons,
    songs: store.songs || [],
    videos: store.videos,
    leaders: store.leaders,
    members: store.members,
    ministries: store.ministries,
    stories: store.stories,
    contacts: store.contacts,
    ministrySignups: store.ministrySignups,
    newsletter: store.newsletter,
  });
});

// --- Admin Page Drafts ---
app.put('/api/admin/page-drafts/:pageId', requireAdmin, (req, res) => {
  const store = loadStore();
  const pageId = cleanText(req.params.pageId, 48).replace(/[^a-z0-9_-]/gi, '');
  if (!pageId) {
    res.status(400).json({ error: 'Invalid page ID.' });
    return;
  }
  store.pageDrafts = store.pageDrafts || {};
  store.pageDrafts[pageId] = req.body && typeof req.body === 'object' ? req.body : {};
  saveStore(store);
  res.json({ ok: true, pageId, pageDrafts: store.pageDrafts });
});

app.delete('/api/admin/page-drafts/:pageId', requireAdmin, (req, res) => {
  const store = loadStore();
  const pageId = cleanText(req.params.pageId, 48).replace(/[^a-z0-9_-]/gi, '');
  if (store.pageDrafts && pageId) {
    delete store.pageDrafts[pageId];
    saveStore(store);
  }
  res.json({ ok: true, pageDrafts: store.pageDrafts || {} });
});

// --- Admin Giving Tiers ---
app.post('/api/admin/tiers', requireAdmin, (req, res) => {
  const store = loadStore();
  const amount = Math.round(Number(req.body?.amount));
  if (!Number.isFinite(amount) || amount < 1) {
    res.status(400).json({ error: 'Enter a valid amount.' });
    return;
  }
  const currency = cleanText(req.body?.currency, 10).toUpperCase() || store.config.currency;
  const label = cleanText(req.body?.label, 60) || `${currency} ${amount.toLocaleString()}`;
  const frequency: GivingTier['frequency'] = req.body?.frequency === 'monthly' ? 'monthly' : 'one-time';
  const tier: GivingTier = {
    id: 'tier-' + crypto.randomBytes(4).toString('hex'),
    label,
    amount,
    currency,
    frequency,
    description: cleanText(req.body?.description, 180),
    whopProductId: cleanText(req.body?.whopProductId, 80),
    whopCheckoutUrl: cleanHttpUrl(req.body?.whopCheckoutUrl),
    active: req.body?.active !== false,
    status: req.body?.status === 'draft' ? 'draft' : 'published',
  };
  store.config.givingTiers.push(tier);
  saveStore(store);
  res.status(201).json({ tier });
});

app.patch('/api/admin/tiers/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const tier = store.config.givingTiers.find(t => t.id === req.params.id);
  if (!tier) { res.status(404).json({ error: 'Giving tier not found.' }); return; }
  if (req.body?.amount !== undefined) {
    const a = Math.round(Number(req.body.amount));
    if (Number.isFinite(a) && a >= 1) tier.amount = a;
  }
  if (typeof req.body?.currency === 'string') tier.currency = cleanText(req.body.currency, 10).toUpperCase() || tier.currency;
  if (typeof req.body?.label === 'string') tier.label = cleanText(req.body.label, 60) || tier.label;
  if (req.body?.frequency === 'monthly' || req.body?.frequency === 'one-time') tier.frequency = req.body.frequency;
  if (typeof req.body?.description === 'string') tier.description = cleanText(req.body.description, 180);
  if (typeof req.body?.whopProductId === 'string') tier.whopProductId = cleanText(req.body.whopProductId, 80);
  if (typeof req.body?.whopCheckoutUrl === 'string') {
    tier.whopCheckoutUrl = req.body.whopCheckoutUrl.trim() ? cleanHttpUrl(req.body.whopCheckoutUrl) : '';
  }
  if (typeof req.body?.active === 'boolean') tier.active = req.body.active;
  if (req.body?.status === 'draft' || req.body?.status === 'published') tier.status = req.body.status;
  saveStore(store);
  res.json({ tier });
});

app.delete('/api/admin/tiers/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.config.givingTiers.findIndex(t => t.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Giving tier not found.' }); return; }
  store.config.givingTiers.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

// --- Admin Local File Upload (Photos, Live Videos & Audio) ---
const IMAGE_EXTS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
const AUDIO_EXTS: Record<string, string> = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/ogg': '.ogg',
  'audio/webm': '.webm',
};
const VIDEO_EXTS: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-m4v': '.m4v',
};

app.post('/api/admin/upload', requireAdmin, (req, res) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  const match = dataUrl.match(/^data:([a-zA-Z0-9.+\/-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Invalid file data. Please choose a valid photo, video, or audio file.' });
    return;
  }
  const mime = match[1].toLowerCase();
  let kind: 'image' | 'audio' | 'video' =
    req.body?.kind === 'audio' ? 'audio' : req.body?.kind === 'video' ? 'video' : 'image';
  if (VIDEO_EXTS[mime]) kind = 'video';
  else if (AUDIO_EXTS[mime]) kind = 'audio';
  else if (IMAGE_EXTS[mime]) kind = 'image';

  const ext = (kind === 'audio' ? AUDIO_EXTS[mime] : kind === 'video' ? VIDEO_EXTS[mime] : IMAGE_EXTS[mime]) || '';
  if (!ext) {
    res.status(400).json({
      error: kind === 'audio'
        ? 'Unsupported audio format. Use MP3, M4A, WAV, OGG, or WebM.'
        : kind === 'video'
          ? 'Unsupported video format. Use MP4, WebM, or MOV.'
          : 'Unsupported image format. Use JPG, PNG, WebP, or GIF.',
    });
    return;
  }
  const buf = Buffer.from(match[2], 'base64');
  const maxBytes = kind === 'video' ? 25 * 1024 * 1024 : kind === 'audio' ? 12 * 1024 * 1024 : 5 * 1024 * 1024;
  if (buf.length === 0 || buf.length > maxBytes) {
    res.status(400).json({
      error: kind === 'video'
        ? 'Video file must be under 25 MB.'
        : kind === 'audio'
          ? 'Audio file must be under 12 MB.'
          : 'Image file must be under 5 MB.',
    });
    return;
  }
  const filename = `${kind}-${Date.now()}-${crypto.randomBytes(5).toString('hex')}${ext}`;
  const target = path.resolve(UPLOADS_DIR, filename);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }
  fs.writeFileSync(target, buf);
  res.status(201).json({ url: `/uploads/${filename}`, kind, bytes: buf.length });
});

// --- Admin Songs / Worship CRUD ---
app.post('/api/admin/songs', requireAdmin, (req, res) => {
  const store = loadStore();
  const title = cleanText(req.body?.title, 120);
  const artist = cleanText(req.body?.artist, 100) || 'Ministry Church Choir';
  if (title.length < 2) { res.status(400).json({ error: 'Song title is required.' }); return; }
  const srcRaw = cleanText(req.body?.source, 16);
  const source: WorshipSong['source'] = srcRaw === 'upload' || srcRaw === 'online' ? srcRaw : 'manual';
  const song: WorshipSong = {
    id: 'song-' + crypto.randomBytes(4).toString('hex'),
    title,
    artist,
    album: cleanText(req.body?.album, 100) || 'Sunday Worship',
    duration: cleanText(req.body?.duration, 24) || '4:30',
    audioUrl: cleanMediaUrl(req.body?.audioUrl),
    videoUrl: cleanMediaUrl(req.body?.videoUrl),
    lyricsUrl: cleanHttpUrl(req.body?.lyricsUrl),
    thumbnailUrl: cleanMediaUrl(req.body?.thumbnailUrl) || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
    notes: cleanText(req.body?.notes, 400),
    source,
    status: req.body?.status === 'draft' ? 'draft' : 'published',
  };
  store.songs.unshift(song);
  saveStore(store);
  res.status(201).json({ song });
});

app.patch('/api/admin/songs/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const song = store.songs.find(s => s.id === req.params.id);
  if (!song) { res.status(404).json({ error: 'Song not found.' }); return; }
  if (typeof req.body?.title === 'string') song.title = cleanText(req.body.title, 120) || song.title;
  if (typeof req.body?.artist === 'string') song.artist = cleanText(req.body.artist, 100) || song.artist;
  if (typeof req.body?.album === 'string') song.album = cleanText(req.body.album, 100);
  if (typeof req.body?.duration === 'string') song.duration = cleanText(req.body.duration, 24);
  if (typeof req.body?.audioUrl === 'string') song.audioUrl = req.body.audioUrl.trim() ? cleanMediaUrl(req.body.audioUrl) : '';
  if (typeof req.body?.videoUrl === 'string') song.videoUrl = req.body.videoUrl.trim() ? cleanMediaUrl(req.body.videoUrl) : '';
  if (typeof req.body?.lyricsUrl === 'string') song.lyricsUrl = req.body.lyricsUrl.trim() ? cleanHttpUrl(req.body.lyricsUrl) : '';
  if (typeof req.body?.thumbnailUrl === 'string') song.thumbnailUrl = cleanMediaUrl(req.body.thumbnailUrl) || song.thumbnailUrl;
  if (typeof req.body?.notes === 'string') song.notes = cleanText(req.body.notes, 400);
  if (req.body?.status === 'draft' || req.body?.status === 'published') song.status = req.body.status;
  saveStore(store);
  res.json({ song });
});

app.delete('/api/admin/songs/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.songs.findIndex(s => s.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Song not found.' }); return; }
  store.songs.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

// --- Admin Videos CRUD ---
app.post('/api/admin/videos', requireAdmin, (req, res) => {
  const store = loadStore();
  const title = cleanText(req.body?.title, 120);
  if (title.length < 2) { res.status(400).json({ error: 'Video title is required.' }); return; }
  const video: VideoItem = {
    id: 'vid-' + crypto.randomBytes(4).toString('hex'),
    title,
    speaker: cleanText(req.body?.speaker, 100) || store.config.name,
    duration: cleanText(req.body?.duration, 24) || '30:00',
    category: cleanText(req.body?.category, 60) || 'Sunday Service',
    thumbnailUrl: cleanMediaUrl(req.body?.thumbnailUrl) || 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
    videoUrl: cleanMediaUrl(req.body?.videoUrl),
    publishedAt: cleanText(req.body?.publishedAt, 24) || new Date().toISOString().slice(0, 10),
    status: req.body?.status === 'draft' ? 'draft' : 'published',
  };
  store.videos.unshift(video);
  saveStore(store);
  res.status(201).json({ video });
});

app.patch('/api/admin/videos/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const video = store.videos.find(v => v.id === req.params.id);
  if (!video) { res.status(404).json({ error: 'Video not found.' }); return; }
  if (typeof req.body?.title === 'string') video.title = cleanText(req.body.title, 120) || video.title;
  if (typeof req.body?.speaker === 'string') video.speaker = cleanText(req.body.speaker, 100);
  if (typeof req.body?.duration === 'string') video.duration = cleanText(req.body.duration, 24);
  if (typeof req.body?.category === 'string') video.category = cleanText(req.body.category, 60);
  if (typeof req.body?.thumbnailUrl === 'string') video.thumbnailUrl = cleanMediaUrl(req.body.thumbnailUrl) || video.thumbnailUrl;
  if (typeof req.body?.videoUrl === 'string') video.videoUrl = req.body.videoUrl.trim() ? cleanMediaUrl(req.body.videoUrl) : '';
  if (req.body?.status === 'draft' || req.body?.status === 'published') video.status = req.body.status;
  saveStore(store);
  res.json({ video });
});

app.delete('/api/admin/videos/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.videos.findIndex(v => v.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Video not found.' }); return; }
  store.videos.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

// --- Admin Leaders CRUD (with WhatsApp phone per leader) ---
app.post('/api/admin/leaders', requireAdmin, (req, res) => {
  const store = loadStore();
  const name = cleanText(req.body?.name, 100);
  const role = cleanText(req.body?.role, 80);
  if (name.length < 2 || role.length < 2) { res.status(400).json({ error: 'Leader name and role are required.' }); return; }
  const bioText = cleanText(req.body?.bio, 1200);
  const leader: Leader = {
    id: 'ldr-' + crypto.randomBytes(4).toString('hex'),
    name,
    role,
    phone: cleanText(req.body?.phone, 40) || store.config.phonePrimary,
    email: cleanEmail(req.body?.email) || store.config.email,
    summary: cleanText(req.body?.summary, 240) || role,
    bio: bioText ? bioText.split(/\n+/).map(s => s.trim()).filter(Boolean) : [cleanText(req.body?.summary, 240) || role],
    photoUrl: cleanMediaUrl(req.body?.photoUrl) || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
    status: req.body?.status === 'draft' ? 'draft' : 'published',
  };
  store.leaders.push(leader);
  saveStore(store);
  res.status(201).json({ leader });
});

app.patch('/api/admin/leaders/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const leader = store.leaders.find(l => l.id === req.params.id);
  if (!leader) { res.status(404).json({ error: 'Leader not found.' }); return; }
  if (typeof req.body?.name === 'string') leader.name = cleanText(req.body.name, 100) || leader.name;
  if (typeof req.body?.role === 'string') leader.role = cleanText(req.body.role, 80) || leader.role;
  if (typeof req.body?.phone === 'string') leader.phone = cleanText(req.body.phone, 40);
  if (typeof req.body?.email === 'string') leader.email = cleanEmail(req.body.email) || leader.email;
  if (typeof req.body?.summary === 'string') leader.summary = cleanText(req.body.summary, 240);
  if (typeof req.body?.photoUrl === 'string') leader.photoUrl = cleanMediaUrl(req.body.photoUrl) || leader.photoUrl;
  if (typeof req.body?.bio === 'string' && req.body.bio.trim()) {
    leader.bio = cleanText(req.body.bio, 1200).split(/\n+/).map(s => s.trim()).filter(Boolean);
  }
  if (req.body?.status === 'draft' || req.body?.status === 'published') leader.status = req.body.status;
  saveStore(store);
  res.json({ leader });
});

app.delete('/api/admin/leaders/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.leaders.findIndex(l => l.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Leader not found.' }); return; }
  store.leaders.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

// --- Admin Members CRUD ---
app.post('/api/admin/members', requireAdmin, (req, res) => {
  const store = loadStore();
  const name = cleanText(req.body?.name, 100);
  const role = cleanText(req.body?.role, 80);
  if (name.length < 2) { res.status(400).json({ error: 'Member name is required.' }); return; }
  const member: Member = {
    id: 'mem-' + crypto.randomBytes(4).toString('hex'),
    name,
    role: role || 'Member',
    bio: cleanText(req.body?.bio, 400),
    photoUrl: cleanMediaUrl(req.body?.photoUrl) || 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=800&q=80',
    status: req.body?.status === 'draft' ? 'draft' : 'published',
  };
  store.members.push(member);
  saveStore(store);
  res.status(201).json({ member });
});

app.patch('/api/admin/members/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const member = store.members.find(m => m.id === req.params.id);
  if (!member) { res.status(404).json({ error: 'Member not found.' }); return; }
  if (typeof req.body?.name === 'string') member.name = cleanText(req.body.name, 100) || member.name;
  if (typeof req.body?.role === 'string') member.role = cleanText(req.body.role, 80);
  if (typeof req.body?.bio === 'string') member.bio = cleanText(req.body.bio, 400);
  if (typeof req.body?.photoUrl === 'string') member.photoUrl = cleanMediaUrl(req.body.photoUrl) || member.photoUrl;
  if (req.body?.status === 'draft' || req.body?.status === 'published') member.status = req.body.status;
  saveStore(store);
  res.json({ member });
});

app.delete('/api/admin/members/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.members.findIndex(m => m.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Member not found.' }); return; }
  store.members.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

// --- Admin Ministries CRUD ---
app.post('/api/admin/ministries', requireAdmin, (req, res) => {
  const store = loadStore();
  const title = cleanText(req.body?.title, 80);
  if (title.length < 2) { res.status(400).json({ error: 'Ministry title is required.' }); return; }
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || crypto.randomBytes(3).toString('hex');
  const ministry: Ministry = {
    id: 'min-' + crypto.randomBytes(4).toString('hex'),
    slug,
    title,
    description: cleanText(req.body?.description, 400),
    schedule: cleanText(req.body?.schedule, 80) || 'Sundays',
    leader: cleanText(req.body?.leader, 100) || 'Church Office',
    imageUrl: cleanMediaUrl(req.body?.imageUrl) || 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=800&q=80',
    status: req.body?.status === 'draft' ? 'draft' : 'published',
  };
  store.ministries.push(ministry);
  saveStore(store);
  res.status(201).json({ ministry });
});

app.patch('/api/admin/ministries/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const m = store.ministries.find(x => x.id === req.params.id);
  if (!m) { res.status(404).json({ error: 'Ministry not found.' }); return; }
  if (typeof req.body?.title === 'string') m.title = cleanText(req.body.title, 80) || m.title;
  if (typeof req.body?.description === 'string') m.description = cleanText(req.body.description, 400);
  if (typeof req.body?.schedule === 'string') m.schedule = cleanText(req.body.schedule, 80);
  if (typeof req.body?.leader === 'string') m.leader = cleanText(req.body.leader, 100);
  if (typeof req.body?.imageUrl === 'string') m.imageUrl = cleanMediaUrl(req.body.imageUrl) || m.imageUrl;
  if (req.body?.status === 'draft' || req.body?.status === 'published') m.status = req.body.status;
  saveStore(store);
  res.json({ ministry: m });
});

app.delete('/api/admin/ministries/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.ministries.findIndex(x => x.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Ministry not found.' }); return; }
  store.ministries.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.post('/api/admin/events', requireAdmin, (req, res) => {
  const store = loadStore();
  const title = cleanText(req.body?.title, 100);
  const dateLabel = cleanText(req.body?.dateLabel, 100);
  const location = cleanText(req.body?.location, 100) || store.config.address;
  const description = cleanText(req.body?.description, 600);
  const capacity = Math.max(10, Math.min(5000, Math.floor(Number(req.body?.capacity) || 200)));
  const imageUrl = cleanMediaUrl(req.body?.imageUrl) || 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80';

  if (title.length < 3 || dateLabel.length < 3) {
    res.status(400).json({ error: 'Event title and date are required.' });
    return;
  }

  const event: ChurchEvent = {
    id: crypto.randomUUID(),
    title,
    dateLabel,
    isoDate: cleanText(req.body?.isoDate, 32) || new Date().toISOString().slice(0, 10),
    location,
    description: description || 'Everyone is welcome to join us.',
    capacity,
    rsvpCount: 0,
    requiresRegistration: req.body?.requiresRegistration !== false,
    imageUrl,
    status: req.body?.status === 'draft' ? 'draft' : 'published',
  };
  store.events.push(event);
  saveStore(store);
  res.status(201).json({ event });
});

app.patch('/api/admin/events/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const ev = store.events.find(e => e.id === req.params.id);
  if (!ev) { res.status(404).json({ error: 'Event not found.' }); return; }
  if (typeof req.body?.title === 'string') ev.title = cleanText(req.body.title, 100) || ev.title;
  if (typeof req.body?.dateLabel === 'string') ev.dateLabel = cleanText(req.body.dateLabel, 100) || ev.dateLabel;
  if (typeof req.body?.location === 'string') ev.location = cleanText(req.body.location, 100);
  if (typeof req.body?.description === 'string') ev.description = cleanText(req.body.description, 600);
  if (req.body?.capacity !== undefined) ev.capacity = Math.max(10, Math.min(5000, Math.floor(Number(req.body.capacity) || ev.capacity)));
  if (typeof req.body?.imageUrl === 'string') ev.imageUrl = cleanMediaUrl(req.body.imageUrl) || ev.imageUrl;
  if (typeof req.body?.requiresRegistration === 'boolean') ev.requiresRegistration = req.body.requiresRegistration;
  if (req.body?.status === 'draft' || req.body?.status === 'published') ev.status = req.body.status;
  saveStore(store);
  res.json({ event: ev });
});

app.delete('/api/admin/events/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.events.findIndex(e => e.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  store.events.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.post('/api/admin/sermons', requireAdmin, (req, res) => {
  const store = loadStore();
  const title = cleanText(req.body?.title, 120);
  const speaker = cleanText(req.body?.speaker, 100);
  const series = cleanText(req.body?.series, 80) || 'Sunday Messages';
  const duration = cleanText(req.body?.duration, 30) || '30 min';
  const scripture = cleanText(req.body?.scripture, 80);
  const summary = cleanText(req.body?.summary, 500);
  const audioUrl = cleanMediaUrl(req.body?.audioUrl);
  const videoUrl = cleanMediaUrl(req.body?.videoUrl);
  const thumbnailUrl =
    cleanMediaUrl(req.body?.thumbnailUrl) ||
    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80';

  if (title.length < 3 || speaker.length < 2) {
    res.status(400).json({ error: 'Sermon title and speaker are required.' });
    return;
  }

  const sermon: Sermon = {
    id: crypto.randomUUID(),
    title,
    speaker,
    series,
    duration,
    date: cleanText(req.body?.date, 20) || new Date().toISOString().slice(0, 10),
    summary: summary || 'Sunday teaching from Ministry Church.',
    audioUrl,
    videoUrl,
    thumbnailUrl,
    scripture,
    plays: 0,
    status: req.body?.status === 'draft' ? 'draft' : 'published',
  };
  store.sermons.unshift(sermon);
  saveStore(store);
  res.status(201).json({ sermon });
});

app.patch('/api/admin/sermons/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const sr = store.sermons.find(s => s.id === req.params.id);
  if (!sr) { res.status(404).json({ error: 'Sermon not found.' }); return; }
  if (typeof req.body?.title === 'string') sr.title = cleanText(req.body.title, 120) || sr.title;
  if (typeof req.body?.speaker === 'string') sr.speaker = cleanText(req.body.speaker, 100) || sr.speaker;
  if (typeof req.body?.series === 'string') sr.series = cleanText(req.body.series, 80);
  if (typeof req.body?.duration === 'string') sr.duration = cleanText(req.body.duration, 30);
  if (typeof req.body?.scripture === 'string') sr.scripture = cleanText(req.body.scripture, 80);
  if (typeof req.body?.summary === 'string') sr.summary = cleanText(req.body.summary, 500);
  if (typeof req.body?.audioUrl === 'string') sr.audioUrl = req.body.audioUrl.trim() ? cleanMediaUrl(req.body.audioUrl) : '';
  if (typeof req.body?.videoUrl === 'string') sr.videoUrl = req.body.videoUrl.trim() ? cleanMediaUrl(req.body.videoUrl) : '';
  if (typeof req.body?.thumbnailUrl === 'string') sr.thumbnailUrl = cleanMediaUrl(req.body.thumbnailUrl) || sr.thumbnailUrl;
  if (req.body?.status === 'draft' || req.body?.status === 'published') sr.status = req.body.status;
  saveStore(store);
  res.json({ sermon: sr });
});

app.delete('/api/admin/sermons/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.sermons.findIndex(s => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Sermon not found.' });
    return;
  }
  store.sermons.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.patch('/api/admin/prayers/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const item = store.prayers.find(p => p.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Prayer request not found.' });
    return;
  }
  item.status = req.body?.status === 'prayed' ? 'prayed' : 'open';
  saveStore(store);
  res.json({ prayer: item });
});

app.delete('/api/admin/prayers/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.prayers.findIndex(p => p.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Prayer request not found.' }); return; }
  store.prayers.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.post('/api/admin/stories', requireAdmin, (req, res) => {
  const store = loadStore();
  const name = cleanText(req.body?.name, 80);
  const quote = cleanText(req.body?.quote, 220);
  if (name.length < 2 || quote.length < 4) {
    res.status(400).json({ error: 'Name and quote are required.' });
    return;
  }
  const bodyRaw = cleanText(req.body?.body, 2500);
  const stRaw = cleanText(req.body?.status, 20);
  const status: Story['status'] = stRaw === 'hidden' || stRaw === 'pending' ? stRaw : 'approved';
  const story: Story = {
    id: crypto.randomUUID(),
    name,
    detail: cleanText(req.body?.detail, 80) || 'Church member',
    quote,
    body: bodyRaw ? bodyRaw.split(/\n+/).map(s => s.trim()).filter(Boolean) : [quote],
    photoUrl: cleanMediaUrl(req.body?.photoUrl) || 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80',
    status,
    createdAt: new Date().toISOString(),
  };
  store.stories.unshift(story);
  saveStore(store);
  res.status(201).json({ story });
});

app.patch('/api/admin/stories/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const item = store.stories.find(s => s.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Story not found.' });
    return;
  }
  if (typeof req.body?.name === 'string') item.name = cleanText(req.body.name, 80) || item.name;
  if (typeof req.body?.detail === 'string') item.detail = cleanText(req.body.detail, 80);
  if (typeof req.body?.quote === 'string') item.quote = cleanText(req.body.quote, 220) || item.quote;
  if (typeof req.body?.photoUrl === 'string') item.photoUrl = cleanMediaUrl(req.body.photoUrl) || item.photoUrl;
  if (typeof req.body?.body === 'string' && req.body.body.trim()) {
    item.body = cleanText(req.body.body, 2500).split(/\n+/).map(s => s.trim()).filter(Boolean);
  }
  const st = cleanText(req.body?.status, 20);
  if (st === 'approved' || st === 'pending' || st === 'hidden') {
    item.status = st;
  }
  saveStore(store);
  res.json({ story: item });
});

app.delete('/api/admin/stories/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.stories.findIndex(s => s.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Story not found.' }); return; }
  store.stories.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.patch('/api/admin/appointments/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const item = store.appointments.find(a => a.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Appointment not found.' });
    return;
  }
  const st = cleanText(req.body?.status, 24);
  if (st === 'pending' || st === 'confirmed' || st === 'completed' || st === 'cancelled') {
    item.status = st;
    saveStore(store);
  }
  res.json({ appointment: item });
});

app.delete('/api/admin/appointments/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.appointments.findIndex(a => a.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Appointment not found.' }); return; }
  store.appointments.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.patch('/api/admin/config', requireAdmin, (req, res) => {
  const store = loadStore();
  const b = req.body || {};
  if (typeof b.name === 'string') store.config.name = cleanText(b.name, 100) || store.config.name;
  if (typeof b.motto === 'string') store.config.motto = cleanText(b.motto, 200) || store.config.motto;
  if (typeof b.currency === 'string') store.config.currency = cleanText(b.currency, 10).toUpperCase() || store.config.currency;
  if (typeof b.whopCompanyId === 'string') store.config.whopCompanyId = cleanText(b.whopCompanyId, 80);
  if (typeof b.address === 'string') store.config.address = cleanText(b.address, 200) || store.config.address;
  if (typeof b.email === 'string') {
    const e = cleanEmail(b.email);
    if (e) store.config.email = e;
  }
  if (typeof b.phonePrimary === 'string') store.config.phonePrimary = cleanText(b.phonePrimary, 40);
  if (typeof b.phoneOffice === 'string') store.config.phoneOffice = cleanText(b.phoneOffice, 40);
  if (typeof b.whatsappPrimary === 'string') {
    const u = cleanHttpUrl(b.whatsappPrimary);
    if (u) store.config.whatsappPrimary = u;
  }
  if (typeof b.whatsappOffice === 'string') {
    const u = cleanHttpUrl(b.whatsappOffice);
    if (u) store.config.whatsappOffice = u;
  }
  if (Array.isArray(b.whatsappGroups)) {
    const cleanedGroups: WhatsAppGroup[] = [];
    for (const g of b.whatsappGroups.slice(0, 12)) {
      if (!g || typeof g !== 'object') continue;
      const gName = cleanText(g.name, 80);
      const gDesc = cleanText(g.description, 160);
      const gUrl = cleanHttpUrl(g.url);
      if (gName && gUrl) {
        cleanedGroups.push({
          id: cleanText(g.id, 40) || crypto.randomUUID(),
          name: gName,
          description: gDesc,
          url: gUrl,
        });
      }
    }
    if (cleanedGroups.length) store.config.whatsappGroups = cleanedGroups;
  }
  if (typeof b.prayerWhatsapp === 'string') store.config.prayerWhatsapp = cleanText(b.prayerWhatsapp, 40);
  if (typeof b.youtubeChannelId === 'string') store.config.youtubeChannelId = cleanText(b.youtubeChannelId, 60);
  if (typeof b.youtubeUrl === 'string') {
    const u = cleanHttpUrl(b.youtubeUrl);
    if (u) store.config.youtubeUrl = u;
  }
  if (typeof b.featuredVideoUrl === 'string') {
    store.config.featuredVideoUrl = b.featuredVideoUrl.trim() ? cleanMediaUrl(b.featuredVideoUrl) : '';
  }
  if (typeof b.tiktokUrl === 'string') {
    const u = cleanHttpUrl(b.tiktokUrl);
    if (u) store.config.tiktokUrl = u;
  }
  if (typeof b.featuredTiktokUrl === 'string') {
    store.config.featuredTiktokUrl = b.featuredTiktokUrl.trim() ? cleanHttpUrl(b.featuredTiktokUrl) : '';
  }
  if (typeof b.liveScheduled === 'boolean') store.config.liveScheduled = b.liveScheduled;
  if (typeof b.liveStreamUrl === 'string') {
    store.config.liveStreamUrl = b.liveStreamUrl.trim() ? cleanMediaUrl(b.liveStreamUrl) : '';
  }
  if (typeof b.liveTitle === 'string') store.config.liveTitle = cleanText(b.liveTitle, 120) || 'Sunday Morning Worship';
  if (typeof b.livePlatform === 'string') store.config.livePlatform = cleanText(b.livePlatform, 40) || 'YouTube';
  if (typeof b.liveTimeLabel === 'string') store.config.liveTimeLabel = cleanText(b.liveTimeLabel, 80) || 'Sundays at 9:00 AM';
  if (b.bankDetails && typeof b.bankDetails === 'object') {
    store.config.bankDetails = {
      bankName: cleanText(b.bankDetails.bankName, 80) || store.config.bankDetails.bankName,
      accountName: cleanText(b.bankDetails.accountName, 80) || store.config.bankDetails.accountName,
      accountNumber: cleanText(b.bankDetails.accountNumber, 60) || store.config.bankDetails.accountNumber,
      branch: cleanText(b.bankDetails.branch, 80) || store.config.bankDetails.branch,
    };
  }
  if (b.mobileMoneyDetails && typeof b.mobileMoneyDetails === 'object') {
    store.config.mobileMoneyDetails = {
      mtnCode: cleanText(b.mobileMoneyDetails.mtnCode, 60) || store.config.mobileMoneyDetails.mtnCode,
      airtelCode: cleanText(b.mobileMoneyDetails.airtelCode, 60) || store.config.mobileMoneyDetails.airtelCode,
      accountName: cleanText(b.mobileMoneyDetails.accountName, 80) || store.config.mobileMoneyDetails.accountName,
    };
  }
  if (Array.isArray(b.serviceTimes)) {
    const cleanedTimes = b.serviceTimes.slice(0, 12)
      .map((s: any, idx: number) => ({
        id: cleanText(s?.id, 40) || `service-${idx + 1}`,
        label: cleanText(s?.label, 80),
        time: cleanText(s?.time, 80),
        description: cleanText(s?.description, 240),
      }))
      .filter((s: { label: string; time: string }) => s.label && s.time);
    if (cleanedTimes.length) store.config.serviceTimes = cleanedTimes;
  }
  if (Array.isArray(b.givingFunds)) {
    const cleanedFunds = b.givingFunds.slice(0, 12)
      .map((f: any, idx: number) => ({
        id: cleanText(f?.id, 40) || `fund-${idx + 1}`,
        name: cleanText(f?.name, 80),
        description: cleanText(f?.description, 200),
      }))
      .filter((f: { name: string }) => Boolean(f.name));
    if (cleanedFunds.length) store.config.givingFunds = cleanedFunds;
  }
  if (b.siteContent && typeof b.siteContent === 'object') {
    const sc = b.siteContent as Record<string, any>;
    const cur = store.config.siteContent;
    const strField = (k: string, max: number, allowEmpty = false): string => {
      if (typeof sc[k] !== 'string') return (cur as any)[k];
      const v = cleanText(sc[k], max);
      return allowEmpty ? v : (v || (cur as any)[k]);
    };
    const nextBeliefs = Array.isArray(sc.beliefs)
      ? sc.beliefs.slice(0, 6)
          .map((bl: any) => ({ title: cleanText(bl?.title, 60), description: cleanText(bl?.description, 220) }))
          .filter((bl: { title: string }) => Boolean(bl.title))
      : cur.beliefs;
    const nextWords = Array.isArray(sc.heroWords)
      ? sc.heroWords.slice(0, 10).map((w: any) => cleanText(typeof w === 'string' ? w : (Array.isArray(w) ? w[0] : ''), 30)).filter(Boolean)
      : cur.heroWords;
    const nextPageLeads: Record<string, string> = { ...(cur.pageLeads || {}) };
    if (sc.pageLeads && typeof sc.pageLeads === 'object') {
      for (const [k, v] of Object.entries(sc.pageLeads)) {
        const key = cleanText(k, 40);
        if (!key) continue;
        if (typeof v === 'string' && v.trim()) nextPageLeads[key] = cleanText(v, 360);
        else if (v === '' || v === null) delete nextPageLeads[key];
      }
    }
    const nextModuleTitles: Record<string, string> = { ...(cur.moduleTitles || {}) };
    if (sc.moduleTitles && typeof sc.moduleTitles === 'object') {
      for (const [k, v] of Object.entries(sc.moduleTitles)) {
        const key = cleanText(k, 40);
        if (!key) continue;
        if (typeof v === 'string' && v.trim()) nextModuleTitles[key] = cleanText(v, 60);
        else if (v === '' || v === null) delete nextModuleTitles[key];
      }
    }
    const nextModuleCtas: Record<string, string> = { ...(cur.moduleCtas || {}) };
    if (sc.moduleCtas && typeof sc.moduleCtas === 'object') {
      for (const [k, v] of Object.entries(sc.moduleCtas)) {
        const key = cleanText(k, 40);
        if (!key) continue;
        if (typeof v === 'string' && v.trim()) nextModuleCtas[key] = cleanText(v, 60);
        else if (v === '' || v === null) delete nextModuleCtas[key];
      }
    }
    const nextCardImages: Record<string, string> = { ...(cur.cardImages || {}) };
    if (sc.cardImages && typeof sc.cardImages === 'object') {
      for (const [k, v] of Object.entries(sc.cardImages)) {
        const key = cleanText(k, 80);
        if (!key) continue;
        if (v === '' || v === null) {
          delete nextCardImages[key];
        } else if (typeof v === 'string') {
          const safe = cleanMediaUrl(v);
          if (safe) nextCardImages[key] = safe;
        }
      }
    }
    const nextCardCopy: Record<string, { title?: string; subtitle?: string }> = { ...(cur.cardCopy || {}) };
    if (sc.cardCopy && typeof sc.cardCopy === 'object') {
      for (const [k, v] of Object.entries(sc.cardCopy)) {
        const key = cleanText(k, 80);
        if (!key || !v || typeof v !== 'object') continue;
        const entry = v as Record<string, unknown>;
        const t = cleanText(entry.title, 80);
        const sub = cleanText(entry.subtitle, 160);
        if (!t && !sub) delete nextCardCopy[key];
        else nextCardCopy[key] = { ...(t ? { title: t } : {}), ...(sub ? { subtitle: sub } : {}) };
      }
    }
    store.config.siteContent = {
      donateBtnLabel: strField('donateBtnLabel', 32),
      askBtnLabel: strField('askBtnLabel', 32),
      heroTitle: strField('heroTitle', 80),
      heroPrefix: strField('heroPrefix', 120),
      heroSuffix: strField('heroSuffix', 120, true),
      heroWords: nextWords.length ? nextWords : cur.heroWords,
      heroBgImage: typeof sc.heroBgImage === 'string'
        ? (sc.heroBgImage.trim() ? cleanMediaUrl(sc.heroBgImage) : '')
        : cur.heroBgImage,
      aboutParagraph: strField('aboutParagraph', 600),
      beliefs: nextBeliefs.length ? nextBeliefs : cur.beliefs,
      ministriesHeading: strField('ministriesHeading', 60),
      visitHeading: strField('visitHeading', 60),
      visitPrimaryBtn: strField('visitPrimaryBtn', 48),
      visitSecondaryBtn: strField('visitSecondaryBtn', 48),
      giveHeading: strField('giveHeading', 60),
      giveParagraph: strField('giveParagraph', 360),
      giveMeta1: strField('giveMeta1', 80, true),
      giveMeta2: strField('giveMeta2', 80, true),
      giveMeta3: strField('giveMeta3', 80, true),
      givePrimaryBtn: strField('givePrimaryBtn', 48),
      giveSecondaryBtn: strField('giveSecondaryBtn', 48),
      footerHeading: strField('footerHeading', 80),
      footerSubtitle: strField('footerSubtitle', 240),
      subscribePlaceholder: strField('subscribePlaceholder', 80),
      subscribeBtnLabel: strField('subscribeBtnLabel', 32),
      chatTitle: strField('chatTitle', 80),
      chatGreeting: strField('chatGreeting', 320),
      pageLeads: nextPageLeads,
      moduleTitles: nextModuleTitles,
      moduleCtas: nextModuleCtas,
      cardImages: nextCardImages,
      cardCopy: nextCardCopy,
    };
  }
  const clearDraftId = cleanText(b.clearDraftPageId, 48).replace(/[^a-z0-9_-]/gi, '');
  if (clearDraftId && store.pageDrafts) {
    delete store.pageDrafts[clearDraftId];
  }
  saveStore(store);
  res.json({ config: store.config, liveStatus: publicLiveStatus(store.config), pageDrafts: store.pageDrafts || {} });
});

// Vite middleware in dev or static server in prod
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        let template = fs.readFileSync(path.resolve(CURRENT_DIR, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    app.use(express.static(path.resolve(CURRENT_DIR, 'dist')));
    app.use('*', (_req, res) => {
      res.sendFile(path.resolve(CURRENT_DIR, 'dist/index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

const entryArg = process.argv[1] || '';
const isDirectServerRun = /(?:^|[/\\])server\.(?:ts|js|mjs|cjs)$/.test(entryArg);
const isServerless = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT
);
if (!isServerless && (isDirectServerRun || !entryArg)) {
  startServer();
}
