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
  heroWords: Array<[string, string] | any>;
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

export interface Leader {
  id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
  summary: string;
  bio: string[];
  photoUrl: string;
  status?: string;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  bio: string;
  photoUrl: string;
  status?: string;
}

export interface Story {
  id: string;
  name: string;
  detail: string;
  quote: string;
  body: string[];
  photoUrl: string;
  status?: string;
  createdAt?: string;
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
  status?: string;
  plays?: number;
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
  status?: string;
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
  status?: string;
}

export interface Ministry {
  id: string;
  slug: string;
  title: string;
  description: string;
  schedule: string;
  leader: string;
  imageUrl: string;
  status?: string;
}

export interface PrayerRequest {
  id: string;
  name: string;
  contact: string;
  category: string;
  request: string;
  isPrivate: boolean;
  status: 'open' | 'prayed';
  createdAt: string;
  amenCount?: number;
}

export interface EventRsvp {
  id: string;
  eventId: string;
  name: string;
  phone: string;
  email: string;
  guests: number;
  note: string;
  createdAt: string;
  eventTitle?: string;
  status?: string;
}

export interface MinistrySignup {
  id: string;
  ministryId: string;
  ministryTitle: string;
  name: string;
  phone: string;
  email: string;
  note: string;
  createdAt: string;
}

export interface DonationRecord {
  id: string;
  reference: string;
  amount: number;
  currency: string;
  frequency: 'one-time' | 'monthly';
  fund: string;
  donorName: string;
  donorEmail: string;
  donorPhone?: string;
  method: 'Card' | 'Bank' | 'Mobile Money';
  status: 'pending' | 'completed' | 'failed';
  mode?: 'sandbox' | 'live';
  confirmedAt?: string;
  providerRef?: string;
  provider?: string;
  createdAt: string;
}

export interface Appointment {
  id: string;
  reference: string;
  name: string;
  phone: string;
  email: string;
  leader: string;
  topic: string;
  preferredDate: string;
  preferredTime: string;
  meetingType: string;
  note: string;
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled' | 'pending';
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'new' | 'read';
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name?: string;
  createdAt: string;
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
  adminAuth: { salt: string; hash: string; claimedAt: string } | null;
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  donateBtnLabel: 'Donate',
  askBtnLabel: 'Ask',
  heroTitle: 'Ministry Church',
  heroPrefix: 'A house built on',
  heroSuffix: 'open to everyone.',
  heroWords: [['faith', '#e8590c'], ['hope', '#1971c2'], ['love', '#d6254a'], ['prayer', '#b87700'], ['family', '#2b8a3e']],
  heroBgImage: '',
  aboutParagraph: 'Ministry Church is a worshipping community that prays together, serves its neighbours and walks with people through every season of life.',
  beliefs: [
    { title: 'Scripture & Truth', description: 'Grounded in the Holy Scriptures as our guide for faith, life and community.' },
    { title: 'Open Table', description: 'All are welcome in our fellowship, regardless of where they are on their spiritual journey.' },
    { title: 'Active Compassion', description: 'Putting our faith into action through prayer, pastoral care and community outreach.' }
  ],
  ministriesHeading: 'Our Ministries',
  visitHeading: 'Plan Your Visit',
  visitPrimaryBtn: 'Service times',
  visitSecondaryBtn: 'Book appointment',
  giveHeading: 'Support Our Mission',
  giveParagraph: 'Your generosity sustains our sanctuary, worship ministry, and community outreach programs.',
  giveMeta1: 'Secure Card Giving',
  giveMeta2: 'Instant Receipts',
  giveMeta3: 'Direct Church Support',
  givePrimaryBtn: 'Give online',
  giveSecondaryBtn: 'View giving funds',
  footerHeading: 'Ministry Church',
  footerSubtitle: 'A house built on faith, open to everyone.',
  subscribePlaceholder: 'Your email address',
  subscribeBtnLabel: 'Subscribe',
  chatTitle: 'Ask Ministry Church',
  chatGreeting: 'Hello! I am your assistant for Ministry Church. Ask me about service times, giving, events, sermons, or prayer requests.',
  pageLeads: {},
  moduleTitles: {},
  moduleCtas: {},
  cardImages: {},
  cardCopy: {}
};

