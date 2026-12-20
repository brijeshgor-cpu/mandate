// Public API of the simulation. The UI and the automated tester only call these.
import { clamp, note, rng, dateLabel, SVC_KEYS, IND_KEYS, round1 } from './core.js';
import { Rng, hashString } from './rng.js';
import { DIFFICULTY, GROUPS, MANIFESTO, ROLES, REGIONS } from '../data/world.js';
import { CRISES, DAILY } from '../data/modes.js';
import { newState, suggestManifesto } from './state.js';
import { econTick, serviceTick, refreshFinances, projectBudget, LIMITS, BUDGET_KEYS } from './economy.js';
import { cabinetTick, dismiss, appoint, refillBench, minister, makePerson, reshuffleCost } from './cabinet.js';
import { indicatorTick, oppositionTick, votingIntention, seatsFrom, commonsVote, manifestoScore, manifestoDefs, factionReact, majority } from './politics.js';
import { truce, inTruce, initSurvival, survivalTick, threat, raise, turning, spendPC, gainPC, contestChance, cabinetConfidence, obituary, REASON_TEXT, STATUS, CRISIS_AREAS, STAGES } from './survival.js';
import { LIB, processPending, pickRandomEvent, renderEvent, resolveEvent, applyFx, whoPick } from './events.js';
import { makeNews, roundupNews } from './news.js';
import { satireTick } from './wit.js';
import { initConfidence, meters, logImpact, monthTick } from './confidence.js';
import { memoryTick, settlePledge, repledge, payNeglect, areaLabel, termPhase, reputation, remember } from './memory.js';
export { termPhase, reputation };
import { snap, legacyParts, legacyTitle, assessment } from './legacy.js';
import { LIBRARY } from '../data/scenarios/index.js';

export const TERM_MONTHS = 60;
const Dof = s => DIFFICULTY[s.difficulty] || DIFFICULTY.normal;
const newsOf = s => makeNews(s, rng(s));

export { LIBRARY };
export function newCareer(opts) {
  const s = newState(opts);
  if (s.mode === 'crisis') {
    const c = CRISES.find(x => x.id === opts.crisis) || CRISES[0];
    c.setup(s); s.crisis = { id: c.id, label: c.label, goal: c.goal, turns: c.turns };
    refreshFinances(s); s.vi = votingIntention(s); s.seatsProj = seatsFrom(s, s.vi);
    s.honeymoon = 2;
  }
  if (s.mode === 'daily') {
    s.daily = { key: opts.dailyKey, turns: DAILY.turns };
    const r = new Rng('daily-seq-' + opts.dailyKey);
    const pool = LIBRARY.filter(e => !e.chain && !e.dyn && !e.campaign && !e.cond && !e.who);
    s.daily.seq = r.shuffle(pool).slice(0, DAILY.turns).map(e => e.id);
  }
  return s;
}

export function dailyKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function dailySeed(key) { return hashString('mandate-daily-' + key); }

export { suggestManifesto, MANIFESTO, CRISES };

export function startTerm(s, ids) {
  s.manifesto = ids.slice(0, 5);
  s.start = snap(s);
  if (!s.origin) s.origin = snap(s);
  s.econ.termGrowthSum = 0; s.econ.termGrowthN = 0;
  if (s.term > 1) s.honeymoon = 5;
  const news = newsOf(s);
  if (s.term === 1 && ids.length) news(`${s.pm.name} enters office promising "${MANIFESTO.find(m => m.id === ids[0])?.label.toLowerCase()}"`, 'gov', 0.6);
  if (!s.conf) initConfidence(s);
  beginMonth(s);
}

// ---------- month flow ----------
function isBudgetMonth(s) { return s.mode !== 'daily' && s.termTurn > 0 && s.turn % 12 === 3; }

export function beginMonth(s) {
  const r = rng(s), D = Dof(s), news = newsOf(s);
  s.queue = []; s.qi = 0; s.outcome = null;
  const forced = processPending(s, r, D, news);
  if (s.nextDyn) { raise(s, s.nextDyn.ev, { m: s.nextDyn.m, m2: s.nextDyn.m2 }, 1); s.nextDyn = null; }
  // Survival events by priority: a contest or confidence vote always gets through; otherwise at
  // most one survival event a month, so ordinary government business still happens.
  const dq = (s.dynQ || []).filter(q => LIB[q.ev] && (!LIB[q.ev].cond || LIB[q.ev].cond(s, q.ctx))).sort((a, b) => b.pri - a.pri);
  s.dynQ = [];
  let nDyn = 0;
  for (const q of dq) { if (q.pri >= 9 || nDyn < 1) { forced.unshift({ id: q.ev, ctx: q.ctx }); nDyn++; } else if (q.pri >= 3 && /^crisis|^dyn-pledge|^dyn-neglect/.test(q.ev)) s.dynQ.push(q); }
  forced.sort((a, b) => (LIB[b.id]?.cat === 'Leadership') - (LIB[a.id]?.cat === 'Leadership'));
  if ((s.econ.debtRatio > 150 || s.econ.premium > 5.5) && (s.fired['dyn-bailout'] || 0) < 3 && s.turn - (s.lastBailout ?? -99) > 18) { forced.unshift({ id: 'dyn-bailout', ctx: {} }); s.lastBailout = s.turn; }
  // One briefing a month (3.4). Urgent business that doesn't fit waits for next month's desk, at most two items.
  if (s.carry?.length) forced.push(...s.carry);
  const seen = new Set(); s.carry = [];
  for (const f of forced) { if (seen.has(f.id)) continue; seen.add(f.id); if (s.queue.length < 1) s.queue.push(f); else if (s.carry.length < 2) s.carry.push(f); }
  if (s.queue.length === 0) {
    let ev = null;
    if (s.mode === 'daily' && s.daily.seq[s.turn]) ev = LIB[s.daily.seq[s.turn]];
    else ev = pickRandomEvent(s, r, D, seen);
    if (ev) { const ctx = { region: r.pick(REGIONS) }; if (ev.who) ctx.m = whoPick(s, ev, r); s.queue.push({ id: ev.id, ctx }); }
  }
  s.queue.forEach(q => { if (!q.ctx.region) q.ctx.region = r.pick(REGIONS); });
  s.phase = s.queue.length ? 'brief' : 'quiet';
  // The budget is the Chancellor's job now: it happens off stage, and its effect shows on the meters.
  if (isBudgetMonth(s)) { const before = meters(s); const q = s.phase; submitBudget(s, chancellorBudget(s)); s.phase = q; logImpact(s, before, "The Chancellor's budget"); }
  s.updated = Date.now();
}

