import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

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

export interface ChurchServiceTime {
  id: string;
  label: string;
  time: string;
  description: string;
}

export interface GivingFund {
  id: string;
  name: string;
  description: string;
}

export interface WhatsAppGroup {
  id: string;
  name: string;
  description: string;
  url: string;
}

export interface GivingTier {
  id: string;
  label: string;
  amount: number;
  currency: string;
  frequency: 'one-time' | 'monthly';
  description: string;
  whopProductId: string;
  whopCheckoutUrl: string;
  active: boolean;
  status?: 'published' | 'draft';
}

export interface WorshipSong {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: string;
  audioUrl: string;
  videoUrl: string;
  lyricsUrl: string;
  thumbnailUrl: string;
  notes: string;
  source?: 'manual' | 'upload' | 'online';
  status?: 'published' | 'draft';
}

export interface ChurchConfig {
  name: string;
  motto: string;
  address: string;
  city: string;
  country: string;
  email: string;
  phonePrimary: string;
  phoneOffice: string;
  whatsappPrimary: string;
  whatsappOffice: string;
  prayerWhatsapp: string;
  whatsappGroups: WhatsAppGroup[];
  youtubeChannelId: string;
  youtubeUrl: string;
  featuredVideoUrl: string;
  tiktokUrl: string;
  featuredTiktokUrl: string;
  liveScheduled: boolean;
  liveStreamUrl: string;
  liveTitle: string;
  livePlatform: string;
  liveTimeLabel: string;
  currency: string;
  whopCompanyId: string;
  bankDetails: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    branch: string;
  };
  mobileMoneyDetails: {
    mtnCode: string;
    airtelCode: string;
    accountName: string;
  };
  serviceTimes: ChurchServiceTime[];
  givingFunds: GivingFund[];
  givingTiers: GivingTier[];
  siteContent: SiteContent;
}

export interface SiteBelief {
  title: string;
  description: string;
}

export interface SiteContent {
  donateBtnLabel: string;
  askBtnLabel: string;
  heroTitle: string;
  heroPrefix: string;
  heroSuffix: string;
  heroWords: string[];
  heroBgImage: string;
  aboutParagraph: string;
  beliefs: SiteBelief[];
  ministriesHeading: string;
  visitHeading: string;
  visitPrimaryBtn: string;
  visitSecondaryBtn: string;
  giveHeading: string;
  giveParagraph: string;
  giveMeta1: string;
  giveMeta2: string;
  giveMeta3: string;
  givePrimaryBtn: string;
  giveSecondaryBtn: string;
  footerHeading: string;
  footerSubtitle: string;
  subscribePlaceholder: string;
  subscribeBtnLabel: string;
  chatTitle: string;
  chatGreeting: string;
  pageLeads: Record<string, string>;
  moduleTitles: Record<string, string>;
  moduleCtas: Record<string, string>;
  cardImages: Record<string, string>;
  cardCopy: Record<string, { title?: string; subtitle?: string }>;
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  donateBtnLabel: 'Donate',
  askBtnLabel: 'Ask',
  heroTitle: 'Ministry Church',
  heroPrefix: 'A house built on',
  heroSuffix: ', open to everyone.',
  heroWords: ['faith', 'hope', 'love', 'prayer', 'family'],
  heroBgImage: '/assets/hero_jesus_clouds.jpg',
  aboutParagraph: 'Ministry Church began as a prayer circle in a living room. Today we are a congregation that worships together, serves our neighbours, and raises the next generation in faith.',
  beliefs: [
    { title: 'Worship', description: 'Services rooted in scripture, song, and silence.' },
    { title: 'Community', description: 'Small groups that meet through the week.' },
    { title: 'Service', description: 'Practical help for families in need.' },
  ],
  ministriesHeading: 'Ministries',
  visitHeading: 'Visit us',
  visitPrimaryBtn: 'Book an appointment',
  visitSecondaryBtn: 'Location & contact',
  giveHeading: 'Give',
  giveParagraph: 'Choose a giving amount and complete your gift securely by card.',
  giveMeta1: 'Preset giving amounts',
  giveMeta2: 'Secure card checkout',
  giveMeta3: 'Instant thank-you receipt',
  givePrimaryBtn: 'Give now',
  giveSecondaryBtn: 'Book appointment',
  footerHeading: 'Stay connected',
  footerSubtitle: 'Watch online, follow our daily clips, or join a church WhatsApp group.',
  subscribePlaceholder: 'Your email address',
  subscribeBtnLabel: 'Subscribe',
  chatTitle: 'Ask Ministry Church',
  chatGreeting: 'Hi! I can help you with Sunday worship times, giving, pastors, ministries, or prayer requests. What would you like to know?',
  pageLeads: {},
  moduleTitles: {},
  moduleCtas: {},
  cardImages: {},
  cardCopy: {},
};

