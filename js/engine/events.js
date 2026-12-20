// The consequence engine: weighted event selection, effect application with
// ministerial competence, faction reactions, and a queue of delayed consequences
// whose probability is re-evaluated against the state when they fall due.
import { clamp, nudge, note, scaleBn, fmtBn, IND_KEYS, SVC_KEYS, IND_LABEL, SVC_LABEL } from './core.js';
import { spendBn } from './economy.js';
import { effComp, minister, adviceFor } from './cabinet.js';
import { factionReact, commonsVote } from './politics.js';
import { truce, spendPC, gainPC, crisisOf, turning } from './survival.js';
import { notePromise, noteNeglect, repEffect, remember, memLine } from './memory.js';
import { cabinetMood } from './confidence.js';
import { ROLES, REGIONS, FOREIGN, GROUPS, FACTIONS } from '../data/world.js';
import { LIBRARY } from '../data/scenarios/index.js';
import { PERSONAS } from '../data/personas.js';

export const LIB = Object.fromEntries(LIBRARY.map(e => [e.id, e]));

const val = (x, s, ctx) => (typeof x === 'function' ? x(s, ctx) : x);

const AGO_N = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
// "last month", "three months ago", "a year ago", "two years ago"
export function agoText(m) { return m <= 1 ? 'last month' : m < 12 ? `${AGO_N[m]} months ago` : m < 24 ? 'a year ago' : `${AGO_N[Math.floor(m / 12)] || Math.floor(m / 12)} years ago`; }
export function fill(s, str, ctx = {}) {
  if (typeof str === 'function') str = str(s, ctx);
  if (!str) return '';
  const m = ctx.m ? s.people[ctx.m] : null, m2 = ctx.m2 ? s.people[ctx.m2] : null;
  const adv = ctx.min ? minister(s, ctx.min) : null;
  const map = {
    country: s.country.name, adj: s.country.adj, capital: s.country.capital, party: s.party.name, pm: s.pm.name,
    opp: s.opp.name, oppLeader: s.opp.leader, region: ctx.region || REGIONS[0], min: adv?.name || 'The minister',
    ...Object.fromEntries(Object.keys(ROLES).map(k => [k, minister(s, k)?.name || 'the ' + ROLES[k].label])),
    mpers: m?.pers && PERSONAS[m.pers] ? PERSONAS[m.pers].label.replace(/^The /, 'the ') : 'the minister',
    prev: ctx.prev ? ctx.prev.charAt(0).toLowerCase() + ctx.prev.slice(1) : 'what you decided', prevago: ctx.prevT == null ? 'earlier' : agoText(s.turn - ctx.prevT), Prevago: ctx.prevT == null ? 'Earlier' : agoText(s.turn - ctx.prevT).replace(/^./, c => c.toUpperCase()),
    mname: m?.name || '', mrole: m?.role ? ROLES[m.role].label : m?.junior || 'backbencher', m2name: m2?.name || '', m2role: m2?.role ? ROLES[m2.role].label : '',
    ...FOREIGN,
  };
  // Some names carry their own "the" (the Northern Uplands): tidy "the the" and a sentence that now starts with "the".
  return str.replace(/\{(\w+)\}/g, (_, k) => (k in map ? map[k] : `{${k}}`))
    .replace(/\b([Tt])he the\b/g, '$1he').replace(/(^|[.?!]["”]? )the\b/g, (_, p) => p + 'The');
}

// ---------- effects ----------
const GOOD_UP = new Set([...IND_KEYS, ...SVC_KEYS, 'credibility', 'growth']);
const FX_LABEL = { ...IND_LABEL, ...SVC_LABEL, credibility: 'Credibility', opposition: 'Opposition strength', growth: 'Growth', inflation: 'Inflation', unemployment: 'Unemployment' };

// An option with gains and no visible cost to anyone: no money, capital, group, service or meter it makes worse.
const BAD_UP = ['cost', 'bb', 'fatigue', 'plot', 'inflation', 'unemployment', 'strikes', 'unrest', 'opposition', 'reversal'];
const BAD_DOWN = ['approval', 'credibility', 'loyalty', 'economy', 'services', 'stability', 'influence', 'pc', 'growth', 'seats', ...SVC_KEYS];
export function freeLunch(fx) {
  if (!fx || typeof fx !== 'object') return false;
  if (BAD_UP.some(k => (fx[k] || 0) > 0) || BAD_DOWN.some(k => (fx[k] || 0) < 0)) return false;
  if (fx.annual && fx.annual[0] > 0) return false;
  if (fx.groups && Object.values(fx.groups).some(v => v < 0)) return false;
  return ['approval', 'credibility', 'loyalty'].some(k => (fx[k] || 0) > 0);
}
export function applyFx(s, fxIn, cause, opts = {}) {
  const fx = val(fxIn, s, opts.ctx) || {};
  const out = [];
  const comp = opts.role ? effComp(s, opts.role) : 55;
  const up = 0.75 + comp / 200, down = 1.25 - comp / 200;
  const D = opts.D || { drift: 1 };
  const dr = opts.dr ?? 1; // diminishing returns on repeated policy types
  // Credibility memory: a government nobody believes gets less credit for good news.
  const credM = clamp(0.55 + (s.cred ?? 50) / 110, 0.7, 1.15);
  // A popular government gets less credit for more good news, and a choice that costs nothing pays less.
  const level = k => (k === 'approval' || k === 'loyalty' ? s.ind[k] : k === 'credibility' ? s.cred : null);
  const ceil = k => { const v = level(k); return D.dimin && v != null && v > 50 ? Math.max(0.35, 1 - (v - 50) / D.dimin) : 1; };
  const lunch = opts.lunch && D.lunch ? D.lunch : 1;
  const scale = (k, d) => {
    const good = (GOOD_UP.has(k) ? d > 0 : d < 0);
    return good ? d * up * dr * (k === 'approval' || k === 'loyalty' ? credM : 1) * ceil(k) * lunch : d * down * D.drift;
  };
  const push = (k, d) => { if (Math.abs(d) >= 0.05) { out.push({ k, label: FX_LABEL[k] || k, d }); note(s, k, d, cause); } };

  for (const k of IND_KEYS) if (fx[k]) {
    if (k === 'economy') {
      const d = scale(k, fx[k]);
      s.econ.confidence = clamp(s.econ.confidence + d * 1.5);
      const before = s.ind.economy; s.ind.economy = nudge(before, d * 0.6); push(k, s.ind.economy - before);
      continue;
    }
    const d = scale(k, fx[k]); const before = s.ind[k]; s.ind[k] = nudge(before, d); push(k, s.ind[k] - before);
  }
  if (fx.services) for (const k of SVC_KEYS) { const d = scale(k, fx.services); s.svc[k] = nudge(s.svc[k], d); }
  if (fx.services) push('services', scale('services', fx.services));
  for (const k of SVC_KEYS) if (fx[k]) { const d = scale(k, fx[k]); const b = s.svc[k]; s.svc[k] = nudge(b, d); push(k, s.svc[k] - b); }
  if (fx.mod) for (const k in fx.mod) s.svcMod[k] += fx.mod[k] * (fx.mod[k] > 0 ? up : down);
  if (fx.credibility) { const d = scale('credibility', fx.credibility); s.cred = nudge(s.cred, d); push('credibility', d); }
  if (fx.opposition) { const d = fx.opposition * (fx.opposition > 0 ? D.drift : 1); s.opp.mod += d; s.opp.strength = clamp(s.opp.strength + d * 0.5); push('opposition', d); }
  if (fx.growth) { const d = scale('growth', fx.growth); s.econ.growthShock += d; push('growth', d); }
  if (fx.inflation) { s.econ.infShock += fx.inflation; push('inflation', fx.inflation); }
  if (fx.unemployment) { s.econ.unShock += fx.unemployment; push('unemployment', fx.unemployment); }
  if (fx.cost) { const bn = scaleBn(s, fx.cost) * (fx.cost > 0 ? down : 1); spendBn(s, bn, cause); out.push({ k: 'cost', label: fx.cost > 0 ? 'One-off cost' : 'One-off saving', d: -bn, money: true }); }
  if (fx.annual) { const [bn, months] = fx.annual; const v = scaleBn(s, bn); s.commitments.push({ bn: v, months, why: cause }); out.push({ k: 'annual', label: v > 0 ? `Ongoing cost (${Math.round(months / 12 * 10) / 10} yrs)` : 'Ongoing saving', d: -v, money: true, perYear: true }); }
  if (fx.groups) for (const g in fx.groups) { s.groups[g].shock += fx.groups[g]; note(s, 'group:' + g, fx.groups[g], cause); }
  if (fx.strikes) s.strikes = Math.max(0, (s.strikes || 0) + fx.strikes);
  if (fx.unrest) s.unrest = Math.max(0, (s.unrest || 0) + fx.unrest);
  if (fx.green) s.green = (s.green || 0) + fx.green;
  if (fx.diplo) s.diplo = (s.diplo || 0) + fx.diplo;
  if (fx.homes) s.flags.homes = (s.flags.homes || 0) + fx.homes;
  if (fx.tech) s.flags.techBoost = (s.flags.techBoost || 0) + fx.tech;
  if (fx.seats) { const d = Math.max(-s.parl.gov + 1, fx.seats); s.parl.gov += d; s.parl.oth -= d; push('seats', d); }
  if (opts.advisor && (fx.rel || fx.pop)) { const p = s.people[opts.advisor]; if (p) { p.rel = clamp(p.rel + (fx.rel || 0)); p.pop = clamp(p.pop + (fx.pop || 0)); } }
  if (fx.campaign && s.campaign) { s.campaign.bonus += fx.campaign; out.push({ k: 'campaign', label: 'Campaign momentum', d: fx.campaign * 100 }); }
  // Survival levers (survival.js). Capital costs paid in part scale the benefits that depend on them.
  let paid = 1;
  if (s.surv) s.surv.lastPaid = 1;
  if (fx.pc < 0) { paid = spendPC(s, -fx.pc, cause); if (s.surv) s.surv.lastPaid = paid; out.push({ k: 'pc', label: 'Political capital', d: fx.pc }); }
  if (fx.pc > 0) { gainPC(s, fx.pc); out.push({ k: 'pc', label: 'Political capital', d: fx.pc }); }
  if (s.surv) {
    const V = s.surv;
    if (fx.bb) { const d = fx.bb < 0 ? fx.bb * paid : fx.bb; V.bb = clamp(V.bb + d); out.push({ k: 'bb', label: 'Backbench unrest', d }); }
    if (fx.fatigue) { const d = fx.fatigue < 0 ? fx.fatigue * paid : fx.fatigue; V.fatigue = clamp(V.fatigue + d); out.push({ k: 'fatigue', label: 'Leadership fatigue', d }); }
    if (fx.plot && V.plot) { const st0 = V.plot.stage; V.plot.stage = Math.max(0, Math.min(4, V.plot.stage + Math.round(fx.plot * (fx.plot < 0 ? paid : 1)))); if (!V.plot.stage) V.plot = null; if (fx.plot < 0 && (V.plot?.stage ?? 0) < st0) truce(s, 3, 'pushed the plot back'); }
    if (fx.relief && opts.ctx?.area) { const c = crisisOf(s, opts.ctx.area); if (c && paid >= 0.5) c.stage = Math.max(1, c.stage - fx.relief); }
    if (fx.hold && opts.ctx?.area) { const c = crisisOf(s, opts.ctx.area); if (c) c.held = s.turn + Math.round(fx.hold * paid); }
    if (fx.reversal) { V.reversals.push(s.turn); const n = V.reversals.filter(t => s.turn - t <= 12).length; s.cred = clamp(s.cred - 1.5 * n); note(s, 'credibility', -1.5 * n, 'Another U-turn'); if (n >= 2) turning(s, 'Repeated U-turns damaged your credibility', 1); }
  }
  if (fx.defeat) s.parl.defeats.push(s.turn);
  if (fx.set) Object.assign(s.flags, fx.set);
  if (fx.inc) for (const k in fx.inc) s.flags[k] = (s.flags[k] || 0) + fx.inc[k];
  return out;
}

// Qualitative hints before a decision: no numbers, just the shape of the trade-off.
export function hintsFor(s, o) {
  if (o.hints) return o.hints;
  const fx = typeof o.fx === 'function' ? {} : (o.fx || {});
  const h = [];
  const big = v => Math.abs(v) >= 4;
  // Hints speak the language of the four confidence meters.
  const tags = o.tags || [];
  if (fx.approval > 0) h.push({ t: big(fx.approval) ? 'Public ▲▲' : 'Public ▲', c: 'good' });
  if (fx.approval < 0) h.push({ t: big(fx.approval) ? 'Public ▼▼' : 'Public ▼', c: 'bad' });
  if (fx.loyalty < 0 || fx.bb > 0 || tags.some(t => s.factions.some(f => FACTIONS_DISLIKE(f.id).includes(t)))) h.push({ t: 'Backbenchers ▼', c: 'bad' });
  else if (fx.loyalty > 0 || fx.bb < 0) h.push({ t: 'Backbenchers ▲', c: 'good' });
  if (fx.credibility < 0 || tags.includes('spin')) h.push({ t: 'Media ▼', c: 'bad' });
  else if (fx.credibility > 0) h.push({ t: 'Media ▲', c: 'good' });
  if (/^sack|reldown|resignMin/.test(o.act || '')) h.push({ t: 'Cabinet ▼', c: 'bad' });
  else if (o.act === 'relup') h.push({ t: 'Cabinet ▲', c: 'good' });
  if (o.vote) h.push({ t: o.vote >= 0.6 ? 'Needs a tough vote' : 'Needs a vote', c: 'warn' });
  if (fx.pc < 0) h.push({ t: fx.pc <= -10 ? 'Costs a lot of capital' : 'Uses political capital', c: 'warn' });
  if (fx.reversal) h.push({ t: 'A U-turn', c: 'bad' });
  if (fx.relief || fx.hold) h.push({ t: 'Tackles the crisis', c: 'good' });
  if (o.risk) h.push({ t: 'Uncertain outcome', c: 'warn' });
  if (o.later?.length && o.showLater) h.push({ t: 'Long-term consequences', c: 'warn' });
  if (o.hint) h.unshift({ t: o.hint, c: 'info' });
  return h.slice(0, 5);
}
const FACTIONS_DISLIKE = id => FACTIONS[id].dislikes;

// ---------- selection ----------
// Lifetime cap: an event recurs only when the design says recurrence is justified.
export const maxFires = ev => ev.max ?? (ev.recur ? Infinity : ev.once ? 1 : 2);

// Scenarios written about a kind of minister: `who` names personalities (see personas.js) or cabinet
// roles. The scenario is only eligible when such a minister sits in cabinet, and is about them.
const whoList = ev => (Array.isArray(ev.who) ? ev.who : [ev.who]);
export function whoCands(s, ev) {
  if (!ev.who) return [];
  const out = [];
  for (const w of whoList(ev)) {
    if (ROLES[w]) { const p = minister(s, w); if (p) out.push(p); }
    else for (const role of Object.keys(ROLES)) { const p = minister(s, role); if (p?.pers === w) out.push(p); }
  }
  return [...new Set(out)];
}
export function whoPick(s, ev, r) { const c = whoCands(s, ev); return c.length ? r.pick(c).id : null; }
export function eligible(s, ev, D) {
  if (ev.chain || ev.dyn || ev.campaign) return 0;
  if (ev.once && s.fired[ev.id]) return 0;
  if ((s.fired[ev.id] || 0) >= maxFires(ev)) return 0;
  if ((s.cool[ev.id] ?? -1) > s.turn) return 0;
  if (ev.cond && !ev.cond(s)) return 0;
  if (ev.modes && !ev.modes.includes(s.mode)) return 0;
  if (ev.who && !whoCands(s, ev).length) return 0;
  let w = val(ev.w ?? 1, s);
  if (w <= 0) return 0;
  const n = s.fired[ev.id] || 0;
  if (n && !ev.recur) w *= Math.pow(0.45, n);
  const recentCats = s.decisions.filter(d => s.turn - d.t <= 2).map(d => d.cat);
  if (recentCats.includes(ev.cat)) w *= 0.45;
  if (ev.story && s.storyActive?.[ev.story] && s.turn - s.storyActive[ev.story] < 4) w *= 0.3;
  return w;
}

export function pickRandomEvent(s, r, D, exclude = new Set()) {
  const pool = [];
  for (const ev of LIBRARY) { if (exclude.has(ev.id)) continue; const w = eligible(s, ev, D); if (w > 0) pool.push({ ev, w }); }
  const tot = pool.reduce((a, x) => a + x.w, 0);
  s.diag.weights = pool.sort((a, b) => b.w - a.w).slice(0, 14).map(x => ({ id: x.ev.id, cat: x.ev.cat, w: Math.round(x.w * 100) / 100, p: Math.round(x.w / tot * 1000) / 10 }));
  s.diag.poolSize = pool.length;
  const pick = r.weighted(pool, x => x.w);
  return pick ? pick.ev : null;
}

// Due consequences: effects are applied; events are re-checked now (eligibility and
// probability against today's state), so later decisions can prevent or worsen them.
export function processPending(s, r, D, news) {
  const due = s.pending.filter(p => p.due <= s.turn);
  s.pending = s.pending.filter(p => p.due > s.turn);
  const fired = [];
  s.diag.pendingChecks = [];
  for (const p of due) {
    if (p.direct) { if (LIB[p.direct] && (!LIB[p.direct].cond || LIB[p.direct].cond(s, p.ctx))) fired.push({ id: p.direct, ctx: p.ctx }); continue; }
    const L = laterDef(p);
    if (!L) continue;
    const prob = clamp(val(L.p ?? 1, s, p.ctx), 0, 1);
    const roll = r.next();
    const ok = roll < prob;
    const target = L.ev ? LIB[L.ev] : null;
    const condOk = (!target?.cond || target.cond(s, p.ctx)) && (!target || (s.fired[target.id] || 0) < maxFires(target));
    s.diag.pendingChecks.push({ what: L.ev || L.note || 'effect', from: p.src.ev, p: Math.round(prob * 100), fired: ok && condOk });
    if (!ok || !condOk) { if (L.averted) news(fill(s, L.averted, p.ctx), 'gov', 0.3, p.src.ev); continue; }
    if (L.fx) {
      const ch = applyFx(s, L.fx, `Later effect of "${fill(s, LIB[p.src.ev]?.title, p.ctx || {})}"`, { role: LIB[p.src.ev]?.min, D, ctx: p.ctx });
      s.developments.push({ t: s.turn, text: fill(s, L.note || 'A past decision is having an effect', p.ctx), changes: ch, src: p.src.ev });
      if (L.news) news(fill(s, L.news, p.ctx), 'gov', L.tone ?? 0, p.src.ev);
    }
    if (L.ev && target) fired.push({ id: L.ev, ctx: { ...p.ctx, from: p.src.ev } });
  }
  return fired;
}

export function laterDef(p) {
  const ev = LIB[p.src.ev]; if (!ev) return null;
  if (p.src.base) return ev.later?.[p.src.l];
  return ev.opts?.[p.src.o]?.later?.[p.src.l];
}

export function schedule(s, r, evId, oIdx, ctx, base = false) {
  const ev = LIB[evId];
  const list = base ? ev.later : ev.opts[oIdx].later;
  (list || []).forEach((L, l) => {
    const [a, b] = Array.isArray(L.in) ? L.in : [L.in, L.in];
    // Story memory: the follow-up knows which option you chose, its wording and when, so it can quote it back.
    const mem = base ? {} : { via: oIdx, prev: fill(s, ev.opts[oIdx].label, ctx), prevT: s.turn };
    s.pending.push({ due: s.turn + r.int(a, b), src: { ev: evId, o: oIdx, l, base }, ctx: { ...ctx, ...mem } });
  });
}

// ---------- presenting and resolving ----------
// A gamble: the outcome depends on luck (a bluff, a threat, a by-election) or the option has a follow-up that may
// go badly. The card says "Could backfire" and nothing more: no numbers.
const GAMBLE_ACTS = new Set(['bluff', 'plotRebuke', 'plotThreaten', 'ultWin', 'ultRefuse', 'byelection', 'walkoutSplit']);
export const gamble = o => GAMBLE_ACTS.has(o.act) || o.cm === 'smear' || !!(o.risk && o.later?.some(l => l.ev));
export function renderEvent(s, item) {
  const ev = LIB[item.id];
  const ctx = { ...item.ctx, min: ev.min };
  const opts = ev.opts.map((o, i) => ({ i, label: fill(s, o.label, ctx), hints: hintsFor(s, o), vote: !!o.vote, risky: gamble(o) }));
  // Options appear in a different order each time, so their position never gives the answer away.
  if (!ev.keepOrder) { let h = 2166136261 ^ (s.seed || 0) ^ (s.turn * 7919); for (const ch of ev.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); for (let i = opts.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 1274126177); const j = (h >>> 0) % (i + 1); [opts[i], opts[j]] = [opts[j], opts[i]]; } }
  const adv = ev.min ? adviceFor(s, ev, ev.opts) : null;
  return {
    id: ev.id, cat: ev.cat, title: fill(s, ev.title, ctx), text: fill(s, val(ev.text, s, ctx), ctx), bg: fill(s, val(ev.bg, s, ctx), ctx),
    min: ev.min, advice: adv && { ...adv, label: fill(s, ev.opts[adv.idx].label, ctx), say: fill(s, ev.say?.[adv.idx] || '', ctx) },
    opts, story: ev.story, followUp: !!item.ctx?.from, memo: ctx.m && !ev.noMemo ? memLine(s, s.people[ctx.m], agoText) : '',
  };
}

export function resolveEvent(s, r, D, item, idx, news, acts) {
  const ev = LIB[item.id];
  const o = ev.opts[idx];
  const ctx = { ...item.ctx, min: ev.min };
  const cause = `${fill(s, ev.title, ctx)}: ${fill(s, o.label, ctx)}`;
  const result = { title: fill(s, ev.title, ctx), choice: fill(s, o.label, ctx), changes: [], vote: null, text: '' };

  // Diminishing returns for repeating the same kind of policy within a year.
  const tag = o.tags?.[0];
  const n = tag ? s.tagUse.filter(x => x.tag === tag && s.turn - x.t < 12).length : 0;
  const dr = Math.pow(0.82, n);
  if (tag) s.tagUse.push({ t: s.turn, tag });
  s.tagUse = s.tagUse.filter(x => s.turn - x.t < 12);

  const advisor = minister(s, ev.min);
  let passed = true;
  if (o.vote) {
    const c = val(o.vote, s, ctx);
    if (s.surv && c >= 0.4) spendPC(s, c * 6, 'Whipping a controversial vote'); // controversial legislation costs capital
    const v = commonsVote(s, r, c);
    result.vote = v; passed = v.pass;
    if (!passed && s.surv) { s.surv.pc = Math.max(0, s.surv.pc - 4); if (c >= 0.5) turning(s, `Parliament defeated you over ${fill(s, ev.title, ctx).toLowerCase()}`, 1); }
  }
  // Memory: repeating spin wears thin, and flip-flopping on tax or spending is a U-turn.
  if (s.surv && passed) {
    const V = s.surv, tags = o.tags || [];
    if (tags.includes('spin') || tags.includes('populist')) { const n = V.spin.filter(t => s.turn - t <= 12).length; V.spin.push(s.turn); if (V.spin.length > 30) V.spin.shift(); if (n >= 2) { const d = -0.6 * (n - 1); s.cred = clamp(s.cred + d); note(s, 'credibility', d, 'Voters see through repeated spin'); } }
    const OPP = { taxup: 'taxdown', taxdown: 'taxup', spend: 'cut', cut: 'spend' };
    for (const t of tags) if (OPP[t] && s.decisions.some(d => s.turn - d.t <= 9 && d.tags?.includes(OPP[t]))) { applyFx(s, { reversal: 1 }, 'Policy reversal', { D }); break; }
    if (o.fx && !o.act?.startsWith('contest') && typeof o.fx === 'object' && (o.fx.approval || 0) >= 2 && !o.vote) gainPC(s, 1); // a popular success
  }
  if (passed) {
    const outText = fill(s, val(o.out, s, ctx) || '', ctx); // read before the act, so the text matches what the player chose
    result.changes = applyFx(s, o.fx, cause, { role: ev.min, D, dr, ctx, advisor: advisor?.id, lunch: freeLunch(val(o.fx, s, ctx)) });
    if (o.act) { const t = acts(o.act, ctx, result, o); if (t) result.text += t; }
    if (s.mem && s.mode === 'campaign') { notePromise(s, r, ev, o, ctx, result.changes, result.title, result.choice); noteNeglect(s, ev, o, result.changes, result.title, result.choice); result.text += repEffect(s, o, result.changes, news); }
    schedule(s, r, ev.id, idx, ctx);
    factionReact(s, o.tags, 1, cause).forEach(x => result.changes.push({ k: 'faction', label: x.f, d: x.d, faction: true }));
    result.text = outText + result.text;
  } else {
    const fail = o.fail || { approval: -2, loyalty: -4, credibility: -2 };
    result.changes = applyFx(s, fail, `Defeated in parliament: ${cause}`, { D, ctx });
    result.text = `The measure was defeated ${result.vote.ayes}–${result.vote.noes}, with ${result.vote.rebels} of your own MPs voting against.`;
    news(`Government defeated in parliament over ${fill(s, ev.title, ctx).toLowerCase()}`, 'gov', -0.8, ev.id);
  }

  // The cabinet's view of the decision. The minister in charge reacts to being backed or overruled (more so on a
  // matter of conviction); the rest of the table reacts to U-turns, defeats, popular wins and how far the choice is
  // from where they stand. Shown on the Cabinet meter as this month's decision.
  let mood = 0;
  if (advisor) {
    const advIdx = adviceFor(s, ev, ev.opts)?.idx;
    if (advIdx === idx) { advisor.rel = clamp(advisor.rel + 3); remember(advisor, s, 'b', result.title); mood += 2; }
    else if (advIdx !== undefined) {
      remember(advisor, s, 'c', result.title);
      if ((o.fx?.approval || 0) > 0) s.againstAdvice = (s.againstAdvice || 0) + 1; // and it worked
      if (o.lean !== undefined && Math.abs(o.lean - advisor.lean) >= 2) { // overruled on a matter of conviction
        advisor.rel = clamp(advisor.rel - 6); mood -= 3;
        if (s.surv) spendPC(s, 2, 'Overruling a cabinet minister');
        if (advisor.rel < 25 && advisor.amb > 50) s.pending.push({ due: s.turn + r.int(1, 3), direct: 'dyn-resign-threat', ctx: { m: advisor.id } });
      } else { advisor.rel = clamp(advisor.rel - 1); mood -= 1.5; }
    }
  } else if (o.lean !== undefined) {
    const ms = Object.values(s.cabinet).map(id => s.people[id]).filter(Boolean);
    const avg = ms.length ? ms.reduce((a, p) => a + p.lean, 0) / ms.length : s.party.lean;
    mood += clamp(1.2 - Math.abs(o.lean - avg) * 0.9, -1.5, 1.2);
  }
  if (!passed) mood -= 3;
  else {
    if ((o.fx?.reversal || 0) > 0) mood -= 1.5; // ministers had been defending the old line
    if ((o.fx?.approval || 0) >= 2) mood += 1; // a popular win reflects well on everyone at the table
    if ((o.tags || []).includes('hardline') && (o.fx?.loyalty || 0) < 0) mood -= 1;
  }
  if (mood && s.mode === 'campaign') cabinetMood(s, mood);

  // Ministers remember what happened to them, and so do the scenarios written about them.
  const subj = ctx.m && s.people[ctx.m];
  if (subj && (ev.who || ev.dyn)) { subj.hist = subj.hist || {}; const k = ev.story || ev.id; subj.hist[k] = (subj.hist[k] || 0) + 1; (subj.log ||= []).push({ t: s.turn, h: result.title, c: result.choice }); if (subj.log.length > 6) subj.log.shift(); }
  s.fired[ev.id] = (s.fired[ev.id] || 0) + 1;
  s.cool[ev.id] = s.turn + (ev.cd ?? 18);
  if (ev.story) { s.storyActive = s.storyActive || {}; s.storyActive[ev.story] = s.turn; }
  const impact = result.changes.filter(c => !c.money && !c.faction).reduce((a, c) => a + Math.abs(c.d), 0);
  s.decisions.push({ t: s.turn, id: ev.id, cat: ev.cat, title: result.title, choice: result.choice, impact: Math.round(impact * 10) / 10, passed, story: ev.story, tags: o.tags || [], lean: o.lean });
  if (passed) {
    const h = o.news ? fill(s, val(o.news, s, ctx), ctx) : autoHeadline(s, ev, o, ctx, result);
    const tone = clamp((result.changes.find(c => c.k === 'approval')?.d || 0) / 4 + (o.tone || 0), -1, 1);
    news(h, ev.cat === 'Satire' ? 'satire' : 'gov', tone, ev.id);
  }
  return result;
}

function autoHeadline(s, ev, o, ctx, res) {
  const ap = res.changes.find(c => c.k === 'approval')?.d || 0;
  const l = fill(s, o.label, ctx).replace(/\.$/, '');
  const lower = l.charAt(0).toLowerCase() + l.slice(1);
  if (ap > 2) return `${s.pm.name} wins praise as government moves to ${lower}`;
  if (ap < -2) return `Backlash as ministers ${lower}`;
  return `${fill(s, ev.title, ctx)}: government will ${lower}`;
}

export { GROUPS };
