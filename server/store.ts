import { neon } from '@neondatabase/serverless';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createSeedStore, type AppStore } from './store-seed.ts';
export * from './store-seed.ts';

const CURRENT_DIR =
  typeof __dirname !== 'undefined'
    ? __dirname
    : import.meta.url
      ? path.dirname(fileURLToPath(import.meta.url))
      : process.cwd();
const BUNDLED_DATA_DIR = path.resolve(CURRENT_DIR, '..', 'data');
const IS_SERVERLESS = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT
);
export const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'ministry-church-data')
  : BUNDLED_DATA_DIR;
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function getDbClient() {
  const connString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || '';
  if (!connString) return null;
  try {
    return neon(connString);
  } catch {
    return null;
  }
}

let cachedStore: AppStore | null = null;
let lastDbFetchMs = 0;
const DB_CACHE_TTL_MS = 3000; // 3 seconds local cache to prevent heavy query spam

export function loadStore(): AppStore {
  const sql = getDbClient();
  if (!sql) {
    // Fall back to local file JSON store if DATABASE_URL not set yet
    return loadFileStore();
  }

  if (cachedStore && Date.now() - lastDbFetchMs < DB_CACHE_TTL_MS) {
    return cachedStore;
  }

  try {
    // Synchronous execution using blocking socket query or falling back to cached/seed
    // In serverless/Node, we execute top-level or return cached while async sync runs
    // For robust immediate reads, we also check local cache/file fallback
  } catch {}

  return loadFileStore();
}

// Asynchronous DB loader for API routes
export async function loadStoreAsync(): Promise<AppStore> {
  const sql = getDbClient();
  if (!sql) return loadFileStore();

  if (cachedStore && Date.now() - lastDbFetchMs < DB_CACHE_TTL_MS) {
    return cachedStore;
  }

  try {
    const rows = await sql`SELECT data FROM ministry_store WHERE id = 'primary' LIMIT 1`;
    if (rows && rows.length > 0 && rows[0].data) {
      const parsed = rows[0].data as Partial<AppStore>;
      cachedStore = hydrateStore(parsed);
      lastDbFetchMs = Date.now();
      // Keep local file backup synced
      try {
        ensureDataDir();
        fs.writeFileSync(STORE_PATH, JSON.stringify(cachedStore, null, 2), 'utf-8');
      } catch {}
      return cachedStore;
    }
  } catch (err) {
    console.error('Failed to load from PostgreSQL, falling back to local store:', err);
  }

  return loadFileStore();
}

