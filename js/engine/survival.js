// The political survival engine (v0.3). Every month it reads the state of the government and
// updates the things that decide how long a Prime Minister lasts: leadership fatigue, political
// capital, credibility memory, backbench unrest, leadership plots, crisis escalation, cabinet
// confidence and an opposition that looks for weaknesses. Nothing here removes a PM directly:
// it raises warning signs and events, and the player's choices decide what happens next.
import { meters as confMeters } from './confidence.js';
import { clamp, note } from './core.js';
import { DIFFICULTY, ROLES } from '../data/world.js';
import { minister } from './cabinet.js';
import { pfx } from '../data/personas.js';
import { majority, manifestoScore, manifestoDefs } from './politics.js';
import { memRival, plotTermMult, termPhase } from './memory.js';

// Calibration constants (see docs/DESIGN.md, section 8c). Tuned on development seeds only.
export const T = { base: 58, fatBase: 0.55, pcBase: -0.3, succ: 6, cBias: -0.5, plotStart: 0.55, plotAdv: 1.1, motion: 0.6, pS: 42, mid: 5 };
export const Dof = s => DIFFICULTY[s.difficulty] || DIFFICULTY.normal;
const recent = (arr, s, m) => (arr || []).filter(t => s.turn - t <= m).length;

// A government can inherit trouble: any area already under strain starts as an emerging crisis.
export function seedCrises(s) {
  const V = s.surv;
  for (const area in CRISIS_AREAS) { const p = CRISIS_AREAS[area].pressure(s); if (p > 0.2) { V.crises.push({ area, stage: p > 1.1 ? 3 : p > 0.6 ? 2 : 1, t: 0, peak: 1, held: -1 }); V.crisesStarted++; } }
}

// The leadership race you won: on harder settings the runner-up starts out organising against you.
// The feud is a lower bar for their plot; it fades as the party settles, and ends if you win a contest
// or bring them inside. Survive the first year or two and the danger passes.
export function seedRival(s, r) {
  const D = Dof(s), V = s.surv;
  if (s.mode !== 'campaign' || !D.feud || !r.chance(D.rival ?? 0)) return;
  const rv = strongestRival(s); if (!rv) return;
  rv.grudge = true; rv.amb = clamp(rv.amb + 8); rv.rel = clamp((rv.rel ?? 60) - 12);
  V.feud = D.feud; V.feudPid = rv.id; V.plot = { pid: rv.id, stage: D.feudStage ?? 1, t: 0 };
  turning(s, `You beat ${rv.name} for the party leadership, and they never accepted it`, 1);
}

export function initSurvival(s) {
  s.surv = {
    pc: 50, fatigue: 0, bb: 28, bbStage: 0, bbPeak: 0, plot: null, crises: [], crisesStarted: 0, crisesResolved: 0,
    challengesWon: 0, wonAt: [], confVotes: 0, confWon: 0, resigns: [], reversals: [], emerg: [], announced: {},
    breaches: [], broken0: s.brokenVotes || 0, scandalT: [], scandals0: s.scandals || 0, tp: [], score: 30, status: 'Secure',
    worst: 0, wasCritical: false, comeback: false, peakApproval: s.ind.approval, trough: s.ind.economy, recovery: 0,
    kept: {}, lastMotion: -99, apHist: [], lameDuck: false, oppLeader: s.opp?.leader, spin: [], pbNote: false,
  };
  return s.surv;
}

// Turning points: the moments the end-of-career screen uses to explain what happened.
export function turning(s, text, w = 1) {
  const V = s.surv; if (!V) return;
  V.tp.push({ t: s.turn, text, w });
  if (V.tp.length > 40) V.tp.splice(0, V.tp.length - 40);
}

// Queue a survival event for next month. Higher priority wins the limited briefing slots.
export function raise(s, ev, ctx = {}, pri = 1) {
  s.dynQ ||= [];
  if (s.dynQ.some(q => q.ev === ev)) return;
  s.dynQ.push({ ev, ctx, pri });
}