export function currentEvent(s) { const q = s.queue[s.qi]; return q ? renderEvent(s, q) : null; }

export function choose(s, idx) {
  const r = rng(s), D = Dof(s), news = newsOf(s);
  const item = s.queue[s.qi];
  const before = meters(s);
  const res = resolveEvent(s, r, D, item, idx, news, (act, ctx, result, o) => doAct(s, act, ctx, result, o));
  res.meters = logImpact(s, before, res.title);
  s.outcome = res;
  if (s.phase === 'brief') s.phase = 'outcome';
  if (s.ended) s.phase = 'ended';
  return res;
}

// Advance after an outcome: the next briefing, or the end of the month.
export function proceed(s) {
  if (s.phase === 'ended' || s.phase === 'preelection' || s.phase === 'campaign') return;
  if (s.phase === 'budget') { s.phase = s.queue.length ? 'brief' : 'quiet'; return; }
  s.qi++;
  if (s.qi < s.queue.length) { s.phase = 'brief'; s.outcome = null; return; }
  endMonth(s);
}

export function endMonth(s) {
  const r = rng(s), D = Dof(s), news = newsOf(s);
  const prevVi = s.vi && { ...s.vi };
  s.diag.monthStart = { ind: { ...s.ind }, svc: { ...s.svc } };
  econTick(s, r, D);
  serviceTick(s);
  indicatorTick(s, r, D);
  oppositionTick(s, r, D, news);
  const th = survivalTick(s, r, news);
  if (s.mode === 'campaign') memoryTick(s, r, news);
  const dyn = cabinetTick(s, r);
  if (dyn && !(dyn.ev === 'dyn-walkout' && inTruce(s))) raise(s, dyn.ev, { m: dyn.m, m2: dyn.m2 }, dyn.ev === 'dyn-walkout' ? 8 : 1);
  const V = s.surv;
  if (s.mode === 'campaign' && V.plot?.stage >= 3 && cabinetConfidence(s) < 38 && th.score >= 70 && !inTruce(s) && r.chance(0.25 * D.chal)) raise(s, 'dyn-ultimatum', {}, 9);
  refreshFinances(s);
  s.vi = votingIntention(s);
  s.seatsProj = seatsFrom(s, s.vi);
  // Record why indicators moved this month (drift towards conditions).
  for (const k of IND_KEYS) note(s, k, s.ind[k] - s.diag.monthStart.ind[k] - s.log.filter(l => l.t === s.turn && l.k === k).reduce((a, l) => a + l.d, 0), 'Monthly drift towards underlying conditions');
  roundupNews(s, r, news, prevVi);
  satireTick(s, news, prevVi);
  monthTick(s);
  s.history.push({ t: s.turn, ind: Object.fromEntries(IND_KEYS.map(k => [k, Math.round(s.ind[k])])), svc: Object.fromEntries(SVC_KEYS.map(k => [k, Math.round(s.svc[k])])), g: round1(s.econ.growth), i: round1(s.econ.inflation), u: round1(s.econ.unemployment), d: Math.round(s.econ.debtRatio), def: round1(s.econ.deficitPct), vg: round1(s.vi.gov), vo: round1(s.vi.opp), cred: Math.round(s.cred), res: round1(s.econ.reserves) });
  s.turn++; s.termTurn++;
  s.developments = s.developments.filter(d => s.turn - d.t <= 3);
  refillBench(s, r);

  // Outside the campaign, repeated defeats still bring a confidence vote (survival.js handles campaigns).
  if (s.mode !== 'campaign' && s.parl.defeats.filter(t => s.turn - t <= 12).length >= 3 && s.turn - (s.lastConfidence ?? -99) > 8) { raise(s, 'dyn-confidence', {}, 9); s.lastConfidence = s.turn; }

  if (s.mode === 'crisis' && s.turn >= s.crisis.turns) return finishCrisis(s);
  if (s.mode === 'daily' && s.turn >= s.daily.turns) return endCareer(s, 'daily');
  if (s.termTurn >= TERM_MONTHS) { if (s.surv?.lameDuck) return endCareer(s, 'resigned', null, 'stooddown'); return callElection(s, false); }
  beginMonth(s);
}

