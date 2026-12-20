// Do choices matter? Play a career to a branch point, then replay the same seed twice from there: once with the
// option the player chose and once with a different one, both continuing with the same strategy. Measures how
// far the four meters drift apart and how often the career's fate changes. Usage:
//   node test/replay.mjs [careers] [--at 6] [--for 12]
import * as G from '../js/engine/game.js';
import { Rng } from '../js/engine/rng.js';
import { meters } from '../js/engine/confidence.js';
import { STRATEGIES, pickOption } from './strategies.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = +(process.argv[2] > 0 ? process.argv[2] : 300), AT = +arg('--at', 6), FOR = +arg('--for', 12);
const strategies = Object.keys(STRATEGIES).filter(k => !STRATEGIES[k].random);

function step(s, r, strat, force) {
  switch (s.phase) {
    case 'brief': { const i = force ?? pickOption(s, r, strat, s.queue[s.qi]); G.choose(s, i); return; }
    case 'outcome': case 'quiet': G.proceed(s); return;
    case 'preelection': G.beginCampaign(s); return;
    case 'campaign': if (s.outcome) G.campaignNext(s); else G.campaignChoose(s, pickOption(s, r, strat, s.queue[s.qi])); return;
    case 'result': G.afterElection(s); return;
    case 'manifesto': G.startTerm(s, []); return;
    case 'budget': G.proceed(s); return;
  }
}
const clone = s => JSON.parse(JSON.stringify(s));
const run = (s, r, strat, until) => { let g = 0; while (s.phase !== 'ended' && s.turn < until && g++ < 3000) step(s, r, strat); return s; };

let n = 0, diff = 0, fate = 0, byMeter = { cabinet: 0, backbench: 0, media: 0, public: 0 }, spread = [];
for (let i = 0; i < N; i++) {
  const strat = strategies[i % strategies.length], r = new Rng(5_000 + i);
  const s = G.newCareer({ name: 'T', party: 'T', ideology: 'centrist', difficulty: 'normal', seed: 61_000 + i * 7919 });
  G.startTerm(s, []);
  run(s, r, strat, AT);
  while (s.phase !== 'brief' && s.phase !== 'ended') step(s, r, strat);
  if (s.phase !== 'ended' && s.turn > AT + 1) continue;
  if (s.phase === 'ended') continue;
  const ev = G.LIB[s.queue[s.qi].id]; if (ev.opts.length < 2) continue;
  const chosen = pickOption(s, new Rng(9 + i), strat, s.queue[s.qi]);
  const alt = (chosen + 1 + (i % (ev.opts.length - 1))) % ev.opts.length;
  const a = clone(s), b = clone(s), ra = new Rng(r.s), rb = new Rng(r.s);
  step(a, ra, strat, chosen); step(b, rb, strat, alt);
  const end = s.turn + FOR; run(a, ra, strat, end); run(b, rb, strat, end);
  const ma = meters(a), mb = meters(b);
  let d = 0; for (const k in ma) { const x = Math.abs(ma[k] - mb[k]); byMeter[k] += x; d += x / 4; }
  diff += d; spread.push(d); n++;
  if ((a.phase === 'ended') !== (b.phase === 'ended')) fate++;
}
const f1 = v => Math.round(v * 10) / 10;
spread.sort((x, y) => x - y);
console.log(JSON.stringify({
  branches: n, branchMonth: AT, monthsAfter: FOR,
  meanMeterGap: f1(diff / n), medianMeterGap: f1(spread[Math.floor(n / 2)]), shareUnder1Point: f1(100 * spread.filter(x => x < 1).length / n) + '%',
  byMeter: Object.fromEntries(Object.entries(byMeter).map(([k, v]) => [k, f1(v / n)])),
  fateChanged: f1(100 * fate / n) + '%',
}, null, 2));
