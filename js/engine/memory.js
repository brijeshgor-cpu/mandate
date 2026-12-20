// Memory of the government's record (3.12): promises that fall due, a reputation for standing firm or
// backing down, ministers who remember how you treated them, services that decline slowly after cuts,
// and the shape of the five-year term. Nothing here takes a decision for the player: it queues follow-up
// cards and adjusts effects so that what you did months ago shows up later.
import { clamp, note, SVC_KEYS, SVC_LABEL } from './core.js';
import { raise, turning, gainPC } from './survival.js';
import { BASE_SPEND } from './economy.js';

const recent = (arr, s, m) => (arr || []).filter(x => s.turn - (x.t ?? x) <= m).length;
export const TERM = 60;

export function initMemory(s) {
  s.mem ||= { pledges: [], pledgeT: -99, kept: 0, missed: 0, rec: [], neglect: {}, lastRep: null };
  for (const k of SVC_KEYS) s.mem.neglect[k] ||= { stock: 0, bite: 0, src: null, warned: false };
  return s.mem;
}
const M = s => s.mem || initMemory(s);

// ---------- what an area is and how it is measured ----------
export const AREA = {
  ...Object.fromEntries(SVC_KEYS.map(k => [k, { label: SVC_LABEL[k].toLowerCase(), val: s => s.svc[k], crisis: { health: 'health', housing: 'housing', safety: 'safety' }[k] }])),
  economy: { label: 'the economy', val: s => s.ind.economy, crisis: 'economy' },
};
export const areaLabel = a => ({ safety: 'public safety', environment: 'the environment', health: 'healthcare' }[a] || AREA[a]?.label || a);
const CAT_AREA = { Healthcare: 'health', Education: 'education', Transport: 'transport', Infrastructure: 'transport', Housing: 'housing', 'Home affairs': 'safety', Environment: 'environment', Economy: 'economy' };

// ---------- 1. promises with a deadline ----------
// A decision that visibly improves an area is a promise: the papers will check in 8–12 months whether the
// improvement lasted. At most two are open at once.
const PLEDGE_TAGS = ['spend', 'reform', 'state', 'green', 'market', 'tech'];
export function notePromise(s, r, ev, o, ctx, changes, title, choice) {
  if (s.mode !== 'campaign' || ev.dyn || ev.campaign) return;
  const m = M(s);
  if (m.pledges.length >= 2 || s.turn - m.pledgeT < 3) return;
  if (!(o.tags || []).some(t => PLEDGE_TAGS.includes(t)) || (o.tags || []).includes('spin')) return;
  const best = changes.filter(c => AREA[c.k] && c.d >= (c.k === 'economy' ? 1.2 : 1.5)).sort((a, b) => b.d - a.d)[0];
  if (!best || !r.chance(0.6)) return;
  const area = best.k;
  m.pledges.push({ area, pre: AREA[area].val(s) - best.d, gain: best.d, t: s.turn, due: s.turn + r.int(8, 12), title, choice });
  m.pledgeT = s.turn;
}
// Kept if at least 60% of the improvement is still there and the area isn't in a crisis.
export function pledgeKept(s, p) {
  const A = AREA[p.area], c = A.crisis && s.surv?.crises.find(x => x.area === A.crisis);
  return A.val(s) >= p.pre + p.gain * 0.6 && !(c && c.stage >= 2);
}
function pledgeTick(s) {
  const m = M(s);
  for (const p of m.pledges) {
    if (p.raised || s.turn < p.due) continue;
    p.raised = true;
    const ok = pledgeKept(s, p);
    raise(s, ok ? 'dyn-pledge-kept' : 'dyn-pledge-missed', { area: p.area, prev: p.choice, prevT: p.t, ptitle: p.title, pid: p.t + ':' + p.area, now: Math.round(AREA[p.area].val(s)), was: Math.round(p.pre) }, 3);
  }
  // A follow-up that never reached the desk (crowded months) is dropped after four months.
  m.pledges = m.pledges.filter(p => !p.raised || s.turn - p.due < 4);
}
export function settlePledge(s, ctx, kept) {
  const m = M(s);
  m.pledges = m.pledges.filter(p => p.t + ':' + p.area !== ctx.pid);
  if (kept) { m.kept++; record(s, 'deliver'); turning(s, `You kept your promise on ${areaLabel(ctx.area)}`, 0.6); }
  else { m.missed++; record(s, 'miss'); }
}
// Admit it and try again: a new, shorter deadline from where things stand now.
export function repledge(s, r, ctx) {
  const m = M(s); if (m.pledges.length >= 2) return;
  m.pledges.push({ area: ctx.area, pre: AREA[ctx.area].val(s), gain: 2, t: s.turn, due: s.turn + r.int(6, 8), title: ctx.ptitle, choice: 'try again after missing the target' });
}