// ---------- actions from events ----------
function doAct(s, act, ctx, result, o = {}) {
  const r = rng(s), news = newsOf(s), V = s.surv, D = Dof(s);
  const p = ctx.m ? s.people[ctx.m] : null;
  const paid = V?.lastPaid ?? 1;
  const replace = role => (s.bench.map(id => s.people[id]).filter(x => !x.grudge).sort((a, b) => b.comp + b.loy - a.comp - a.loy)[0] || s.people[s.bench[0]]);
  const resignMin = (q, why) => {
    if (!q?.role) return '';
    const role = q.role, rep = replace(role);
    dismiss(s, role, rep.id, r); s.sackedCount--; q.grudge = true; s.parl.grudges = (s.parl.grudges || 0); // a resignation, not a sacking
    V?.resigns.push(s.turn);
    if (q.comp >= 70) { s.cred = clamp(s.cred - 2); s.ind.approval = clamp(s.ind.approval - 1); }
    news(`${q.name} resigns as ${ROLES[role].label}${why ? ' ' + why : ''}`, 'party', -0.7);
    turning(s, `${q.name} resigned as ${ROLES[role].label}`, role === 'chancellor' ? 1.6 : q.comp >= 70 ? 1.2 : 0.8);
    return ` ${q.name} resigned; ${rep.name} becomes ${ROLES[role].label}.`;
  };
  switch (act) {
    case 'sack': {
      if (!p?.role) return '';
      const role = p.role;
      const rep = s.bench.map(id => s.people[id]).filter(x => !x.grudge).sort((a, b) => b.comp + b.loy - a.comp - a.loy)[0] || s.people[s.bench[0]];
      dismiss(s, role, rep.id, r);
      news(`${p.name} leaves the cabinet; ${rep.name} becomes ${ROLES[role].label}`, 'gov', -0.2);
      return ` ${rep.name} replaces ${p.name} as ${ROLES[role].label}.`;
    }
    case 'demote': { // moved out of cabinet to a junior post: they leave the cabinet and later cards know it
      if (!p?.role) return '';
      const role = p.role;
      const rep = s.bench.map(id => s.people[id]).filter(x => !x.grudge).sort((a, b) => b.comp + b.loy - a.comp - a.loy)[0] || s.people[s.bench[0]];
      dismiss(s, role, rep.id, r);
      p.junior = o.junior || 'a junior minister';
      const m = p.mem?.[p.mem.length - 1]; if (m?.k === 's') m.k = 'm';
      news(`${p.name} moved out of cabinet; ${rep.name} becomes ${ROLES[role].label}`, 'gov', -0.1);
      return ` ${rep.name} replaces ${p.name} as ${ROLES[role].label}.`;
    }
    case 'scandal': s.scandals++; return '';
    case 'sackChancellor': case 'sackHealth': {
      const role = act === 'sackChancellor' ? 'chancellor' : 'health';
      return doAct(s, 'sack', { ...ctx, m: s.cabinet[role] }, result);
    }
    case 'relup': if (p) p.rel = clamp(p.rel + 18); return '';
    case 'bluff': {
      if (!p?.role) return '';
      if (r.chance(clamp(p.loy / 100 + 0.15, 0.1, 0.9))) { p.rel = clamp(p.rel + 5); return ` ${p.name} backed down and stays in post.`; }
      return resignMin(p, 'in protest');
    }
    case 'resignMin': return resignMin(p, 'over government policy');
    case 'reldown': if (p) p.rel = clamp(p.rel - 8); return '';
    case 'emergency': {
      if (!V) return '';
      V.emerg.push(s.turn); const n = V.emerg.filter(t => s.turn - t <= 12).length;
      if (n >= 2) { const d = -1.5 * (n - 1); s.cred = clamp(s.cred + d); return ' Critics say the government lurches from one emergency to the next.'; }
      return '';
    }
    case 'announce': {
      if (!V) return '';
      const last = V.announced[ctx.area]; V.announced[ctx.area] = s.turn;
      if (last !== undefined && s.turn - last <= 12) { s.cred = clamp(s.cred - 3); return ' Another announcement with nothing delivered since the last one: it is met with scorn.'; }
      return '';
    }
    case 'crisisSack': return doAct(s, 'sack', { ...ctx, m: s.cabinet[CRISIS_AREAS[ctx.area]?.min] }, result);
    case 'whipRemove': s.parl.grudges = (s.parl.grudges || 0) + 1; return '';
    case 'lameduck': if (V) { V.lameDuck = true; V.plot = null; turning(s, 'You promised to stand down before the next election', 1.5); news(`${s.pm.name} to stand down before the next election`, 'party', -0.2); } return '';
    case 'plotPromote': if (p) { p.rel = clamp(p.rel + 20); p.amb = clamp(p.amb - 4); if (!p.role) { p.junior = "the Prime Minister's Special Envoy"; if (p.whipless) { p.whipless = false; s.parl.gov++; s.parl.oth--; } } if (V && p.id === V.feudPid) V.feud *= 0.7; } return '';
    case 'plotRebuke': {
      if (!p || !V?.plot) return '';
      if (r.chance(clamp(V.pc / 100 + 0.25, 0.2, 0.8))) { V.plot.stage = Math.max(1, V.plot.stage - 1); p.rel = clamp(p.rel - 10); truce(s, 3, 'faced down the plot'); return ` ${p.name} backs off, for now.`; }
      V.bb = clamp(V.bb + 3); p.rel = clamp(p.rel - 15); return ` The rebuke backfires: ${p.name} is now openly sympathetic to the rebels.`;
    }
    case 'plotSack': {
      if (!p || !V?.plot) return '';
      if (!p.role) { // no cabinet job to take: a junior post goes, a backbencher loses the whip, an independent gets briefed against
        p.grudge = true; V.plot.stage = Math.max(1, V.plot.stage - 1);
        if (p.junior) { remember(p, s, 's', p.junior); news(`${p.name} sacked as ${p.junior.replace(/^the |^a /, '')}`, 'party', -0.1); p.junior = null; truce(s, 2, 'sacked the ringleader'); return ` ${p.name} keeps plotting from the backbenches.`; }
        if (p.whipless) { truce(s, 1, 'briefed against the plotter'); return ''; }
        if (s.parl.gov > 1) { p.whipless = true; s.parl.gov--; s.parl.oth++; }
        s.parl.grudges = (s.parl.grudges || 0) + 1; remember(p, s, 'w', 'the whip');
        news(`${p.name} stripped of the whip`, 'party', -0.2); truce(s, 2, 'withdrew the whip'); return ' Your majority is one vote smaller.';
      }
      const t = doAct(s, 'sack', ctx, result);
      p.grudge = true; V.plot.stage = Math.max(1, V.plot.stage - 1); truce(s, 2, 'sacked the ringleader'); return t + ` ${p.name} keeps plotting from the backbenches.`;
    }
    case 'plotThreaten': {
      if (!V?.plot) return '';
      s.parl.grudges = (s.parl.grudges || 0) + 1;
      if (r.chance(0.5)) { V.plot.stage = Math.max(1, V.plot.stage - 1); truce(s, 3, 'faced down the plot'); return ' The threats work: several MPs fall back into line.'; }
      V.plot.stage = Math.min(4, V.plot.stage + 1); return ' The threats leak to the press and backfire. More MPs join the plotters.';
    }
    case 'plotPurge': {
      if (!V?.plot) return '';
      let t = ''; if (p?.role) t += doAct(s, 'sack', ctx, result);
      const other = Object.keys(ROLES).map(x => minister(s, x)).filter(q => q && q.rel < 35).sort((a, b) => a.rel - b.rel)[0];
      if (other) t += doAct(s, 'sack', { m: other.id }, result);
      V.plot.stage = Math.max(1, V.plot.stage - 2); if (p) p.grudge = true; truce(s, 4, 'purged the plotters'); return t;
    }
    case 'walkoutGive': for (const q of Object.keys(ROLES).map(x => minister(s, x))) if (q && q.rel < 30) q.rel = clamp(q.rel + 15); return '';
    case 'walkout': case 'walkoutSplit': {
      const angry = Object.keys(ROLES).map(x => minister(s, x)).filter(q => q && q.rel < 30);
      let t = '', n = 0;
      for (const q of angry) {
        if (act === 'walkoutSplit' && r.chance(0.35 + paid * 0.25)) { q.rel = clamp(q.rel + 12); continue; }
        t += resignMin(q, ''); n++;
      }
      if (n >= 2) { turning(s, `${n} ministers resigned together`, 2); V && (V.bb = clamp(V.bb + 4 * n)); }
      return n ? t : ' Every one of them agrees to stay.';
    }
    case 'ultRefuse': {
      if (!V) return '';
      if (!V.plot) { const rv = Object.values(s.cabinet).map(id => s.people[id]).sort((a, b) => a.rel - b.rel)[0]; V.plot = { pid: rv.id, stage: 3, t: s.turn }; }
      if (r.chance(0.6)) { V.plot.stage = 5; s.lastChallenge = s.turn; raise(s, 'dyn-challenge', { m: V.plot.pid }, 10); turning(s, 'You defied a cabinet ultimatum', 1.5); return ' They leave without a word. By the evening, the nomination papers are being signed.'; }
      V.plot.stage = 3; return ' They back down. For now.';
    }
    case 'ultWin': {
      if (!V) return '';
      if (r.chance(0.2 + paid * 0.35)) { if (V.plot) V.plot.stage = Math.max(1, V.plot.stage - 2); truce(s, 5, 'won the cabinet round'); return ' Your new agenda wins the room. The delegation leaves, if not convinced, then at least quiet.'; }
      if (V.plot) { V.plot.stage = 5; s.lastChallenge = s.turn; raise(s, 'dyn-challenge', { m: V.plot.pid }, 10); }
      return ' They are not convinced. A challenge is now inevitable.';
    }
    case 'cutSpend': {
      for (const k of ['health', 'education', 'infrastructure', 'welfare', 'environment', 'defence']) s.budget[k] = Math.round(s.budget[k] * 0.96 * 10) / 10;
      return ' Departmental budgets are cut by 4% from next month.';
    }
    case 'bailout': {
      for (const k of ['health', 'education', 'infrastructure', 'welfare', 'environment', 'defence']) s.budget[k] = Math.max(LIMITS[k][0], Math.round(s.budget[k] * 0.88 * 10) / 10);
      s.budget.incomeTax = Math.min(LIMITS.incomeTax[1], s.budget.incomeTax + 3);
      s.econ.debt -= s.econ.gdp * 0.1; s.econ.premium *= 0.4; s.econ.avgRate -= 1.5;
      return ' The loan arrives with conditions: spending is cut by 12% and income tax rises 3 points.';
    }
    case 'defenceUp': s.budget.defence = Math.min(5, Math.round((s.budget.defence + 0.4) * 10) / 10); return ' Defence spending rises in the budget.';
    case 'byelection': {
      const pr = clamp(0.25 + (s.ind.approval - 42) / 40 + (s.vi.gov - s.vi.opp) / 40 + (result.choice.includes('in person') ? (s.ind.approval > 45 ? 0.1 : -0.1) : 0), 0.05, 0.92);
      s.diag.lastByElection = { p: Math.round(pr * 100) };
      if (r.chance(pr)) { s.ind.loyalty = clamp(s.ind.loyalty + 3); news(`${s.party.name} holds on in by-election`, 'party', 0.4); return ' Your candidate held the seat.'; }
      s.parl.gov--; s.parl.opp++; s.ind.loyalty = clamp(s.ind.loyalty - 5); s.ind.approval = clamp(s.ind.approval - 1);
      if (V) { V.bb = clamp(V.bb + 6); s.opp.mod += 4; turning(s, 'You lost a by-election in a safe seat', 1); }
      news(`By-election shock: ${s.opp.name} seizes safe ${s.party.name} seat`, 'party', -0.8);
      return ' Your party lost the seat.';
    }
    case 'contest': {
      s.challenges++; s.lastChallenge = s.turn;
      const ch = p || { pop: 55, name: 'The challenger' };
      const wasCab = !!p?.role;
      let mod = 0;
      if (typeof o.cm === 'number') mod = o.cm * (o.fx?.pc ? paid : 1);
      else if (o.cm === 'speech') mod = (s.ind.approval - 45) / 18 + r.normal() * 0.45;
      else if (o.cm === 'smear') mod = r.chance(0.5) ? 0.9 : -0.6;
      if (s.flags.campaignedHard) mod += 0.3;
      const prob = contestChance(s, mod);
      s.diag.lastContest = { prob: Math.round(prob * 100), mod: Math.round(mod * 100) / 100, threat: Math.round(threat(s).score), challengerPop: ch.pop };
      if (r.chance(prob)) {
        s.ind.loyalty = clamp(s.ind.loyalty + 3); s.ind.approval = clamp(s.ind.approval + 1);
        if (V) { V.bb = clamp(V.bb - 12); V.plot = null; V.feud = 0; V.challengesWon++; V.wonAt.push(s.turn); if (o.cm === 0) gainPC(s, 12); truce(s, 9, 'won a leadership contest'); }
        turning(s, `You survived a leadership challenge from ${ch.name}`, 1.5);
        if (p) { p.rel = 15; p.grudge = true; if (p.role) { const role = p.role; const rep = s.bench.map(id => s.people[id]).filter(x => x.id !== p.id).sort((a, b) => b.loy - a.loy)[0]; if (rep) { dismiss(s, role, rep.id, r); s.ind.loyalty = clamp(s.ind.loyalty + 2); } } }
        news(`${s.pm.name} sees off leadership challenge from ${ch.name}`, 'party', 0.6);
        return ` You won the leadership contest. ${ch.name} returns to the backbenches, bruised but still ambitious, and the party is still restless.`;
      }
      news(`${s.pm.name} ousted as party leader after dramatic contest`, 'party', -1);
      endCareer(s, 'ousted', ch.name, wasCab ? 'ousted_cab' : 'ousted_bb');
      return ` You lost the leadership contest. ${ch.name} will become Prime Minister.`;
    }
    case 'confidence': {
      const m = o.cm || {};
      if (V) V.confVotes++;
      const th = threat(s).score;
      const v = commonsVote(s, r, clamp(0.06 + (V?.bb || 30) / 400 + Math.max(0, th - 60) / 400, 0.05, 0.45), { reb: m.reb ? (m.reb < 1 ? 1 - (1 - m.reb) * paid : m.reb) : 1, oth: (m.oth || 0) * paid });
      if (v.pass) { s.ind.loyalty = clamp(s.ind.loyalty + 4); if (V) { V.confWon++; gainPC(s, 5); truce(s, 6, 'won a confidence vote'); } news(`Government survives confidence vote ${v.ayes}–${v.noes}`, 'party', 0.3); turning(s, `You survived a no-confidence vote, ${v.ayes}–${v.noes}`, 0.8); return ` The government survived, ${v.ayes}–${v.noes}.`; }
      // The country's rules: the government resigns; if the opposition can command a majority it
      // takes office, otherwise parliament is dissolved for an election.
      if (s.mode === 'campaign' && s.parl.opp + s.parl.oth * 0.6 >= s.parl.total / 2) {
        news(`Government falls: ${s.opp.leader} to form a new government`, 'party', -1);
        endCareer(s, 'confidence', s.opp.leader, 'confidence');
        return ` The government lost, ${v.ayes}–${v.noes}. ${s.opp.leader} can command a majority and will form a government.`;
      }
      news(`Government loses confidence vote; election called`, 'party', -1);
      turning(s, `You lost a no-confidence vote, ${v.ayes}–${v.noes}`, 2);
      callElection(s, true, 'confidence');
      return ` The government lost, ${v.ayes}–${v.noes}. No one else can command a majority, so a general election has been called.`;
    }
    case 'election': callElection(s, true); return ' Parliament will be dissolved for a snap election.';
    case 'resign': endCareer(s, 'resigned', null, o.why || 'resigned'); return '';
    case 'brokenVote': s.brokenVotes++; return '';
    case 'pledgeKept': settlePledge(s, ctx, true); return '';
    case 'pledgeMissed': settlePledge(s, ctx, false); return '';
    case 'pledgeRetry': settlePledge(s, ctx, false); repledge(s, r, ctx); return ` A new deadline: ${areaLabel(ctx.area)} must be better within eight months.`;
    case 'neglectFund': payNeglect(s, ctx.area, 0.7 * paid); return '';
    case 'neglectPatch': payNeglect(s, ctx.area, 0.3); return '';
    default: return '';
  }
}