// ---------- the truce after a win (3.11) ----------
// Seeing off a leadership threat buys time: while the truce lasts no new plot starts, an existing plot can't
// advance (it tends to fade), and ultimatums and walkouts wait. It ends early if the public or the press turn
// on you: Public or Media down 10 points from where they were when it began.
export function truce(s, months, why) {
  const V = s.surv; if (!V) return;
  const m = confMeters(s), until = s.turn + months;
  if (V.truce && V.truce.until >= until) return;
  V.truce = { until, pub: m.public, med: m.media, why };
}
export function inTruce(s, news) {
  const V = s.surv, T0 = V?.truce; if (!T0) return false;
  if (s.turn > T0.until) { V.truce = null; return false; }
  const m = confMeters(s);
  if (m.public < T0.pub - 10 || m.media < T0.med - 10) {
    V.truce = null; news?.('The truce in the party is over as the polls and the papers turn', 'party', -0.4); return false;
  }
  return true;
}

// ---------- political capital ----------
// Spend capital. Returns the share of the cost that could be paid; a shortfall is paid in
// party goodwill instead (forcing things through with no authority left costs loyalty).
export function spendPC(s, amt, why = 'Political capital') {
  const V = s.surv; if (!V || amt <= 0) return 1;
  const paid = Math.min(V.pc, amt);
  V.pc -= paid;
  const short = amt - paid;
  if (short > 0.5) { const d = -short * 0.3; s.ind.loyalty = clamp(s.ind.loyalty + d); note(s, 'loyalty', d, `${why}: not enough political capital`); }
  return amt ? paid / amt : 1;
}
export function gainPC(s, amt) { const V = s.surv; if (V) V.pc = clamp(V.pc + amt, 0, Dof(s).pcMax); }

// ---------- cabinet ----------
export function cabinetConfidence(s) {
  const w = { chancellor: 1.6, foreign: 1.2, home: 1.2 }; let a = 0, n = 0;
  for (const role in s.cabinet) { const p = s.people[s.cabinet[role]]; if (!p) continue; const k = w[role] || 1; a += k * p.rel; n += k; }
  return n ? a / n : 50;
}
export function rivalScore(p, s) {
  return pfx(p, 'rival') * p.amb * (110 - p.loy) * (p.pop + 20) * (p.role ? 1.25 : 1) * (p.grudge ? 1.3 : 1) * (p.rel < 40 ? 1.2 : 1) * (1 + Math.abs(p.lean - s.party.lean) * 0.12) * memRival(p, s);
}
export function strongestRival(s) {
  const pool = [...Object.values(s.cabinet), ...s.bench].map(id => s.people[id]).filter(Boolean);
  return pool.sort((a, b) => rivalScore(b, s) - rivalScore(a, s))[0] || null;
}

// ---------- crises ----------
export const STAGES = ['', 'Emerging issue', 'Growing concern', 'National controversy', 'Political crisis', 'Leadership-threatening crisis'];
export const CRISIS_AREAS = {
  health: { label: 'Healthcare crisis', min: 'health', pressure: s => (46 - s.svc.health) / 20 },
  economy: { label: 'Economic downturn', min: 'chancellor', pressure: s => (44 - s.ind.economy) / 18 + (s.econ.growth < 0 ? 0.35 : 0) },
  prices: { label: 'Cost-of-living crisis', min: 'chancellor', pressure: s => (s.econ.inflation - 4.5) / 3 },
  housing: { label: 'Housing crisis', min: 'chancellor', pressure: s => (40 - s.svc.housing) / 20 },
  safety: { label: 'Crime wave', min: 'home', pressure: s => (42 - s.svc.safety) / 20 },
  unrest: { label: 'Industrial unrest', min: 'chancellor', pressure: s => (s.strikes - 1.5) / 2.5 + (45 - s.ind.stability) / 22 },
};
export const crisisOf = (s, area) => s.surv?.crises.find(c => c.area === area);
// What a crisis is worth to the threat score and the opposition: grows faster than its stage.
const crisisWeight = s => (s.surv?.crises || []).reduce((a, c) => a + Math.pow(c.stage, 1.4), 0);

