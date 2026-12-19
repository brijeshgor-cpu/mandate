// Survival calibration: careers across strategies and difficulties, with separate
// development and validation seed sets. Usage:
//   node test/survival.mjs [careers] [--set dev|val] [--diff normal] [--json out.json]
import * as G from '../js/engine/game.js';
import { Rng } from '../js/engine/rng.js';
import { MANIFESTO } from '../js/data/world.js';
import * as SM from './strategies.js';
const { STRATEGIES, pickOption, budgetFor, MANIFESTO_PREF } = SM; const beforeMonth = SM.beforeMonth;
import { writeFileSync } from 'node:fs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = +(process.argv[2] > 0 ? process.argv[2] : 2000);
const SET = arg('--set', 'dev');
const ONLY = arg('--diff', null);
const SEED0 = SET === 'val' ? 9_000_000 : 50_000; // validation seeds never used while tuning
const MAX = 240;
const strategies = Object.keys(STRATEGIES);
const ideologies = ['progressive', 'centreleft', 'centrist', 'centreright', 'conservative'];
// --override '{"tol":0.9}' changes the --diff difficulty's settings in memory (tuning only)
const OVR = arg('--override', null); if (OVR && ONLY) Object.assign(G.DIFFICULTY[ONLY], JSON.parse(OVR));
const diffs = ONLY ? [ONLY] : Object.keys(G.DIFFICULTY || { easy: 1, normal: 1, hard: 1 });

// 3.0: the manifesto feature is gone; every term starts with no promises.
const mani = () => [];
const maniOld = (s, r, st) => (st === 'random' || st === 'manifesto' || !MANIFESTO_PREF[st]) ? r.shuffle(MANIFESTO.map(m => m.id)).slice(0, 5) : MANIFESTO_PREF[st];

function run(i) {
  const r = new Rng(SEED0 * 3 + i);
  const strat = strategies[i % strategies.length];
  const ideology = ideologies[Math.floor(i / strategies.length) % ideologies.length];
  const difficulty = diffs[Math.floor(i / (strategies.length * ideologies.length)) % diffs.length];
  const s = G.newCareer({ name: 'Auto PM', party: 'Test Party', ideology, difficulty, seed: SEED0 + i * 7919 });
  G.startTerm(s, mani(s, r, strat));
  const st = { strat, ideology, difficulty, elections: 0, won: 0 };
  let guard = 0;
  while (s.phase !== 'ended' && guard++ < 8000) {
    switch (s.phase) {
      case 'brief': G.choose(s, pickOption(s, r, strat, s.queue[s.qi])); break;
      case 'outcome': case 'quiet':
        if (s.turn >= MAX) { G.retire(s); break; }
        if (beforeMonth) beforeMonth(s, r, strat, G);
        if (s.phase === 'preelection') break;
        G.proceed(s); break;
      case 'budget': G.submitBudget(s, budgetFor(s, r, strat)); break;
      case 'preelection': G.beginCampaign(s); break;
      case 'campaign': if (s.outcome) G.campaignNext(s); else G.campaignChoose(s, pickOption(s, r, strat, s.queue[s.qi])); break;
      case 'result': st.elections++; if (s.lastElection.result !== 'lost') st.won++; G.afterElection(s); break;
      case 'manifesto': G.startTerm(s, mani(s, r, strat)); break;
      default: throw new Error('phase ' + s.phase);
    }
  }
  const sv = s.surv || {};
  return { ...st, months: s.turn, reason: s.ended.detail || s.ended.reason, base: s.ended.reason, challenges: s.challenges || 0, survived: sv.challengesWon ?? null,
    crises: sv.crisesStarted ?? null, crisesResolved: sv.crisesResolved ?? null, legacy: s.ended.score, conf: sv.confVotes ?? null };
}

const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const med = a => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)] ?? 0; };
const f1 = v => Math.round(v * 10) / 10;
const pc = (rows, f) => f1(100 * mean(rows.map(r => (f(r) ? 1 : 0))));
function summary(rows) {
  const m = rows.map(r => r.months);
  const el = rows.reduce((a, r) => a + r.elections, 0), won = rows.reduce((a, r) => a + r.won, 0);
  const ch = rows.reduce((a, r) => a + r.challenges, 0);
  const lostCh = rows.filter(r => r.base === 'ousted').length;
  const cs = rows.reduce((a, r) => a + (r.crises || 0), 0), cr = rows.reduce((a, r) => a + (r.crisesResolved || 0), 0);
  return {
    n: rows.length, meanYears: f1(mean(m) / 12), medianYears: f1(med(m) / 12),
    survive6m: pc(rows, r => r.months >= 6), survive1y: pc(rows, r => r.months >= 12), survive18m: pc(rows, r => r.months >= 18), survive2y: pc(rows, r => r.months >= 24), survive3y: pc(rows, r => r.months >= 36),
    fullTerm5y: pc(rows, r => r.months >= 60), survive10y: pc(rows, r => r.months >= 120), survive15y: pc(rows, r => r.months >= 180),
    reachedElection: pc(rows, r => r.elections > 0), reElection: el ? f1(100 * won / el) : null,
    challengesPerCareer: f1(ch / rows.length * 10) / 10, challengeSuccess: ch ? f1(100 * lostCh / ch) : null,
    crisisRecovery: cs ? f1(100 * cr / cs) : null, legacy: f1(mean(rows.map(r => r.legacy))),
  };
}
const t0 = Date.now();
const res = []; for (let i = 0; i < N; i++) res.push(run(i));
const by = k => { const o = {}; for (const r of res) (o[r[k]] ||= []).push(r); return o; };
const hist = {}; for (const r of res) { const y = Math.min(15, Math.floor(r.months / 12)); hist[y] = (hist[y] || 0) + 1; }
const quarters = {}; for (const r of res) { const q = Math.min(40, Math.floor(r.months / 3)); const k = q * 3 + (r.base === 'ousted' ? '' : ':' + r.reason); quarters[k] = (quarters[k] || 0) + 1; }
const out = {
  set: SET, careers: N, seconds: f1((Date.now() - t0) / 1000),
  overall: summary(res),
  byDifficulty: Object.fromEntries(Object.entries(by('difficulty')).map(([k, v]) => [k, summary(v)])),
  byStrategy: Object.fromEntries(Object.entries(by('strat')).map(([k, v]) => [STRATEGIES[k].label, summary(v)])),
  standardByStrategy: Object.fromEntries(Object.entries(by('strat')).map(([k, v]) => [STRATEGIES[k].label, summary(v.filter(r => r.difficulty === 'normal'))])),
  quarters,
  yearsHistogram: Object.fromEntries(Object.entries(hist).map(([y, n]) => [(+y === 15 ? '15+' : y + '–' + (+y + 1)), f1(100 * n / N)])),
  endings: Object.fromEntries(Object.entries(by('reason')).map(([k, v]) => [k, f1(100 * v.length / N)]).sort((a, b) => b[1] - a[1])),
};
const j = arg('--json', null);
if (j) writeFileSync(j, JSON.stringify(out, null, 2));
if (!process.argv.includes('--quiet')) console.log(JSON.stringify(out, null, 2));