// ---------- 2. a track record ----------
// Standing firm (hardline) and backing down (U-turns) are remembered for 18 months. A government known for
// U-turns isn't believed when it stands firm; one that never backs down pays more when it finally does.
const FOLD = o => (o.tags || []).includes('uturn') || o.fx?.reversal;
const FIRM = o => (o.tags || []).includes('hardline');
function record(s, k) { const m = M(s); m.rec.push({ t: s.turn, k }); if (m.rec.length > 60) m.rec.shift(); }
export function reputation(s) {
  const m = M(s), n = k => m.rec.filter(x => x.k === k && s.turn - x.t <= 18).length;
  const firm = n('firm'), fold = n('fold'), del = m.rec.filter(x => x.k === 'deliver' && s.turn - x.t <= 24).length, miss = m.rec.filter(x => x.k === 'miss' && s.turn - x.t <= 24).length;
  let key = 'none';
  if (fold >= 2) key = 'flipflop';
  else if (firm >= 4 && !fold) key = 'firm';
  if (miss >= 2 && miss > del) key = key === 'none' ? 'broken' : key;
  else if (del >= 2 && !miss) key = key === 'none' ? 'delivers' : key;
  return { key, firm, fold, del, miss, label: REP[key][0], text: REP[key][1] };
}
export const REP = {
  none: ['Still forming', 'The country hasn’t made its mind up about you yet.'],
  firm: ['Never backs down', 'You have stood firm again and again. A U-turn now would be a big story.'],
  flipflop: ['Known for U‑turns', 'You have backed down more than once in 18 months. When you stand firm, nobody quite believes it.'],
  delivers: ['Delivers', 'Your promises have come good, so people give your new ones the benefit of the doubt.'],
  broken: ['Promises missed', 'Your promises keep falling short, and the papers are counting.'],
};
// Called after a decision passes. Returns extra effects text and pushes changes.
export function repEffect(s, o, changes, news) {
  const rep = reputation(s);
  const fold = FOLD(o), firm = FIRM(o);
  let txt = '';
  const hit = (k, d, why) => { if (k === 'cred') { s.cred = clamp(s.cred + d); note(s, 'credibility', d, why); changes.push({ k: 'credibility', label: 'Credibility', d }); } else { s.ind.approval = clamp(s.ind.approval + d); note(s, 'approval', d, why); changes.push({ k: 'approval', label: 'Public approval', d }); } };
  if (fold && rep.key === 'firm') { hit('cred', -3, 'A U-turn from a PM who never backs down'); hit('ap', -1, 'A U-turn from a PM who never backs down'); txt = ' After months of standing firm, this U-turn is the story of the week.'; news?.(`After months of standing firm, ${s.pm.name} blinks`, 'gov', -0.6); }
  else if (firm && rep.key === 'flipflop') { hit('cred', -1.5, 'Nobody expects it to stick'); txt = ' After so many U-turns, the papers are already running a sweepstake on how long this lasts.'; }
  if (fold) record(s, 'fold'); else if (firm) record(s, 'firm');
  return txt;
}