export interface Leader {
  id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
  summary: string;
  bio: string[];
  photoUrl: string;
  status?: 'published' | 'draft';
}

export interface Member {
  id: string;
  name: string;
  role: string;
  bio: string;
  photoUrl: string;
  status?: 'published' | 'draft';
}

export interface Story {
  id: string;
  name: string;
  detail: string;
  quote: string;
  body: string[];
  photoUrl: string;
  status: 'approved' | 'pending' | 'hidden';
  createdAt: string;
}

export interface Sermon {
  id: string;
  title: string;
  speaker: string;
  series: string;
  duration: string;
  date: string;
  summary: string;
  audioUrl: string;
  videoUrl: string;
  thumbnailUrl: string;
  scripture: string;
  plays: number;
  status?: 'published' | 'draft';
}

export interface VideoItem {
  id: string;
  title: string;
  speaker: string;
  duration: string;
  thumbnailUrl: string;
  videoUrl: string;
  category: string;
  publishedAt: string;
  status?: 'published' | 'draft';
}

export interface ChurchEvent {
  id: string;
  title: string;
  dateLabel: string;
  isoDate: string;
  location: string;
  description: string;
  capacity: number;
  rsvpCount: number;
  requiresRegistration: boolean;
  imageUrl: string;
  status?: 'published' | 'draft';
}

export interface EventRsvp {
  id: string;
  eventId: string;
  eventTitle: string;
  name: string;
  email: string;
  phone: string;
  guests: number;
  note: string;
  status: 'confirmed' | 'cancelled';
  createdAt: string;
}

export interface Ministry {
  id: string;
  slug: string;
  title: string;
  description: string;
  schedule: string;
  leader: string;
  imageUrl: string;
  status?: 'published' | 'draft';
}

export interface MinistrySignup {
  id: string;
  ministryId: string;
  ministryTitle: string;
  name: string;
  email: string;
  phone: string;
  note: string;
  createdAt: string;
}

export interface PrayerRequest {
  id: string;
  name: string;
  contact: string;
  category: string;
  request: string;
  isPrivate: boolean;
  amenCount: number;
  status: 'open' | 'prayed';
  createdAt: string;
}