// ---------- budget ----------
export function budgetLimits() { return LIMITS; }
export { projectBudget, BUDGET_KEYS };

export function budgetReview(s, b) {
  const old = s.budget, pros = [], cons = [];
  const d = k => b[k] - old[k];
  const P = projectBudget(s, b);
  if (d('incomeTax') > 0.4) { cons.push('Higher income tax will hit working families and approval'); pros.push('Raises substantial revenue'); }
  if (d('incomeTax') < -0.4) { pros.push('Tax cut will be popular with families and business'); cons.push('Costs revenue and widens the deficit'); }
  if (d('corpTax') > 0.4) { cons.push('Business confidence and investment will suffer'); }
  if (d('corpTax') < -0.4) { pros.push('Businesses welcome it; investment should rise over time'); }
  for (const k of ['health', 'education', 'infrastructure', 'environment', 'welfare', 'defence']) {
    if (d(k) >= 0.3) pros.push({ health: 'Hospitals improve over the coming months', education: 'Schools improve slowly; productivity gains in years', infrastructure: 'Transport and housing improve; growth later', environment: 'Emissions fall; green groups pleased', welfare: 'Low-income households helped', defence: 'Standing abroad rises' }[k]);
    if (d(k) <= -0.3) cons.push({ health: 'Waiting lists will lengthen; strikes possible', education: 'Schools will decline; long-term skills suffer', infrastructure: 'Projects delayed; future growth weaker', environment: 'Emissions targets slip', welfare: 'Hardship rises; stability may suffer', defence: 'Allies will notice; influence falls' }[k]);
  }
  if (P.deficitPct > 5) cons.push('Markets will worry about a deficit this large: borrowing costs may rise');
  if (P.deficitPct < 1) pros.push('A near-balanced budget will reassure markets');
  if (b.incomeTax > 40) cons.push('At this rate avoidance rises and extra revenue is shrinking');
  return { P, pros, cons, controversy: budgetControversy(s, b) };
}