function crisisTick(s, r, D, news) {
  const V = s.surv;
  // Shocks: some crises arrive whatever your record, from storms, markets, accidents or abroad. A shock can't
  // fade on its own for its first months: it has to be handled.
  if (D.shock && s.mode === 'campaign' && s.turn >= 3 && s.turn - (V.shockT ?? -99) >= 6 && r.chance(D.shock)) {
    const free = Object.keys(CRISIS_AREAS).filter(a => !crisisOf(s, a));
    if (free.length) {
      const area = r.pick(free), A = CRISIS_AREAS[area];
      V.crises.push({ area, stage: 2, t: s.turn, peak: 2, held: -1, shock: s.turn + 5 });
      V.crisesStarted++; V.shockT = s.turn; V.shocks = (V.shocks || 0) + 1;
      raise(s, 'crisis-' + area, { area, stage: 2, m: s.cabinet[A.min] }, 6);
      news(`${A.label.replace(' crisis', '')}: a sudden shock hits the government`, 'svc', -0.5);
    }
  }
  for (const area in CRISIS_AREAS) {
    const A = CRISIS_AREAS[area];
    const c = crisisOf(s, area);
    const p = Math.max(clamp(A.pressure(s), -1.5, 2), c?.shock >= s.turn ? 0.35 : -9);
    if (!c) {
      if (p > 0 && r.chance(Math.min(0.22, p * 0.12) * D.esc)) {
        V.crises.push({ area, stage: 1, t: s.turn, peak: 1, held: -1 });
        V.crisesStarted++;
        news(`${A.label.replace(' crisis', '')}: warning signs grow`, 'svc', -0.3);
      }
      continue;
    }
    const strain = V.crises.filter(x => x !== c && x.stage >= 3).length * 0.05;
    const held = c.held >= s.turn;
    if (p < 0 || held) {
      const down = clamp((held ? 0.3 : 0) + (p < 0 ? 0.2 - p * 0.4 : 0), 0, 0.85);
      if (r.chance(down)) {
        c.stage--;
        if (c.stage <= 0) {
          V.crises = V.crises.filter(x => x !== c); V.crisesResolved++;
          gainPC(s, 5); V.fatigue = Math.max(0, V.fatigue - 1.5); s.cred = clamp(s.cred + 1);
          news(`${A.label} eases as the government gets a grip`, 'gov', 0.5);
          if (c.peak >= 3) turning(s, `You brought the ${A.label.toLowerCase()} under control`, 1);
        }
        continue;
      }
    }
    const esc = D.esc * pfx(minister(s, A.min), 'crisisEsc'); // a process-minded minister slows things down
    if (!held && p > -0.15 && c.stage < 5 && r.chance(clamp((p + 0.2) * 0.28 * esc + strain, 0.02, 0.55))) {
      c.stage++; c.peak = Math.max(c.peak, c.stage);
      if (c.stage >= 2) raise(s, 'crisis-' + area, { area, stage: c.stage, m: s.cabinet[A.min] }, 2 + c.stage);
      if (c.stage >= 4) turning(s, `The ${A.label.toLowerCase()} became a ${STAGES[c.stage].toLowerCase()}`, c.stage - 2);
    }
    // Ongoing costs of an unresolved crisis.
    if (c.stage >= 2) { const d = -0.25 * (c.stage - 1); s.ind.approval = clamp(s.ind.approval + d); note(s, 'approval', d, `Unresolved ${A.label.toLowerCase()}`); }
    if (c.stage >= 3) { s.cred = clamp(s.cred - 0.25 * (c.stage - 2)); s.ind.stability = clamp(s.ind.stability - 0.2 * c.stage); }
  }
}

