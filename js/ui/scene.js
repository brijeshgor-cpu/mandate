// The Office scene: the seat of government at dusk. Each room's light, blinds and people follow its
// confidence meter; the crowd in the square is the Public. Original artwork, drawn in SVG.
import { METERS, moodWord, tone as mtone } from '../engine/confidence.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const band = v => v >= 62 ? 4 : v >= 50 ? 3 : v >= 38 ? 2 : v >= 28 ? 1 : 0;
const BLIND = [52, 34, 14, 0, 0];

// Animation state while a room is drawn: its mood band, a figure counter (for varied timing) and
// whether motion is allowed. Figures move with SVG animation, in their own coordinates.
let MOOD = 4, SEQ = 0, STILL = false;
const at = (type, values, dur, i) => STILL ? '' : `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${dur}s" begin="-${((i * 1.37) % dur).toFixed(2)}s" repeatCount="indefinite" calcMode="spline" keySplines="${values.split(';').slice(1).map(() => '.45 0 .55 1').join(';')}"/>`;
function motion(i, o) {
  // Returns [outer animation (whole body), head animation, arm animation].
  const calm = MOOD >= 3, tense = MOOD === 1 || MOOD === 2, wild = MOOD === 0;
  let body = '', head = '', arm = '';
  if (wild) body = at('translate', `0 0;0 -${(1.4 + (i % 3) * .5).toFixed(1)};0 0`, .55 + (i % 4) * .12, i);
  if (o.stride) body = at('translate', '0 0;0 -1.8;0 0', .5, i);
  else if (wild) body = at('translate', `0 0;0 -${(2.4 + (i % 3) * .8).toFixed(1)};0 0`, .5 + (i % 4) * .1, i);
  else if (o.walk) body = at('translate', `0 0;${o.walk} 0;${o.walk} 0;0 0;0 0`, 7 + (i % 3) * 1.5, i);
  else body = at('rotate', `0 0 0;${calm ? 3.2 : 2.2} 0 0;0 0 0;-${calm ? 3.2 : 2.2} 0 0;0 0 0`, calm ? 3.6 + (i % 4) * .6 : 2.4 + (i % 3) * .5, i);
  if (!o.seated || i % 2) head = at('rotate', `0 0 -33;${tense ? 12 : 8} 0 -33;0 0 -33;${tense ? -6 : -5} 0 -33;0 0 -33`, tense ? 1.1 + (i % 3) * .25 : 2.6 + (i % 3) * .7, i + 1);
  if (o.arm === 'cup') arm = at('rotate', '0 4.5 -27;0 4.5 -27;-44 4.5 -27;-44 4.5 -27;0 4.5 -27', 3.6 + (i % 3), i);
  else if (o.arm === 'pad') arm = at('rotate', '0 4.5 -27;-12 4.5 -27;0 4.5 -27;-8 4.5 -27;0 4.5 -27', .9 + (i % 3) * .2, i);
  else if (o.arm === 'paper') arm = at('rotate', '0 4.5 -27;-22 4.5 -27;0 4.5 -27', 1.8, i);
  else if (o.arm === 'up') arm = at('rotate', '0 4.5 -28;22 4.5 -28;-10 4.5 -28;0 4.5 -28', .65 + (i % 3) * .15, i);
  else if (o.arm === 'point') arm = at('rotate', '0 4.5 -28;-16 4.5 -28;0 4.5 -28', .9 + (i % 2) * .3, i);
  return [body, head, arm];
}