function budgetControversy(s, b) {
  const o = s.budget; let c = 0;
  c += Math.max(0, b.incomeTax - o.incomeTax) * 0.09 + Math.max(0, b.corpTax - o.corpTax) * 0.05;
  for (const k of BUDGET_KEYS) c += Math.max(0, (o[k] - b[k]) / o[k]) * 1.2;
  const P = projectBudget(s, b);
  c += Math.max(0, P.deficitPct - 5) * 0.06;
  return clamp(c, 0, 1);
}

// What a sensible Chancellor does each year without being asked: steady the deficit, spend a little when
// there is room. (The player no longer sets the budget.)
export function chancellorBudget(s) {
  const b = { ...s.budget };
  const adj = (k, d) => { b[k] = clamp(b[k] + d, LIMITS[k][0], LIMITS[k][1]); };
  const d = projectBudget(s, b).deficitPct;
  if (d > 3.5) { adj('incomeTax', 0.5); adj('welfare', -0.2); }
  else if (d < 1.5) { adj('health', 0.3); adj('education', 0.2); adj('infrastructure', 0.2); }
  else { adj('health', 0.1); adj('infrastructure', 0.1); }
  return b;
}

export function submitBudget(s, b) {
  const r = rng(s), news = newsOf(s), D = Dof(s);
  for (const k in LIMITS) b[k] = clamp(Math.round(b[k] / LIMITS[k][2]) * LIMITS[k][2], LIMITS[k][0], LIMITS[k][1]);
  const o = { ...s.budget };
  const changed = Object.keys(LIMITS).some(k => Math.abs(b[k] - o[k]) > 0.01);
  if (!changed) { s.phase = s.queue.length ? 'brief' : 'quiet'; news(`Chancellor delivers a "steady as she goes" budget`, 'econ', 0); return { pass: true, unchanged: true }; }
  // Markets will not fund a budget with a deficit beyond 10% of GDP: no unlimited borrowing.
  if (projectBudget(s, b).deficitPct > 10) {
    applyFx(s, { credibility: -4, economy: -3, loyalty: -3 }, 'Budget pulled: markets would not fund it', { D });
    news('Budget pulled after bond markets refuse to fund record borrowing', 'econ', -1);
    s.phase = s.queue.length ? 'brief' : 'quiet';
    return { pass: false, markets: true };
  }
  const c = budgetControversy(s, b);
  const v = c > 0.15 ? commonsVote(s, r, c) : { pass: true };
  const tags = [];
  if (b.incomeTax > o.incomeTax + 0.4 || b.corpTax > o.corpTax + 0.4) tags.push('taxup');
  if (b.incomeTax < o.incomeTax - 0.4 || b.corpTax < o.corpTax - 0.4) tags.push('taxdown');
  const spendD = BUDGET_KEYS.reduce((a, k) => a + b[k] - o[k], 0);
  if (spendD > 0.4) tags.push('spend'); if (spendD < -0.4) tags.push('cut');
  if (b.environment > o.environment + 0.2) tags.push('green');
  if (b.defence > o.defence + 0.2) tags.push('defence');
  if (b.welfare > o.welfare + 0.3) tags.push('welfare');
  if (!v.pass) {
    applyFx(s, { approval: -3, loyalty: -5, credibility: -4, economy: -2 }, 'Budget defeated in parliament', { D });
    news(`Budget humiliation: government defeated by ${v.noes - v.ayes} votes`, 'gov', -1);
    s.phase = s.queue.length ? 'brief' : 'quiet';
    return { pass: false, vote: v };
  }
  // Public reaction. Tax rises sting now; spending gains arrive over months (economy.js eff lag).
  const fx = { approval: 0, groups: {} };
  const dIt = b.incomeTax - o.incomeTax, dCt = b.corpTax - o.corpTax;
  fx.approval += -dIt * 1.1 - Math.max(0, dCt) * 0.2;
  fx.groups.families = -dIt * 1.5; fx.groups.young = -dIt * 0.8; fx.groups.business = -dCt * 1.6 - dIt * 0.6;
  const cuts = BUDGET_KEYS.reduce((a, k) => a + Math.min(0, b[k] - o[k]), 0);
  fx.groups.public = (b.health - o.health + b.education - o.education) * 3;
  fx.groups.lowincome = (b.welfare - o.welfare) * 3;
  fx.groups.pensioners = (b.health - o.health) * 2;
  fx.approval += cuts * 0.6;
  const P = projectBudget(s, b);
  fx.credibility = P.deficitPct > 5 ? -3 : P.deficitPct < 2 ? 2 : 0;
  fx.economy = -Math.max(0, dCt) * 0.8 + Math.max(0, -dCt) * 0.6 - Math.max(0, P.deficitPct - 5) * 1.2;
  s.budget = { ...b };
  applyFx(s, fx, 'Annual budget', { D });
  factionReact(s, tags, 0.8, 'Annual budget');
  // Manifesto: raising income tax after promising cuts is a broken promise.
  if (s.manifesto.includes('tax') && dIt > 0.4) { s.cred = clamp(s.cred - 6); s.brokenVotes++; news(`${s.pm.name} accused of breaking election promise on tax`, 'gov', -0.9); }
  refreshFinances(s);
  const hl = tags.includes('taxdown') ? `Tax-cutting budget wins cheers${P.deficitPct > 4 ? ', but economists warn over borrowing' : ''}` : tags.includes('taxup') ? `Tax-raising budget sparks anger${spendD > 0.3 ? ' despite spending boost' : ''}` : spendD > 0.4 ? 'Big-spending budget pledges billions for public services' : spendD < -0.4 ? 'Austerity budget: departments face deep cuts' : 'Budget tweaks leave little to cheer';
  news(hl, 'econ', clamp(fx.approval / 3, -1, 1));
  s.decisions.push({ t: s.turn, id: 'budget', cat: 'Budget', title: 'Annual budget', choice: hl, impact: Math.abs(fx.approval) + Math.abs(spendD) * 2, passed: true, tags });
  s.phase = s.queue.length ? 'brief' : 'quiet';
  return { pass: true, vote: v };
}

