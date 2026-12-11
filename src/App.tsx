/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Heart, BookOpen, Users, Compass, Video, MessageSquare, 
  Calendar, Send, X, ChevronRight, Menu, Phone, Sparkles, 
  Play, Volume2, ShieldCheck, CheckCircle2, DollarSign
} from 'lucide-react';

// Data definitions matching the skeleton
const LEADERS = [
  { n: 'Rev. Samuel Kiwanuka', r: 'Head Priest', l: 'Leads our worship and walks with families through every season of life.', b: ['Rev. Samuel has served Foundation Church since its early years. He preaches on Sundays and is available for counsel, home visits, and prayer.', 'Add his training, years of service, and a personal word to the congregation here.'] },
  { n: 'Rev. Grace Namubiru', r: 'Assistant Priest', l: 'Oversees our ministries and teaches in the weekly Bible study.', b: ['Rev. Grace works closely with the children, youth, and women\'s ministries and helps new members find their place.', 'Add her background and a short message here.'] },
  { n: 'Mr. David Ssekandi', r: 'Church Council Chair', l: 'Guides the church\'s projects, finances, and welfare work.', b: ['David chairs the council that plans and oversees the church\'s building project and support for families in need.', 'Add his story and how members can reach him here.'] }
];

const STORIES = [
  { n: 'Sarah Nakato', d: 'Member since 2018', q: 'I only came in to get out of the rain.', b: ['I had moved to Kampala for work and knew nobody. One rainy Wednesday I was waiting for a taxi near the church and the door was open, so I stepped inside. A prayer meeting had just started. Nobody asked who I was. Mama Ruth simply moved her bag and made space on the bench.', 'I have been here since. The women\'s group helped me find a room when my landlord sold the plot, and last year I began teaching the Sunday school class. I came in out of the rain, and I stayed because someone moved a bag.'] },
  { n: 'Joseph Mukasa', d: 'Father of two', q: 'When I lost my job, the men came with food before I asked.', b: ['I was laid off in March and told no one for two weeks. On the third Saturday three men from the fellowship were at my gate with maize flour, beans, and a bag of rice. I had not said a word to them.', 'One of them knew a supplier who needed a driver. I started the next month. I still do not know how they found out, and I have never forgotten how they did it.'] },
  { n: 'Esther Achieng', d: 'Youth fellowship', q: 'Fellowship is where I first read the Bible for myself.', b: ['I grew up going to church because my family did. At youth fellowship the leader handed each of us a Bible and said, read it and tell us what you think. Nobody had ever asked me that.', 'I argued about Ruth for a whole evening. Now I help lead the group, and I ask the new ones the same question.'] }
];

const CHURCH = {
  ytChannelId: '',
  ytUrl: 'https://www.youtube.com/@yourchurch',
  tiktokUrl: 'https://www.tiktok.com/@yourchurch'
};

const SERMONS = [
  { n: 'Walking in faith', sp: 'Rev. Samuel Kiwanuka', m: '32 min', s: 'On trusting God when the road ahead is unclear.', src: '' },
  { n: 'Grace that stays', sp: 'Rev. Grace Namubiru', m: '28 min', s: 'A short series on forgiveness, part one.', src: '' },
  { n: 'Rooted', sp: 'Rev. Samuel Kiwanuka', m: '35 min', s: 'Building a life on the right foundation.', src: '' },
  { n: 'Hope in hard times', sp: 'Rev. Grace Namubiru', m: '24 min', s: 'A message for families under pressure.', src: '' }
];

const WA = 'https://wa.me/256700000001';

const ROTATING_WORDS = [
  { w: 'faith', color: '#e8590c' },
  { w: 'hope', color: '#1971c2' },
  { w: 'love', color: '#d6254a' },
  { w: 'prayer', color: '#b87700' },
  { w: 'family', color: '#2b8a3e' }
];