export interface DonationRecord {
  id: string;
  reference: string;
  amount: number;
  currency: string;
  fund: string;
  frequency: 'one-time' | 'monthly';
  method: 'Mobile money' | 'Card' | 'Bank transfer';
  donorName: string;
  donorEmail: string;
  donorPhone: string;
  provider: string;
  providerRef: string;
  mode: 'sandbox' | 'live';
  status: 'pending' | 'completed' | 'failed';
  createdAt: string;
  confirmedAt?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'new' | 'resolved';
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Appointment {
  id: string;
  reference: string;
  name: string;
  email: string;
  phone: string;
  leader: string;
  topic: string;
  preferredDate: string;
  preferredTime: string;
  meetingType: 'In-person' | 'Phone call' | 'WhatsApp / Video';
  note: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface AdminAuth {
  salt: string;
  hash: string;
  claimedAt: string;
}

export interface AppStore {
  config: ChurchConfig;
  leaders: Leader[];
  members: Member[];
  stories: Story[];
  sermons: Sermon[];
  songs: WorshipSong[];
  videos: VideoItem[];
  events: ChurchEvent[];
  ministries: Ministry[];
  prayers: PrayerRequest[];
  rsvps: EventRsvp[];
  ministrySignups: MinistrySignup[];
  donations: DonationRecord[];
  appointments: Appointment[];
  contacts: ContactMessage[];
  newsletter: NewsletterSubscriber[];
  pageDrafts: Record<string, any>;
  adminAuth: AdminAuth | null;
}

export function createSeedStore(): AppStore {
  return {
    config: {
      name: 'Ministry Church',
      motto: 'A house built on faith, open to everyone.',
      address: 'Ministry Church Grounds, Kampala',
      city: 'Kampala',
      country: 'Uganda',
      email: 'info@ministrychurch.example',
      phonePrimary: '+256 700 000 001',
      phoneOffice: '+256 700 000 002',
      whatsappPrimary: 'https://wa.me/256700000001',
      whatsappOffice: 'https://wa.me/256700000002',
      prayerWhatsapp: '+256700000001',
      whatsappGroups: [
        {
          id: 'main-family',
          name: 'Church Family Group',
          description: 'Sunday announcements, encouragement, and community updates.',
          url: 'https://chat.whatsapp.com/your-church-family-link',
        },
        {
          id: 'prayer-warriors',
          name: 'Prayer Team Group',
          description: 'Daily prayer alerts, midweek reminders, and shared praise reports.',
          url: 'https://chat.whatsapp.com/your-prayer-group-link',
        },
        {
          id: 'youth-fellowship',
          name: 'Youth Fellowship Group',
          description: 'Friday gatherings, camp updates, and mentoring for ages 13–25.',
          url: 'https://chat.whatsapp.com/your-youth-group-link',
        },
      ],
      youtubeChannelId: process.env.YOUTUBE_CHANNEL_ID || '',
      youtubeUrl: 'https://www.youtube.com/@yourchurch',
      featuredVideoUrl: '',
      tiktokUrl: 'https://www.tiktok.com/@yourchurch',
      featuredTiktokUrl: '',
      liveScheduled: false,
      liveStreamUrl: '',
      liveTitle: 'Sunday Morning Worship',
      livePlatform: 'YouTube',
      liveTimeLabel: 'Sundays at 9:00 AM',
      currency: 'UGX',
      whopCompanyId: process.env.WHOP_COMPANY_ID || '',
      bankDetails: {
        bankName: 'Configure in Office Settings',
        accountName: 'Ministry Church',
        accountNumber: 'Available from Church Office',
        branch: 'Kampala Main',
      },
      mobileMoneyDetails: {
        mtnCode: 'Church Office',
        airtelCode: 'Church Office',
        accountName: 'Ministry Church',
      },
      siteContent: JSON.parse(JSON.stringify(DEFAULT_SITE_CONTENT)),
      serviceTimes: [
        {
          id: 'sunday-worship',
          label: 'Sunday service',
          time: '9:00 AM',
          description: 'Songs, scripture, Holy Communion, and a weekly message. Children’s church runs concurrently.',
        },
        {
          id: 'midweek-prayer',
          label: 'Midweek prayer',
          time: 'Wednesday, 6:00 PM',
          description: 'An hour of shared prayer for families, healing, the church, and the nation.',
        },
        {
          id: 'youth-fellowship',
          label: 'Youth fellowship',
          time: 'Friday, 5:30 PM',
          description: 'Fellowship, discussion, music, sport, and mentoring for ages 13–25.',
        },
      ],
      givingFunds: [
        {
          id: 'general',
          name: 'General Tithe & Offering',
          description: 'Supports weekly worship, pastoral care, and day-to-day church ministry.',
        },
        {
          id: 'building',
          name: 'Building Fund',
          description: 'Helps expand and care for our church home and sanctuary.',
        },
        {
          id: 'outreach',
          name: 'Outreach & School Fees',
          description: 'Provides food parcels, home visits, and school fees assistance for vulnerable families.',
        },
        {
          id: 'missions',
          name: 'Missions & Youth Camp',
          description: 'Sponsors youth camp scholarships and community mission trips.',
        },
      ],
      givingTiers: [
        {
          id: 'tier-10000',
          label: 'UGX 10,000',
          amount: 10000,
          currency: 'UGX',
          frequency: 'one-time',
          description: 'Seed offering supporting Sunday worship and prayer.',
          whopProductId: '',
          whopCheckoutUrl: '',
          active: true,
        },
        {
          id: 'tier-20000',
          label: 'UGX 20,000',
          amount: 20000,
          currency: 'UGX',
          frequency: 'one-time',
          description: 'Helps provide outreach supplies and children’s resources.',
          whopProductId: '',
          whopCheckoutUrl: '',
          active: true,
        },
        {
          id: 'tier-50000',
          label: 'UGX 50,000',
          amount: 50000,
          currency: 'UGX',
          frequency: 'one-time',
          description: 'Supports family welfare food parcels and pastoral care.',
          whopProductId: '',
          whopCheckoutUrl: '',
          active: true,
        },
        {
          id: 'tier-100000',
          label: 'UGX 100,000',
          amount: 100000,
          currency: 'UGX',
          frequency: 'one-time',
          description: 'Major gift for the sanctuary building fund and school fees.',
          whopProductId: '',
          whopCheckoutUrl: '',
          active: true,
        },
      ],
    },
    leaders: [
      {
        id: 'rev-samuel',
        name: 'Rev. Samuel Kiwanuka',
        role: 'Head Priest',
        phone: '+256700000001',
        email: 'samuel@ministrychurch.example',
        summary: 'Leads our worship and walks with families through every season of life.',
        bio: [
          'Rev. Samuel has served Ministry Church since its early years. He preaches on Sundays and is available for counsel, home visits, and prayer.',
          'Connect with him directly via WhatsApp or book an appointment for pastoral meetings.',
        ],
        photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'rev-grace',
        name: 'Rev. Grace Namubiru',
        role: 'Assistant Priest',
        phone: '+256700000003',
        email: 'grace@ministrychurch.example',
        summary: 'Oversees our ministries and teaches in the weekly Bible study.',
        bio: [
          'Rev. Grace works closely with the children, youth, and women’s ministries and helps new members find their place.',
          'She leads our midweek Bible teaching and welcomes newcomers every Sunday after service.',
        ],
        photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'david-ssekandi',
        name: 'Mr. David Ssekandi',
        role: 'Church Council Chair',
        phone: '+256700000004',
        email: 'david@ministrychurch.example',
        summary: 'Guides the church’s projects, finances, and welfare work.',
        bio: [
          'David chairs the council that plans and oversees the church’s building project and support for families in need.',
          'He stewards church accountability and community development initiatives.',
        ],
        photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80',
      },
    ],
    members: [
      {
        id: 'grace-namuli',
        name: 'Grace Namuli',
        role: 'Choir leader',
        bio: 'Has led the choir for eight years and trains the youth voices every Saturday.',
        photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'peter-okello',
        name: 'Peter Okello',
        role: 'Head usher',
        bio: 'Welcomes every visitor at the door and keeps Sunday service running smoothly.',
        photoUrl: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'ruth-atim',
        name: 'Ruth Atim',
        role: 'Youth leader',
        bio: 'Runs Friday fellowship and the annual youth camp.',
        photoUrl: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'samuel-kato',
        name: 'Samuel Kato',
        role: 'Church elder',
        bio: 'Visits the sick, counsels couples and chairs the welfare committee.',
        photoUrl: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=800&q=80',
      },
    ],
    stories: [
      {
        id: 'sarah-nakato',
        name: 'Sarah Nakato',
        detail: 'Member since 2018',
        quote: 'I only came in to get out of the rain.',
        body: [
          'I had moved to Kampala for work and knew nobody. One rainy Wednesday I was waiting for a taxi near the church and the door was open, so I stepped inside. A prayer meeting had just started. Nobody asked who I was. Mama Ruth simply moved her bag and made space on the bench.',
          'I have been here since. The women’s group helped me find a room when my landlord sold the plot, and last year I began teaching the Sunday school class. I came in out of the rain, and I stayed because someone moved a bag.',
        ],
        photoUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80',
        status: 'approved',
        createdAt: '2026-01-12T10:00:00.000Z',
      },
      {
        id: 'joseph-mukasa',
        name: 'Joseph Mukasa',
        detail: 'Father of two',
        quote: 'When I lost my job, the men came with food before I asked.',
        body: [
          'I was laid off in March and told no one for two weeks. On the third Saturday three men from the fellowship were at my gate with maize flour, beans, and a bag of rice. I had not said a word to them.',
          'One of them knew a supplier who needed a driver. I started the next month. I still do not know how they found out, and I have never forgotten how they did it.',
        ],
        photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80',
        status: 'approved',
        createdAt: '2026-02-04T10:00:00.000Z',
      },
      {
        id: 'esther-achieng',
        name: 'Esther Achieng',
        detail: 'Youth fellowship',
        quote: 'Fellowship is where I first read the Bible for myself.',
        body: [
          'I grew up going to church because my family did. At youth fellowship the leader handed each of us a Bible and said, read it and tell us what you think. Nobody had ever asked me that.',
          'I argued about Ruth for a whole evening. Now I help lead the group, and I ask the new ones the same question.',
        ],
        photoUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80',
        status: 'approved',
        createdAt: '2026-03-19T10:00:00.000Z',
      },
    ],
    sermons: [
      {
        id: 'walking-in-faith',
        title: 'Walking in faith',
        speaker: 'Rev. Samuel Kiwanuka',
        series: 'Foundations',
        duration: '32 min',
        date: '2026-12-14',
        summary: 'On trusting God when the road ahead is unclear.',
        audioUrl: '',
        videoUrl: '',
        thumbnailUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80',
        scripture: 'Proverbs 3:5–6',
        plays: 0,
      },
      {
        id: 'grace-that-stays',
        title: 'Grace that stays',
        speaker: 'Rev. Grace Namubiru',
        series: 'Forgiveness',
        duration: '28 min',
        date: '2026-12-07',
        summary: 'A short series on forgiveness, part one.',
        audioUrl: '',
        videoUrl: '',
        thumbnailUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80',
        scripture: 'Ephesians 4:32',
        plays: 0,
      },
      {
        id: 'rooted',
        title: 'Rooted',
        speaker: 'Rev. Samuel Kiwanuka',
        series: 'Foundations',
        duration: '35 min',
        date: '2026-11-30',
        summary: 'Building a life on the right foundation.',
        audioUrl: '',
        videoUrl: '',
        thumbnailUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1000&q=80',
        scripture: 'Psalm 1:1–3',
        plays: 0,
      },
      {
        id: 'hope-in-hard-times',
        title: 'Hope in hard times',
        speaker: 'Rev. Grace Namubiru',
        series: 'Family & Hope',
        duration: '24 min',
        date: '2026-11-23',
        summary: 'A message for families under pressure.',
        audioUrl: '',
        videoUrl: '',
        thumbnailUrl: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?auto=format&fit=crop&w=1000&q=80',
        scripture: 'Romans 15:13',
        plays: 0,
      },
    ],
    songs: [
      {
        id: 'song-grace-abounds',
        title: 'Grace Abounds (Live Worship)',
        artist: 'Ministry Church Choir',
        album: 'Sunday Sanctuary Sessions',
        duration: '5:42',
        audioUrl: '',
        videoUrl: '',
        lyricsUrl: '',
        thumbnailUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
        notes: 'Opening praise anthem led every Sunday morning.',
      },
      {
        id: 'song-faith-in-the-storm',
        title: 'Faith in the Storm',
        artist: 'Grace Namuli & Worship Team',
        album: 'Songs of Hope',
        duration: '4:58',
        audioUrl: '',
        videoUrl: '',
        lyricsUrl: '',
        thumbnailUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80',
        notes: 'Prayer and reflection song from our midweek worship night.',
      },
      {
        id: 'song-house-of-peace',
        title: 'House of Peace',
        artist: 'Youth Worship Collective',
        album: 'Friday Fellowship Live',
        duration: '6:10',
        audioUrl: '',
        videoUrl: '',
        lyricsUrl: '',
        thumbnailUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80',
        notes: 'Closing worship chorus from Youth Camp.',
      },
    ],
    videos: [
      {
        id: 'vid-1',
        title: 'Living with Unshakable Faith',
        speaker: 'Rev. Samuel Kiwanuka',
        duration: '1:08:24',
        thumbnailUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
        videoUrl: '',
        category: 'Sunday Service',
        publishedAt: '2026-12-14',
      },
      {
        id: 'vid-2',
        title: 'Sunday Praise & Choir Ministry',
        speaker: 'Grace Namuli & Church Choir',
        duration: '34:12',
        thumbnailUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
        videoUrl: '',
        category: 'Worship',
        publishedAt: '2026-12-07',
      },
      {
        id: 'vid-3',
        title: 'Overcoming in Times of Difficulty',
        speaker: 'Rev. Grace Namubiru',
        duration: '48:50',
        thumbnailUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
        videoUrl: '',
        category: 'Teaching',
        publishedAt: '2026-11-30',
      },
      {
        id: 'vid-4',
        title: 'Community Thanksgiving & Family Day',
        speaker: 'Church Community',
        duration: '22:45',
        thumbnailUrl: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80',
        videoUrl: '',
        category: 'Events',
        publishedAt: '2026-11-22',
      },
    ],
    events: [
      {
        id: 'youth-camp',
        title: 'Youth camp',
        dateLabel: 'Friday 13 to Sunday 15 November',
        isoDate: '2027-11-13',
        location: 'Church grounds',
        description: 'Three days of worship, teaching, sport and fellowship for ages 13 to 25. Registration is open.',
        capacity: 120,
        rsvpCount: 0,
        requiresRegistration: true,
        imageUrl: 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'harvest-sunday',
        title: 'Harvest Sunday',
        dateLabel: 'Sunday 22 November, 9:00 AM',
        isoDate: '2027-11-22',
        location: 'Main sanctuary',
        description: 'A thanksgiving service where families bring gifts from their harvest, shared afterwards with neighbours in need.',
        capacity: 400,
        rsvpCount: 0,
        requiresRegistration: true,
        imageUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'family-day',
        title: 'Family day',
        dateLabel: 'Saturday 5 December, 11:00 AM',
        isoDate: '2027-12-05',
        location: 'Church grounds',
        description: 'Games, food and prayer for the whole family, with a children’s corner and a free health check.',
        capacity: 300,
        rsvpCount: 0,
        requiresRegistration: true,
        imageUrl: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'prayer-week',
        title: 'Prayer week',
        dateLabel: 'Monday 7 to Friday 11 December, 6:00 AM',
        isoDate: '2027-12-07',
        location: 'Main sanctuary & Online',
        description: 'Morning prayer every day before work and school. Come for ten minutes or stay for the full hour.',
        capacity: 250,
        rsvpCount: 0,
        requiresRegistration: false,
        imageUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80',
      },
    ],
    ministries: [
      {
        id: 'children',
        slug: 'children',
        title: 'Children',
        description: 'Sunday school, holiday programs and a safe, joyful place to learn about God.',
        schedule: 'Sundays, 9:00 AM',
        leader: 'Sarah Nakato',
        imageUrl: 'https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'youth',
        slug: 'youth',
        title: 'Youth',
        description: 'Friday fellowship, mentoring, sport and an annual camp for ages 13 to 25.',
        schedule: 'Fridays, 5:30 PM',
        leader: 'Ruth Atim',
        imageUrl: 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'women',
        slug: 'women',
        title: 'Women',
        description: 'Prayer, counsel and practical support, including a small enterprise group.',
        schedule: 'Saturdays, 2:00 PM',
        leader: 'Rev. Grace Namubiru',
        imageUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'men',
        slug: 'men',
        title: 'Men',
        description: 'Fellowship, accountability and leadership formation for fathers and sons.',
        schedule: 'First Saturday, 8:00 AM',
        leader: 'Samuel Kato',
        imageUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80',
      },
      {
        id: 'outreach',
        slug: 'outreach',
        title: 'Outreach',
        description: 'Home visits, food drives and school support for families in need.',
        schedule: 'Third Saturday, 9:00 AM',
        leader: 'Mr. David Ssekandi',
        imageUrl: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=800&q=80',
      },
    ],
    prayers: [],
    rsvps: [],
    ministrySignups: [],
    donations: [],
    appointments: [],
    contacts: [],
    newsletter: [],
    pageDrafts: {},
    adminAuth: null,
  };
}

let cachedStore: AppStore | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadStore(): AppStore {
  if (cachedStore) return cachedStore;
  ensureDataDir();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<AppStore>;
      const seed = createSeedStore();
      cachedStore = {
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
            ...DEFAULT_SITE_CONTENT,
            ...(parsed.config?.siteContent || {}),
            heroWords:
              Array.isArray(parsed.config?.siteContent?.heroWords) && parsed.config.siteContent.heroWords.length
                ? parsed.config.siteContent.heroWords
                : DEFAULT_SITE_CONTENT.heroWords,
            beliefs:
              Array.isArray(parsed.config?.siteContent?.beliefs) && parsed.config.siteContent.beliefs.length
                ? parsed.config.siteContent.beliefs
                : DEFAULT_SITE_CONTENT.beliefs,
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
      return cachedStore;
    } catch (err) {
      console.error('Failed to read store.json, recreating seed:', err);
    }
  }
  cachedStore = createSeedStore();
  saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(store: AppStore): void {
  ensureDataDir();
  cachedStore = store;
  const tmpPath = path.resolve(DATA_DIR, `store.${crypto.randomUUID()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep) || !STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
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
- How to give: Tap the red "Donate" button or open the Give page (#/give), pick a preset giving amount (${tiers}), and tap "Pay by card" to complete checkout securely on Whop.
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