// ---------- cabinet management from the UI ----------
export function reshuffle(s, role, pid) {
  const r = rng(s), news = newsOf(s);
  const old = minister(s, role);
  const target = s.people[pid];
  if (target.role) { // swap two serving ministers: cheaper, but still unsettling
    appoint(s, role, pid); s.reshuffles.push(s.turn); if (s.surv) spendPC(s, 3, 'Reshuffle');
    s.ind.loyalty = clamp(s.ind.loyalty - 1);
    news(`${target.name} and ${old.name} swap jobs in mini-reshuffle`, 'gov', 0);
    return { swapped: true };
  }
  if (s.surv) { spendPC(s, 8, 'Reshuffle'); if (target.comp >= 60 && (target.exp < 6 || !target.since)) s.surv.fatigue = Math.max(0, s.surv.fatigue - 1.5); }
  const res = dismiss(s, role, pid, r);
  news(`${old.name} sacked as ${ROLES[role].label}; ${target.name} promoted`, 'gov', -0.2);
  return res;
}
export { reshuffleCost, minister };

// ---------- elections ----------
export function callElection(s, early, reason = 'early') {
  s.phase = 'preelection';
  s.electionReason = early ? reason : 'scheduled';
  s.campaign = null;
  s.queue = []; s.qi = 0;
}

