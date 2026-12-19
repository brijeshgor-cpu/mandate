// A ready-made Prime Minister for a new career: name, party, colour, ideology, likeness, CV and a manifesto
// that the inherited country makes reachable. Everything can be rerolled or customised.
import { FIRST, LAST, PARTY_NAMES, PARTY_COLOURS, IDEOLOGIES } from '../data/world.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const CVS = [
  'Former minister for paperclips', 'Once won a pub quiz on constitutional law', 'Ran the student union into a small surplus',
  'Best known for a photo with a sandwich', 'Twelve years on the transport committee, still takes the car',
  'Wrote a memoir before doing anything', 'Shadow everything, briefly', 'Lost two leadership contests, won this one by accident',
  'Former local radio phone-in host', 'Has opinions on cheese', 'Once resigned on principle, then came back',
  'Twice voted "most likely to be reshuffled"', 'Ex-management consultant, still uses the word "synergy"',
  'Chaired an inquiry nobody remembers', 'Was the safe choice', 'Was nobody’s first choice, and everybody’s second',
  'Famous for a 40-minute speech on drains', 'Allergic to focus groups', 'Former minister for the weather (unofficial)',
  'Owns eleven identical suits', 'Accidentally became leader during a fire drill', 'Ran a successful bakery, then the treasury, badly',
  'Has never knowingly answered a question', 'Once got lost in the parliament basement for a day', 'Ex-schoolteacher, still marks memos in red',
  'Promised to be boring, and means it', 'Has a dog with more followers', 'Survived three reshuffles by hiding in the library',
];

export const LOOKS = 8;
const PARTY_A = ['New', 'Civic', 'Common', 'Forward', 'Radical', 'Moderate', 'Liberal', 'National', 'United', 'Popular'];
const PARTY_B = ['Party', 'Alliance', 'Union', 'Movement', 'Coalition', 'Democrats', 'Front', 'League'];

export function partyFor(ideology) {
  const lean = IDEOLOGIES[ideology]?.lean ?? 0;
  const own = lean < 0 ? PARTY_NAMES.left : lean > 0 ? PARTY_NAMES.right : PARTY_NAMES.centre;
  return Math.random() < 0.5 ? pick(own) : `${pick(PARTY_A)} ${pick(PARTY_B)}`;
}

export function randomIdentity(o = {}) {
  const ideology = o.ideology || pick(Object.keys(IDEOLOGIES));
  return {
    name: `${pick(FIRST)} ${pick(LAST)}`, party: partyFor(ideology), colour: pick(PARTY_COLOURS), ideology,
    look: Math.floor(Math.random() * LOOKS), cv: pick(CVS),
  };
}

// Five promises the inherited country makes reachable, flavoured by ideology.
export function autoManifesto(s, ideology) {
  const e = s.econ, lean = IDEOLOGIES[ideology]?.lean ?? 0;
  const bad = new Set();
  if (e.deficitPct > 3) bad.add('balance');
  if (e.debtRatio > 100 || e.deficitPct > 4.5) bad.add('debt');
  if (e.unemployment < 5) bad.add('jobs');
  if (e.growth < 1) bad.add('growth');
  if (e.deficitPct > 4.5) bad.add('tax');
  const tilt = lean < 0 ? { health: 3, housing: 3, education: 3, carbon: 3, transport: 2 }
    : lean > 0 ? { tax: 3, crime: 3, growth: 3, debt: 3, standing: 2 } : { health: 2, growth: 2, education: 2, housing: 2, crime: 2 };
  const pool = ['debt', 'health', 'jobs', 'housing', 'education', 'crime', 'tax', 'transport', 'carbon', 'growth', 'balance', 'standing']
    .filter(id => !bad.has(id)).map(id => ({ id, w: (tilt[id] || 1) * (0.5 + Math.random()) }));
  return pool.sort((a, b) => b.w - a.w).slice(0, 5).map(x => x.id);
}

// A front-facing portrait bust (original artwork). look: 0..LOOKS-1.
export function bust(look = 0, colour = '#2F5DA8', size = 120) {
  const L = ((look % LOOKS) + LOOKS) % LOOKS;
  const hair = [
    '<path d="M35 40 Q33 21 50 20 Q67 20 66 38 Q61 29 50 30 Q41 30 35 40Z"/>',
    '<path d="M33 46 Q31 21 50 21 Q69 21 67 46 L68 60 Q61 54 61 40 L39 40 Q39 54 32 60Z"/>',
    '<path d="M35 40 Q34 23 50 22 Q66 23 65 40 Q60 31 50 31 Q40 31 35 40Z"/><circle cx="50" cy="17" r="8"/>',
    '<path d="M33 44 Q31 20 50 20 Q69 20 67 44 L70 72 L60 70 Q62 52 61 38 L39 38 Q38 52 40 70 L30 72Z"/>',
    '<path d="M36 34 Q40 26 50 26 Q60 26 64 34 Q58 31 50 31 Q42 31 36 34Z"/>',
    '<circle cx="50" cy="35" r="21"/>',
    '<path d="M35 39 Q34 22 50 21 Q66 22 65 39 Q58 33 50 33 Q42 33 35 39Z"/><path d="M37 46 Q38 62 50 63 Q62 62 63 46 Q60 56 50 57 Q40 56 37 46Z"/>',
    '<path d="M34 40 Q36 19 54 21 Q67 23 66 37 Q58 26 46 31 Q40 33 34 40Z"/>',
  ][L];
  const specs = L === 4 ? '<g fill="none" stroke="#F3EEDD" stroke-width="1.6" opacity=".9"><circle cx="44" cy="42" r="4.2"/><circle cx="56" cy="42" r="4.2"/><path d="M48.2 42 h3.6"/></g>' : '';
  const collar = L % 3 === 0 ? '<path d="M44 66 L50 80 L56 66" fill="none" stroke="#F3EEDD" stroke-width="1.6" opacity=".8"/>' : L % 3 === 1 ? '<path d="M50 68 L47 74 L50 92 L53 74Z" fill="var(--tie)"/>' : '';
  return `<svg class="bust" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" style="--tie:${esc(colour)}">
    <defs><clipPath id="bc${L}"><circle cx="50" cy="50" r="46"/></clipPath></defs>
    <circle cx="50" cy="50" r="49" fill="${esc(colour)}"/><circle cx="50" cy="50" r="46" fill="#F3EEDD"/>
    <g clip-path="url(#bc${L})" fill="#17120D">${L === 5 ? hair : ''}<path d="M10 104 Q13 74 36 68 L44 64 L56 64 L64 68 Q87 74 90 104Z"/>
      <rect x="44" y="52" width="12" height="15" rx="3"/><ellipse cx="50" cy="42" rx="13.5" ry="16.5"/>${L === 5 ? '' : hair}${specs}${collar}</g></svg>`;
}