// ---------- the threat assessment ----------
export const STATUS = [[0, 'Secure', 'good'], [32, 'Stable', 'good'], [46, 'Under pressure', 'warn'], [58, 'Vulnerable', 'warn'], [70, 'Leadership crisis', 'bad'], [82, 'Critical', 'bad']];
export function threat(s) {
  const D = Dof(s), I = s.ind, V = s.surv || initSurvival(s);
  const gap = s.vi ? s.vi.opp - s.vi.gov : 0;
  const maj = majority(s);
  const rv = strongestRival(s);
  const ap6 = V.apHist.length >= 6 ? V.apHist[V.apHist.length - 6] : I.approval;
  const parts = {
    loyalty: (58 - I.loyalty) * 0.55,
    approval: (46 - I.approval) * 0.3,
    polls: clamp(gap, -15, 30) * 0.5,
    cabinet: (52 - cabinetConfidence(s)) * 0.25,
    majority: s.flags.minority ? 8 : clamp((24 - maj) * 0.22, 0, 10),
    economy: (45 - I.economy) * 0.12,
    credibility: (50 - s.cred) * 0.22,
    crises: crisisWeight(s) * 1.2,
    promises: recent(V.breaches, s, 18) * 3,
    scandals: recent(V.scandalT, s, 9) * 3,
    defeats: recent(s.parl.defeats, s, 12) * 3.5,
    fatigue: V.fatigue * 0.33,
    backbench: (V.bb - 32) * 0.35,
    plot: V.plot ? V.plot.stage * 3 : 0,
    rival: rv ? clamp((rv.amb - 60) * 0.06 + (rv.pop - 50) * 0.08 + (rv.grudge ? 1.5 : 0), 0, 6) : 0,
    opposition: (s.opp.strength - 50) * 0.18,
    wounded: V.truce && s.turn <= V.truce.until ? 0 : recent(V.wonAt, s, 24) * 4,
    resignations: recent(V.resigns, s, 6) * 4,
    authority: Math.max(-2, (35 - V.pc) * 0.15),
    succession: (s.term - 1) * T.succ,
    trend: ap6 > I.approval ? (ap6 - I.approval) * 0.3 : (ap6 - I.approval) * 0.1,
    honeymoon: s.termTurn < 4 ? -(4 - s.termTurn) * 2 / s.term : 0,
    term: s.mode === 'campaign' ? ({ midterm: T.mid, runup: -3 }[termPhase(s).key] || 0) : 0,
  };
  let sum = 0; for (const k in parts) sum += parts[k];
  const score = clamp(T.base + (D.base ?? 0) + sum / D.tol);
  const lvl = [...STATUS].reverse().find(l => score >= l[0]);
  return { score, level: lvl[1], tone: lvl[2], rank: STATUS.indexOf(lvl), why: reasons(s, parts, { gap, maj, rv }), parts };
}

// Plain-language reasons, strongest first. Never shows a probability of removal.
function reasons(s, P, x) {
  const V = s.surv, I = s.ind, out = [];
  const add = (w, t) => { if (w > 1.5) out.push({ w, t }); };
  const BB = ['', 'Backbench MPs are criticising the government in public', 'Backbenchers are threatening to vote against legislation', 'Rebel MPs are demanding policy U-turns', 'MPs are openly calling for you to go', 'Backbenchers are collecting names for a leadership challenge'];
  add(P.backbench + P.loyalty * 0.4 + 1, V.bbStage ? BB[V.bbStage] : I.loyalty < 48 ? `Growing dissatisfaction among ${s.party.name} MPs` : '');
  const rv = V.plot && s.people[V.plot.pid];
  if (V.feud >= 3 && s.people[V.feudPid]) add(3 + V.feud / 3, `${s.people[V.feudPid].name}, who lost the leadership race to you, still has supporters`);
  if (rv) add(P.plot + 3, [, 'Anonymous briefings against you are appearing in the press', `${rv.name} is distancing themselves from government policy`, `Backbench MPs are organising behind ${rv.name}`, `Cabinet ministers are privately discussing replacing you with ${rv.name}`, `${rv.name} has the names to force a contest`][V.plot.stage]);
  for (const role in s.cabinet) { const p = s.people[s.cabinet[role]]; if (p && p.rel < 28) add(4 + (role === 'chancellor' ? 2 : 0), `${p.name}, the ${ROLES[role].label}, is considering resignation`); }
  if (x.gap > 2) add(P.polls, `The ${s.opp.name} leads by ${Math.round(x.gap)} points`);
  const d = recent(s.parl.defeats, s, 12); if (d) add(P.defeats, `The government has lost ${d === 1 ? 'a' : d} recent parliamentary vote${d === 1 ? '' : 's'}`);
  for (const c of V.crises) if (c.stage >= 2) add(Math.pow(c.stage, 1.4) * 1.2, `${CRISIS_AREAS[c.area].label}: ${STAGES[c.stage].toLowerCase()}`);
  if (I.approval < 42) add(P.approval, `Public approval has fallen to ${Math.round(I.approval)}%`);
  if (s.cred < 40) add(P.credibility, 'Voters no longer believe government promises');
  if (recent(V.breaches, s, 18)) add(P.promises, 'Broken promises are being thrown back at you');
  if (recent(V.scandalT, s, 9)) add(P.scandals, 'Recent scandals are hurting the government');
  if (V.fatigue > 22) add(P.fatigue, 'The country feels the government has run out of steam');
  if (recent(V.resigns, s, 6)) add(P.resignations, 'Recent cabinet resignations have weakened you');
  if (recent(V.wonAt, s, 24)) add(P.wounded, 'You are still wounded by the last leadership challenge');
  if (V.pc < 15) add(P.authority + 2, 'You have almost no political capital left');
  if (!s.flags.minority && x.maj < 20) add(P.majority, `Your working majority is only ${Math.max(0, x.maj)}`);
  if (s.flags.minority) add(P.majority, 'You lead a minority government');
  if (I.economy < 40) add(P.economy * 1.5, 'The economy is struggling');
  return out.sort((a, b) => b.w - a.w).map(o => o.t).filter(Boolean);
}

