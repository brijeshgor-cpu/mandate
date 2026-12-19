// MANDATE logo generator: node icons/logo.cjs writes previews; the shipped icons were rendered from it.
const fs = require('fs');
const NAVY = '#0E1A2B', NAVY2 = '#1C3050', GOLD = '#C9AE73', PAPER = '#F4F2EC';
// Serif M centred on 256 (cap height 164, from y 174 to 338).
const M_OUT = 'M150 324h18V188h-18v-14h62l44 104 44-104h62v14h-18v136h18v14h-72v-14h18V208l-50 120h-12l-50-120v116h18v14h-56z';
const V_GOLD = 'M212 174l44 104 44-104h-14l-30 72-30-72z';
function logo({ rounded = true, scale = 1, ticks = true, goldV = false, id = 'x' } = {}) {
  let t = '';
  if (ticks) for (let i = 0; i < 60; i++) {
    const a = -Math.PI / 2 + 2 * Math.PI * i / 60, big = i % 12 === 0, r1 = 180, r2 = big ? 208 : 198;
    t += `<line x1="${(256 + r1 * Math.cos(a)).toFixed(1)}" y1="${(256 + r1 * Math.sin(a)).toFixed(1)}" x2="${(256 + r2 * Math.cos(a)).toFixed(1)}" y2="${(256 + r2 * Math.sin(a)).toFixed(1)}" stroke-width="${big ? 7 : 4}"/>`;
  }
  const ring = ticks ? `<circle cx="256" cy="256" r="162" fill="none" stroke="${GOLD}" stroke-width="3" opacity=".55"/>`
                     : `<circle cx="256" cy="256" r="196" fill="none" stroke="${GOLD}" stroke-width="16"/>`;
  const k = scale, off = 256 * (1 - k);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><radialGradient id="${id}" cx="50%" cy="28%" r="85%"><stop offset="0" stop-color="${NAVY2}"/><stop offset="1" stop-color="${NAVY}"/></radialGradient></defs>
<rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="url(#${id})"/>
<g transform="translate(${off} ${off}) scale(${k})">
<g stroke="${GOLD}" stroke-linecap="round">${t}</g>${ring}
<path d="${M_OUT}" fill="${PAPER}"/>${goldV ? `<path d="${V_GOLD}" fill="${GOLD}"/>` : ''}
</g></svg>`;
}
module.exports = logo;
if (require.main === module) {
  fs.writeFileSync('B1.svg', logo({ id: 'b1' })); fs.writeFileSync('B2.svg', logo({ goldV: true, id: 'b2' }));
  fs.writeFileSync('B2-fav.svg', logo({ goldV: true, ticks: false, id: 'b3' }));
  const row = (f) => [256, 120, 60, 32, 16].map(s => `<div style="text-align:center"><img src="${f}" width="${s}" height="${s}" style="display:block;margin:auto"><small>${s}</small></div>`).join('');
  fs.writeFileSync('sheet2.html', `<body style="margin:0;font:13px system-ui;background:#e9e6df;padding:20px">${['B1.svg', 'B2.svg', 'B2-fav.svg'].map(f => `<h3 style="margin:8px 0">${f}</h3><div style="display:flex;gap:24px;align-items:end">${row(f)}</div>`).join('')}</body>`);
}