export function canCallEarly(s) { return s.mode === 'campaign' && s.termTurn >= 24 && s.phase !== 'preelection' && s.phase !== 'campaign'; }
export function callEarly(s) { if (canCallEarly(s)) { newsOf(s)(`${s.pm.name} calls snap general election`, 'gov', 0); callElection(s, true, 'snap'); } }

export function electionBrief(s) {
  const defs = manifestoDefs(s);
  const ach = s.decisions.filter(d => d.impact >= 6).sort((a, b) => b.impact - a.impact).slice(0, 4);
  const controversies = s.decisions.filter(d => !d.passed || d.tags?.includes('spin')).slice(-3);
  return {
    vi: s.vi, seats: s.seatsProj, manifesto: defs.map(m => ({ label: m.label, p: m.measure(s) })), achievements: ach,
    controversies, scandals: s.scandals, economy: { growth: s.econ.growth, inflation: s.econ.inflation, unemployment: s.econ.unemployment, debtRatio: s.econ.debtRatio },
    opp: s.opp, winChance: winChance(s),
  };
}

export function beginCampaign(s) {
  const r = rng(s);
  const pool = LIBRARY.filter(e => e.campaign && (!e.cond || e.cond(s)));
  s.campaign = { step: 0, bonus: 0, items: r.shuffle(pool).slice(0, 3).map(e => ({ id: e.id, ctx: {} })) };
  s.queue = s.campaign.items; s.qi = 0; s.phase = 'campaign';
}

export function campaignChoose(s, idx) {
  const res = choose(s, idx);
  s.phase = 'campaign';
  return res;
}
export function campaignNext(s) {
  s.qi++; s.outcome = null;
  if (s.qi >= s.queue.length) { s.phase = 'election'; return runElection(s); }
}

// Monte Carlo estimate of the chance of winning a majority now (for the brief and diagnostics).
export function winChance(s, n = 200) {
  const r = new Rng(hashString('wc' + s.turn + s.seed));
  let win = 0, hung = 0;
  for (let i = 0; i < n; i++) {
    const sw = r.normal() * 0.26 * Dof(s).noise;
    const vi = votingIntention(s, sw, () => r.normal() * 0.15);
    const seats = seatsFrom(s, vi, r);
    if (seats.gov >= 226) win++; else if (seats.gov > seats.opp) hung++;
  }
  return { majority: win / n, hung: hung / n };
}