// ---------- monthly tick ----------
export function survivalTick(s, r, news) {
  const D = Dof(s), V = s.surv || initSurvival(s), I = s.ind;
  const campaign = s.mode === 'campaign';
  V.apHist.push(I.approval); if (V.apHist.length > 13) V.apHist.shift();
  if (V.feud) { V.feud *= D.feudFade ?? 0.93; if (V.feud < 1 || !s.people[V.feudPid]) V.feud = 0; }
  V.peakApproval = Math.max(V.peakApproval, I.approval);
  V.trough = Math.min(V.trough, I.economy); V.recovery = Math.max(V.recovery, I.economy - V.trough);

  // Memory of broken promises and scandals.
  while (V.broken0 < s.brokenVotes) { V.breaches.push(s.turn); V.broken0++; V.fatigue += 2; turning(s, 'You broke an election promise', 1.5); }
  while (V.scandals0 < s.scandals) { V.scandalT.push(s.turn); V.scandals0++; V.fatigue += 1.5; }

  // Manifesto delivery: each pledge met for the first time this term earns capital and trust.
  for (const m of manifestoDefs(s)) {
    const k = s.term + ':' + m.id;
    if (!V.kept[k] && m.measure(s) >= 0.999 && s.termTurn > 2) { V.kept[k] = s.turn; gainPC(s, 6); s.cred = clamp(s.cred + 2); V.fatigue = Math.max(0, V.fatigue - 3); news(`Promise delivered: ${m.label.toLowerCase()}`, 'gov', 0.6); turning(s, `You delivered your promise to ${m.label.toLowerCase()}`, 0.8); }
  }

  crisisTick(s, r, D, news);

  // Leadership fatigue: a little every month, more for controversy, broken trust and stagnation,
  // less when the government is visibly delivering.
  const H = s.history, then = H.length >= 12 ? H[H.length - 12] : null;
  let df = (T.fatBase + (s.term - 1) * 0.12) * (D.fatigue ?? 1);
  const neg = s.log.filter(l => l.t === s.turn && l.k === 'approval' && l.d < 0 && !/drift/i.test(l.c)).reduce((a, l) => a + l.d, 0);
  df += Math.min(2.5, -neg * 0.12);
  if (s.cred < 42) df += (42 - s.cred) * 0.025;
  if (then) { const dv = (I.economy + I.services) - (then.ind.economy + then.ind.services); df += dv < -4 ? 0.35 : dv > 6 ? -0.8 : dv > 2 ? -0.3 : 0; }
  if (s.opp.leader !== V.oppLeader) { V.oppLeader = s.opp.leader; df += 2; }
  V.fatigue = clamp(V.fatigue + df * (df > 0 ? D.esc : 1), 0, 100);

  // Political capital: earned by popularity and a united party, drained when both are poor.
  const regen = clamp(T.pcBase + (I.approval - 50) * 0.04 + (I.loyalty - 58) * 0.03 + (I.economy - 50) * 0.01, -1.5, 1.2);
  V.pc = clamp(V.pc + regen * (regen > 0 ? D.pcRegen : 1), 0, D.pcMax);

  // Credibility drifts towards what the government has earned, and falls faster than it rises.
  const crT = 48 + (manifestoScore(s) - 0.4) * 20 - recent(V.breaches, s, 24) * 4 - recent(V.reversals, s, 12) * 3 - V.crises.reduce((a, c) => a + Math.max(0, c.stage - 1), 0) * 1.2 + (s.termTurn < 12 ? 4 : 0);
  s.cred = clamp(s.cred + (crT - s.cred) * (crT < s.cred ? 0.04 : 0.02));

  // Backbench unrest: MPs who fear for their seats, dislike the direction or feel ignored.
  const gap = s.vi ? s.vi.opp - s.vi.gov : 0;
  const minF = Math.min(...s.factions.map(f => f.support));
  const bbT = 26 + clamp(gap + 3, -10, 25) * 1.3 + (55 - I.loyalty) * 0.55 + recent(V.breaches, s, 18) * 5 + Math.max(0, 40 - minF) * 0.4
    + recent(V.scandalT, s, 9) * 3 + recent(s.parl.defeats, s, 12) * 3 + recent(V.reversals, s, 12) * 2 + V.fatigue * 0.2
    + V.crises.reduce((a, c) => a + Math.max(0, c.stage - 2) * 4, 0) + (V.lameDuck ? -25 : 0);
  V.bb = clamp(V.bb + (bbT - V.bb) * 0.12 * D.esc);
  const BBT = [0, 35, 50, 62, 72, 82];
  const st = BBT.filter(x => V.bb >= x).length - 1;
  if (st > V.bbStage && st > V.bbPeak && st <= 4) { raise(s, BB_CARDS[st] ? leastUsed(s, r, BB_CARDS[st]) : 'bb-' + st, {}, 2 + st); V.bbPeak = st; }
  if (V.bb < BBT[Math.max(0, V.bbPeak)] - 8) V.bbPeak = Math.max(0, V.bbPeak - 1);
  V.bbStage = st;
  if (st >= 2 && r.chance(0.03 * (st - 1) * D.esc)) { // rebels sink a minor government bill
    s.parl.defeats.push(s.turn); s.cred = clamp(s.cred - 1);
    news(`Government defeated as ${Math.round(4 + V.bb / 6)} of its own MPs rebel on a minor bill`, 'party', -0.6);
    if (st >= 3) turning(s, 'Rebel MPs inflicted a parliamentary defeat', 0.8);
  }

  const th = threat(s);
  V.score = th.score; V.status = th.level; V.worst = Math.max(V.worst, th.rank);
  if (th.rank >= 5) V.wasCritical = true;
  if (V.wasCritical && th.rank <= 1 && !V.comeback) { V.comeback = true; turning(s, 'You came back from the brink', 1); }

  opposition(s, r, D, news, th, campaign);
  if (campaign) plotTick(s, r, D, news, th);
  return th;
}