// ---------- 3. ministers remember ----------
// Each minister keeps a short memory of the times you backed them and the times you overruled them.
export function remember(p, s, k, h) {
  if (!p) return;
  (p.mem ||= []).push({ t: s.turn, k, h });
  if (p.mem.length > 8) p.mem.shift();
}
export const crossed = (p, s, m = 24) => (p?.mem || []).filter(x => (x.k === 'c' || x.k === 's' || x.k === 'm' || x.k === 'w') && s.turn - x.t <= m).length;
export const backed = (p, s, m = 24) => (p?.mem || []).filter(x => x.k === 'b' && s.turn - x.t <= m).length;
// How memory changes a minister's appetite for plotting (used by rivalScore).
export const memRival = (p, s) => clamp(1 + crossed(p, s) * 0.1 - backed(p, s) * 0.06, 0.75, 1.4);
// A line for any card about a minister: the last time you crossed or backed them.
export function memLine(s, p, ago) {
  const rec = (p?.mem || []).filter(x => s.turn - x.t <= 24 && s.turn > x.t);
  const last = rec.filter(x => x.k === 'm' || x.k === 's' || x.k === 'w').slice(-1)[0] || rec.slice(-1)[0]; // a move or sacking outweighs a disagreement
  if (!last) return '';
  const h = `“${last.h}”`;
  if (last.k === 'm') return `${p.name} hasn’t forgotten that you moved them out of the job of ${last.h} ${ago(s.turn - last.t)}.`;
  if (last.k === 'w') return `${p.name} hasn’t forgotten that you took the whip away ${ago(s.turn - last.t)}.`;
  if (last.k === 's') return `${p.name} hasn’t forgotten that you sacked them as ${last.h} ${ago(s.turn - last.t)}.`;
  return last.k === 'c' ? `${p.name} hasn’t forgotten that you overruled them over ${h} ${ago(s.turn - last.t)}.` : `${p.name} remembers that you backed them over ${h} ${ago(s.turn - last.t)}.`;
}
// Ministers you backed may defend you when a plot gathers; ministers you crossed may confront you.
function ministerTick(s, r, news) {
  const V = s.surv; if (!V || s.mode !== 'campaign') return;
  const cab = Object.values(s.cabinet).map(id => s.people[id]).filter(Boolean);
  if (V.plot && V.plot.stage >= 3 && V.plot.stage < 5) {
    const ally = cab.filter(p => p.id !== V.plot.pid && backed(p, s) >= 2 && p.rel >= 55 && s.turn - (p.defT ?? -99) > 12).sort((a, b) => b.pop - a.pop)[0];
    if (ally && r.chance(0.3)) { ally.defT = s.turn; V.plot.stage--; news(`${ally.name} rallies cabinet behind ${s.pm.name}: "They stood by me"`, 'party', 0.5); turning(s, `${ally.name}, whom you had backed, stood by you against the plotters`, 0.6); }
  }
  if (s.turn - (M(s).grudgeT ?? -99) >= 10) {
    const g = cab.filter(p => crossed(p, s) >= 3 && p.rel < 45).sort((a, b) => crossed(b, s) - crossed(a, s))[0];
    if (g && r.chance(0.25)) { M(s).grudgeT = s.turn; raise(s, 'dyn-grudge', { m: g.id }, 2); }
  }
}