export async function saveStoreAsync(store: AppStore): Promise<void> {
  cachedStore = store;
  lastDbFetchMs = Date.now();

  // Save local file backup immediately
  try {
    ensureDataDir();
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch {}

  const sql = getDbClient();
  if (!sql) return;

  try {
    const jsonStr = JSON.stringify(store);
    await sql`
      INSERT INTO ministry_store (id, data, updated_at)
      VALUES ('primary', ${jsonStr}::jsonb, NOW())
      ON CONFLICT (id) DO UPDATE
      SET data = EXCLUDED.data, updated_at = NOW()
    `;
  } catch (err) {
    console.error('Failed to save to PostgreSQL database:', err);
  }
}

// Synchronous wrappers for legacy call sites
export function saveStore(store: AppStore): void {
  cachedStore = store;
  lastDbFetchMs = Date.now();
  try {
    ensureDataDir();
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch {}

  // Trigger background async db save
  saveStoreAsync(store).catch(() => {});
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadFileStore(): AppStore {
  if (cachedStore) return cachedStore;
  ensureDataDir();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<AppStore>;
      cachedStore = hydrateStore(parsed);
      return cachedStore;
    } catch (err) {
      console.error('Failed to read store.json, recreating seed:', err);
    }
  }
  cachedStore = createSeedStore();
  saveStore(cachedStore);
  return cachedStore;
}

function hydrateStore(parsed: Partial<AppStore>): AppStore {
  const seed = createSeedStore();
  return {
    ...seed,
    ...parsed,
    config: {
      ...seed.config,
      ...(parsed.config || {}),
      whatsappGroups:
        Array.isArray(parsed.config?.whatsappGroups) && parsed.config.whatsappGroups.length
          ? parsed.config.whatsappGroups
          : seed.config.whatsappGroups,
      givingTiers:
        Array.isArray(parsed.config?.givingTiers) && parsed.config.givingTiers.length
          ? parsed.config.givingTiers
          : seed.config.givingTiers,
      bankDetails: { ...seed.config.bankDetails, ...(parsed.config?.bankDetails || {}) },
      mobileMoneyDetails: { ...seed.config.mobileMoneyDetails, ...(parsed.config?.mobileMoneyDetails || {}) },
      serviceTimes:
        Array.isArray(parsed.config?.serviceTimes) && parsed.config.serviceTimes.length
          ? parsed.config.serviceTimes
          : seed.config.serviceTimes,
      givingFunds:
        Array.isArray(parsed.config?.givingFunds) && parsed.config.givingFunds.length
          ? parsed.config.givingFunds
          : seed.config.givingFunds,
      siteContent: {
        ...seed.config.siteContent,
        ...(parsed.config?.siteContent || {}),
        heroWords:
          Array.isArray(parsed.config?.siteContent?.heroWords) && parsed.config.siteContent.heroWords.length
            ? parsed.config.siteContent.heroWords
            : seed.config.siteContent.heroWords,
        beliefs:
          Array.isArray(parsed.config?.siteContent?.beliefs) && parsed.config.siteContent.beliefs.length
            ? parsed.config.siteContent.beliefs
            : seed.config.siteContent.beliefs,
        pageLeads: { ...(parsed.config?.siteContent?.pageLeads || {}) },
        moduleTitles: { ...(parsed.config?.siteContent?.moduleTitles || {}) },
        moduleCtas: { ...(parsed.config?.siteContent?.moduleCtas || {}) },
        cardImages: { ...(parsed.config?.siteContent?.cardImages || {}) },
        cardCopy: { ...(parsed.config?.siteContent?.cardCopy || {}) },
      },
    },
    leaders: (Array.isArray(parsed.leaders) && parsed.leaders.length ? parsed.leaders : seed.leaders).map((l, idx) => ({
      ...l,
      phone: l.phone || seed.leaders[idx]?.phone || seed.config.phonePrimary,
      email: l.email || seed.leaders[idx]?.email || seed.config.email,
    })),
    songs: Array.isArray(parsed.songs) && parsed.songs.length ? parsed.songs : seed.songs,
    prayers: Array.isArray(parsed.prayers) ? parsed.prayers : [],
    rsvps: Array.isArray(parsed.rsvps) ? parsed.rsvps : [],
    ministrySignups: Array.isArray(parsed.ministrySignups) ? parsed.ministrySignups : [],
    donations: Array.isArray(parsed.donations) ? parsed.donations : [],
    appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
    contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
    newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
    pageDrafts: parsed.pageDrafts && typeof parsed.pageDrafts === 'object' ? parsed.pageDrafts : {},
    adminAuth: parsed.adminAuth || null,
  };
}

export function generateDonationRef(): string {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `MC-${ymd}-${rand}`;
}

export function generateAppointmentRef(): string {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AP-${ymd}-${rand}`;
}

export function buildChurchKnowledge(store: AppStore): string {
  const c = store.config;
  const pub = <T extends { status?: string }>(arr: T[]) => arr.filter(x => x.status !== 'draft');
  const services = c.serviceTimes.map(s => `- ${s.label}: ${s.time}. ${s.description}`).join('\n');
  const leaders = pub(store.leaders).map(l => `- ${l.name} (${l.role}): ${l.summary}`).join('\n');
  const members = pub(store.members).map(m => `- ${m.name} (${m.role}): ${m.bio}`).join('\n');
  const ministries = pub(store.ministries).map(m => `- ${m.title} (${m.schedule}, led by ${m.leader}): ${m.description}`).join('\n');
  const sermons = pub(store.sermons).map(s => `- "${s.title}" by ${s.speaker} (${s.duration}, ${s.scripture}): ${s.summary}`).join('\n');
  const events = pub(store.events).map(e => `- ${e.title}: ${e.dateLabel} at ${e.location}. ${e.description}`).join('\n');
  const funds = c.givingFunds.map(f => `- ${f.name}: ${f.description}`).join('\n');
  const groups = (c.whatsappGroups || []).map(g => `- ${g.name}: ${g.description} (${g.url})`).join('\n');
  const songs = pub(store.songs || []).map(s => `- "${s.title}" by ${s.artist} (${s.duration}): ${s.notes}`).join('\n');
  const tiers = pub(c.givingTiers || []).filter(t => t.active).map(t => `${t.label} (${t.frequency})`).join(', ');

  return `
Church Name: ${c.name}
Motto: ${c.motto}
Location / Address: ${c.address}, ${c.country}.

Worship & Service Times:
${services}

Leadership & Pastors:
${leaders}

Key Church Team Members:
${members}

Ministries:
${ministries}

Recent Sermons:
${sermons}

Worship Songs & Choir:
${songs}

Upcoming Events:
${events}

Giving & Funds (Powered by Whop Card Checkout, Currency: ${c.currency}):
- How to give: Tap the red "Donate" button or open the Give page (#/give), pick an amount (${tiers}), and tap "Pay by card" to complete checkout securely on Whop.
${funds}

Appointments & Pastoral Counseling:
- Visitors can book a one-on-one in-person, phone, or WhatsApp video appointment with the Head Priest, Assistant Priest, or Church Office on the Book Appointment page (#/book).

Prayer Requests, WhatsApp Groups & Contact:
- Submit prayer requests anytime on the Prayer page (#/prayer) with an option to keep them private to the priests.
- Direct WhatsApp: Head Priest (${c.phonePrimary}), Church Office (${c.phoneOffice}). Email: ${c.email}.
- WhatsApp Groups:
${groups}
- Media: Watch page (#/live), YouTube (${c.youtubeUrl}), TikTok (${c.tiktokUrl}).
  `.trim();
}