// ---------- leadership plots ----------
// Plots develop in visible stages: anonymous briefings, a minister distancing themselves,
// backbenchers organising, cabinet discussing an alternative, then a formal challenge.
function plotTick(s, r, D, news, th) {
  const V = s.surv, sc = th.score;
  if (V.lameDuck || s.phase === 'preelection' || s.phase === 'campaign') return;
  if (V.plot && !s.people[V.plot.pid]) V.plot = null;
  if (inTruce(s, news)) { if (V.plot && r.chance(0.25)) { V.plot.stage--; if (V.plot.stage <= 0) { V.plot = null; news('Leadership speculation fades', 'party', 0.3); } } return; }
  const feudOn = V.feud > 0 && (!V.plot || V.plot.pid === V.feudPid) && s.people[V.feudPid];
  if (s.turn < (feudOn ? D.feudGrace ?? 1 : D.settle ?? 3) || (s.term > 1 && s.termTurn < 3) || s.turn - (s.lastChallenge ?? -99) <= 4) return;
  const pS = T.pS - (feudOn ? V.feud : 0);
  if (!V.plot) {
    if (sc >= pS && r.chance(((sc - pS) / (100 - pS)) * T.plotStart * D.chal * plotTermMult(s))) {
      const rv = feudOn ? s.people[V.feudPid] : strongestRival(s); if (!rv) return;
      V.plot = { pid: rv.id, stage: 1, t: s.turn };
      news(r.pick([`"The PM has to go," says unnamed minister`, `Senior figures privately question ${s.pm.name}'s future`, `Whispers grow about ${s.pm.name}'s leadership`]), 'party', -0.5);
    }
    return;
  }
  const P = V.plot, rv = s.people[P.pid];
  P.hi = Math.max(P.hi || 0, P.stage);
  if (P.stage >= 5) return;
  // A defeated leadership rival's supporters are loyal to them, not to you: knock the plot back and
  // they regroup, until the feud fades or you bring the rival inside.
  if (feudOn && P.stage < P.hi && r.chance(V.feud / 30)) { P.stage = P.hi; news(`${rv.name}'s supporters regroup`, 'party', -0.3); }
  if (sc < pS - 4) { if (r.chance(0.3)) { P.stage--; truce(s, 2, 'saw the plot fade'); if (P.stage <= 0) { V.plot = null; news('Leadership speculation fades', 'party', 0.3); } } return; }
  if (sc < pS) return;
  let ch = ((sc - pS) / (100 - pS)) * T.plotAdv * D.chal + (V.bbStage >= 4 ? 0.15 : 0) + clamp((rv.amb - 60) / 200, -0.1, 0.15);
  if (V.crises.some(c => c.stage >= 5)) ch += 0.2;
  if (feudOn) ch += V.feud / 60; // the defeated rival's people never stopped organising
  let steps = r.chance(clamp(ch, 0, 0.8)) ? 1 : 0;
  if (steps && sc >= 75 && r.chance(0.4)) steps++; // a sudden collapse of support
  if (!steps) return;
  P.stage = Math.min(5, P.stage + steps);
  if (P.stage === 5) { raise(s, 'dyn-challenge', { m: P.pid }, 10); s.lastChallenge = s.turn; turning(s, `${rv.name} launched a leadership challenge`, 2); }
  else if (P.stage >= 2) raise(s, plotCard(s, r, P.stage), { m: P.pid }, 4 + P.stage);
}

