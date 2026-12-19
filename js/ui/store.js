// Save slots in localStorage: an index of careers plus one key per career.
// Every call is guarded: storage can be missing or full (private mode, sandboxed frames).
import { initConfidence } from '../engine/confidence.js';
import { choosePersona } from '../data/personas.js';
import { SAVE_VERSION } from '../engine/state.js';
import { initSurvival } from '../engine/survival.js';
import { ACHIEVEMENTS } from '../data/achievements.js';

const IDX = 'mandate:index', KEY = id => 'mandate:save:' + id;
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del: k => { try { localStorage.removeItem(k); } catch {} } };

export function listSaves() { try { return JSON.parse(ls.get(IDX) || '[]').sort((a, b) => b.updated - a.updated); } catch { return []; } }

export function save(s, label) {
  s.updated = Date.now();
  const ok = ls.set(KEY(s.id), JSON.stringify(s));
  if (!ok) { trim(); if (!ls.set(KEY(s.id), JSON.stringify(s))) return false; }
  const idx = listSaves().filter(x => x.id !== s.id);
  idx.unshift({ id: s.id, pm: s.pm.name, party: s.party.name, colour: s.party.colour, mode: s.mode, label, updated: s.updated, ended: !!s.ended, term: s.term });
  ls.set(IDX, JSON.stringify(idx.slice(0, 12)));
  return true;
}

// When storage is full, shrink logs on the oldest saves first.
function trim() {
  for (const e of listSaves().reverse()) {
    try { const s = JSON.parse(ls.get(KEY(e.id))); s.log = s.log.slice(-100); s.news = s.news.slice(0, 40); ls.set(KEY(e.id), JSON.stringify(s)); } catch {}
  }
}

export function load(id) { try { return migrate(JSON.parse(ls.get(KEY(id)))); } catch { return null; } }
export function remove(id) { ls.del(KEY(id)); ls.set(IDX, JSON.stringify(listSaves().filter(x => x.id !== id))); }

export function exportText(s) { return JSON.stringify({ format: 'mandate-save', v: SAVE_VERSION, state: s }); }
export function importText(txt) {
  const o = JSON.parse(txt);
  const s = o.format === 'mandate-save' ? o.state : o;
  if (!s || !s.econ || !s.ind || !s.pm) throw new Error('This does not look like a MANDATE save file.');
  s.id = s.id + '-i' + Date.now().toString(36).slice(-3);
  return migrate(s);
}

// Older saves are converted here. v2 (survival update) adds the survival engine's state; a
// finished v1 career keeps its ending and gains the new fields with neutral values.
function migrate(s) {
  if (!s) return s;
  s.v = s.v || 1; s.expect ||= null; s.developments ||= [];
  if (!s.surv) initSurvival(s);
  s.dynQ ||= [];
  if (s.nextDyn) { s.dynQ.push({ ev: s.nextDyn.ev, ctx: { m: s.nextDyn.m, m2: s.nextDyn.m2 }, pri: s.nextDyn.ev === 'dyn-challenge' ? 10 : 1 }); s.nextDyn = null; }
  if (s.ended && !s.ended.detail) { s.ended.detail = s.ended.reason; s.ended.factors ||= []; s.ended.stats ||= { elections: s.termRecords.filter(t => t.result !== 'lost').length, challengesWon: 0, challenges: s.challenges || 0, pledges: 0, peakApproval: Math.round(s.ind.approval), recovery: 0 }; }
  // v3 (comedy update): every minister gets a personality, chosen from their traits.
  for (const id in s.people || {}) { const p = s.people[id]; if (!p.pers) { let h = 2166136261; for (const ch of id + p.name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); p.pers = choosePersona(p, () => { h = Math.imul(h ^ (h >>> 15), 2246822507); return (h >>> 0) / 4294967296; }); p.hist ||= {}; } }
  // v4 (confidence meters): older careers start their meters at 69% from where they are now; the budget is automatic.
  if (!s.conf && s.ind && !s.ended) initConfidence(s);
  // v5 (one-screen house): no manifestos. A career mid-term keeps nothing promised; a pending new term starts without one.
  if (!s.ended) s.manifesto = [];
  if (s.phase === 'budget') s.phase = s.queue?.length ? 'brief' : 'quiet';
  s.v = SAVE_VERSION;
  return s;
}

export const pref = { get: k => ls.get('mandate:' + k), set: (k, v) => ls.set('mandate:' + k, v) };

// Career records: every finished campaign premiership, kept apart from saves so deleting a save
// keeps its record. Keyed by career id, so reloading a finished game never adds it twice.
const REC = 'mandate:records', ACH = 'mandate:achievements';
export function records() { try { return JSON.parse(ls.get(REC) || '[]'); } catch { return []; } }
export function bestFor(diff, exceptId = null) { return records().filter(r => (!diff || r.diff === diff) && r.id !== exceptId).sort((a, b) => b.months - a.months)[0] || null; }
export function addRecord(s) {
  if (s.mode !== 'campaign' || !s.ended) return null;
  const list = records();
  const old = list.find(r => r.id === s.id);
  const prevBest = Math.max(0, ...list.filter(x => x.diff === s.difficulty && x.id !== s.id).map(x => x.months));
  const E = s.ended, st = E.stats || {};
  const r = old || { id: s.id, pm: s.pm.name, party: s.party.name, colour: s.party.colour, months: E.turn, how: E.reason, detail: E.detail || E.reason, why: E.why || '', diff: s.difficulty, title: E.title, legacy: E.score,
    elections: st.elections || 0, challengesWon: st.challengesWon || 0, pledges: st.pledges || 0, peakApproval: st.peakApproval || 0, recovery: st.recovery || 0, date: Date.now() };
  if (!old) { list.push(r); list.sort((a, b) => b.date - a.date); ls.set(REC, JSON.stringify(list.slice(0, 400))); }
  const same = records().filter(x => x.diff === r.diff).sort((a, b) => b.months - a.months);
  return { r, prevBest, isBest: r.months > prevBest, rank: same.findIndex(x => x.id === r.id) + 1, of: same.length };
}
// Summary statistics for the records screen, for one difficulty (or all).
export function recordStats(diff) {
  const L = records().filter(r => !diff || r.diff === diff);
  if (!L.length) return null;
  const max = k => L.reduce((a, r) => ((r[k] || 0) > (a?.[k] || 0) ? r : a), null);
  const reasons = {}; for (const r of L) { const k = r.why || r.how; reasons[k] = (reasons[k] || 0) + 1; }
  const common = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0];
  const total = L.reduce((a, r) => a + r.months, 0);
  return { careers: L.length, total, avg: total / L.length, longest: max('months'), elections: max('elections'), legacy: max('legacy'), challenges: max('challengesWon'), pledges: max('pledges'), approval: max('peakApproval'), recovery: max('recovery'), common: common && { reason: common[0], n: common[1] }, top: [...L].sort((a, b) => b.months - a.months).slice(0, 10) };
}

// Achievements, unlocked once and kept across careers.
export function achievements() { try { return JSON.parse(ls.get(ACH) || '{}'); } catch { return {}; } }
export function checkAchievements(s) {
  if (s.mode !== 'campaign') return [];
  const have = achievements(), best = bestFor(s.difficulty, s.id)?.months || 0, got = [];
  for (const a of ACHIEVEMENTS) if (!have[a.id] && a.check(s, { best })) { have[a.id] = { t: Date.now(), pm: s.pm.name, diff: s.difficulty }; got.push(a); }
  if (got.length) ls.set(ACH, JSON.stringify(have));
  return got;
}
export { ACHIEVEMENTS };
