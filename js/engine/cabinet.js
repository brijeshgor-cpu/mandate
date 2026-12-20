// Cabinet: ministers with personalities whose traits drive departmental performance
// and behaviour (scandals, leaks, threats to resign, leadership plots).
import { clamp, note } from './core.js';
import { DIFFICULTY, FIRST, LAST, ROLES } from '../data/world.js';
import { choosePersona, pfx } from '../data/personas.js';

let uid = 0;
export function makePerson(s, r, lean, role = null) {
  const used = new Set(Object.values(s.people || {}).map(p => p.name));
  let name;
  for (let i = 0; i < 40; i++) { name = `${r.pick(FIRST)} ${r.pick(LAST)}`; if (!used.has(name) && name !== s.pm?.name) break; }
  const tr = () => Math.round(clamp(r.normal() * 16 + 58, 15, 96));
  const p = {
    id: 'p' + (s.nextId = (s.nextId || 0) + 1) + '_' + (uid++ % 1000),
    name, role, comp: tr(), loy: tr(), amb: tr(), integ: tr(), pop: Math.round(clamp(r.normal() * 14 + 48, 10, 92)),
    lean: clamp(Math.round(lean + r.normal() * 0.9), -2, 2), exp: Math.max(0, Math.round(r.range(0, 24))),
    rel: 60, since: s.turn || 0, out: false, grudge: false,
  };
  p.rel = clamp(p.loy * 0.8 + 10);
  p.pers = choosePersona(p, () => r.next()); p.hist = {};
  return p;
}

export function initCabinet(s, r) {
  s.people = {}; s.cabinet = {}; s.bench = [];
  for (const role of Object.keys(ROLES)) {
    const p = makePerson(s, r, s.party.lean, role); p.since = -6; s.people[p.id] = p; s.cabinet[role] = p.id;
  }
  for (let i = 0; i < 8; i++) { const p = makePerson(s, r, s.party.lean); s.people[p.id] = p; s.bench.push(p.id); }
}

export const minister = (s, role) => s.people[s.cabinet[role]];

// Effective competence: talent, plus experience, minus a settling-in period after appointment.
export function effComp(s, role) {
  const p = minister(s, role);
  if (!p) return 40;
  const settling = (s.turn - p.since) < 3 ? 14 : 0;
  return clamp(p.comp + Math.min(p.exp, 15) * 0.6 - settling - 5 + pfx(p, 'comp', 0));
}

// The minister's recommendation among an event's options: lean closeness, departmental
// benefit and (for the ambitious) public popularity.
export function adviceFor(s, ev, opts) {
  const p = minister(s, ev.min);
  if (!p) return null;
  let best = 0, bestV = -1e9;
  opts.forEach((o, i) => {
    const fx = o.fx || {};
    let v = -Math.abs((o.lean ?? s.party.lean) - p.lean) * 2;
    const deptKey = { health: 'health', education: 'education', transport: 'transport', home: 'safety', environment: 'environment' }[ev.min];
    if (deptKey && fx[deptKey]) v += fx[deptKey] * 0.8;
    if (ev.min === 'chancellor') v += -(fx.cost || 0) * 0.6 + (fx.economy || 0) * 0.8;
    if (ev.min === 'foreign' || ev.min === 'defence') v += (fx.influence || 0) * 0.8;
    v += (fx.approval || 0) * (p.amb / 100) * pfx(p, 'adviceApproval') + (fx.credibility || 0) * (p.integ / 120);
    if (o.tags?.includes('inquiry')) v += pfx(p, 'adviceInquiry', 0);
    v += (p.comp / 100) * ((fx.services || 0) + (fx.stability || 0)) * 0.5;
    if (v > bestV) { bestV = v; best = i; }
  });
  let tone;
  if (p.rel < 30) tone = 'Coolly, and with one eye on the briefing that will follow,';
  else if (p.amb > 78 && p.loy < 50) tone = 'Careful to sound like a leader-in-waiting,';
  else if (p.comp > 78) tone = 'With a typically thorough analysis,';
  else if (p.comp < 40) tone = 'After a rather muddled presentation,';
  else if (p.loy > 78) tone = 'Loyal as ever,';
  else tone = 'After some deliberation,';
  return { pid: p.id, name: p.name, role: ROLES[ev.min].label, idx: best, tone };
}