export function runElection(s) {
  const r = rng(s), news = newsOf(s);
  const swing = r.normal() * 0.26 * Dof(s).noise;
  const vi = votingIntention(s, swing, () => r.normal() * 0.15);
  const seats = seatsFrom(s, vi, r);
  let result;
  if (seats.gov >= 226) result = 'won';
  else if (seats.gov > seats.opp && seats.gov + seats.oth * 0.7 >= 226) result = 'minority';
  else result = 'lost';
  s.diag.lastElection = { swing: round1(swing * 100) / 100, vi: { gov: round1(vi.gov), opp: round1(vi.opp), oth: round1(vi.oth) }, terms: vi.terms, byGroup: Object.fromEntries(Object.entries(vi.byGroup).map(([k, v]) => [k, round1(v)])), seats, result };
  const kept = manifestoDefs(s).filter(m => m.measure(s) >= 0.999).map(m => m.label.toLowerCase());
  s.termRecords.push({ term: s.term, end: s.turn, manifesto: manifestoScore(s), kept, result, seats, vi: { gov: vi.gov, opp: vi.opp, oth: vi.oth } });
  s.lastElection = { seats, vi: { gov: vi.gov, opp: vi.opp, oth: vi.oth }, result, seed: r.int(1, 1e9), term: s.term, prevGov: s.parl.gov };
  if (result === 'lost') {
    news(`${s.opp.name} wins general election; ${s.opp.leader} to become Prime Minister`, 'gov', -1);
    s.phase = 'result';
  } else {
    news(result === 'won' ? `${s.pm.name} returned to office with ${seats.gov - (450 - seats.gov) > 0 ? 'a majority of ' + (seats.gov - (450 - seats.gov)) : 'a slim majority'}` : `Hung parliament: ${s.pm.name} to lead minority government`, 'gov', 0.8);
    s.phase = 'result';
  }
  return s.lastElection;
}

// After the results screen: continue (new term, new manifesto) or end the career.
export function afterElection(s) {
  const le = s.lastElection;
  if (le.result === 'lost') return endCareer(s, 'lost', s.opp.leader, s.electionReason === 'confidence' ? 'lost_conf' : 'lost');
  const V = s.surv;
  // Winning renews authority but doesn't wipe the slate: fatigue and grudges carry over.
  if (V) { V.fatigue *= le.result === 'won' ? 0.65 : 0.85; for (const id of [...Object.values(s.cabinet), ...s.bench]) { const q = s.people[id]; if (q) q.amb = clamp(q.amb + 4); } gainPC(s, le.result === 'won' ? 25 : 8); V.bb = Math.max(15, V.bb - 15); V.plot = null; V.wonAt = []; turning(s, le.result === 'won' ? `You won the general election${s.term > 1 ? ' again' : ''}` : 'You clung on as a minority government', 0.7); }
  s.parl.gov = le.seats.gov; s.parl.opp = le.seats.opp; s.parl.oth = le.seats.oth; s.parl.defeats = []; for (const q of Object.values(s.people)) q.whipless = false;
  s.term++; s.termTurn = 0; s.campaign = null;
  s.ind.loyalty = clamp(s.ind.loyalty + (le.result === 'won' ? Math.max(4, 14 - (s.term - 1) * 4) : 2));
  if (le.result === 'minority') s.flags.minority = 1;
  s.opp.strength = clamp(s.opp.strength - 6); s.opp.mod = 0; s.opp.since = s.turn - 12;
  s.phase = 'manifesto';
}

// ---------- endings ----------
function finishCrisis(s) {
  const c = CRISES.find(x => x.id === s.crisis.id);
  s.crisis.success = !!c.check(s);
  return endCareer(s, 'crisis');
}

export function endCareer(s, reason, successor = null, detail = null) {
  if (s.ended) return;
  const L = legacyParts(s);
  const [title, sub] = legacyTitle(s, L, reason);
  const V = s.surv || initSurvival(s);
  detail ||= reason;
  const ob = obituary(s, detail);
  s.ended = { reason, detail, why: REASON_TEXT[detail] || REASON_TEXT[reason] || reason, successor, score: L.score, parts: L.parts, title, sub, text: assessment(s, L, reason), turn: s.turn, date: dateLabel(s),
    factors: ob.factors, obit: ob.why, status: V.status,
    stats: { elections: s.termRecords.filter(t => t.result !== 'lost').length, challengesWon: V.challengesWon, challenges: s.challenges, pledges: Object.keys(V.kept).length,
      peakApproval: Math.round(V.peakApproval), recovery: Math.round(V.recovery), comeback: V.comeback, confWon: V.confWon, consecutive: consecutiveWins(s) } };
  if (s.mode === 'daily') s.ended.dailyScore = dailyScore(s, L);
  if (s.mode === 'crisis') s.ended.crisisSuccess = s.crisis.success;
  s.phase = 'ended';
}

export { threat, STATUS, STAGES, CRISIS_AREAS, cabinetConfidence, REASON_TEXT };

export function retire(s) { endCareer(s, 'retired'); }
function consecutiveWins(s) { let n = 0, best = 0; for (const t of s.termRecords) { n = t.result === 'won' || t.result === 'minority' ? n + 1 : 0; best = Math.max(best, n); } return best; }

export function dailyScore(s, L = legacyParts(s)) {
  // Daily Mandate: the average of the four confidence meters at the end of the year, out of 990.
  const m = meters(s);
  return Math.round((m.cabinet + m.backbench + m.media + m.public) / 4 * 10);
}

export function provisionalLegacy(s) { const L = legacyParts(s); const [title, sub] = legacyTitle(s, L, null); return { ...L, title, sub }; }

export { dateLabel, LIB, manifestoDefs, majority, GROUPS, ROLES, applyFx, DIFFICULTY };
