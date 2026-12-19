// The satire layer: newspaper voices, satirical headlines drawn from what actually happened, leadership
// status quips, the comic career summary and the shareable result. Pure text: it reads the state and never
// changes the simulation, and it uses its own hash instead of the game's random stream, so adding or
// rewording a joke can't shift the balance.
import { ROLES } from '../data/world.js';
import { minister } from './cabinet.js';

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const words = n => (n >= 0 && n < NUM.length ? NUM[n] : String(n));
const Cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const hash = (...xs) => { let h = 2166136261; for (const x of xs) for (const ch of String(x)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const pickH = (arr, ...salt) => arr[hash(...salt) % arr.length];
export const yearsText = m => (m < 12 ? (m <= 1 ? 'a month' : `${words(m)} months`) : Math.floor(m / 12) === 1 ? 'a year' : `${words(Math.floor(m / 12))} years`);

// ---------- leadership status quips ----------
// The label stays plain (Secure ... Critical) so the danger is always clear; the quip underneath reacts to
// why you are where you are.
const QUIP = {
  0: ['Your colleagues currently believe you are their best chance of keeping their jobs.', 'Ministers are competing to be photographed agreeing with you.', 'The only plot in Westminster this month involves a garden.'],
  1: ['Nobody important has publicly called for your resignation this month.', 'Your MPs are loyal, in the sense that nobody has found a better option yet.', 'The whips describe the mood as fine, which is what they always say.'],
  2: { _: ['Several ministers have started describing you as a personal friend.', 'Your colleagues have begun praising your strengths in the past tense.'],
    polls: ['MPs in marginal seats have started checking the polls before breakfast.'], approval: ['Your MPs are no longer asking you to visit their constituencies.'],
    loyalty: ['The tea room has gone quiet whenever you walk in.'], economy: ['Your Chancellor has started saying "we" a little less.'],
    crises: ['Every briefing begins with the words "it is not as bad as it looks".'], credibility: ['Your announcements now come with an unofficial translation.'],
    fatigue: ['Commentators have started using the word "tired" without being asked.'], scandals: ['The press office has stopped answering the phone after six.'] },
  3: { _: ['Cabinet colleagues are insisting they have absolutely no leadership ambitions.', 'Your allies are giving interviews about how much you have achieved, which is never a good sign.'],
    plot: ['A minister has been seen buying a new suit for no stated reason.'], rival: ['Your most ambitious colleague has discovered a sudden interest in grassroots tea parties.'],
    backbench: ['Backbenchers have formed a dining club. You have not been invited.'], cabinet: ['Cabinet meetings have become noticeably shorter and much more polite.'],
    polls: ['A focus group asked to describe you used the word "outgoing".'], defeats: ['The whips now count votes twice and pray once.'],
    authority: ['You have run out of favours to call in, and people have noticed.'] },
  4: { _: ['Your Chancellor has been photographed looking statesmanlike.', 'Several ministers have cleared their diaries for a contest that has not been called.'],
    plot: ['Someone has been counting names, and they have most of them.'], backbench: ['A letter is circulating. It is not a thank-you card.'],
    cabinet: ['Two cabinet ministers have stopped answering your calls and started answering journalists\'.'], polls: ['Your MPs are drafting victory speeches for a candidate who is not you.'],
    crises: ['The crisis has a crisis of its own.'], authority: ['Your authority is now mostly ceremonial.'] },
  5: { _: ['Estate agents have started taking an interest in your official residence.', 'The removal van has been booked provisionally, just in case.'],
    plot: ['Your successor has chosen the curtains.'], backbench: ['The rebels are no longer whispering. They have a website.'],
    cabinet: ['Cabinet has begun meeting without you, to save time.'], polls: ['The opposition has started measuring for furniture.'] },
};
export function statusQuip(s, th) {
  const q = QUIP[th.rank] || QUIP[1];
  if (Array.isArray(q)) return pickH(q, s.seed, Math.floor(s.turn / 3), th.rank);
  const top = Object.entries(th.parts || {}).filter(([k, v]) => v > 2 && q[k]).sort((a, b) => b[1] - a[1])[0];
  return pickH(top ? q[top[0]] : q._, s.seed, Math.floor(s.turn / 3), th.rank);
}

// ---------- newspapers ----------
// Every outlet has a voice. `say(kind, data)` returns their headline for an event kind, or null.
const VOICE = {
  standard: { // Daily Sentinel: right-leaning tabloid, capitals and fury
    recession: d => `${d.country.toUpperCase()} IN THE RED: ${d.pmUpper} FIDDLES WHILE THE TILL EMPTIES`,
    reshuffle: d => `NIGHT OF THE LONG LANYARDS: ${d.pmUpper} WIELDS THE AXE`,
    uturn: d => `U-TURN IF YOU WANT TO: ${d.pmUpper} DOES IT AGAIN`,
    inquiry: d => `ANOTHER INQUIRY? YOU COULDN'T MAKE IT UP`,
    scandal: d => `NOW IT'S ${d.mUpper}: THE SLEAZE GOES ON`,
  },
  clarion: { // Morning Clarion: left-leaning tabloid, the cost of living and the people
    recession: d => `Families pay the price as ${d.country} slides`,
    reshuffle: d => `Musical chairs at the top while the rest of us wait`,
    uturn: d => `Wobbly: ${d.pm} changes mind again`,
    inquiry: d => `They'll look into it. Again.`,
    scandal: d => `One rule for them: ${d.mname} in fresh row`,
  },
  meridian: { // The Meridian: serious left-of-centre broadsheet
    recession: d => `Recession confirmed as government struggles to set out a plan`,
    reshuffle: d => `Reshuffle raises questions about the government's sense of direction`,
    uturn: d => `Analysis: what the latest reversal tells us about ${d.pm}'s authority`,
    inquiry: d => `Critics question value of latest review as earlier findings remain unpublished`,
  },
  courier: { // The National Courier: serious right-of-centre broadsheet
    recession: d => `Business confidence slumps as economy contracts`,
    reshuffle: d => `${d.pm} reshapes cabinet in bid to reassert control`,
    uturn: d => `Policy reversal leaves backbenchers bemused`,
    inquiry: d => `Ministers reach for an inquiry as pressure mounts`,
  },
  ledger: { // The Ledger: financial daily, dry as a balance sheet
    recession: d => `Two quarters of contraction; markets "unsurprised"`,
    uturn: d => `Gilts shrug at latest policy change`,
    deficit: d => `Treasury sums under scrutiny as borrowing overshoots`,
  },
  nbs: { // NBS News: the broadcaster, studiously balanced
    recession: d => `${d.country} enters recession, official figures show`,
    reshuffle: d => `Cabinet reshuffle: who's in and who's out`,
    scandal: d => `${d.mname} faces questions over conduct`,
  },
};
export function voiced(kind, d, seed, salt = '') {
  const ids = Object.keys(VOICE).filter(id => VOICE[id][kind]);
  if (!ids.length) return null;
  const id = pickH(ids, seed, salt, kind);
  return { oid: id, h: VOICE[id][kind](d) };
}

// Counters for the comic achievements. Read-only as far as the simulation is concerned.
function comicTrack(s, V, t) {
  const C = (s.comic ||= { lowLoy: 0, lowLoyBest: 0, longWeek: 0, wave: null, lastOne: 0 });
  C.lowLoy = s.ind.loyalty < 30 ? C.lowLoy + 1 : 0;
  C.lowLoyBest = Math.max(C.lowLoyBest, C.lowLoy);
  if (V.crises.filter(c => c.stage >= 2).length >= 2) C.longWeek++;
  const gone = [...(V.resigns || []), ...s.reshuffles].filter(x => t - x < 6);
  if (gone.length >= 3) C.wave = t;
  if (C.wave !== null && t - C.wave >= 3) { C.lastOne++; C.wave = null; }
}

// The Lantern (satire) and friends: headlines from things that really happened this month. At most one
// a month, chosen by a stable hash so it doesn't disturb the simulation.
export function satireTick(s, news, prev) {
  if (s.mode !== 'campaign' || !s.surv) return;
  const V = s.surv, t = s.turn, now = s.decisions.filter(d => d.t === t);
  comicTrack(s, V, t);
  const d = { country: s.country.name, pm: s.pm.name, pmUpper: s.pm.name.toUpperCase(), opp: s.opp.name };
  const cands = [], last = (s.satLast ||= {});
  const push = (kind, c) => { if (!(t - (last[kind] ?? -99) < 9)) cands.push([...c, kind]); };
  const inq = s.decisions.filter(x => x.tags?.includes('inquiry'));
  if (now.some(x => x.tags?.includes('inquiry'))) { const v = voiced('inquiry', d, s.seed, t); push('inquiry', inq.length >= 2 ? ['Government launches inquiry into why previous inquiry has not reported', 'satire', -0.3] : [v.h, v.oid, -0.3]); }
  if (now.some(x => x.tags?.includes('blame')) && t >= 24) push('blame', [`Government blames predecessors, who turn out to be the government of ${yearsText(t)} ago`, 'satire', -0.4]);
  if (V.reversals.includes(t) || V.reversals.includes(t - 1)) { const v = voiced('uturn', d, s.seed, t); push('uturn', V.reversals.filter(x => t - x <= 12).length >= 3 ? ['Government denies U-turn, describes it as a full circle', 'satire', -0.4] : [v.h, v.oid, -0.4]); }
  if (s.reshuffles.includes(t)) { const kept = Object.keys(ROLES).filter(r => (s.turn - (minister(s, r)?.since ?? 0)) > 1).length; const v = voiced('reshuffle', d, s.seed, t); push('reshuffle', kept >= 3 && kept <= 6 ? [`Cabinet reshuffle described as minor by the ${words(kept)} ministers who kept their jobs`, 'satire', -0.2] : [v.h, v.oid, -0.3]); }
  if (V.wonAt?.includes(t)) push('won', [`Prime Minister enjoys full confidence of cabinet, according to Prime Minister`, 'satire', 0.1]);
  if (V.resigns?.includes(t)) push('resign', ['Minister resigns to spend more time with leadership campaign', 'satire', -0.5]);
  if (s.econ.growth < 0 && t % 3 === 0) { const v = voiced('recession', d, s.seed, t); push('recession', hash(s.seed, t) % 2 ? ['Chancellor insists economy is growing, just not in the usual direction', 'satire', -0.5] : [v.h, v.oid, -0.6]); }
  if (s.econ.deficitPct > 6 && t % 6 === 0) push('deficit', ['Treasury confirms there is no money left to investigate where the money went', 'satire', -0.5]);
  if (V.lastMotion === t - 1 || (s.opp.strength > 60 && t % 5 === 0)) push('opp', [`${s.opp.name} demands answers to questions it has not yet formulated`, 'satire', 0.1]);
  if (!now.length && !s.queue?.length) push('quiet', ['Government announces bold new strategy of waiting to see what happens', 'satire', 0]);
  if (prev && s.vi && s.vi.gov - prev.gov > 2.5) push('bounce', [`${s.pm.name} hails poll bounce as proof that nobody was listening before`, 'satire', 0.3]);
  if (V.crises.filter(c => c.stage >= 3).length >= 2) push('crises', [`Government sets up crisis committee to coordinate its other crisis committees`, 'satire', -0.4]);
  if (now.some(x => x.cat === 'Political scandals')) { const m = Object.values(s.people).find(p => p.log?.some(l => l.t === t)); if (m) { const v = voiced('scandal', { ...d, mname: m.name, mUpper: m.name.toUpperCase() }, s.seed, t); push('scandal', [v.h, v.oid, -0.6]); } }
  const ok = cands.filter(Boolean);
  if (!ok.length) return;
  const [h, who, tone, kind] = ok[hash(s.seed, t, 'sat') % ok.length];
  if (s.news.some(n => n.h === h && t - n.t < 24)) return; // never the same joke twice in two years
  last[kind] = t; // the same kind of joke rests for nine months
  if (who === 'satire') news(h, 'satire', tone); else news(h, 'gov', tone, null, who);
}

// ---------- end of career ----------
// The comic summary: built from the career's real numbers, in the voice of an affectionate obituary.
export function careerStats(s) {
  const V = s.surv || {};
  const tagN = t => s.decisions.filter(d => d.tags?.includes(t)).length;
  return {
    months: s.turn, sacked: s.sackedCount || 0, reshuffles: s.reshuffles.length, scandals: s.scandals || 0,
    inquiries: tagN('inquiry'), blamed: tagN('blame'), uturns: (V.reversals || []).length, challengesWon: V.challengesWon || 0,
    challenges: s.challenges || 0, elections: s.termRecords.filter(t => t.result !== 'lost').length,
    pledges: s.termRecords.reduce((a, t) => a + (t.kept?.length || 0), 0), crises: V.crisesStarted || 0, crisesSolved: V.crisesResolved || 0,
    resigns: (V.resigns || []).length, chancellors: s.chancellors || 1,
  };
}
export function comicSummary(s, title) {
  const c = careerStats(s), T = yearsText(c.months), out = [];
  const bits = [];
  if (c.sacked) bits.push(`sacked ${words(c.sacked)} minister${c.sacked > 1 ? 's' : ''}`);
  if (c.inquiries) bits.push(`launched ${words(c.inquiries)} independent ${c.inquiries > 1 ? 'inquiries' : 'inquiry'}`);
  if (c.uturns >= 2) bits.push(`made ${words(c.uturns)} U-turns`);
  if (c.scandals >= 2) bits.push(`weathered ${words(c.scandals)} scandals`);
  const list = bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits.at(-1) : bits[0];
  out.push(`You spent ${T} in office${list ? ` and ${list}` : ''}.`);
  if (c.inquiries >= 2) out.push(c.months < 24 ? 'None of the inquiries reported before your departure.' : 'Several are still sitting.');
  else if (c.blamed >= 3) out.push(`You blamed your predecessors ${words(c.blamed)} times, ${c.months > 36 ? 'long after the excuse had expired' : 'which nearly worked'}.`);
  const why = s.ended?.detail || s.ended?.reason;
  const LINES = {
    ousted_cab: c.challengesWon ? `You saw off ${words(c.challengesWon)} challenge${c.challengesWon > 1 ? 's' : ''}, but not the last one. Cabinet had decided.` : 'Your cabinet concluded that you were the problem, and acted with uncharacteristic decisiveness.',
    ousted_bb: c.challengesWon ? `You survived ${words(c.challengesWon)} leadership challenge${c.challengesWon > 1 ? 's' : ''}. The backbenches kept count.` : 'The backbenches found the names, then the courage, then a replacement.',
    lost: c.elections ? `The voters, having re-elected you ${c.elections > 1 ? words(c.elections) + ' times' : 'once'}, decided that was quite enough.` : 'The voters were given a choice, and took it.',
    lost_conf: 'Parliament withdrew its confidence; the country confirmed it shortly afterwards.',
    confidence: 'Parliament withdrew its confidence, politely but firmly.',
    resigned_ch: 'Faced with a contest, you chose the dignified exit, which was briefly praised.',
    resigned_ult: 'Your cabinet gave you an ultimatum. You read it twice and then the removal van arrived.',
    resigned_debt: 'The markets called it a day before you did.',
    stooddown: 'You promised to go, and, unusually for a politician, kept it.',
    retired: c.months > 72 ? 'You left at a moment of your own choosing, which in politics is the rarest victory of all.' : 'You chose to go before anyone could push, a decision your colleagues described as very brave.',
  };
  if (LINES[why]) out.push(LINES[why]);
  const T2 = {
    'The Accidental Prime Minister': 'History will remember you, briefly.',
    'The Great Survivor': `Despite ${c.challenges ? words(c.challenges) + ' leadership challenge' + (c.challenges > 1 ? 's' : '') : 'everything'}${c.crises ? `, ${words(c.crises)} crises` : ''} and a cabinet that sometimes appeared to be working for the opposition, you lasted.`,
    "The People's Champion": 'You delivered everything the public wanted. Unfortunately, nobody had worked out how to pay for it.',
    'The Reluctant Reformer': 'You changed more than you promised. Your party thanked you by replacing you.',
    'The Fallen Leader': 'It was a short premiership, and you would like it noted that it was not entirely your fault.',
    'The Broken Promise': 'The manifesto remains an excellent read.',
    'The Caretaker': 'You kept the lights on. Nobody noticed, which was the point.',
    'The Shooting Star': 'Bright, fast and gone before anyone had learned to spell your name.',
    'The Big Spender': 'You were generous with money, most of it borrowed.',
    'The Iron Treasurer': 'The books balanced. The voters did not.',
    'The Steady Hand': 'Nobody remembers anything you did, which is the highest compliment the civil service can pay.',
    'The Crisis Manager': 'Something was always on fire. You were usually holding the extinguisher.',
  };
  if (title && T2[title]) out.push(T2[title]);
  return out.join(' ');
}
// "My Chancellor had other plans": the reason for departure, in one line.
export function departureLine(s) {
  const why = s.ended?.detail || s.ended?.reason;
  const ch = minister(s, 'chancellor');
  return {
    ousted_cab: ch && ch.pers === 'climber' ? 'My Chancellor had other plans.' : 'My cabinet had other plans.',
    ousted_bb: 'My backbenchers had other plans.', lost: 'The voters had other plans.', lost_conf: 'Parliament, then the voters, had other plans.',
    confidence: 'Parliament had other plans.', resigned_ch: 'I jumped before I was pushed.', resigned_ult: 'My cabinet handed me a letter.',
    resigned_debt: 'The bond markets had other plans.', stooddown: 'I kept a promise, for once.', retired: 'I left on my own terms.',
  }[why] || 'It ended.';
}
export function shareText(s, rec) {
  const c = careerStats(s), E = s.ended;
  const lines = ['MANDATE', '', `I survived ${yearsTextLong(c.months)} as Prime Minister.`, ''];
  lines.push(`Cabinet ministers sacked: ${c.sacked}`, `Scandals survived: ${c.scandals}`, `Leadership challenges defeated: ${c.challengesWon}`, ...(c.pledges ? [`Manifesto promises kept: ${c.pledges}`] : []));
  if (c.inquiries) lines.push(`Independent inquiries launched: ${c.inquiries}`);
  lines.push('', `Reason for departure: ${departureLine(s)}`);
  if (rec?.prevBest !== undefined) lines.push(rec.isBest ? 'A new personal best.' : `Personal best: ${yearsTextLong(rec.prevBest)}.`);
  lines.push('Difficulty: Standard', '', `"${E.title}"`, comicTag(s, c));
  return lines.join('\n');
}
// One dry line for the share card, picked from what actually happened.
function comicTag(s, c) {
  if (c.challengesWon >= 2) return 'Survived more leadership challenges than the average cabinet survives breakfasts.';
  if (c.sacked >= 5) return 'Ran the cabinet like a revolving door, which at least kept the air moving.';
  if (c.uturns >= 4) return 'Never knowingly stuck to a position, which made the policies hard to pin down.';
  if (c.inquiries >= 3) return 'Launched enough inquiries to keep the legal profession comfortable for a decade.';
  if (c.months < 12) return 'Brief, eventful, and already a pub quiz question.';
  if (c.months >= 120) return 'Outlasted most of the furniture, and some of the opposition leaders.';
  if (c.chancellors >= 3) return `Got through ${words(c.chancellors)} chancellors. The Treasury has stopped printing name plates.`;
  return pickH(['Kept the lights on and the cabinet mostly in the room.', 'Left office with dignity, or something close enough for the photographs.', 'Governed, mostly. Survived, for a while.'], s.seed, c.months);
}
export function yearsTextLong(m) { const y = Math.floor(m / 12), mo = m % 12; return [y ? `${y} year${y > 1 ? 's' : ''}` : '', mo ? `${mo} month${mo > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ') || 'less than a month'; }
export { Cap };
