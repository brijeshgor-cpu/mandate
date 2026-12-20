// Cards whose options are too alike: two options with (nearly) the same effects give the player no real choice.
// Compares the immediate effects of each pair of options (functions of the state are skipped) and the acts and
// follow-ups that make them differ. Usage: node test/options.mjs [--max 1]
import { LIBRARY } from '../js/data/scenarios/index.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const MAX = +arg('--max', 1);
const W = { cost: 0.5 }; // a crown cost of 2 is about as big as a point of approval
const flat = fx => { const o = {}; for (const [k, v] of Object.entries(fx || {})) { if (typeof v === 'number') o[k] = v * (W[k] ?? 1); else if (k === 'groups' || k === 'mod') for (const [g, x] of Object.entries(v)) o[k + '.' + g] = x * 0.3; else if (k === 'annual') o.annual = v[0] * v[1] / 12 * 0.5; } return o; };
const dist = (a, b) => { let d = 0; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) d += Math.abs((a[k] || 0) - (b[k] || 0)); return d; };
const differs = (x, y) => x.act !== y.act || !!x.later?.length !== !!y.later?.length || !!x.vote !== !!y.vote || x.cm !== y.cm;
const out = [];
for (const e of LIBRARY) {
  const os = e.opts.filter(o => typeof o.fx !== 'function');
  for (let i = 0; i < os.length; i++) for (let j = i + 1; j < os.length; j++) {
    if (differs(os[i], os[j])) continue;
    const d = dist(flat(os[i].fx), flat(os[j].fx));
    if (d <= MAX) out.push({ id: e.id, d: Math.round(d * 10) / 10, a: os[i].label.slice(0, 50), b: os[j].label.slice(0, 50) });
  }
}
out.sort((a, b) => a.d - b.d);
console.log(`${out.length} option pairs within ${MAX} effect point${MAX === 1 ? '' : 's'} of each other, across ${new Set(out.map(x => x.id)).size} cards`);
for (const x of out) console.log(`${x.id.padEnd(22)} ${String(x.d).padStart(4)}  ${x.a}  |  ${x.b}`);