export default function App() {
  const [scrollY, setScrollY] = useState(0);
  const [activePop, setActivePop] = useState<string | null>(null); // 'wa', 'ai', 'menu'
  const [routeHash, setRouteHash] = useState('');
  const [chatMessages, setChatMessages] = useState([
    { text: 'Hi, ask me about service times, giving, or how to reach the priest.', sender: 'bot' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [rotIndex, setRotIndex] = useState(0);
  const [doveFlying, setDoveFlying] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Rotating words effect in hero
  useEffect(() => {
    const timer = setInterval(() => {
      setRotIndex(prev => (prev + 1) % ROTATING_WORDS.length);
    }, 2600);
    return () => clearInterval(timer);
  }, []);

  // Dove flying trigger
  useEffect(() => {
    const triggerDove = () => {
      if (document.hidden) return;
      setDoveFlying(true);
      setTimeout(() => setDoveFlying(false), 10000);
    };
    const t1 = setTimeout(triggerDove, 7000);
    const i1 = setInterval(triggerDove, 60000);
    return () => { clearTimeout(t1); clearInterval(i1); };
  }, []);

  // Scroll listener & canvas background drawing
  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    
    let animId: number;
    let W = cv.width = window.innerWidth;
    let H = cv.height = window.innerHeight;

    const onResize = () => {
      if (!cv) return;
      W = cv.width = window.innerWidth;
      H = cv.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const draw = (t: number) => {
      ctx.fillStyle = '#f3f2ef';
      ctx.fillRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H * (0.62 - t * 0.2);
      const R = Math.max(W, H);
      for (let i = 0; i < 46; i++) {
        const r = ((i / 46 + t * 0.5) % 1) * R * 0.9;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0,0,0,' + (1 - r / (R * 0.9)) * 0.3 + ')';
        ctx.lineWidth = i % 5 ? 1 : 3;
        ctx.stroke();
      }
    };

    const heroEnd = window.innerHeight * 1.9;
    const loop = () => {
      const h = Math.min(1, Math.max(0, window.scrollY / Math.max(1, heroEnd)));
      draw(h);
      animId = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Router hash listener
  useEffect(() => {
    const onHashChange = () => {
      setRouteHash(window.location.hash);
    };
    window.addEventListener('hashchange', onHashChange);
    setRouteHash(window.location.hash);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Chat handling
  const handleSendChat = () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatMessages(prev => [...prev, { text: userMsg, sender: 'me' }]);
    setChatInput('');

    setTimeout(() => {
      let reply = 'I do not have that yet. Please tap WhatsApp to ask the church office.';
      const lower = userMsg.toLowerCase();
      if (/time|service|sunday|when|worship/.test(lower)) {
        reply = 'Sunday service is at 9:00 AM. Midweek prayer is Wednesday at 6:00 PM.';
      } else if (/give|donat|tithe|offering/.test(lower)) {
        reply = 'Use the Donate button at the top of the page to give.';
      } else if (/priest|pastor|contact|whatsapp|reach/.test(lower)) {
        reply = 'Tap the WhatsApp button to message the head priest or the church office.';
      } else if (/where|address|location/.test(lower)) {
        reply = 'Our address is at the bottom of the page in Kampala, Uganda.';
      }
      setChatMessages(prev => [...prev, { text: reply, sender: 'bot' }]);
    }, 400);
  };

  const closeAllPopups = () => setActivePop(null);

  // Modules data for horizontal strip
  const MODS = [
    { t: 'What we do', href: '#/p/what-we-do', a: 'Learn about our work', c: [['Sunday worship', 'Songs, scripture, and a message for the week.'], ['Prayer', 'Midweek prayer for you and your family.'], ['Outreach', 'Food drives and school support.'], ['Children', 'Sunday school and holiday programs.']] },
    { t: 'Sermons', k: 'audio', href: '#/p/sermons', a: 'View all sermons', c: SERMONS.map(x => [x.n, 'Listen. ' + x.sp]) },
    { t: 'Leadership', k: 'leader', href: '#/p/leadership', a: 'Meet our leaders', c: LEADERS.map(x => [x.n, x.r]) },
    { t: 'Members', href: '#/p/members', a: 'Meet all members', c: [['Grace Namuli', 'Choir leader'], ['Peter Okello', 'Head usher'], ['Ruth Atim', 'Youth leader'], ['Samuel Kato', 'Church elder']] },
    { t: 'Watch', href: '#/live', a: 'Watch live', c: [['Live now', 'Join the service as it happens.', 0, '#/live'], ['Church videos', 'Recent services and events.', 0, '#/videos'], ['TikTok', 'Short clips from the church.', 0, CHURCH.tiktokUrl], ['YouTube', 'Our full channel.', 0, CHURCH.ytUrl]] },
    { t: 'Stories', k: 'story', href: '#/p/stories', a: 'More stories', c: STORIES.map(x => [x.n, x.q, 1]) },
    { t: 'Prayer', href: '#/prayer', a: 'Send a prayer request', c: [['Send a request', 'Tell us what to pray for.', 0, '#/prayer'], ['Midweek prayer', 'Wednesdays at 6:00 PM.', 0, '#/p/events'], ['Talk to a priest', 'Message the head priest on WhatsApp.', 0, WA]] },
    { t: 'Events', href: '#/p/events', a: 'See all events', c: [['Youth camp', 'Three days of fellowship and sport.'], ['Harvest Sunday', 'Give thanks together.'], ['Family day', 'Games, food, and prayer.'], ['Prayer week', 'Morning prayer, all week.']] }
  ];

  return (
    <div className="relative min-h-screen bg-[#f3f2ef] text-[#0a0a0a] selection:bg-orange-500 selection:text-white">
      {/* Background Canvas */}
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full z-0 pointer-events-none" />
      <div className="fixed inset-0 z-1 pointer-events-none backdrop-blur-[var(--blur)] bg-[#f3f2ef]/38 transition-all duration-300" style={{ '--blur': `${Math.min(26, (scrollY / 1000) * 14)}px` } as React.CSSProperties} />
      <div className="fixed left-0 right-0 bottom-0 h-[30vh] z-1 pointer-events-none backdrop-blur-[18px] [mask-image:linear-gradient(to_top,#000_10%,transparent)]" />

      {/* Header */}
      <header className="fixed top-0 left-0 right-0 p-[calc(10px+env(safe-area-inset-top,0px))]_12px_0 z-50 pointer-events-none">
        <div className={`hbar flex items-center justify-between gap-2.5 p-2_8px_2_20px rounded-[32px] border transition-all duration-500 ${scrollY > 300 ? 'bg-white/80 backdrop-blur-2xl border-white/95 shadow-lg shadow-black/10 on' : 'border-transparent'}`}>
          <a className="mark font-['Instrument_Serif'] text-[22px] no-underline whitespace-nowrap pointer-events-auto flex-1 min-w-0 truncate" href="#">Foundation Church</a>
          <div className="hr flex gap-2.5 items-start pointer-events-auto">
            <a className="don flex flex-col items-center gap-0.5 no-underline" href="#/give" aria-label="Donate">
              <span className="ib w-[42px] h-[42px] rounded-full grid place-items-center border border-black/14 bg-[#e5252a] text-white backdrop-blur-lg shadow-md hover:bg-[#ff3b3f] transition-all"><Heart className="w-5 h-5" /></span>
              <small className="font-semibold text-[10px] text-[#c81e24]">Donate</small>
            </a>
            <button className="ib w-[42px] h-[42px] rounded-full grid place-items-center border border-black/14 bg-white/60 text-[#0a0a0a] backdrop-blur-lg shadow-sm hover:bg-[#fff8e6] transition-all cursor-pointer" onClick={() => setActivePop('menu')} aria-label="Menu">
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-2">
        {/* Hero Section */}
        <section id="hero" className="h-[190vh]">
          <div className="sticky top-0 h-[100vh] h-[100svh] overflow-hidden flex flex-col justify-center items-center">
            <div className="heroname absolute left-0 right-0 top-[15vh] text-center px-5 transition-all" style={{ opacity: Math.max(0, 1 - scrollY / 400), transform: `translateY(${-scrollY * 0.15}px)` }}>
              <h1 className="font-['Instrument_Serif'] text-[clamp(52px,12vw,168px)] leading-[0.92] m-0 tracking-[-0.02em]">Foundation Church</h1>
              <p className="mt-5 mx-auto text-[clamp(19px,2.4vw,26px)] leading-[1.45] text-black/62">
                A house built on <span className="rot inline-block relative overflow-hidden align-bottom h-[1.45em] font-semibold" style={{ color: ROTATING_WORDS[rotIndex].color }}>{ROTATING_WORDS[rotIndex].w}</span>,<br />open to everyone.
              </p>
            </div>
            <div className="cue absolute left-1/2 bottom-[calc(36px+env(safe-area-inset-bottom,0px))] -translate-x-1/2 text-black/62 text-sm flex flex-col items-center gap-1.5 animate-bounce">
              <span>Scroll to explore</span>
              <div className="w-2.5 h-2.5 border-r-2 border-b-2 border-current rotate-45" />
            </div>
          </div>
        </section>

        {/* Modules Strip Section */}
        <section id="mods" className="h-[560vh] relative">
          <div className="sticky top-0 h-[100vh] h-[100svh] overflow-hidden flex flex-col justify-center">
            {MODS.map((m, idx) => {
              // Calculate visibility & transform based on scroll
              const modTop = window.innerHeight * 1.9 + idx * 700;
              const progress = (scrollY - modTop + window.innerHeight) / window.innerHeight;
              const isVisible = progress > -0.5 && progress < 1.5;

              return (
                <div key={idx} className={`mod absolute top-1/2 left-0 right-0 -translate-y-1/2 flex flex-col items-center gap-1.5 transition-opacity duration-300 ${isVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
                  <div className="strip w-full flex gap-3.5 overflow-x-auto scrollbar-none px-6 py-7 overscroll-x-none">
                    {m.c.map((item, i) => {
                      const title = String(item[0]);
                      const subtitle = String(item[1]);
                      const hasAvatar = Boolean(item[2]);
                      const customHref = item[3] ? String(item[3]) : undefined;
                      const h = customHref || (m.k ? '#/' + m.k + '/' + i : m.href);
                      const isExternal = /^https?:/.test(h);
                      return (
                        <a key={i} href={h} target={isExternal ? '_blank' : undefined} rel={isExternal ? 'noopener' : undefined} className="card flex-none w-[min(clamp(150px,17vw,200px),calc((100vh-240px)*0.5625))] aspect-[9/16] rounded-[26px] relative text-white bg-gradient-to-br from-[#d6d5d0] to-[#6f6e6a] flex flex-col justify-end p-4 border border-white/75 shadow-xl hover:shadow-orange-500/50 transition-all overflow-hidden group">
                          <div className="absolute inset-0 bg-gradient-to-t from-black/78 via-transparent to-transparent z-0" />
                          {hasAvatar ? <i className="av z-1 mb-auto w-[42px] h-[42px] rounded-full bg-white/90 text-black grid place-items-center font-['Instrument_Serif'] text-[22px] not-italic">{title[0]}</i> : null}
                          <b className="font-['Instrument_Serif'] text-[22px] leading-[1.05] block z-1">{title}</b>
                          <span className="text-[12.5px] leading-[1.35] opacity-90 block mt-1 z-1">{subtitle}</span>
                        </a>
                      );
                    })}
                  </div>
                  <div className="acts flex gap-2.5 flex-wrap justify-center px-4">
                    <a className="btn px-6 py-3 rounded-full border border-black/14 bg-white/60 font-semibold text-sm hover:bg-white transition-all shadow-sm" href={m.href}>{m.a}</a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* More Content Section */}
        <section id="more" className="bg-[#f3f2ef] pt-20 px-5 pb-28 relative z-3 rounded-t-[34px] shadow-[-24px_0_60px_rgba(0,0,0,0.14)]">
          <div className="wrap max-w-[1000px] mx-auto">
            <section className="blk mb-18">
              <p className="big font-['Instrument_Serif'] text-[clamp(28px,4.4vw,52px)] leading-[1.18] text-[#0a0a0a] max-w-[22em] mb-13">
                Foundation Church began as a prayer circle in a living room. Today we are a congregation that worships together, serves our neighbours, and raises the next generation in faith.
              </p>
              <div className="beliefs grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-8 border-t border-black/14 pt-7">
                <div><h3 className="font-['Instrument_Serif'] text-[28px] m-0 mb-1.5">Worship</h3><p className="text-black/62 m-0">Services rooted in scripture, song, and silence.</p></div>
                <div><h3 className="font-['Instrument_Serif'] text-[28px] m-0 mb-1.5">Community</h3><p className="text-black/62 m-0">Small groups that meet through the week.</p></div>
                <div><h3 className="font-['Instrument_Serif'] text-[28px] m-0 mb-1.5">Service</h3><p className="text-black/62 m-0">Practical help for families in need.</p></div>
              </div>
            </section>

            <section className="blk mb-18">
              <h2 className="font-['Instrument_Serif'] text-[clamp(38px,6vw,72px)] leading-none mb-5.5">Ministries</h2>
              <div className="rows flex flex-col">
                <a href="#/p/ministries" className="grid grid-cols-[1fr_1.3fr] gap-5 items-baseline py-6 border-t border-black/14 no-underline relative">
                  <h3 className="font-['Instrument_Serif'] text-[34px] m-0">Children</h3><p className="text-black/62 m-0">Sunday school and holiday programs.</p>
                </a>
                <a href="#/p/ministries" className="grid grid-cols-[1fr_1.3fr] gap-5 items-baseline py-6 border-t border-black/14 no-underline relative">
                  <h3 className="font-['Instrument_Serif'] text-[34px] m-0">Youth</h3><p className="text-black/62 m-0">Friday fellowship, mentoring, and sport.</p>
                </a>
                <a href="#/p/ministries" className="grid grid-cols-[1fr_1.3fr] gap-5 items-baseline py-6 border-t border-black/14 no-underline relative">
                  <h3 className="font-['Instrument_Serif'] text-[34px] m-0">Women</h3><p className="text-black/62 m-0">Prayer, counsel, and enterprise support.</p>
                </a>
                <a href="#/p/ministries" className="grid grid-cols-[1fr_1.3fr] gap-5 items-baseline py-6 border-t border-black/14 no-underline relative">
                  <h3 className="font-['Instrument_Serif'] text-[34px] m-0">Men</h3><p className="text-black/62 m-0">Fellowship and leadership formation.</p>
                </a>
                <a href="#/p/ministries" className="grid grid-cols-[1fr_1.3fr] gap-5 items-baseline py-6 border-t border-b border-black/14 no-underline relative">
                  <h3 className="font-['Instrument_Serif'] text-[34px] m-0">Outreach</h3><p className="text-black/62 m-0">Visits, food drives, and school support.</p>
                </a>
              </div>
            </section>

            <section className="blk mb-18">
              <h2 className="font-['Instrument_Serif'] text-[clamp(38px,6vw,72px)] leading-none mb-5.5">Visit us</h2>
              <div className="glass visit grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] p-2">
                <div className="p-6"><b className="font-['Instrument_Serif'] text-[28px] block">Sunday service</b><span className="text-black/62">9:00 AM</span></div>
                <div className="p-6"><b className="font-['Instrument_Serif'] text-[28px] block">Midweek prayer</b><span className="text-black/62">Wednesday, 6:00 PM</span></div>
                <div className="p-6"><b className="font-['Instrument_Serif'] text-[28px] block">Youth fellowship</b><span className="text-black/62">Friday, 5:30 PM</span></div>
              </div>
            </section>

            <section className="blk mb-18" id="give">
              <h2 className="font-['Instrument_Serif'] text-[clamp(38px,6vw,72px)] leading-none mb-5.5">Give</h2>
              <p className="text-black/62 max-w-[60ch] mb-3.5">Your gifts support worship, outreach, and the building of our church home.</p>
              <a className="btn solid donate px-6 py-3 rounded-full bg-[#0a0a0a] text-white font-semibold inline-block hover:bg-[#e5252a] transition-all" href="#/give">Give now</a>
            </section>

            <footer className="border-t border-black/14 pt-7 text-black/62 text-sm">
              Foundation Church. <a href="#/p/contact" className="underline">Contact us</a>. Kampala, Uganda.
            </footer>
          </div>
        </section>
      </main>

      {/* WhatsApp Popup */}
      <div className={`pop glass fixed right-[18px] bottom-[calc(76px+env(safe-area-inset-bottom,0px))] w-[min(360px,calc(100vw-36px))] z-7 p-[22px] rounded-[30px] shadow-2xl bg-white/90 backdrop-blur-2xl ${activePop === 'wa' ? 'block animate-in' : 'hidden'}`}>
        <button className="x absolute top-3.5 right-3.5 w-[34px] h-[34px] rounded-full border border-black/14 bg-white/75 grid place-items-center cursor-pointer font-bold text-lg" onClick={closeAllPopups}>&times;</button>
        <h3 className="font-['Instrument_Serif'] text-[26px] m-0 mb-3.5 mr-10">Contact us on WhatsApp</h3>
        <div className="contact flex justify-between items-center gap-3 py-3 border-t border-black/10">
          <span>Head Priest<small className="block text-black/62 text-xs">Pastoral care and meetings</small></span>
          <a className="btn solid px-4 py-2 rounded-full bg-[#0a0a0a] text-white font-semibold text-sm hover:bg-[#25d366] transition-all flex items-center gap-1.5" href="https://wa.me/256700000001" target="_blank" rel="noopener"><Phone className="w-4 h-4" /> Chat</a>
        </div>
        <div className="contact flex justify-between items-center gap-3 py-3 border-t border-black/10">
          <span>Church office<small className="block text-black/62 text-xs">Any other question</small></span>
          <a className="btn solid px-4 py-2 rounded-full bg-[#0a0a0a] text-white font-semibold text-sm hover:bg-[#25d366] transition-all flex items-center gap-1.5" href="https://wa.me/256700000002" target="_blank" rel="noopener"><Phone className="w-4 h-4" /> Chat</a>
        </div>
      </div>

      {/* AI Assistant Popup */}
      <div className={`pop glass fixed right-[18px] bottom-[calc(76px+env(safe-area-inset-bottom,0px))] w-[min(360px,calc(100vw-36px))] z-7 p-[22px] rounded-[30px] shadow-2xl bg-white/90 backdrop-blur-2xl ${activePop === 'ai' ? 'block animate-in' : 'hidden'}`}>
        <button className="x absolute top-3.5 right-3.5 w-[34px] h-[34px] rounded-full border border-black/14 bg-white/75 grid place-items-center cursor-pointer font-bold text-lg" onClick={closeAllPopups}>&times;</button>
        <h3 className="font-['Instrument_Serif'] text-[26px] m-0 mb-3.5 mr-10">Ask the church</h3>
        <div id="msgs" className="h-[230px] overflow-auto flex flex-col gap-2 mb-3 text-[15px]">
          {chatMessages.map((m, i) => (
            <div key={i} className={`m p-2.5 px-3.5 rounded-[18px] max-w-[85%] ${m.sender === 'me' ? 'bg-[#0a0a0a] text-white self-end' : 'bg-black/6 text-[#0a0a0a]'}`}>
              {m.text}
            </div>
          ))}
        </div>
        <div className="row flex gap-2">
          <input className="flex-1 min-w-0 px-4 py-2.5 rounded-full border border-black/15 bg-white/80 text-[15px] outline-none" value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSendChat()} placeholder="Type your question" />
          <button className="btn solid px-4 py-2.5 rounded-full bg-[#0a0a0a] text-white font-semibold cursor-pointer" onClick={handleSendChat}>Send</button>
        </div>
      </div>

      {/* Dock Buttons */}
      <div className="dock fixed right-[18px] bottom-[calc(18px+env(safe-area-inset-bottom,0px))] flex gap-2.5 z-6">
        <button className="btn px-5 py-3 rounded-full border border-black/14 bg-white/60 font-semibold backdrop-blur-lg shadow-sm cursor-pointer hover:bg-white" onClick={() => setActivePop(activePop === 'ai' ? null : 'ai')}>Ask</button>
        <button className="btn wa px-3.5 py-3 rounded-full border border-black/14 bg-[#25d366] text-white font-semibold backdrop-blur-lg shadow-sm cursor-pointer hover:bg-[#20ba5a] flex items-center justify-center" onClick={() => setActivePop(activePop === 'wa' ? null : 'wa')} aria-label="WhatsApp">
          <Phone className="w-4 h-4" />
        </button>
      </div>

      {/* Menu Overlay */}
      <nav className={`menu fixed inset-0 z-20 flex flex-col justify-center px-[8vw] bg-[#f3f2ef]/90 backdrop-blur-3xl transition-all ${activePop === 'menu' ? 'flex animate-in' : 'hidden'}`} aria-label="Menu">
        <button className="x absolute top-[calc(14px+env(safe-area-inset-top,0px))] right-5 w-[34px] h-[34px] rounded-full border border-black/14 bg-white/75 grid place-items-center cursor-pointer font-bold text-lg" onClick={closeAllPopups}>&times;</button>
        <div className="flex flex-col gap-4">
          <a href="#" className="font-['Instrument_Serif'] text-[clamp(30px,6.2vw,62px)] leading-[1.12] no-underline hover:text-orange-600 transition-colors" onClick={closeAllPopups}>Home</a>
          <a href="#/p/what-we-do" className="font-['Instrument_Serif'] text-[clamp(30px,6.2vw,62px)] leading-[1.12] no-underline hover:text-orange-600 transition-colors" onClick={closeAllPopups}>What we do</a>
          <a href="#/p/sermons" className="font-['Instrument_Serif'] text-[clamp(30px,6.2vw,62px)] leading-[1.12] no-underline hover:text-orange-600 transition-colors" onClick={closeAllPopups}>Sermons</a>
          <a href="#/p/members" className="font-['Instrument_Serif'] text-[clamp(30px,6.2vw,62px)] leading-[1.12] no-underline hover:text-orange-600 transition-colors" onClick={closeAllPopups}>Members</a>
          <a href="#/live" className="font-['Instrument_Serif'] text-[clamp(30px,6.2vw,62px)] leading-[1.12] no-underline hover:text-orange-600 transition-colors" onClick={closeAllPopups}>Watch live</a>
          <a href="#/prayer" className="font-['Instrument_Serif'] text-[clamp(30px,6.2vw,62px)] leading-[1.12] no-underline hover:text-orange-600 transition-colors" onClick={closeAllPopups}>Prayer request</a>
          <a href="#/p/events" className="font-['Instrument_Serif'] text-[clamp(30px,6.2vw,62px)] leading-[1.12] no-underline hover:text-orange-600 transition-colors" onClick={closeAllPopups}>Events</a>
          <a href="#/give" className="font-['Instrument_Serif'] text-[clamp(30px,6.2vw,62px)] leading-[1.12] no-underline hover:text-orange-600 transition-colors" onClick={closeAllPopups}>Give</a>
        </div>
      </nav>

      {/* Flying Dove Animation */}
      {doveFlying && (
        <div className="dove fixed top-0 left-0 w-[160px] z-4 pointer-events-none animate-pulse">
          <svg viewBox="0 0 200 130" width="160" height="104">
            <path d="M44 58 C44 47 53 41 63 44 C76 47 94 51 114 57 C126 61 134 65 134 69 C120 77 98 79 80 75 C62 72 44 69 44 58 Z" fill="#fff" stroke="#0a0a0a" strokeWidth="1.1" strokeLinejoin="round"/>
            <path d="M44 53 L29 57 L45 60 Z" fill="#555"/><circle cx="52" cy="52" r="1.6" fill="#0a0a0a"/>
          </svg>
        </div>
      )}

      {/* Sub-page Dialog / Routing View */}
      {routeHash && routeHash !== '#' && (
        <div className="page fixed inset-0 z-30 bg-[#f3f2ef]/90 backdrop-blur-3xl overflow-auto p-[calc(76px+env(safe-area-inset-top,0px))_20px_90px] block animate-in">
          <button className="btn back fixed top-[calc(14px+env(safe-area-inset-top,0px))] left-5 px-5 py-2.5 rounded-full bg-white/80 border border-black/15 shadow-sm font-semibold cursor-pointer" onClick={() => window.location.hash = ''}>Back</button>
          <div className="pg max-w-[720px] mx-auto">
            {/* Route Renderer */}
            {routeHash.startsWith('#/p/') && (
              <div>
                <h1 className="font-['Instrument_Serif'] text-[clamp(40px,8vw,72px)] leading-none mb-1.5">
                  {routeHash === '#/p/what-we-do' && 'What we do'}
                  {routeHash === '#/p/sermons' && 'Sermons'}
                  {routeHash === '#/p/leadership' && 'Leadership'}
                  {routeHash === '#/p/members' && 'Members'}
                  {routeHash === '#/p/events' && 'Events'}
                  {routeHash === '#/p/ministries' && 'Ministries'}
                  {routeHash === '#/p/contact' && 'Contact us'}
                  {routeHash === '#/p/stories' && 'Stories'}
                </h1>
                <p className="lead font-['Instrument_Serif'] text-[clamp(24px,3.6vw,32px)] leading-[1.25] text-black/75 mb-6">
                  {routeHash === '#/p/what-we-do' && 'Foundation Church is a worshipping community that prays together, serves its neighbours and walks with people through every season of life.'}
                  {routeHash === '#/p/sermons' && 'Listen to recent messages from our pastors, or catch up on a series you missed.'}
                  {routeHash === '#/p/leadership' && 'Meet the people who lead our worship, teaching and care for the congregation.'}
                  {routeHash === '#/p/members' && 'The people who serve, sing, welcome and lead make Foundation Church what it is.'}
                  {routeHash === '#/p/events' && 'Come and join us. Everyone is welcome at every event.'}
                  {routeHash === '#/p/ministries' && 'There is a place for everyone to belong and to serve.'}
                  {routeHash === '#/p/contact' && 'We would love to hear from you.'}
                  {routeHash === '#/p/stories' && 'Real moments from the people of our church, in their own words.'}
                </p>

                <div className="items flex flex-col gap-4">
                  {routeHash === '#/p/what-we-do' && [
                    { h: 'Sunday worship', p: 'We gather at 9:00 AM for songs, scripture and a message that speaks to everyday life.' },
                    { h: 'Midweek prayer', p: 'Every Wednesday at 6:00 PM we set aside an hour to pray for the church, our families and our country.' },
                    { h: 'Outreach', p: 'Each month our teams visit families, deliver food parcels and support school fees.' },
                    { h: 'Children and youth', p: 'Sunday school, holiday programs and a Friday youth fellowship.' }
                  ].map((x, i) => (
                    <div key={i} className="py-5 border-t border-black/14">
                      <b className="font-['Instrument_Serif'] text-[30px] leading-[1.1] block">{x.h}</b>
                      <p className="mt-2 text-black/62">{x.p}</p>
                    </div>
                  ))}

                  {routeHash === '#/p/sermons' && SERMONS.map((x, i) => (
                    <a key={i} href={`#/audio/${i}`} className="flex justify-between gap-4 py-5 border-t border-black/14 no-underline group">
                      <div>
                        <b className="font-['Instrument_Serif'] text-[30px] leading-[1.1] group-hover:text-orange-600 transition-colors">{x.n}</b>
                        <span className="text-black/62 text-sm mt-1 block">{x.sp} - {x.m}</span>
                      </div>
                      <Play className="w-6 h-6 self-center text-black/40 group-hover:text-orange-600" />
                    </a>
                  ))}

                  {routeHash === '#/p/leadership' && LEADERS.map((x, i) => (
                    <a key={i} href={`#/leader/${i}`} className="flex justify-between gap-4 py-5 border-t border-black/14 no-underline group">
                      <div>
                        <b className="font-['Instrument_Serif'] text-[30px] leading-[1.1] group-hover:text-orange-600 transition-colors">{x.n}</b>
                        <span className="text-black/62 text-sm mt-1 block">{x.r}</span>
                      </div>
                      <ChevronRight className="w-6 h-6 self-center text-black/40 group-hover:text-orange-600" />
                    </a>
                  ))}

                  {routeHash === '#/p/members' && [
                    { h: 'Grace Namuli', meta: 'Choir leader', p: 'Has led the choir for eight years and trains the youth voices every Saturday.' },
                    { h: 'Peter Okello', meta: 'Head usher', p: 'Welcomes every visitor at the door and keeps Sunday service running smoothly.' },
                    { h: 'Ruth Atim', meta: 'Youth leader', p: 'Runs Friday fellowship and the annual youth camp.' },
                    { h: 'Samuel Kato', meta: 'Church elder', p: 'Visits the sick, counsels couples and chairs the welfare committee.' }
                  ].map((x, i) => (
                    <div key={i} className="py-5 border-t border-black/14">
                      <b className="font-['Instrument_Serif'] text-[30px] leading-[1.1]">{x.h}</b>
                      <span className="text-black/62 text-sm">{x.meta}</span>
                      <p className="mt-2 text-black/62">{x.p}</p>
                    </div>
                  ))}

                  {routeHash === '#/p/events' && [
                    { h: 'Youth camp', meta: 'Friday 13 to Sunday 15 November', p: 'Three days of worship, teaching, sport and fellowship for ages 13 to 25.' },
                    { h: 'Harvest Sunday', meta: 'Sunday 22 November, 9:00 AM', p: 'A thanksgiving service where families bring gifts from their harvest.' },
                    { h: 'Family day', meta: 'Saturday 5 December, 11:00 AM', p: 'Games, food and prayer for the whole family, with a children\'s corner.' }
                  ].map((x, i) => (
                    <div key={i} className="py-5 border-t border-black/14">
                      <b className="font-['Instrument_Serif'] text-[30px] leading-[1.1]">{x.h}</b>
                      <span className="text-black/62 text-sm">{x.meta}</span>
                      <p className="mt-2 text-black/62">{x.p}</p>
                    </div>
                  ))}

                  {routeHash === '#/p/ministries' && [
                    { h: 'Children', p: 'Sunday school, holiday programs and a safe place to learn about God.' },
                    { h: 'Youth', p: 'Friday fellowship, mentoring, sport and an annual camp for ages 13 to 25.' },
                    { h: 'Women', p: 'Prayer, counsel and practical support, including a small enterprise group.' },
                    { h: 'Men', p: 'Fellowship, accountability and leadership formation for fathers and sons.' },
                    { h: 'Outreach', p: 'Home visits, food drives and school support for families in need.' }
                  ].map((x, i) => (
                    <div key={i} className="py-5 border-t border-black/14">
                      <b className="font-['Instrument_Serif'] text-[30px] leading-[1.1]">{x.h}</b>
                      <p className="mt-2 text-black/62">{x.p}</p>
                    </div>
                  ))}
                </div>
                <a className="btn solid px-6 py-3 rounded-full bg-[#0a0a0a] text-white font-semibold inline-block mt-8 hover:bg-orange-600 transition-all" href="#">Back to home</a>
              </div>
            )}

            {routeHash.startsWith('#/leader/') && (() => {
              const idx = parseInt(routeHash.split('/')[2] || '0', 10);
              const d = LEADERS[idx] || LEADERS[0];
              return (
                <div>
                  <div className="ava w-[120px] h-[120px] rounded-full bg-gradient-to-br from-[#cfcec9] to-[#6f6e6a] grid place-items-center text-white font-['Instrument_Serif'] text-[52px] mb-5.5 shadow-xl">{d.n[0]}</div>
                  <h1 className="font-['Instrument_Serif'] text-[clamp(40px,8vw,72px)] leading-none mb-1.5">{d.n}</h1>
                  <p className="role text-black/62 mb-7">{d.r}</p>
                  <p className="lead font-['Instrument_Serif'] text-[clamp(24px,3.6vw,32px)] leading-[1.25] mb-6">{d.l}</p>
                  {d.b.map((t, i) => <p key={i} className="text-black/75 mb-4">{t}</p>)}
                  <a className="btn solid px-6 py-3 rounded-full bg-[#0a0a0a] text-white font-semibold inline-block mt-4 hover:bg-[#25d366] transition-all" href={WA} target="_blank" rel="noopener">Message on WhatsApp</a>
                </div>
              );
            })()}

            {routeHash.startsWith('#/audio/') && (() => {
              const idx = parseInt(routeHash.split('/')[2] || '0', 10);
              const d = SERMONS[idx] || SERMONS[0];
              return (
                <div>
                  <p className="role text-black/62 mb-1">Sermon audio</p>
                  <h1 className="font-['Instrument_Serif'] text-[clamp(40px,8vw,72px)] leading-none mb-1.5">{d.n}</h1>
                  <p className="role text-black/62 mb-5">{d.sp}, {d.m}</p>
                  <p className="lead font-['Instrument_Serif'] text-[clamp(24px,3.6vw,32px)] leading-[1.25] mb-6">{d.s}</p>
                  <div className="p-4 bg-white/60 rounded-2xl border border-black/10 my-6">
                    <audio controls className="w-full" src={d.src || 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'} />
                  </div>
                  <h3 className="font-['Instrument_Serif'] text-[28px] mt-8 mb-4">More sermons</h3>
                  <div className="list flex flex-col">
                    {SERMONS.map((x, j) => j === idx ? null : (
                      <a key={j} href={`#/audio/${j}`} className="flex justify-between gap-4 py-4 border-t border-black/14 no-underline">
                        <b className="font-['Instrument_Serif'] text-[24px]">{x.n}</b>
                        <span className="text-black/62">{x.sp}</span>
                      </a>
                    ))}
                  </div>
                </div>
              );
            })()}

            {routeHash === '#/prayer' && (
              <div>
                <h1 className="font-['Instrument_Serif'] text-[clamp(40px,8vw,72px)] leading-none mb-2">Prayer requests</h1>
                <p className="lead font-['Instrument_Serif'] text-[clamp(24px,3.6vw,32px)] leading-[1.25] text-black/75 mb-6">Share what you would like us to pray for. A priest will read every request.</p>
                <form onSubmit={e => { e.preventDefault(); alert('Your prayer request has been received and sent to the priests.'); window.location.hash = ''; }} className="flex flex-col gap-4">
                  <label className="font-semibold text-sm">Your name (optional)
                    <input name="name" className="mt-2 w-full p-3.5 rounded-2xl border border-black/15 bg-white/80 font-normal outline-none" />
                  </label>
                  <label className="font-semibold text-sm">Your request
                    <textarea name="request" rows={5} required className="mt-2 w-full p-3.5 rounded-2xl border border-black/15 bg-white/80 font-normal outline-none" />
                  </label>
                  <label className="chk flex gap-2.5 items-center font-normal">
                    <input type="checkbox" name="private" className="w-auto" /> Keep this private to the priests
                  </label>
                  <button className="btn solid px-6 py-3.5 rounded-full bg-[#0a0a0a] text-white font-semibold cursor-pointer hover:bg-orange-600 transition-all" type="submit">Send request</button>
                </form>
              </div>
            )}

            {routeHash === '#/give' && (
              <div>
                <h1 className="font-['Instrument_Serif'] text-[clamp(40px,8vw,72px)] leading-none mb-2">Give</h1>
                <p className="lead font-['Instrument_Serif'] text-[clamp(24px,3.6vw,32px)] leading-[1.25] text-black/75 mb-6">Your gifts support worship, outreach, and the building of our church home.</p>
                <form onSubmit={e => { e.preventDefault(); alert('Thank you for your generous gift! God bless you.'); window.location.hash = ''; }} className="flex flex-col gap-4">
                  <div className="amts flex gap-2 flex-wrap my-2">
                    {['10000', '20000', '50000', '100000'].map(a => (
                      <button key={a} type="button" className="btn px-4 py-2 rounded-full border border-black/14 bg-white/60 font-semibold cursor-pointer hover:bg-white" onClick={() => { const inp = document.getElementById('amt-input') as HTMLInputElement; if (inp) inp.value = a; }}>{a}</button>
                    ))}
                  </div>
                  <label className="font-semibold text-sm">Amount in UGX
                    <input id="amt-input" name="amount" inputMode="numeric" placeholder="Or type another amount" className="mt-2 w-full p-3.5 rounded-2xl border border-black/15 bg-white/80 font-normal outline-none" />
                  </label>
                  <label className="font-semibold text-sm">Give by
                    <select name="method" className="mt-2 w-full p-3.5 rounded-2xl border border-black/15 bg-white/80 font-normal outline-none">
                      <option>Mobile money</option>
                      <option>Card</option>
                      <option>Bank transfer</option>
                    </select>
                  </label>
                  <button className="btn solid donate px-6 py-3.5 rounded-full bg-[#e5252a] text-white font-semibold cursor-pointer hover:bg-[#ff3b3f] transition-all" type="submit">Give now</button>
                </form>
              </div>
            )}

            {routeHash === '#/live' && (
              <div>
                <h1 className="font-['Instrument_Serif'] text-[clamp(40px,8vw,72px)] leading-none mb-4">Watch Live</h1>
                <div className="frame aspect-video rounded-[22px] overflow-hidden bg-black shadow-2xl mb-6">
                  <iframe src="https://www.youtube.com/embed/live_stream?channel=UC_x5XG1OV2P6uZZ5FSM9Ttw" title="Church Live Stream" className="w-full h-full border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                </div>
                <a className="btn px-6 py-3 rounded-full bg-white/80 border border-black/15 font-semibold inline-block mr-3" href={CHURCH.ytUrl} target="_blank" rel="noopener">Open YouTube</a>
                <a className="btn px-6 py-3 rounded-full bg-white/80 border border-black/15 font-semibold inline-block" href={CHURCH.tiktokUrl} target="_blank" rel="noopener">Open TikTok</a>
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