// Each plot stage has several cards. Pick one this career has used least, at random among those,
// so no single card turns up in every career.
const PLOT_CARDS = { 2: ['plot-2', 'plot-2b', 'plot-2c'], 3: ['plot-3', 'plot-3b', 'plot-3c'], 4: ['plot-4', 'plot-4b', 'plot-4c'] };
const BB_CARDS = { 1: ['bb-1', 'bb-1b', 'bb-1c'], 2: ['bb-2', 'bb-2b', 'bb-2c'] };
function leastUsed(s, r, ids) { const n = id => s.fired[id] || 0, lo = Math.min(...ids.map(n)); return r.pick(ids.filter(id => n(id) === lo)); }
const plotCard = (s, r, stage) => leastUsed(s, r, PLOT_CARDS[stage]);

// ---------- the opposition ----------
function opposition(s, r, D, news, th, campaign) {
  const V = s.surv, o = s.opp;
  // Confidence motions: the opposition strikes when the government looks beatable.
  const maj = majority(s);
  if (campaign && s.turn - V.lastMotion > 10 && s.termTurn > 4 && s.termTurn < 54 && !['preelection', 'campaign'].includes(s.phase)) {
    let p = 0;
    if ((maj < 20 || s.flags.minority) && th.score >= 58) p += 0.12;
    if (th.score >= 72) p += 0.08;
    if (recent(V.scandalT, s, 6) >= 2 && th.score >= 62) p += 0.1;
    if (V.crises.some(c => c.stage >= 5)) p += 0.12;
    if (recent(s.parl.defeats, s, 12) >= 3 && th.score >= 55) p += 0.2;
    if (r.chance(p * D.opp * T.motion)) { V.lastMotion = s.turn; raise(s, 'dyn-confidence', {}, 9); news(`${o.leader} tables a motion of no confidence in the government`, 'opp', -0.6); return; }
  }
  if (!r.chance(0.22 * D.opp * (0.5 + o.strength / 100))) return;
  const gap = s.vi ? s.vi.opp - s.vi.gov : 0;
  const worst = V.crises.slice().sort((a, b) => b.stage - a.stage)[0];
  const W = [
    ['promises', recent(V.breaches, s, 18) * 3 + (manifestoScore(s) < 0.3 && s.termTurn > 30 ? 3 : 0)],
    ['scandal', recent(V.scandalT, s, 6) * 4],
    ['economy', Math.max(0, 47 - s.ind.economy) * 0.3],
    ['crisis', worst ? worst.stage * 1.6 : 0],
    ['marginals', gap > 0 ? gap * 0.35 : 0],
    ['policy', 1.5],
  ].sort((a, b) => b[1] - a[1]);
  const [k] = W[0];
  const hit = (ap, cr, txt) => { s.ind.approval = clamp(s.ind.approval - ap); note(s, 'approval', -ap, 'Opposition attack'); s.cred = clamp(s.cred - cr); o.mod += 2; news(txt, 'opp', -0.5); };
  if (k === 'promises') hit(1, 2, `${o.leader}: "This government's promises aren't worth the paper they're printed on"`);
  else if (k === 'scandal') hit(1.5, 1, `${o.name} demands an inquiry into government sleaze`);
  else if (k === 'economy') hit(1.2, 0.5, `${o.name} attacks "${s.pm.name}'s economic failure" in a new campaign`);
  else if (k === 'crisis') { hit(1, 0.5, `${o.leader} accuses the government of losing control of the ${CRISIS_AREAS[worst.area].label.toLowerCase()}`); if (r.chance(0.25)) worst.held = -1; }
  else if (k === 'marginals') { V.bb = clamp(V.bb + 4); o.mod += 1; news(`${o.name} pours money into ${s.party.name}-held marginal seats`, 'opp', -0.4); }
  else { o.mod += 3; news(`${o.name} unveils a popular alternative plan on ${r.pick(['energy bills', 'childcare', 'housing', 'rail fares', 'waiting lists'])}`, 'opp', -0.3); }
}