// ---------- 4. services that decline slowly ----------
// Cuts and underfunding build a hidden backlog. It bites gradually (about a tenth of the way each month), so a
// cut made today shows up in the service most clearly 8–12 months later. Real investment pays some of it off.
export function noteNeglect(s, ev, o, changes, title, choice) {
  const m = M(s), tags = o.tags || [];
  const add = (k, v) => { const n = m.neglect[k]; n.stock = clamp(n.stock + v, 0, 30); if (v > 0) { n.src = { t: s.turn, title, choice }; n.warned = false; } };
  const area = CAT_AREA[ev.cat];
  if (tags.includes('cut')) {
    if (area && area !== 'economy') add(area, 6);
    else for (const k of ['health', 'education', 'transport']) add(k, 2.5);
  }
  for (const c of changes) if (SVC_KEYS.includes(c.k) && c.d < -1) add(c.k, -c.d * 1.2);
  if (tags.includes('spend')) for (const c of changes) if (SVC_KEYS.includes(c.k) && c.d > 1) add(c.k, -4);
}
const FUND = { health: ['health', 7.5], education: ['education', 5], transport: ['infrastructure', 2.5], housing: ['infrastructure', 2.5], environment: ['environment', 0.8] };
function neglectTick(s, news) {
  const m = M(s);
  for (const k of SVC_KEYS) {
    const n = m.neglect[k];
    const f = FUND[k]; if (f) { const sh = 1 - (s.econ.eff[f[0]] ?? BASE_SPEND[f[0]]) / (BASE_SPEND[f[0]] || f[1]); if (sh > 0.05) n.stock = clamp(n.stock + sh * 2.5, 0, 30); }
    n.bite += (n.stock - n.bite) * 0.1;
    n.stock *= 0.975;
    if (n.bite >= 4 && !n.warned && n.src && s.turn - n.src.t >= 5) {
      n.warned = true;
      raise(s, 'dyn-neglect', { area: k, prev: n.src.choice, prevT: n.src.t, ptitle: n.src.title }, 3);
    }
  }
}
// How far the backlog pulls a service's target down (economy.js serviceTargets).
export const neglectPull = (s, k) => (s.mem?.neglect?.[k]?.bite || 0) * 0.9;
export function payNeglect(s, area, share) { const n = M(s).neglect[area]; if (n) { n.stock *= 1 - share; n.bite *= 1 - share * 0.6; } }

// ---------- 5. the shape of a term ----------
export function termPhase(s) {
  const t = s.termTurn, left = TERM - t;
  if (s.mode !== 'campaign') return { key: 'none', label: '', left };
  if (t < 9) return { key: 'honeymoon', label: 'Honeymoon', left, text: 'The country is still giving you the benefit of the doubt. Bold moves cost less now.' };
  if (left <= 12) return { key: 'runup', label: 'Run-up to the election', left, text: `The election is due in ${left} month${left === 1 ? '' : 's'}. MPs rally round, and every decision is judged by voters.` };
  if (t >= 18 && t < 42) return { key: 'midterm', label: 'Midterm', left, text: 'The midterm slump: voters grumble and the opposition gets a hearing. Plots are most likely now.' };
  return { key: t < 18 ? 'early' : 'late', label: t < 18 ? 'First year' : 'Second half', left, text: t < 18 ? 'The honeymoon is over and the work begins.' : 'Thoughts are turning to the election.' };
}
function termTick(s) {
  const ph = termPhase(s).key;
  if (ph === 'midterm') { s.ind.approval = clamp(s.ind.approval - 0.1); note(s, 'approval', -0.1, 'The midterm slump'); }
  if (ph === 'midterm' && s.surv) s.surv.bb = clamp(s.surv.bb + 0.5); // midterm grumbling on the backbenches
  if (ph === 'runup' && s.surv) s.surv.bb = clamp(s.surv.bb - 0.6); // MPs close ranks before an election
}
// The election is close: plots are less likely to start (there is no time to change leader).
export const plotTermMult = s => (termPhase(s).key === 'runup' ? 0.5 : termPhase(s).key === 'midterm' ? 1.5 : 1);

// ---------- monthly ----------
export function memoryTick(s, r, news) {
  initMemory(s);
  pledgeTick(s);
  neglectTick(s, news);
  ministerTick(s, r, news);
  termTick(s);
}
export { gainPC };