// A standing silhouette. b = floor line, k = scale.
function fig(x, b, k = 1, o = {}) {
  const f = o.flip ? -1 : 1, i = ++SEQ;
  const [mb, mh, ma] = motion(i, o);
  let g = `<g transform="translate(${x} ${b}) scale(${k * f} ${k})${o.lean ? ` rotate(${o.lean} 0 -10)` : ''}"><g>${mb}`;
  g += o.dress ? '<path d="M-9 0 L-5.6 -26 Q-5 -32 0 -33 Q5 -32 5.6 -26 L9 0Z"/>' : '<path d="M-6.8 0 L-6.4 -26 Q-6 -32 0 -33 Q6 -32 6.4 -26 L6.8 0Z"/>';
  g += `<g>${mh}<circle cx="0" cy="-38.5" r="5.2"/>`;
  if (o.hair === 1) g += '<circle cx="-4.6" cy="-41" r="2.7"/>';
  if (o.hair === 2) g += '<path d="M-5.6 -40 Q-7 -31 -4 -29 L4 -29 Q7 -31 5.6 -40Z"/>';
  if (o.hair === 3) g += '<path d="M-5.6 -42 Q0 -47 5.6 -42 L6.5 -41 L-6.5 -41Z"/>';
  g += '</g><g>' + ma;
  const arm = d => `<path d="${d}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (o.arm === 'up') g += arm('M4.5 -28 L9 -38 L10.5 -47') + '<circle cx="10.6" cy="-48.5" r="2.4"/>';
  if (o.arm === 'point') g += arm('M4.5 -28 L11 -31 L19 -32');
  if (o.arm === 'cup') g += arm('M4.5 -27 L8 -19 L3.5 -16') + '<rect x="1.4" y="-20.5" width="4.6" height="4.4" rx="1"/>';
  if (o.arm === 'paper') g += arm('M4.5 -27 L8 -20 L4 -17') + '<rect x="2" y="-25" width="8" height="10" rx=".6" fill="#F1E6CC" stroke="none" opacity=".85" transform="rotate(-8 6 -20)"/>';
  if (o.arm === 'pad') g += arm('M4.5 -27 L7 -20 L2 -18') + '<rect x="0" y="-24" width="6" height="7.5" rx=".6" fill="#F1E6CC" stroke="none" opacity=".75"/>';
  if (o.arm === 'head') g += arm('M-4.5 -28 L-9.5 -36 L-4.5 -41.5');
  if (o.arm === 'umb') g += arm('M4.5 -27 L4 -40') + '<path d="M4 -40 L4 -58" stroke-width="1.2"/><path d="M-12 -54 Q4 -70 20 -54 Q16 -57 12 -54 Q8 -57 4 -54 Q0 -57 -4 -54 Q-8 -57 -12 -54Z"/>';
  if (o.arm === 'case') g += arm('M4.5 -27 L6 -15') + '<rect x="2" y="-15" width="10" height="7" rx="1"/>';
  return g + '</g></g></g>';
}
const lamp = (x = 60) => `<g class="lamp"><path d="M${x - 24} 36 L${x + 24} 36 L${x + 58} 144 L${x - 58} 144Z" fill="#FFF1C8" opacity=".10"/>
  <line x1="${x}" y1="0" x2="${x}" y2="27" stroke="#2A2016" stroke-width="1"/><path d="M${x - 8} 36 Q${x} 25 ${x + 8} 36Z" fill="#2A2016"/><ellipse cx="${x}" cy="37" rx="6" ry="1.8" fill="#FFF3CF" opacity=".9"/></g>`;
const papers = xs => xs.map(([x, y, r]) => `<rect x="${x}" y="${y}" width="9" height="11" rx=".8" fill="#F1E6CC" opacity=".8" transform="rotate(${r} ${x + 4} ${y + 5})"/>`).join('');
const flash = (x, y, d) => `<g class="flash" style="animation-delay:${d}s" transform="translate(${x} ${y})"><circle r="9" fill="#FFFFFF" opacity=".55"/><path d="M0 -12 L2 -2 L12 0 L2 2 L0 12 L-2 2 L-12 0 L-2 -2Z" fill="#FFFFFF"/></g>`;

const ROOMS = {
  cabinet(b) {
    const seat = xs => xs.map((x, i) => fig(x, 121, .86, { hair: (i + 1) % 4, dress: i === 2, seated: true })).join('');
    const [sat, stand] = [
      [seat([22, 42, 62, 82, 100]), ''],
      [seat([22, 44, 66, 98]), fig(84, 134, 1, { arm: 'paper', flip: true, walk: -18 })],
      [seat([26, 96]), fig(50, 134, 1, { lean: 7, hair: 1 }) + fig(64, 134, 1, { flip: true, lean: -7 })],
      [seat([100]), fig(22, 134, 1, { lean: 8, arm: 'paper' }) + fig(38, 134, 1, { flip: true, lean: -4, hair: 2, dress: true }) + fig(54, 134, 1, { flip: true, lean: -9 })],
      ['', fig(18, 134, 1, { hair: 1 }) + fig(38, 134, 1, { arm: 'point' }) + fig(60, 134, 1.05, { arm: 'up', hair: 3 }) + fig(82, 134, 1, { flip: true, arm: 'point', dress: true, hair: 2 }) + fig(102, 134, 1, { flip: true })],
    ][4 - b];
    return `<rect x="40" y="40" width="40" height="26" rx="1.5" fill="none" stroke="#2A2016" stroke-width="2" opacity=".35"/>${lamp()}${sat}
      <rect x="6" y="104" width="108" height="7" rx="2" class="wood"/><rect x="10" y="111" width="100" height="3" class="wood"/>
      <rect x="13" y="111" width="3" height="21" class="wood"/><rect x="104" y="111" width="3" height="21" class="wood"/>${stand}${b === 0 ? papers([[30, 96, 20], [70, 92, -25], [90, 115, 40]]) : ''}`;
  },
  backbench(b) {
    const ppl = [
      fig(20, 132, 1, { arm: 'cup' }) + fig(46, 132, 1, { arm: 'cup', flip: true, hair: 2, dress: true }) + fig(70, 132, 1, { arm: 'cup', hair: 3, walk: -16 }),
      fig(18, 132, 1, { arm: 'cup' }) + fig(40, 132, 1, { arm: 'cup', flip: true, hair: 1 }) + fig(62, 132, 1, { arm: 'cup', flip: true, dress: true, hair: 2 }),
      fig(24, 132, 1, { lean: 9 }) + fig(38, 132, 1, { flip: true, lean: -6, arm: 'cup', hair: 1 }) + fig(52, 132, 1, { flip: true, lean: -11, dress: true, hair: 2 }),
      fig(14, 132, 1, { lean: 10, hair: 3 }) + fig(28, 132, 1, { lean: 4, arm: 'paper' }) + fig(44, 132, 1, { flip: true, lean: -5, dress: true, hair: 2 }) + fig(58, 132, 1, { flip: true, lean: -11 }),
      fig(14, 132, 1, { arm: 'up' }) + fig(34, 132, 1.04, { arm: 'paper', hair: 1 }) + fig(54, 132, 1, { arm: 'up', flip: true, dress: true, hair: 2 }) + fig(74, 132, 1, { arm: 'point', flip: true }),
    ][4 - b];
    return `<rect x="8" y="58" width="56" height="2.5" class="wood"/>${[14, 24, 34, 44, 54].map(x => `<rect x="${x}" y="52" width="5" height="6" rx="1" fill="#2A2016" opacity=".5"/>`).join('')}
      ${lamp(60)}<rect x="84" y="99" width="36" height="7" class="wood"/><rect x="86" y="106" width="32" height="26" class="wood" opacity=".85"/>
      <rect x="93" y="76" width="13" height="23" rx="3" fill="#2A2016"/><rect x="97" y="72" width="5" height="4" fill="#2A2016"/>${ppl}`;
  },
  media(b) {
    const ppl = [
      fig(26, 132, 1, { arm: 'pad' }) + fig(52, 132, 1, { arm: 'pad', flip: true, hair: 2, dress: true, walk: 12 }),
      fig(20, 132, 1, { arm: 'pad' }) + fig(42, 132, 1, { hair: 1 }) + fig(62, 132, 1, { arm: 'pad', flip: true, dress: true, hair: 2 }),
      fig(18, 132, 1, { arm: 'pad', lean: 5 }) + fig(38, 132, 1, { arm: 'point' }) + fig(58, 132, 1, { arm: 'pad', flip: true, hair: 2, dress: true }),
      fig(14, 132, 1, { arm: 'pad' }) + fig(32, 132, 1, { arm: 'point', hair: 3 }) + fig(50, 132, 1, { arm: 'pad', dress: true, hair: 2 }) + fig(68, 132, 1, { arm: 'up', flip: true }) + flash(30, 60, 0),
      fig(10, 132, 1, { arm: 'up' }) + fig(26, 132, 1, { arm: 'pad', hair: 1 }) + fig(42, 132, 1, { arm: 'point', hair: 3 }) + fig(58, 132, 1, { arm: 'up', dress: true, hair: 2 }) + fig(74, 132, 1, { arm: 'pad', flip: true }) + flash(24, 56, 0) + flash(62, 48, .7) + flash(96, 60, 1.3),
    ][4 - b];
    return `${lamp(48)}<g fill="#2A2016"><rect x="86" y="76" width="22" height="13" rx="2"/><rect x="80" y="79" width="7" height="7" rx="1.5"/><rect x="92" y="72" width="8" height="4" rx="1"/>
      <path d="M97 89 L88 132 M97 89 L97 132 M97 89 L106 132" stroke="#2A2016" stroke-width="1.6" fill="none"/></g>${ppl}
      <rect x="0" y="114" width="120" height="3" class="wood"/>${[8, 40, 72, 104].map(x => `<rect x="${x}" y="114" width="3" height="18" class="wood"/>`).join('')}`;
  },
  study(b, danger) {
    return `<g opacity=".8"><rect x="6" y="40" width="30" height="92" class="wood"/>${[52, 74, 96].map(y => `<rect x="6" y="${y}" width="30" height="2" fill="#140F0A"/>`).join('')}
      ${[0, 1, 2].map(r => [9, 13, 17, 22, 26, 30].map((x, i) => `<rect x="${x}" y="${43 + r * 22 + (i % 3)}" width="3" height="${8 - (i % 3)}" fill="#3A2A1B"/>`).join('')).join('')}</g>
      ${lamp(64)}${fig(64, 132, 1.06, { arm: danger ? 'head' : undefined, hair: 3, walk: danger ? -22 : -8 })}
      <rect x="78" y="104" width="38" height="6" class="wood"/><rect x="80" y="110" width="4" height="22" class="wood"/><rect x="110" y="110" width="4" height="22" class="wood"/>
      <path d="M90 104 L92 92 L100 92 L102 104Z" fill="#2E5C3E"/><rect x="95" y="92" width="2" height="12" fill="#2A2016"/><ellipse cx="96" cy="91" rx="7" ry="3" fill="#3F7A52"/>`;
  },
};

const GLAZE = `<svg class="glaze" viewBox="0 0 120 144" preserveAspectRatio="none" aria-hidden="true"><g stroke="#EFE7D6" stroke-width="2.2" fill="none" opacity=".9">
  <line x1="60" y1="0" x2="60" y2="144"/><line x1="0" y1="40" x2="120" y2="40"/><line x1="0" y1="92" x2="120" y2="92"/><path d="M30 40 Q60 10 90 40"/></g></svg>`;

function win(k, label, room, v, d, extra = '') {
  const b = band(v);
  return `<button class="win b${b}" data-a="meter" data-v="${k}" aria-label="${esc(label)}: ${Math.round(v)} percent, ${esc(moodWord(v))}${d ? `, ${d > 0 ? 'up' : 'down'} ${Math.abs(d)} since last month` : ''}">
    <span class="frame"><span class="glass"><svg class="room" viewBox="8 26 104 110" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g class="sil">${(MOOD = b, ROOMS[room](b, extra))}</g></svg>
      <span class="blind" style="height:${BLIND[b]}%"></span>${GLAZE}</span></span>
    <span class="sill"><b>${esc(label)}</b><span class="${mtone(v)}">${Math.round(v)}%${d ? ` <i class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</i>` : ''}</span><small>${esc(moodWord(v))}</small></span></button>`;
}

function crowd(b, colour) {
  const n = 10, out = [];
  for (let i = 0; i < n; i++) {
    const x = 34 + i * (292 / (n - 1)) + ((i * 37) % 9) - 4, k = 1.12 + ((i * 53) % 7) / 28, base = 150 - ((i * 29) % 3) * 3;
    const placard = (b <= 2 && i % [0, 0, 5][b] === 2) || (b === 1 && i % 2 === 0) || (b === 0 && i % 3 !== 1);
    const flag = (b === 4 && i % 3 === 1) || (b === 3 && i % 5 === 2);
    const fist = b === 0 && i % 3 === 1, cheer = b === 4 && i % 4 === 3;
    let g = fig(x, base, k, { hair: i % 4, dress: i % 3 === 2, arm: fist || cheer ? 'up' : undefined, flip: i % 2 === 1, walk: b > 0 && i % 3 === 0 ? (i % 2 ? -7 : 7) : 0 });
    if (placard) g += `<g class="bob" style="animation-delay:${(i % 4) * .35}s"><line x1="${x + 6 * k}" y1="${base - 26 * k}" x2="${x + 6 * k}" y2="${base - 60 * k}" stroke="#1E1710" stroke-width="1.6"/>
      <rect x="${x - 6 * k}" y="${base - 72 * k}" width="${24 * k}" height="${14 * k}" rx="1" fill="${b === 0 ? '#F3D9CF' : '#F1E6CC'}"/><path d="M${x - 3 * k} ${base - 67 * k} h${17 * k} M${x - 3 * k} ${base - 63 * k} h${12 * k}" stroke="${b === 0 ? '#A3362C' : '#6B5B45'}" stroke-width="1.3"/></g>`;
    if (flag) g += `<line x1="${x - 6 * k}" y1="${base - 24 * k}" x2="${x - 6 * k}" y2="${base - 62 * k}" stroke="#1E1710" stroke-width="1.3"/><path class="wave" d="M${x - 6 * k} ${base - 62 * k} q${7 * k} -3 ${14 * k} 0 v${9 * k} q${-7 * k} -3 ${-14 * k} 0Z" fill="${colour}"/>`;
    out.push(g);
  }
  return out.join('');
}

// Weather for one in-game month, seeded so it stays put while you play the month. Season from the month (0 = Jan).
const SEASON = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0];
export const SEASON_NAME = ['winter', 'spring', 'summer', 'autumn'];
const WX = [ // winter, spring, summer, autumn
  [['clear', 12], ['cloudy', 18], ['rain', 4], ['snow', 46], ['sleet', 14], ['fog', 6]],
  [['clear', 38], ['cloudy', 24], ['rain', 34], ['fog', 4]],
  [['clear', 76], ['cloudy', 14], ['rain', 10]],
  [['clear', 22], ['cloudy', 26], ['rain', 36], ['fog', 16]],
];
export function weatherFor(key, month) {
  let h = 2166136261; for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const list = WX[SEASON[month % 12]], tot = list.reduce((a, x) => a + x[1], 0);
  let r = rnd() * tot, kind = list[0][0]; for (const [k, w] of list) { if ((r -= w) < 0) { kind = k; break; } }
  const wind = kind !== 'fog' && rnd() < [0.35, 0.3, 0.15, 0.55][SEASON[month % 12]];
  return { kind, wind, season: SEASON_NAME[SEASON[month % 12]] };
}
// Time of day from the device's clock.
export function timeOfDay(d = new Date()) { const h = d.getHours() + d.getMinutes() / 60; return h >= 5.5 && h < 7.5 ? 'dawn' : h >= 7.5 && h < 17.5 ? 'day' : h >= 17.5 && h < 20.5 ? 'dusk' : 'night'; }

// Someone crossing in front of the building: a staffer with a briefcase, or an umbrella in bad weather.
function passer(dir, dur, delay, kit, n) {
  const from = dir > 0 ? -30 : 390, to = dir > 0 ? 390 : -30;
  const mv = STILL ? '' : `<animateTransform attributeName="transform" type="translate" values="${from} 0;${to} 0" dur="${dur}s" begin="-${delay}s" repeatCount="indefinite"/>`;
  return `<g transform="translate(${STILL ? 60 + n * 200 : from} 0)">${mv}${fig(0, 55, .62, { flip: dir < 0, stride: true, arm: kit, hair: n % 4, dress: n % 2 === 1 })}</g>`;
}
function birds() {
  if (STILL) return '';
  return [[0, 40, 22, 0], [1, 52, 26, 9], [2, 34, 30, 15]].map(([i, y, dur, dl]) => `<g class="bird"><animateTransform attributeName="transform" type="translate" values="-30 ${y};390 ${y - 14}" dur="${dur}s" begin="-${dl}s" repeatCount="indefinite"/>
    ${[0, 1, 2].slice(0, 3 - (i % 2)).map(j => `<path transform="translate(${j * 11} ${j % 2 ? 4 : 0})" d="M0 0 q3 -3 6 0 q3 -3 6 0" fill="none" stroke="#2A2A3A" stroke-width="1.2"><animate attributeName="d" values="M0 0 q3 -3 6 0 q3 -3 6 0;M0 0 q3 2 6 0 q3 2 6 0;M0 0 q3 -3 6 0 q3 -3 6 0" dur="${.5 + j * .07}s" repeatCount="indefinite"/></path>`).join('')}</g>`).join('');
}

export function officeScene(o) {
  const { m, deltas, danger, dangerText, tenure, capital, colour, pm, banner } = o;
  STILL = !!o.still; SEQ = 0;
  const v = k => m[k], d = k => deltas[k] || 0;
  const avg = (m.cabinet + m.backbench + m.media + m.public) / 4, pb = band(m.public);
  const lbl = Object.fromEntries(METERS.map(x => [x.k, x.label]));
  const stars = [[22, 14], [58, 30], [96, 10], [130, 40], [232, 18], [268, 36], [300, 12], [338, 30], [158, 8], [204, 44]];
  const ang = (o.turn % 12) * 30;
  const season = o.wx?.season || 'autumn', wx = danger ? 'storm' : o.wx?.kind || 'clear', windy = danger || !!o.wx?.wind, tod = o.tod || 'dusk';
  const wet = ['rain', 'sleet', 'snow', 'storm'].includes(wx);
  const CL = '<path d="M-10 44 Q20 26 52 38 Q70 22 100 34 Q128 30 132 48 Q90 58 40 54 Q0 58 -10 44Z"/><path d="M200 30 Q232 12 262 26 Q290 16 318 30 Q352 30 370 44 Q320 56 272 48 Q226 54 200 30Z"/><path class="c2" d="M110 22 Q140 6 168 18 Q190 8 214 22 Q232 24 236 36 Q200 44 160 38 Q120 42 110 22Z"/><path class="c2" d="M-40 70 Q-10 56 20 64 Q44 54 70 66 Q86 70 84 80 Q40 86 0 80 Q-36 84 -40 70Z"/>';
  return `<section class="scene${danger ? ' storm' : ''} p${pb} tod-${tod} wx-${wx} season-${season}${windy ? ' windy' : ''}" style="--party:${esc(colour)}" aria-label="The Chancellery">
  <div class="sc-top">
    <svg viewBox="0 18 360 142" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="scSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky1)"/><stop offset=".62" stop-color="var(--sky2)"/><stop offset="1" stop-color="var(--sky3)"/></linearGradient></defs>
      <rect width="360" height="160" fill="url(#scSky)"/>
      ${stars.map(([x, y], i) => `<circle class="star" style="animation-delay:${i * .4}s" cx="${x}" cy="${y}" r="${i % 3 ? .9 : 1.4}" fill="#FFF6DE"/>`).join('')}
      <g fill="var(--skyline)"><path d="M0 120 L0 98 L14 98 L14 90 L22 90 L22 98 L40 98 L40 104 L60 104 L60 92 Q70 78 80 92 L80 104 L100 104 L100 120Z"/><path d="M260 120 L260 100 L276 100 L276 86 L280 80 L284 86 L284 100 L300 100 L300 94 L318 94 L318 102 L340 102 L340 96 L360 96 L360 120Z"/></g>
      <g class="sun"><circle cx="292" cy="46" r="22" fill="#FFE9A8" opacity=".25"/><circle cx="292" cy="46" r="11" fill="#FFF1C2"/></g>
      <g class="moon"><circle cx="292" cy="42" r="16" fill="#F6EFD8" opacity=".08"/><path d="M296 32 A10 10 0 1 0 299 51 A8 8 0 1 1 296 32Z" fill="#F3EBD2"/></g>
      <g class="clouds"><g class="drift">${CL}<g transform="translate(360 0)">${CL}</g></g></g>
      ${tod !== 'night' && !wet && wx !== 'fog' ? `<g class="birds">${birds()}</g>` : ''}
      <line x1="180" y1="24" x2="180" y2="64" stroke="#3B3224" stroke-width="1.6"/><circle cx="180" cy="23" r="1.8" fill="#C9AE73"/>
      <path class="wave" d="M181 26 q9 -4 18 0 t18 0 v15 q-9 -4 -18 0 t-18 0Z" fill="var(--party)"/>
      <rect x="18" y="118" width="324" height="42" class="stone"/>
      <rect x="8" y="111" width="344" height="8" class="stone-dk"/>
      <path d="M22 111 L180 62 L338 111Z" class="stone"/><path d="M46 107 L180 70 L314 107Z" class="stone-in"/>
      <path d="M14 111 q0 -12 8 -14 q8 2 8 14Z M330 111 q0 -12 8 -14 q8 2 8 14Z" class="stone-dk"/>
      <path class="snowcap" d="M20 112 L180 61 L340 112 M8 111.5 L352 111.5" fill="none" stroke="#F6F8FA" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="180" cy="94" r="11.5" fill="#F4EBD8" stroke="#8C7B5E" stroke-width="1.6"/>
      <line x1="180" y1="94" x2="180" y2="86.5" stroke="#2A2016" stroke-width="1.4" stroke-linecap="round" transform="rotate(${ang} 180 94)"/>
      <line x1="180" y1="94" x2="185" y2="94" stroke="#2A2016" stroke-width="1.6" stroke-linecap="round" transform="rotate(${(o.turn * 7) % 360} 180 94)"/>
      <text x="180" y="146" text-anchor="middle" class="frieze">THE CHANCELLERY · ${esc(capital.toUpperCase())}</text>
    </svg>
    <button class="sc-time" data-a="survopen">${esc(tenure)}</button>
  </div>
  ${danger ? `<button class="sc-alert" data-a="survopen"><span aria-hidden="true">!</span>${esc(dangerText)}</button>` : ''}
  <div class="sc-floors">
    ${win('cabinet', lbl.cabinet, 'cabinet', v('cabinet'), d('cabinet'))}
    ${win('backbench', lbl.backbench, 'backbench', v('backbench'), d('backbench'))}
    <div class="sc-course"></div>
    ${win('media', lbl.media, 'media', v('media'), d('media'))}
    <button class="win study b${band(avg)}" data-a="survopen" aria-label="Your study: how secure you are">
      <span class="frame"><span class="glass"><svg class="room" viewBox="8 26 104 110" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g class="sil">${(MOOD = danger ? 1 : band(avg), ROOMS.study(band(avg), danger))}</g></svg>${GLAZE}</span></span>
      <span class="sill"><b>${esc(pm)}</b><small>Your study</small></span></button>
  </div>
  <button class="sc-square" data-a="meter" data-v="public" aria-label="${esc(lbl.public)}: ${Math.round(v('public'))} percent, ${esc(moodWord(v('public')))}">
    <svg viewBox="0 0 360 152" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="360" height="58" class="stone"/><rect y="50" width="360" height="5" class="stone-dk"/>
      <g><rect x="146" y="0" width="68" height="50" class="stone-dk"/><path d="M156 50 L156 18 Q180 -2 204 18 L204 50Z" fill="var(--door)"/><path d="M160 50 L160 20 Q180 3 200 20 L200 50Z" fill="#E9C77E" opacity=".55"/>
        <line x1="180" y1="10" x2="180" y2="50" stroke="var(--door)" stroke-width="2"/><rect x="138" y="4" width="8" height="46" class="stone"/><rect x="214" y="4" width="8" height="46" class="stone"/></g>
      <g class="noticebd"><rect x="240" y="8" width="96" height="40" rx="2" fill="#5B4632"/><rect x="243" y="11" width="90" height="34" fill="#8A6E4E"/>
        <rect x="247" y="14" width="24" height="28" fill="#EFE6D2" transform="rotate(-3 259 28)"/><rect x="276" y="15" width="26" height="20" fill="#F4ECDA"/><rect x="306" y="14" width="23" height="27" fill="var(--party)" opacity=".85" transform="rotate(2 317 27)"/>
        <g fill="#B9AC93"><rect x="251" y="19" width="16" height="2"/><rect x="251" y="24" width="12" height="2"/><rect x="280" y="20" width="18" height="2"/><rect x="280" y="25" width="13" height="2"/></g>
        <g fill="#C33"><circle cx="259" cy="15" r="1.4"/><circle cx="289" cy="16" r="1.4"/><circle cx="317" cy="15" r="1.4"/></g></g>
      <rect y="55" width="360" height="97" fill="var(--cobble)"/><g stroke="var(--cobble-ln)" stroke-width=".8">${Array.from({ length: 9 }, (_, i) => `<line x1="0" y1="${62 + i * 10}" x2="360" y2="${62 + i * 10}"/>`).join('')}</g>
      <g stroke="#1E1710" stroke-width="1.4">${Array.from({ length: 45 }, (_, i) => `<line x1="${4 + i * 8}" y1="58" x2="${4 + i * 8}" y2="82"/>`).join('')}<line x1="0" y1="63" x2="360" y2="63"/><line x1="0" y1="80" x2="360" y2="80"/></g>
      ${[16, 344].map(x => `<g><rect x="${x - 1.5}" y="40" width="3" height="110" fill="#1E1710"/><path d="M${x - 7} 40 L${x + 7} 40 L${x + 4} 30 L${x - 4} 30Z" fill="#1E1710"/><circle class="bulb" cx="${x}" cy="36" r="4" fill="#FFE2A0"/><circle class="glow" cx="${x}" cy="36" r="14" fill="#FFE2A0" opacity=".18"/></g>`).join('')}
      <g class="sil">${(MOOD = 3, passer(1, 24, 3, wet ? 'umb' : 'case', 1) + passer(-1, 31, 17, wet ? 'umb' : undefined, 2))}</g>
      <g class="sil">${(MOOD = pb, crowd(pb, colour))}</g>
    </svg>
    <span class="sq-plaque"><b>${esc(lbl.public)}</b><span class="sq-v ${mtone(v('public'))}">${Math.round(v('public'))}%${d('public') ? ` <i class="${d('public') > 0 ? 'up' : 'down'}">${d('public') > 0 ? '▲' : '▼'}${Math.abs(d('public'))}</i>` : ''}</span><small>${esc(moodWord(v('public')))}</small></span>
  </button>
  <div class="wx" aria-hidden="true"><i class="l1"></i><i class="l2"></i><i class="l3"></i></div>
  ${banner ? `<button class="sc-banner${banner.pending ? ' pending' : ''}" data-a="tobrief"><span class="seal" aria-hidden="true">${esc((o.party || 'M').trim()[0] || 'M')}</span><span class="bt"><small>${esc(banner.kicker)}</small><b>${esc(banner.title)}</b></span><span class="chev" aria-hidden="true">›</span></button>` : ''}
</section>`;
}

// ---------- 3.4: inside a room, full size (tap a window) ----------
// The same people as in the window, drawn large in their own room: wall, panelling, a side window showing
// the real sky, and decor of the room's own. The Public is the square, seen from the pavement.
const SKY = { night: ['#0A1024', '#1E2747'], dawn: ['#4A4F7E', '#E7A98C'], day: ['#6FA8DD', '#CFE4F5'], dusk: ['#262B52', '#D4936A'] };
const WALL = { cabinet: '#22362C', backbench: '#3E2226', media: '#1F2A40', study: '#2E2A3E' };
const DECOR = {
  study: `<rect x="40" y="48" width="22" height="16" rx="1" fill="#3A2A1B"/><rect x="42" y="50" width="18" height="12" fill="#C9B88E" opacity=".75"/>
    <path d="M44 58 Q47 52 51 55 Q54 51 58 54 L58 60 L44 60Z" fill="#7E9A6A" opacity=".8"/><path d="M45 53 Q50 56 57 52" fill="none" stroke="#5E7FA0" stroke-width=".7"/>`,
  cabinet: `<rect x="44" y="46" width="32" height="24" rx="1" fill="#3A2A1B"/><rect x="47" y="49" width="26" height="18" fill="#6E5A3A" opacity=".55"/>
    <path d="M47 67 L54 57 L59 62 L64 54 L73 67Z" fill="#3B4A36" opacity=".8"/>
    <g fill="#C9AE73" opacity=".7"><circle cx="98" cy="58" r="7" fill="none" stroke="#C9AE73" stroke-width="1.2"/><line x1="98" y1="58" x2="98" y2="53.5" stroke="#C9AE73" stroke-width="1"/><line x1="98" y1="58" x2="101" y2="59" stroke="#C9AE73" stroke-width="1"/></g>`,
  backbench: `<g opacity=".85"><rect x="64" y="48" width="36" height="24" rx="1" fill="#4E3A26"/>
    ${[[67, 50, -4], [77, 51, 3], [88, 50, -2], [71, 61, 5], [84, 61, -6]].map(([x, y, r]) => `<rect x="${x}" y="${y}" width="8" height="10" fill="#E9DFC6" opacity=".85" transform="rotate(${r} ${x + 4} ${y + 5})"/>`).join('')}</g>`,
  media: `<rect x="30" y="50" width="48" height="22" rx="1.5" fill="#141B2C"/><g fill="#E7D9B8" opacity=".9" font-family="Georgia, serif" font-size="5.6" letter-spacing=".7" text-anchor="middle"><text x="54" y="59">THE</text><text x="54" y="67">BRIEFING ROOM</text></g>
    <rect x="32" y="52" width="44" height="1" fill="#C9AE73" opacity=".7"/><rect x="32" y="69" width="44" height="1" fill="#C9AE73" opacity=".7"/>`,
};
function sideWindow(tod, x0 = 0) {
  if (x0) return `<g transform="translate(${x0} 0)">${sideWindow(tod).replace(/<path d="M-2 34[^>]*>|<path d="M-2 34 L10 34 Q8 70 13 102"[^>]*>/g, '')}</g>`;
  const [a, c] = SKY[tod] || SKY.dusk;
  const stars = tod === 'night' ? [[6, 46], [14, 52], [10, 64], [18, 70], [5, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".6" fill="#FFF6DE"/>`).join('') : '';
  return `<defs><linearGradient id="rmSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
    <rect x="0" y="40" width="24" height="56" fill="url(#rmSky)"/>${stars}
    <g stroke="#D8CDB6" stroke-width="1.4" fill="none"><rect x="0" y="40" width="24" height="56"/><line x1="12" y1="40" x2="12" y2="96"/><line x1="0" y1="68" x2="24" y2="68"/></g>
    <rect x="-2" y="94" width="28" height="3" fill="#BFB298"/>
    <path d="M-2 34 L10 34 Q8 70 13 102 L-2 102Z" fill="#4A2E22" opacity=".95"/><path d="M-2 34 L10 34 Q8 70 13 102" fill="none" stroke="#2A1A12" stroke-width=".6"/>
    <rect x="-4" y="32" width="34" height="3" rx="1.2" fill="#8C6E3E"/>`;
}
export function roomStage(k, v, o = {}) {
  STILL = !!o.still; SEQ = 0;
  const b = band(v);
  if (k === 'public') {
    MOOD = b; const [a, c] = SKY[o.tod] || SKY.dusk;
    return `<div class="stage scene st-public b${b} tod-${o.tod || 'dusk'} wx-${o.wx?.kind || 'clear'} season-${o.wx?.season || 'autumn'}${o.wx?.wind ? ' windy' : ''}">
      <svg viewBox="70 0 220 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs><linearGradient id="stSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
        <rect x="0" y="0" width="360" height="220" fill="url(#stSky)"/>
        <path d="M50 120 L50 66 L180 40 L310 66 L310 120Z" fill="#D8CDB6"/><rect x="50" y="64" width="260" height="5" fill="#BFB298"/>
        <g>${[76, 100, 124, 166, 190, 232, 256, 280].map(x => `<path d="M${x} 104 L${x} 84 Q${x + 5} 77 ${x + 10} 84 L${x + 10} 104Z" fill="${o.tod === 'night' || o.tod === 'dusk' ? '#E9C77E' : '#7C8A99'}" stroke="#BFB298" stroke-width="1.5"/>`).join('')}</g>
        <path d="M168 118 L168 96 Q180 82 192 96 L192 118Z" fill="#3A2A1E"/>
        <rect x="0" y="118" width="360" height="102" fill="#6E6556"/>
        <g stroke="#5E5648" stroke-width=".8">${Array.from({ length: 10 }, (_, i) => `<line x1="0" y1="${126 + i * 10}" x2="360" y2="${126 + i * 10}"/>`).join('')}</g>
        <g stroke="#1E1710" stroke-width="1.6">${Array.from({ length: 34 }, (_, i) => `<line x1="${66 + i * 7}" y1="112" x2="${66 + i * 7}" y2="142"/>`).join('')}<line x1="60" y1="118" x2="300" y2="118"/><line x1="60" y1="138" x2="300" y2="138"/></g>
        ${[84, 278].map(x => `<g><rect x="${x - 1.5}" y="66" width="3" height="150" fill="#1E1710"/><path d="M${x - 7} 66 L${x + 7} 66 L${x + 4} 56 L${x - 4} 56Z" fill="#1E1710"/><circle cx="${x}" cy="62" r="4" fill="#FFE2A0"/><circle cx="${x}" cy="62" r="14" fill="#FFE2A0" opacity=".18"/></g>`).join('')}
        <g class="sil" transform="translate(0 64)">${crowd(b, o.colour || '#2F5DA8')}</g>
      </svg><div class="wx" aria-hidden="true"><i class="l1"></i><i class="l2"></i><i class="l3"></i></div></div>`;
  }
  MOOD = b;
  return `<div class="stage st-room win b${b}">
    <svg viewBox="0 14 120 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect x="-60" y="0" width="240" height="160" fill="${WALL[k]}" opacity=".62"/>
      <g opacity=".07" fill="#000">${Array.from({ length: 30 }, (_, i) => `<rect x="${-60 + i * 8}" y="0" width="4" height="100"/>`).join('')}</g>
      <rect x="-60" y="14" width="240" height="3" fill="#000" opacity=".25"/>
      ${sideWindow(o.tod, k === 'study' ? 86 : 0)}${DECOR[k]}
      <rect x="-60" y="100" width="240" height="2" fill="#C9AE73" opacity=".35"/>
      <g fill="#000" opacity=".22"><rect x="-60" y="102" width="240" height="30"/></g>
      <g fill="none" stroke="#000" stroke-opacity=".25" stroke-width=".8">${Array.from({ length: 10 }, (_, i) => `<rect x="${-58 + i * 24}" y="106" width="20" height="22" rx="1"/>`).join('')}</g>
      <rect x="-60" y="132" width="240" height="30" fill="#2A1C12"/><g stroke="#1A110B" stroke-width=".6">${Array.from({ length: 16 }, (_, i) => `<line x1="${-60 + i * 16}" y1="132" x2="${-50 + i * 16}" y2="162"/>`).join('')}</g>
      <g class="sil">${ROOMS[k](b, o.danger)}</g>
    </svg></div>`;
}