// ---------- contests and votes ----------
// The contest is decided by the parliamentary party: its loyalty, the polls, the cabinet's
// confidence, how organised the rebels are and how popular the challenger is.
export function contestChance(s, mod = 0) {
  const V = s.surv || {}, I = s.ind;
  const p = s.people[V.plot?.pid] || { pop: 55 };
  const gap = s.vi ? s.vi.opp - s.vi.gov : 0;
  const x = (I.loyalty - 45) / 10 + (I.approval - 45) / 15 - gap / 10 + (cabinetConfidence(s) - 45) / 20 - ((V.bb ?? 50) - 55) / 25
    - (p.pop - 55) / 30 - recent(V.wonAt, s, 24) * 0.3 - (V.feud && V.plot?.pid === V.feudPid ? V.feud / 10 : 0) + T.cBias + mod;
  return clamp(1 / (1 + Math.exp(-x)), 0.05, 0.9);
}

// End-of-career explanation: the reason in words, a short obituary and the main factors.
export const REASON_TEXT = {
  ousted: 'Lost a leadership challenge', ousted_cab: 'Cabinet-backed leadership challenge', ousted_bb: 'Backbench leadership challenge',
  confidence: 'Lost a vote of no confidence', lost: 'Defeated at a general election', lost_conf: 'Defeated at an election forced by a no-confidence vote',
  resigned: 'Resigned', resigned_ch: 'Resigned rather than fight a leadership challenge', resigned_ult: 'Resigned after a cabinet ultimatum',
  resigned_debt: 'Resigned in a sovereign debt crisis', stooddown: 'Stood down at the election, as promised', retired: 'Chose to retire',
  crisis: 'Crisis mode ended', daily: 'Daily Mandate ended',
};
export function obituary(s, detail) {
  const V = s.surv || initSurvival(s), th = threat(s);
  const seen = new Set(), tp = [...V.tp].sort((a, b) => b.w - a.w || b.t - a.t).filter(x => !seen.has(x.text + Math.floor(x.t / 12)) && seen.add(x.text + Math.floor(x.t / 12))).slice(0, 5).sort((a, b) => a.t - b.t);
  const yr = t => `in year ${Math.floor(t / 12) + 1}`;
  const factors = tp.map(x => `${x.text} ${yr(x.t)}.`);
  const P = th.parts, big = Object.entries(P).filter(([, v]) => v > 3).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  const WORD = { loyalty: 'a party that had lost faith in you', approval: 'a public that had turned against you', polls: 'MPs who feared for their seats', cabinet: 'a cabinet that no longer backed you', credibility: 'a government nobody believed any more', crises: 'crises left to fester', fatigue: 'a country tired of the same government', backbench: 'an organised backbench rebellion', plot: 'a rival who had spent months preparing', defeats: 'repeated defeats in parliament', promises: 'broken promises', scandals: 'scandal', economy: 'a weak economy', wounded: 'the damage of an earlier challenge', resignations: 'cabinet resignations', majority: 'a precarious majority', opposition: 'a resurgent opposition', authority: 'exhausted political capital' };
  let why = '';
  if (big.length && !['retired', 'daily', 'crisis', 'stooddown'].includes(detail)) why = `In the end it came down to ${big.map(k => WORD[k] || k).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
  return { factors, why };
}