export function createSeedStore(): AppStore {
  return {
    config: {
      name: 'Ministry Church',
      motto: 'A house built on faith, open to everyone.',
      address: 'Plot 14, Sanctuary Way, Kampala',
      city: 'Kampala',
      country: 'Uganda',
      email: 'office@ministrychurch.example',
      phonePrimary: '+256700000001',
      phoneOffice: '+256700000002',
      whatsappPrimary: 'https://wa.me/256700000001',
      whatsappOffice: 'https://wa.me/256700000002',
      prayerWhatsapp: '+256700000001',
      whatsappGroups: [
        { id: 'wa-1', name: 'Church Family & Sunday Updates', description: 'Weekly announcements and encouraging devotionals.', url: 'https://chat.whatsapp.com/example1' },
        { id: 'wa-2', name: 'Prayer & Intercession Circle', description: 'Daily prayer requests and community prayer prompts.', url: 'https://chat.whatsapp.com/example2' },
        { id: 'wa-3', name: 'Youth & Young Adults Fellowship', description: 'Friday fellowship and upcoming youth camp updates.', url: 'https://chat.whatsapp.com/example3' }
      ],
      youtubeChannelId: 'UC_example_channel',
      youtubeUrl: 'https://www.youtube.com/@MinistryChurch',
      featuredVideoUrl: '',
      tiktokUrl: 'https://www.tiktok.com/@ministrychurch',
      featuredTiktokUrl: '',
      liveScheduled: true,
      liveStreamUrl: '',
      liveTitle: 'Sunday Morning Worship & Communion',
      livePlatform: 'YouTube',
      liveTimeLabel: 'Sundays at 9:00 AM',
      currency: 'UGX',
      whopCompanyId: '',
      bankDetails: {
        bankName: 'Stanbic Bank Uganda',
        accountName: 'Ministry Church Kampala',
        accountNumber: '9030001234567',
        branch: 'Main Branch'
      },
      mobileMoneyDetails: {
        mtnCode: '*165*2# (Merchant: Ministry Church)',
        airtelCode: '*185*9# (Merchant: Ministry Church)',
        accountName: 'Ministry Church Office'
      },
      serviceTimes: [
        { id: 'st-1', label: 'Sunday Worship Service', time: '9:00 AM – 11:30 AM', description: 'Main sanctuary worship, choir, scripture and communion.' },
        { id: 'st-2', label: 'Sunday School & Youth Church', time: '9:30 AM – 11:00 AM', description: 'Age-appropriate biblical lessons and activities for children and teens.' },
        { id: 'st-3', label: 'Wednesday Midweek Prayer', time: '6:00 PM – 7:30 PM', description: 'Deep scripture study, testimony and corporate prayer.' },
        { id: 'st-4', label: 'Friday Evening Fellowship', time: '5:30 PM – 7:00 PM', description: 'Youth worship, acoustic praise and testimony circle.' }
      ],
      givingFunds: [
        { id: 'gf-1', name: 'General Tithe & Offering', description: 'Supports weekly worship, pastoral care and church operations.' },
        { id: 'gf-2', name: 'Sanctuary & Building Fund', description: 'Dedicated to sanctuary improvements and facility upkeep.' },
        { id: 'gf-3', name: 'Outreach & Family Welfare', description: 'Provides food parcels, school support and home visits for families in need.' },
        { id: 'gf-4', name: 'Youth & Children Ministry', description: 'Funds camps, Sunday school materials and youth mentoring.' }
      ],
      givingTiers: [],
      siteContent: DEFAULT_SITE_CONTENT,
    },
    leaders: [
      { id: 'samuel-kiwanuka', name: 'Rev. Samuel Kiwanuka', role: 'Head Priest', phone: '+256700000001', email: 'samuel@ministrychurch.example', summary: 'Leads our worship and walks with families through every season of life.', bio: ['Rev. Samuel has served in pastoral ministry for over twenty years, focusing on biblical teaching, marriage counseling and church growth.', 'He lives in Kampala with his wife and three children.'], photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'grace-namubiru', name: 'Rev. Grace Namubiru', role: 'Assistant Priest', phone: '+256700000003', email: 'grace@ministrychurch.example', summary: 'Coordinates prayer ministries, women’s fellowship and pastoral care.', bio: ['Rev. Grace oversees our prayer chain, home visitation teams and counseling programs.', 'She has a passion for discipleship and community welfare.'], photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'david-ssekandi', name: 'Mr. David Ssekandi', role: 'Church Warden & Outreach', phone: '+256700000004', email: 'david@ministrychurch.example', summary: 'Directs community outreach, food drives and property care.', bio: ['David has been a member of Ministry Church for thirty years and coordinates our volunteer relief and community service days.'], photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80', status: 'published' }
    ],
    members: [
      { id: 'grace-namuli', name: 'Grace Namuli', role: 'Choir Director', bio: 'Leads our Sunday choir and vocal ensemble.', photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'peter-okello', name: 'Peter Okello', role: 'Youth Leader', bio: 'Coordinates Friday youth gatherings and sports outreach.', photoUrl: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'ruth-atim', name: 'Ruth Atim', role: 'Sunday School Superintendent', bio: 'Oversees children’s ministry and holiday Bible camps.', photoUrl: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'samuel-kato', name: 'Samuel Kato', role: 'Media & Sound Director', bio: 'Manages live broadcasting, audio recording and website.', photoUrl: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=800&q=80', status: 'published' }
    ],
    stories: [
      { id: 'sarah-nakato', name: 'Sarah Nakato', detail: 'Member since 2018', quote: 'When our family lost our home in the floods, the church showed up with food, shelter and constant prayer.', body: ['We had nowhere to go after the heavy rains washed away our lower rooms. Within hours of calling the church office, Rev. Grace arrived with volunteers.', 'They helped us salvage our belongings and hosted us with a welcoming family in the parish until we rebuilt. I have never doubted God’s care since.'], photoUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'joseph-mukasa', name: 'Joseph Mukasa', detail: 'Choir member', quote: 'Joining the choir gave me a second family and a deeper joy in worship.', body: ['I used to sit quietly in the back row and leave immediately after the blessing. One Sunday, someone invited me to tea after service.', 'That led to joining the tenor section. Now singing praises every Sunday is the highlight of my week.'], photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'esther-achieng', name: 'Esther Achieng', detail: 'Youth fellowship', quote: 'Fellowship is where I first read the Bible for myself.', body: ['I grew up going to church because my family did. At youth fellowship the leader handed each of us a Bible and said, read it and tell us what you think. Nobody had ever asked me that.', 'I argued about Ruth for a whole evening. Now I help lead the group, and I ask the new ones the same question.'], photoUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80', status: 'published' }
    ],
    sermons: [
      { id: 'walking-in-faith', title: 'Walking in faith', speaker: 'Rev. Samuel Kiwanuka', series: 'Foundations', duration: '32 min', date: '2026-12-14', summary: 'On trusting God when the road ahead is unclear.', audioUrl: '', videoUrl: '', thumbnailUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', scripture: 'Proverbs 3:5–6', status: 'published' },
      { id: 'grace-that-stays', title: 'Grace that stays', speaker: 'Rev. Grace Namubiru', series: 'Forgiveness', duration: '28 min', date: '2026-12-07', summary: 'A short series on forgiveness, part one.', audioUrl: '', videoUrl: '', thumbnailUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80', scripture: 'Ephesians 4:32', status: 'published' },
      { id: 'rooted', title: 'Rooted', speaker: 'Rev. Samuel Kiwanuka', series: 'Foundations', duration: '35 min', date: '2026-11-30', summary: 'Building a life on the right foundation.', audioUrl: '', videoUrl: '', thumbnailUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1000&q=80', scripture: 'Psalm 1:1–3', status: 'published' },
      { id: 'hope-in-hard-times', title: 'Hope in hard times', speaker: 'Rev. Grace Namubiru', series: 'Family & Hope', duration: '24 min', date: '2026-11-23', summary: 'A message for families under pressure.', audioUrl: '', videoUrl: '', thumbnailUrl: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?auto=format&fit=crop&w=1000&q=80', scripture: 'Romans 15:13', status: 'published' }
    ],
    songs: [
      { id: 'song-grace-abounds', title: 'Grace Abounds (Live Worship)', artist: 'Ministry Church Choir', album: 'Sunday Sanctuary Sessions', duration: '5:42', audioUrl: '', videoUrl: '', lyricsUrl: '', thumbnailUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80', notes: 'Opening praise anthem led every Sunday morning.', status: 'published' },
      { id: 'song-faith-in-the-storm', title: 'Faith in the Storm', artist: 'Grace Namuli & Worship Team', album: 'Songs of Hope', duration: '4:58', audioUrl: '', videoUrl: '', lyricsUrl: '', thumbnailUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80', notes: 'Prayer and reflection song from our midweek worship night.', status: 'published' },
      { id: 'song-house-of-peace', title: 'House of Peace', artist: 'Youth Worship Collective', album: 'Friday Fellowship Live', duration: '6:10', audioUrl: '', videoUrl: '', lyricsUrl: '', thumbnailUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80', notes: 'Closing worship chorus from Youth Camp.', status: 'published' }
    ],
    videos: [
      { id: 'vid-1', title: 'Living with Unshakable Faith', speaker: 'Rev. Samuel Kiwanuka', duration: '1:08:24', thumbnailUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80', videoUrl: '', category: 'Sunday Service', publishedAt: '2026-12-14', status: 'published' },
      { id: 'vid-2', title: 'Sunday Praise & Choir Ministry', speaker: 'Grace Namuli & Church Choir', duration: '34:12', thumbnailUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80', videoUrl: '', category: 'Worship', publishedAt: '2026-12-07', status: 'published' },
      { id: 'vid-3', title: 'Overcoming in Times of Difficulty', speaker: 'Rev. Grace Namubiru', duration: '48:50', thumbnailUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80', videoUrl: '', category: 'Teaching', publishedAt: '2026-11-30', status: 'published' },
      { id: 'vid-4', title: 'Community Thanksgiving & Family Day', speaker: 'Church Community', duration: '22:45', thumbnailUrl: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80', videoUrl: '', category: 'Events', publishedAt: '2026-11-22', status: 'published' }
    ],
    events: [
      { id: 'youth-camp', title: 'Youth camp', dateLabel: 'Friday 13 to Sunday 15 November', isoDate: '2027-11-13', location: 'Church grounds', description: 'Three days of worship, teaching, sport and fellowship for ages 13 to 25. Registration is open.', capacity: 120, rsvpCount: 0, requiresRegistration: true, imageUrl: 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'harvest-sunday', title: 'Harvest Sunday', dateLabel: 'Sunday 22 November, 9:00 AM', isoDate: '2027-11-22', location: 'Main sanctuary', description: 'A thanksgiving service where families bring gifts from their harvest, shared afterwards with neighbours in need.', capacity: 400, rsvpCount: 0, requiresRegistration: true, imageUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'family-day', title: 'Family day', dateLabel: 'Saturday 5 December, 11:00 AM', isoDate: '2027-12-05', location: 'Church grounds', description: 'Games, food and prayer for the whole family, with a children’s corner and a free health check.', capacity: 300, rsvpCount: 0, requiresRegistration: true, imageUrl: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'prayer-week', title: 'Prayer week', dateLabel: 'Monday 7 to Friday 11 December, 6:00 AM', isoDate: '2027-12-07', location: 'Main sanctuary & Online', description: 'Morning prayer every day before work and school. Come for ten minutes or stay for the full hour.', capacity: 250, rsvpCount: 0, requiresRegistration: false, imageUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80', status: 'published' }
    ],
    ministries: [
      { id: 'children', slug: 'children', title: 'Children', description: 'Sunday school, holiday programs and a safe, joyful place to learn about God.', schedule: 'Sundays, 9:00 AM', leader: 'Sarah Nakato', imageUrl: 'https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'youth', slug: 'youth', title: 'Youth', description: 'Friday fellowship, mentoring, sport and an annual camp for ages 13 to 25.', schedule: 'Fridays, 5:30 PM', leader: 'Ruth Atim', imageUrl: 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'women', slug: 'women', title: 'Women', description: 'Prayer, counsel and practical support, including a small enterprise group.', schedule: 'Saturdays, 2:00 PM', leader: 'Rev. Grace Namubiru', imageUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'men', slug: 'men', title: 'Men', description: 'Fellowship, accountability and leadership formation for fathers and sons.', schedule: 'First Saturday, 8:00 AM', leader: 'Samuel Kato', imageUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80', status: 'published' },
      { id: 'outreach', slug: 'outreach', title: 'Outreach', description: 'Home visits, food drives and school support for families in need.', schedule: 'Third Saturday, 9:00 AM', leader: 'Mr. David Ssekandi', imageUrl: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=800&q=80', status: 'published' }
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