// Monthly drift of relationships and popularity; returns a dynamic event to raise, if any.
export function cabinetTick(s, r) {
  const ap = s.ind.approval, wear = s.mode === 'campaign' ? (DIFFICULTY[s.difficulty] || DIFFICULTY.normal).wear || 0 : 0;
  for (const role of Object.keys(ROLES)) {
    const p = minister(s, role); if (!p) continue;
    // Each minister has their own tolerance for failure: the less loyal they are, the more a
    // struggling government and recent scandals cost their goodwill.
    const V = s.surv, sc = V?.score ?? 35;
    const strain = Math.max(0, sc - 45) * 0.25 * (1.1 - p.loy / 100) + (p.integ > 70 && V ? V.scandalT.filter(t => s.turn - t <= 6).length * 3 : 0);
    const target = p.loy * 0.65 + ap * 0.25 + (p.grudge ? -15 : 5) - strain;
    p.rel = clamp(p.rel + (target - p.rel) * 0.06);
    if (wear && p.rel > 60) p.rel -= (p.rel - 60) * wear * 0.8; // ministers take a comfortable leader for granted
    const svcKey = { health: 'health', education: 'education', transport: 'transport', home: 'safety', environment: 'environment' }[role];
    const perf = svcKey ? s.svc[svcKey] : role === 'chancellor' ? s.ind.economy : role === 'foreign' || role === 'defence' ? s.ind.influence : 50;
    p.pop = clamp(p.pop + ((48 + (perf - 50) * 0.35) - p.pop) * 0.03);
    if (s.ind.loyalty < 40 && p.amb > 65) p.amb = clamp(p.amb + 0.3);
  }
  // Dynamic events from personalities (at most one a month).
  const cands = [];
  for (const role of Object.keys(ROLES)) {
    const p = minister(s, role); if (!p) continue;
    const scandal = Math.pow((100 - p.integ) / 100, 3) * 0.035 * pfx(p, 'scandal');
    cands.push({ ev: 'dyn-scandal', p: scandal, m: p.id });
    if (p.rel < 40) cands.push({ ev: 'dyn-leak', p: (40 - p.rel) / 40 * (100 - p.loy) / 100 * 0.05, m: p.id });
    if (p.rel < 25 && p.amb > 50) cands.push({ ev: 'dyn-resign-threat', p: 0.04, m: p.id });
    if (p.rel >= 25 && p.rel < 38) cands.push({ ev: 'dyn-warning', p: 0.025, m: p.id });
    if (p.rel < 30 && p.amb > 55) cands.push({ ev: 'dyn-public-split', p: 0.03, m: p.id });
    if (p.integ < 40) cands.push({ ev: 'dyn-messages', p: Math.pow((100 - p.integ) / 100, 3) * 0.012, m: p.id });
    // Leadership challenges are decided in game.js from the overall threat level (challengeCheck).
    if (p.rel > 75 && ap < 42) cands.push({ ev: 'dyn-defends', p: 0.03 * pfx(p, 'defends'), m: p.id });
  }
  const a = minister(s, 'chancellor'), b = r.pick(Object.keys(ROLES).filter(x => x !== 'chancellor').map(x => minister(s, x)));
  if (a && b && Math.abs(a.lean - b.lean) >= 2) cands.push({ ev: 'dyn-cabinet-row', p: 0.035, m: b.id, m2: a.id });
  // A coordinated walkout: several disaffected ministers while the government is in trouble.
  const angry = Object.keys(ROLES).map(x => minister(s, x)).filter(p => p && p.rel < 28);
  if (s.mode === 'campaign' && angry.length >= 3 && (s.surv?.score ?? 0) >= 60 && r.chance(0.2)) return { ev: 'dyn-walkout', p: 1, m: angry.sort((a, b) => b.amb - a.amb)[0].id };
  for (const c of r.shuffle(cands)) if (r.chance(Math.min(0.5, c.p))) return c;
  return null;
}

// Reshuffles. Sacking someone is never free: the party notices, the sacked minister
// may become a backbench enemy, and frequent reshuffles look chaotic.
export function reshuffleCost(s, pid) {
  const p = s.people[pid];
  const recent = s.reshuffles.filter(t => s.turn - t < 12).length;
  return {
    loyalty: -(2 + p.pop / 25 + (p.amb > 70 ? 2 : 0) + recent * 1.5),
    approval: -(recent * 1.2 + (p.pop > 65 ? 2 : 0)) + (p.pop < 35 ? 1.5 : 0) + (p.integ < 35 ? 1 : 0) + pfx(p, 'sackApproval', 0),
    grudge: p.amb > 55 || p.loy < 50 || pfx(p, 'sackGrudge', false),
    bb: pfx(p, 'sackBB', 0),
  };
}

export function dismiss(s, role, replacementId, r) {
  const old = minister(s, role);
  const cost = reshuffleCost(s, old.id);
  s.ind.loyalty = clamp(s.ind.loyalty + cost.loyalty); note(s, 'loyalty', cost.loyalty, `Sacked ${old.name} as ${ROLES[role].label}`);
  s.ind.approval = clamp(s.ind.approval + cost.approval); note(s, 'approval', cost.approval, `Reaction to the reshuffle`);
  if (cost.bb && s.surv) s.surv.bb = clamp(s.surv.bb + cost.bb);
  s.sackedCount = (s.sackedCount || 0) + 1;
  (old.mem ||= []).push({ t: s.turn, k: 's', h: ROLES[role].label }); if (old.mem.length > 8) old.mem.shift();
  old.role = null; old.grudge = cost.grudge; old.out = true; old.rel = clamp(old.rel - 30);
  s.bench.push(old.id);
  delete s.cabinet[role];
  if (old.grudge) s.parl.grudges = (s.parl.grudges || 0) + 1;
  appoint(s, role, replacementId);
  s.reshuffles.push(s.turn);
  return { old, cost };
}

export function appoint(s, role, pid) {
  const p = s.people[pid];
  const prev = s.cabinet[role];
  if (p.role) { // moving a serving minister: the old post needs filling from the bench
    const oldRole = p.role; delete s.cabinet[oldRole];
    p.role = role; s.cabinet[role] = pid; p.since = s.turn;
    if (prev && s.people[prev]) { const q = s.people[prev]; q.role = oldRole; s.cabinet[oldRole] = prev; q.since = s.turn; }
    return;
  }
  s.bench = s.bench.filter(x => x !== pid);
  if (role === 'chancellor') s.chancellors = (s.chancellors || 1) + 1;
  p.role = role; p.since = s.turn; p.out = false; p.junior = null; p.rel = clamp(p.rel + 15); if (p.whipless) { p.whipless = false; s.parl.gov++; s.parl.oth--; }
  if (p.grudge) { p.grudge = false; s.parl.grudges = Math.max(0, (s.parl.grudges || 0) - 1); }
  s.cabinet[role] = pid;
}

export function refillBench(s, r) {
  while (s.bench.length < 6) { const p = makePerson(s, r, s.party.lean); s.people[p.id] = p; s.bench.push(p.id); }
}
