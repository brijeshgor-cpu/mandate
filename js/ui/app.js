// MANDATE user interface. Reads the game state and calls the engine API; never
// changes the simulation directly. Plain template strings, re-rendered per view.
import * as G from '../engine/game.js';
import { IND_KEYS, IND_LABEL, SVC_KEYS, SVC_LABEL, fmtBn, round1, dateOf, MONTHS } from '../engine/core.js';
import { IDEOLOGIES, PARTY_COLOURS, DIFFICULTY, DEFAULT_DIFFICULTY, MANIFESTO, ROLES, GROUPS, FACTIONS, REGIONS } from '../data/world.js';
import { BUDGET_LABEL, LIMITS } from '../engine/economy.js';
import { groupApprovals, factionAvg } from '../engine/politics.js';
import { LIBRARY_STATS } from '../data/scenarios/index.js';
import { spark, lineChart, hemicycle, ring } from './charts.js';
import * as store from './store.js';
import { statusQuip, comicSummary, shareText } from '../engine/wit.js';
import { personaOf } from '../data/personas.js';
import { officeScene, roomStage, weatherFor, timeOfDay } from './scene.js';
import { randomIdentity, bust, LOOKS, CVS, partyFor } from './identity.js';
import { fill } from '../engine/events.js';
import { METERS, meters, moodWord, meterRead, extremes, ENDING_METER, tone as mtone } from '../engine/confidence.js';

const VERSION = '3.12.4';
const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const initials = n => esc(String(n).split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase());
const tone = v => (v >= 60 ? 'good' : v >= 40 ? 'warn' : 'bad');
const pct1 = v => `${round1(v)}%`;
const signed = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(Math.round(v * 10 ** d) / 10 ** d);

const I = {
  office: '<path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6"/>',
  cabinet: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.4 3-5.4 6-5.4s5.4 2 6 5.4"/><circle cx="17.5" cy="9" r="2.4"/><path d="M16 14.6c2.6.1 4.4 1.9 5 4.6"/>',
  treasury: '<path d="M4 10h16M6 10v8M10 10v8M14 10v8M18 10v8M3 21h18M12 3l9 5H3z"/>',
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12.5h7M7 16h4"/>',
  career: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  legacy: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  diag: '<path d="M4 18l5-6 4 3 7-9"/><circle cx="20" cy="6" r="1"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  up: '<path d="M7 14l5-5 5 5"/>', down: '<path d="M7 10l5 5 5-5"/>',
};
// Library sizes on the title screen, rounded down to a tidy figure (503 -> 500).
const roundDown = n => (n >= 100 ? Math.floor(n / 10) * 10 : n);
const icon = (k, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

// ---------- app state ----------
let S = null;
let screen = 'title';
let view = 'office';
const ui = { setup: null, budget: null, elec: null, sheet: null, diag: false };
try { ui.diag = new URLSearchParams(location.search).has('diag') || store.pref.get('diag') === '1'; } catch {}

// Keep the desk pop-up scrolled to the top after each step.
// The desk slides back down before it closes; other sheets close at once.
function closeSheet() {
  const done = () => { ui.sheet = null; if (screen === 'title') renderTitle(); else render(); };
  const bg = document.querySelector('.sheet-bg'), desk = document.querySelector('.sheet-desk');
  if (!desk || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  if (bg.classList.contains('out')) return; bg.classList.add('out'); setTimeout(done, 280);
}
function deskTop() { const sh = document.querySelector('.sheet-desk'); if (sh) sh.scrollTop = 0; }
function persist() { if (S) store.save(S, G.dateLabel(S)); }
function toasts(list) { list.forEach((m, i) => setTimeout(() => toast(m), i * 2900)); }
function toast(msg) { document.querySelector('.toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2700); }
function setTheme(t) { if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; store.pref.set('theme', t); }
const themeNow = () => store.pref.get('theme') || 'auto';

// Keep the current career open across a page reload inside the Claude viewer.
try { window.claude?.hot?.snapshot?.(() => ({ id: S?.id || null, view })); } catch {}

// ---------- rendering ----------
function render() {
  document.body.style.setProperty('--party', S?.party.colour || '#2F5DA8');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#0E1A2B');
  if (screen !== 'game' || S?.phase === 'result') document.body.classList.remove('house');
  if (screen === 'title') return renderTitle();
  if (screen === 'setup') return renderSetup();
  if (screen === 'records') return renderRecords();
  if (!S) { screen = 'title'; return renderTitle(); }
  if (S.phase === 'ended') { ui.sheet = null; document.body.classList.remove('house'); return renderEnd(); }
  if (S.phase === 'manifesto') { G.startTerm(S, []); persist(); }
  if (S.phase === 'result') return renderElection();
  renderGame();
}

// ---------- title ----------
function renderTitle() {
  const saves = store.listSaves();
  const last = saves.find(x => !x.ended);
  const done = !!store.recordStats(DEFAULT_DIFFICULTY);

  const arrow = '<svg class="ti-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  app.innerHTML = `<div class="title screen">
    ${chamberArt()}
    <div class="hero fadein">
      <div class="t-brand"><img class="emblem" src="icons/icon.svg" alt="" width="56" height="56"></div>
      <div class="wordmark">MAND<b>A</b>TE</div>
      <p class="tagline">A political survival comedy.<span>Running a country is easy. Keeping your job is harder.</span></p>
      <div class="t-menu">
        ${last ? `<button class="t-main" data-a="continue" data-id="${esc(last.id)}"><span class="t-k">Continue</span><b>${esc(last.pm)}</b><span class="t-s">${esc(last.label || '')}${last.term ? ' · Term ' + last.term : ''}</span>${arrow}</button>` : `<button class="t-main" data-a="new" data-mode="campaign"><span class="t-k">Start</span><b>New career</b><span class="t-s">Win an election, then try to keep the job</span>${arrow}</button>`}
        <div class="t-pair">
          ${last ? `<button class="t-tile" data-a="new" data-mode="campaign"><b>New career</b><span>Start fresh</span></button>` : ''}
          <button class="t-tile" data-a="new" data-mode="daily"><b>Daily Mandate</b><span>Today's challenge</span></button>
          ${last ? '' : `<a class="t-tile" href="help.html"><b>How to play</b><span>A two-minute guide</span></a>`}
        </div>
      </div>
      <nav class="t-links">
        ${saves.length ? `<button data-a="loads">Saved careers <i>${saves.length}</i></button>` : ''}
        ${done ? '<button data-a="records">Records</button>' : ''}
        ${last ? '<a href="help.html">How to play</a>' : ''}
        <button data-a="theme">Theme: ${esc(themeNow())}</button>
      </nav>
    </div>
    <div class="foot"><span>${roundDown(LIBRARY_STATS.playable)} scenarios · ${roundDown(LIBRARY_STATS.storylines)} storylines<i class="t-fict"> · all characters fictional</i></span><button data-a="ver">v${VERSION}${ui.diag ? ' · diagnostics on' : ''}</button></div>
  </div>`;
}
function chamberArt() {
  const pts = []; const rows = 9;
  for (let r = 0; r < rows; r++) { const rad = 120 + r * 26, n = Math.round(14 + r * 3.4); for (let j = 0; j < n; j++) { const a = Math.PI * (j / (n - 1)); pts.push([400 + rad * Math.cos(a), 420 - rad * Math.sin(a), r, j / n]); } }
  return `<svg class="chamber-art" viewBox="0 0 800 440" aria-hidden="true">${pts.map(([x, y, r, f]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" fill="${f < 0.55 ? '#C9AE73' : '#2B4161'}" opacity="${(0.35 + r * 0.07).toFixed(2)}"/>`).join('')}<rect x="372" y="380" width="56" height="40" rx="4" fill="#C9AE73" opacity=".5"/></svg>`;
}

// ---------- new career setup ----------
function startSetup(mode) {
  const daily = mode === 'daily';
  ui.setup = { step: 0, mode, ...randomIdentity(daily ? { ideology: 'centrist' } : {}), difficulty: DEFAULT_DIFFICULTY,
    crisis: mode === 'crisis' ? G.CRISES[Math.floor(Math.random() * G.CRISES.length)].id : G.CRISES[0].id, seed: daily ? G.dailySeed(G.dailyKey()) : rand32(), picks: [] };
  autoPicks();
  screen = 'setup'; render();
}
// Preview the country and keep the party name clear of the opposition's.
function autoPicks() {
  const u = ui.setup;
  for (let i = 0; i < 8; i++) { u.preview = previewState(); if (u.preview.opp.name !== u.party) break; u.party = partyFor(u.ideology); }
  u.picks = [];
}
const DICE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="1.8"/><g fill="currentColor"><circle cx="8.5" cy="8.5" r="1.5"/><circle cx="15.5" cy="15.5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="15.5" cy="8.5" r="1.5"/><circle cx="8.5" cy="15.5" r="1.5"/></g></svg>';
function renderIntro() {
  const u = ui.setup, p = u.preview, cr = G.CRISES.find(c => c.id === u.crisis);
  const label = { campaign: 'New career', crisis: 'Crisis Mode', daily: 'Daily Mandate ' + G.dailyKey() }[u.mode];
  const fresh = !u.shown; u.shown = true;
  const hex = u.colour.replace('#', ''), [R, Gr, B] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const ink = (0.299 * R + 0.587 * Gr + 0.114 * B) > 150 ? '#111A26' : '#FFFFFF';
  return `<div class="intro${fresh ? ' fadein' : ''}" style="--party:${esc(u.colour)};--party-ink:${ink}">
    <div class="intro-top"><button class="btn ghost" data-a="home" aria-label="Back to the title screen">${icon('back')}</button><span class="label">${esc(label)}</span></div>
    <div class="intro-card">
      <div class="intro-hero"><svg class="intro-sky" viewBox="0 0 360 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs><linearGradient id="inSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141D3A"/><stop offset=".7" stop-color="#3B3A66"/><stop offset="1" stop-color="#C98A64"/></linearGradient></defs>
        <rect width="360" height="150" fill="url(#inSky)"/>${[[30, 20], [80, 44], [300, 26], [330, 60], [250, 14], [120, 12]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="#FFF6DE"/>`).join('')}
        <path d="M0 150 L0 126 L20 126 L20 116 L34 116 L34 126 L60 126 L60 112 Q72 98 84 112 L84 126 L110 126 L110 150Z M250 150 L250 122 L268 122 L268 104 L273 96 L278 104 L278 122 L300 122 L300 114 L322 114 L322 124 L360 124 L360 150Z" fill="#262A4A"/></svg>
        <button class="intro-face" data-a="rlook" aria-label="Another likeness">${bust(u.look, u.colour, 136)}<span class="dice-dot">${DICE}</span></button></div>
      <div class="intro-body">
        <div class="label">The new Prime Minister of ${esc(p.country.name)}</div>
        <div class="intro-name"><h1>${esc(u.name)}</h1><button class="dice-btn" data-a="rname" aria-label="Another name">${DICE}</button></div>
        <p class="intro-party"><i></i>Leader of the ${esc(u.party.replace(/^the /i, ''))}</p>
        <div class="intro-row"><span class="label">CV</span><em>${esc(u.cv)}</em><button class="dice-btn" data-a="rcv" aria-label="Another CV">${DICE}</button></div>
        ${u.mode === 'crisis' ? `<div class="intro-row"><span class="label">Crisis</span><span><b>${esc(cr.label)}</b><br><span class="xs muted">${esc(cr.goal)}</span></span></div>` : ''}
        ${u.mode === 'daily' ? `<p class="xs" style="margin:8px 0 0">Everyone plays the same country and the same events today. Only your name is yours.</p>` : ''}
      </div>
    </div>
    <div class="intro-actions"><button class="btn primary" data-a="takeoffice">Take office</button>
      <div class="row" style="gap:10px"><button class="btn" data-a="custom">Customise</button><button class="btn ghost" data-a="shuffle">${DICE} Someone else</button></div></div>
  </div>`;
}
const rand32 = () => (Math.random() * 2 ** 32) >>> 0;
function previewState() {
  const u = ui.setup;
  const s = G.newCareer({ name: u.name, party: u.party, colour: u.colour, ideology: u.ideology, difficulty: u.difficulty, seed: u.seed, mode: u.mode, crisis: u.crisis, dailyKey: G.dailyKey() });
  s.pm.look = u.look ?? 0; s.pm.cv = u.cv || ''; return s;
}
function renderSetup() {
  const u = ui.setup;
  const head = (t, sub) => `<header><button class="btn ghost" data-a="sback" aria-label="Back">${icon('back')}</button><div><div class="label">${esc({ campaign: 'New career', crisis: 'Crisis Mode', daily: 'Daily Mandate ' + G.dailyKey() }[u.mode])}</div><h2>${t}</h2>${sub ? `<p class="muted" style="margin:4px 0 0">${sub}</p>` : ''}</div></header>`;
  let body = '';
  if (u.step === 0) { app.innerHTML = `<div class="screen setup"><div class="wrap" style="max-width:560px">${renderIntro()}</div></div>`; return; }
  if (u.step === 1) {
    body = `${head('Your political career', u.mode === 'daily' ? 'Everyone plays the same country and the same challenges today. Only your name is yours.' : 'Who you are.')}
      <div class="card">
        <div class="field"><label for="f-name">Prime Minister’s name</label><input class="input" id="f-name" autocomplete="off" maxlength="40" placeholder="e.g. Eleanor Marsh" value="${esc(u.name)}"></div>
        <div class="field"><label for="f-party">Party name</label><input class="input" id="f-party" autocomplete="off" maxlength="40" placeholder="e.g. Civic Union" value="${esc(u.party)}"></div>
        <div class="field"><label>Likeness</label><div class="looks">${Array.from({ length: LOOKS }, (_, i) => `<button data-a="look" data-v="${i}" aria-label="Likeness ${i + 1}" aria-pressed="${u.look === i}">${bust(i, u.colour, 56)}</button>`).join('')}</div></div>
        <div class="field"><label>Party colour</label><div class="swatches">${PARTY_COLOURS.map(c => `<button data-a="colour" data-v="${c}" aria-label="Colour ${c}" aria-pressed="${u.colour === c}" style="background:${c}"></button>`).join('')}</div></div>
        ${u.mode === 'crisis' ? `<div class="field"><label>Crisis</label><div class="ideo">${G.CRISES.map(c => `<button data-a="crisis" data-v="${c.id}" aria-pressed="${u.crisis === c.id}"><b>${esc(c.label)}</b><span>${esc(c.blurb)}</span></button>`).join('')}</div></div>` : ''}
      </div>
      <div class="sticky-actions"><button class="btn primary" data-a="takeoffice">Take office</button></div>`;
  }
  app.innerHTML = `<div class="screen setup"><div class="wrap fadein" style="max-width:820px">${body}</div></div>`;
}
// ---------- game shell ----------
function renderGame() {
  view = 'office';
  const d = dateOf(S);
  const old = document.querySelector('.sheet'), oldK = old?.dataset.k, oldTop = old?.scrollTop || 0;
  document.body.classList.add('house');
  app.innerHTML = `<div class="shell house-shell">
    <header class="topbar"><div class="in">
      <span class="brand">MAND<b>A</b>TE</span>
      <button class="when" data-a="survopen" aria-label="Time in office"><b>${MONTHS[d.month]} ${d.year}</b><span class="xs">${S.mode === 'crisis' ? `Crisis · month ${S.turn + 1} of ${S.crisis.turns}` : S.mode === 'daily' ? `Daily · month ${S.turn + 1} of ${S.daily.turns}` : `${S.turn ? tenureShort(S.turn) + ' in office' : 'First month'} · Term ${S.term}`}</span></button>
      ${ui.diag ? `<button class="iconbtn" data-a="diag" aria-label="Diagnostics">${icon('diag')}</button>` : ''}
      <button class="iconbtn" data-a="menu" aria-label="Menu">${icon('menu')}</button>
    </div></header>
    <main class="main house-main"><div class="o-scene" id="o-scene">${sceneHTML()}</div></main>
  </div>${ui.sheet ? sheetHTML() : ''}`;
  const nw = document.querySelector('.sheet');
  if (nw && oldK && nw.dataset.k === oldK) { nw.classList.add('stay'); nw.parentElement.classList.add('stay'); nw.scrollTop = oldTop; }
  fitScene();
  if (location.hash !== '#office') history.replaceState(null, '', '#office');
}
// Scale the house to fit the screen, so the main page never scrolls.
// Fill the screen: the house takes the full width, and its windows grow or shrink in height (within limits) so
// the building ends at the bottom of the screen. Only if that isn't enough is the whole scene scaled down.
function fitScene() {
  const box = document.getElementById('o-scene'), sc = box?.querySelector('.scene'); if (!sc) return;
  const top = sc.querySelector('.sc-top');
  sc.style.transform = ''; box.style.height = ''; if (top) top.style.paddingTop = '';
  const avail = innerHeight;
  const at = f => { sc.style.setProperty('--gf', f); return sc.offsetHeight; };
  const solve = () => { const h1 = at(1), h2 = at(1.3), slope = (h2 - h1) / 0.3;
    return at(Math.round((slope > 0 ? Math.max(0.5, Math.min(1.45, 1 + (avail - h1) / slope)) : 1) * 1000) / 1000); };
  let h = solve();
  // Any height left over goes to the sky, so the building always reaches the bottom of the screen.
  if (h < avail && top) { top.style.paddingTop = `${parseFloat(getComputedStyle(top).paddingTop) + avail - h}px`; h = sc.offsetHeight; }
  const k = Math.min(1, avail / h);
  // A short phone screen: squeeze the height a little (never more than 12%) rather than leave gaps at the sides.
  const squeeze = k < 1 && k >= 0.88 && box.offsetWidth >= innerWidth - 1;
  sc.style.transform = k < 1 ? (squeeze ? `scale(1, ${k})` : `scale(${k})`) : ''; box.style.height = `${Math.floor(h * k)}px`;
  // Tint the browser's own bars to the sky above and the square below.
  const cs = getComputedStyle(sc), sky = cs.getPropertyValue('--sky1').trim();
  document.documentElement.style.setProperty('--house-sky', sky);
  document.documentElement.style.setProperty('--house-ground', cs.getPropertyValue('--stone').trim());
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', sky || '#0E1A2B');
}
addEventListener('resize', () => { if (screen === 'game' && document.body.classList.contains('house')) fitScene(); });

// Time in office, the survival score.
const tenureLong = m => { const y = Math.floor(m / 12), mo = m % 12; return [y ? `${y} year${y > 1 ? 's' : ''}` : '', mo || !y ? `${mo} month${mo === 1 ? '' : 's'}` : ''].filter(Boolean).join(', '); };
const tenureShort = m => { const y = Math.floor(m / 12), mo = m % 12; return y ? `${y}y ${mo}m` : `${mo}m`; };

// ---------- office ----------
// The survival dashboard: time in office, personal best and leadership status, with the
// reasons behind it one tap away. Qualitative only: no probabilities of removal.
const WORDS = {
  bb: ['Quiet', 'Grumbling', 'Restless', 'Rebellious', 'Mutinous', 'In open revolt'],
  cred: v => (v >= 60 ? 'Trusted' : v >= 46 ? 'Doubted' : v >= 32 ? 'Low' : 'Shot'),
  fat: v => (v < 10 ? 'Fresh' : v < 22 ? 'Settled' : v < 35 ? 'Tiring' : 'Exhausted'),
  cab: v => (v >= 60 ? 'Loyal' : v >= 45 ? 'Uneasy' : v >= 32 ? 'Restless' : 'Mutinous'),
  pc: (v, m) => (v >= m * 0.6 ? 'Strong' : v >= m * 0.3 ? 'Limited' : v >= 8 ? 'Running low' : 'Exhausted'),
};
function survivalHeader() {
  const t = G.threat(S), V = S.surv, D = DIFFICULTY[S.difficulty] || DIFFICULTY.normal;
  const best = store.bestFor(S.difficulty, S.id), beat = best && S.turn > best.months;
  const why = t.why.length ? t.why.slice(0, 5) : ['The party is behind you and no rival is stirring'];
  const crises = V.crises.filter(c => c.stage >= 1).sort((a, b) => b.stage - a.stage);
  const m = (label, word, tone2, pct) => `<div class="sm"><span>${label}</span><b class="${tone2}">${word}</b>${pct !== undefined ? `<div class="bar ${tone2}"><i style="width:${Math.max(3, pct)}%"></i></div>` : ''}</div>`;
  const mv = meters(S), sorted = [...METERS].sort((a, b) => mv[a.k] - mv[b.k]), lo = sorted[0], hi = sorted[sorted.length - 1];
  const H0 = S.conf?.hist || [], H = H0.filter((h, i) => H0[i + 1]?.t !== h.t);
  const won = (S.termRecords || []).filter(x => x.result !== 'lost').length;
  const tile = (k, v, sub = '', cls = '') => `<div class="pm-tile ${cls}"><span>${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const avg = METERS.reduce((a, x) => a + mv[x.k], 0) / METERS.length;
  return `<div class="rm-stage">${roomStage('study', t.rank >= 3 ? 20 : avg, { ...skyNow(), still: matchMedia('(prefers-reduced-motion: reduce)').matches, danger: t.rank >= 3 })}
      <div class="rm-tag"><b>Your Study</b><span>${esc(t.level)}</span></div>
      <button class="rm-x" data-a="closesheet" aria-label="Close">${icon('close')}</button></div>
    <div class="rm-panel pm-panel surv" id="surv">
      <div class="pm-tiles">
        ${tile('Time in office', S.turn ? tenureLong(S.turn) : 'First month', V.lameDuck ? 'Standing down' : `Term ${S.term}`)}
        ${tile('Personal best', best ? tenureLong(best.months) : 'None yet', beat ? 'New personal best' : best ? '' : 'Your first premiership', beat ? 'good' : '')}
        ${tile('Most fragile', esc(lo.label), `${Math.round(mv[lo.k])}% · ${esc(moodWord(mv[lo.k]))}`, mtone(mv[lo.k]))}
        ${tile('Strongest', esc(hi.label), `${Math.round(mv[hi.k])}% · ${esc(moodWord(mv[hi.k]))}`, mtone(mv[hi.k]))}
      </div>
      <p class="quip">${esc(statusQuip(S, t))}</p>
      ${t.rank >= 3 && t.why[0] ? `<p class="danger">${esc(t.why[0])}</p>` : ''}
      ${V.truce && S.turn <= V.truce.until ? `<p class="truce">Truce: you ${esc(V.truce.why)}, and the party has fallen in behind you until ${esc(G.dateLabel({ ...S, turn: V.truce.until }))}. It ends sooner if the public or the press turn on you.</p>` : ''}
      <h3>What's keeping you up at night</h3>
      <ul class="why">${(t.rank >= 3 && t.why[0] && why.length > 1 ? why.slice(1) : why).map(w => `<li>${esc(w)}</li>`).join('')}</ul>
      <div class="sms">
        ${m('Political capital', `${Math.round(V.pc)} · ${WORDS.pc(V.pc, D.pcMax)}`, V.pc >= D.pcMax * 0.3 ? 'good' : V.pc >= 8 ? 'warn' : 'bad', V.pc / D.pcMax * 100)}
        ${m('Fatigue', WORDS.fat(V.fatigue), V.fatigue < 22 ? 'good' : V.fatigue < 35 ? 'warn' : 'bad')}
      </div>
      <p class="xs">Political capital pays for controversial votes, emergency measures and deals with rebels. It grows when you are popular and your party is united.</p>
      ${crises.length ? `<h3>Crises</h3><div class="crises">${crises.map(c => `<span class="chip ${c.stage >= 4 ? 'bad' : c.stage >= 2 ? 'warn' : ''}">${esc(G.CRISIS_AREAS[c.area].label)} · ${esc(G.STAGES[c.stage].toLowerCase())}</span>`).join('')}</div>` : ''}
      ${recordHTML()}
      <h3>Battles survived</h3>
      <div class="pm-tiles three">
        ${tile('Leadership challenges', `${V.challengesWon || 0}`, `of ${S.challenges || 0} faced`)}
        ${tile('Confidence votes', `${V.confWon || 0}`, 'won')}
        ${tile('Elections', `${won}`, 'won')}
      </div>
      ${H.length > 2 ? `<h3>Confidence over time</h3>${lineChart(METERS.map(x => ({ label: x.label, color: MCOL[x.k], values: H.map(h => h[x.k]) })), { min: 0, max: 100, ticks: [0, 50, 100], h: 150, xLabel: i => monthShort(H[i]?.t ?? 0) })}` : ''}
      <div class="row pm-acts">
        <button class="btn" data-a="records">Career records</button>
        ${S.mode === 'campaign' && !['campaign', 'preelection'].includes(S.phase) ? '<button class="btn danger" data-a="stepdown">Step down</button>' : ''}
      </div>
    </div>`;
}

// Saved careers, each with Play and Delete. Deleting asks first; records and achievements are kept.
function savesHTML() {
  const list = store.listSaves(), c = ui.confirmDel;
  const row = x => `<div class="cand save-row${c === x.id ? ' confirming' : ''}"><span class="avatar" style="background:${esc(x.colour)}">${initials(x.pm)}</span><div><b>${esc(x.pm)}</b> <span class="xs">${esc(x.party)}</span><div class="mini-attrs"><span>${esc(x.mode === 'daily' ? 'Daily Mandate' : 'Career')}</span><span>${esc(x.label || '')}</span><span>${x.ended ? 'Finished' : 'Term ' + x.term}</span></div></div>
    ${c === x.id ? `<div class="del-ask"><span>Delete this career? This can’t be undone.</span><div class="row"><button class="btn danger" data-a="delsave" data-id="${esc(x.id)}">Delete</button><button class="btn ghost" data-a="delcancel">Cancel</button></div></div>`
      : `<div class="row"><button class="btn" data-a="continue" data-id="${esc(x.id)}">${x.ended ? 'View' : 'Play'}</button><button class="btn ghost danger" data-a="delask" data-id="${esc(x.id)}">Delete</button></div>`}</div>`;
  return `<h2>Saved careers</h2><div>${list.map(row).join('') || '<p class="muted">No saved careers.</p>'}</div>
    ${list.length > 1 ? (c === 'all' ? `<div class="del-ask all"><span>Delete all ${list.length} saved careers? This can’t be undone. Your records and achievements are kept.</span><div class="row"><button class="btn danger" data-a="delall">Delete all</button><button class="btn ghost" data-a="delcancel">Cancel</button></div></div>` : `<button class="btn ghost danger" style="margin-top:10px" data-a="delask" data-id="all">Delete all saved careers</button>`) : ''}
    ${c === 'all' ? '' : '<p class="xs">Deleting a career removes its save from this device. Your records and achievements are kept.</p>'}
    <button class="btn ghost" style="margin-top:10px" data-a="closesheet">Close</button>`;
}

// Your record (3.12): where you are in the term, your reputation and the promises that fall due.
const AREA_NAME = { health: 'Healthcare', education: 'Education', transport: 'Transport', housing: 'Housing', safety: 'Public safety', environment: 'The environment', economy: 'The economy' };
function recordHTML() {
  if (S.mode !== 'campaign') return '';
  const ph = G.termPhase(S), rep = G.reputation(S), pl = (S.mem?.pledges || []).filter(p => !p.raised);
  return `<h3>Your record</h3>
    <div class="pm-tiles">
      ${`<div class="pm-tile"><span>Term ${S.term}</span><b>${esc(ph.label)}</b><small>${ph.left > 0 ? `Election due ${esc(G.dateLabel({ ...S, turn: S.turn + ph.left }))}` : 'Election due now'}</small></div>`}
      <div class="pm-tile ${rep.key === 'delivers' ? 'good' : rep.key === 'broken' || rep.key === 'flipflop' ? 'warn' : ''}"><span>Reputation</span><b>${esc(rep.label)}</b><small>${rep.del + rep.miss ? `${rep.del} of ${rep.del + rep.miss} promises kept` : 'No promises judged yet'}</small></div>
    </div>
    <p class="xs">${esc(ph.text || '')} ${esc(rep.text)}</p>
    ${pl.length ? `<ul class="why pledges">${pl.map(p => `<li><b>${esc(AREA_NAME[p.area] || p.area)}</b>: you chose to ${esc(p.choice.charAt(0).toLowerCase() + p.choice.slice(1).replace(/\.$/, ''))}. The papers will check in ${esc(G.dateLabel({ ...S, turn: p.due }))}.</li>`).join('')}</ul>` : ''}`;
}

// The four confidence meters. Tap one to see what moved it.
const MCOL = { cabinet: '#8E5BB5', backbench: '#2F7FC1', media: '#C77A2B', public: '#3E9A62' };
function meterGrid() {
  const m = meters(S), H = S.conf?.hist || [], prev = H.length > 1 ? H[H.length - 2] : null;
  return `<div class="meters">${METERS.map(x => {
    const v = m[x.k], d = prev ? Math.round(v - prev[x.k]) : 0;
    return `<button class="meter ${mtone(v)}" data-a="meter" data-v="${x.k}" aria-label="${esc(x.label)} ${Math.round(v)} percent">
      <span class="mk">${esc(x.label)}</span><span class="mv">${Math.round(v)}%${d ? `<i class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</i>` : ''}</span>
      <span class="mw">${esc(moodWord(v))}</span><span class="bar ${mtone(v)}"><i style="width:${v}%"></i></span></button>`;
  }).join('')}</div>`;
}
function meterSheet(k) {
  const x = METERS.find(m => m.k === k), v = meters(S)[k];
  const H0 = S.conf?.hist || [], H = H0.filter((h, i) => H0[i + 1]?.t !== h.t), log = impactMonths(S.conf?.log[k] || []);
  return `<div class="rm-stage">${roomStage(k, v, { ...skyNow(), colour: S.party.colour, still: matchMedia('(prefers-reduced-motion: reduce)').matches })}
      <div class="rm-tag"><b>${esc(ROOM_NAME[k] || x.label)}</b><span>${esc(moodWord(v))}</span></div>
      <button class="rm-x" data-a="closesheet" aria-label="Close">${icon('close')}</button></div>
    <div class="msheet rm-panel"><div class="row between"><div><span class="label">${esc(x.label)}</span><h2 style="margin:2px 0 0">${esc(moodWord(v))}</h2></div><b class="mbig ${mtone(v)}">${Math.round(v)}%</b></div>
    <div class="bar ${mtone(v)}" style="margin:10px 0"><i style="width:${v}%"></i></div>
    <p class="mread">${esc(meterRead(k, v))}</p>
    ${H.length > 2 ? lineChart([{ label: x.label, color: MCOL[k], values: H.map(h => h[k]) }], { min: 0, max: 100, ticks: [0, 50, 100], h: 140, xLabel: i => monthShort(H[i]?.t ?? 0) }) : ''}
    <h3 style="margin-top:14px">Recent impact</h3>
    ${log.length ? `<div class="impacts">${log.map(g => `<div class="imp${g.t === S.turn ? ' now' : ''}"><span class="chip ${g.d > 0 ? 'good' : g.d < 0 ? 'bad' : ''}">${g.d > 0 ? '▲ +' + g.d : g.d < 0 ? '▼ ' + g.d : '±0'}</span><span class="ih">${esc(g.title)}${g.parts.map(p => `<small class="ik">${esc(p.label)}${p.d ? ` <b class="${p.d > 0 ? 'up' : 'down'}">${p.d > 0 ? '+' : ''}${p.d}</b>` : ': <b class="none">no change</b>'}</small>`).join('')}${g.t === S.turn ? '<small class="ik pend">The month’s knock-on effects show when you end the month.</small>' : ''}</span><span class="xs">${g.t === S.turn ? 'This month' : esc(monthShort(g.t))}</span></div>`).join('')}</div>` : '<p class="muted">Nothing has moved this yet. Your decisions will show here.</p>'}
    <button class="btn ghost" style="margin-top:12px" data-a="closesheet">Close</button></div>`;
}
// One row per month: the month's briefing as the headline, the total change, and what made it up
// (your decision, the budget, and the knock-on effects through the rest of the month).
function impactMonths(entries) {
  const by = new Map();
  for (const l of entries) {
    const g = by.get(l.t) || { t: l.t, d: 0, title: '', parts: [] }; by.set(l.t, g);
    g.d += l.d;
    if (l.kind === 'month') { if (!g.title && l.card) g.title = l.card; g.parts.push({ label: `Through the month: ${l.h.charAt(0).toLowerCase() + l.h.slice(1)}`, d: l.d }); }
    else if (l.h === "The Chancellor's budget") g.parts.push({ label: "The Chancellor's budget", d: l.d });
    else { g.title = l.h; g.parts.unshift({ label: 'Your decision', d: l.d }); }
  }
  // Every month's decision shows, even one that didn't move this meter by a whole point ("no change").
  for (const dec of (S?.decisions || []).filter(d => d.id !== 'budget' && S.turn - d.t < 12)) {
    const g = by.get(dec.t) || { t: dec.t, d: 0, title: '', parts: [] }; by.set(dec.t, g);
    if (!g.parts.some(p => p.label === 'Your decision')) { g.title = dec.title; g.parts.unshift({ label: 'Your decision', d: 0 }); }
  }
  for (const g of by.values()) { if (!g.title) g.title = g.parts.length === 1 && g.parts[0].label === "The Chancellor's budget" ? "The Chancellor's budget" : 'A quiet month on your desk'; if (g.parts.length === 1 && g.parts[0].label === "The Chancellor's budget" && g.title === "The Chancellor's budget") g.parts = []; }
  return [...by.values()].sort((a, b) => b.t - a.t).slice(0, 12);
}
const ROOM_NAME = { cabinet: 'The Cabinet Room', backbench: "The Members' Lounge", media: 'The Briefing Room', public: 'The Square' };

// ?tod=day|dawn|dusk|night, ?wx=clear|cloudy|rain|snow|sleet|fog and ?wind=1 preview the sky (testing and screenshots).
const skyOverride = k => new URLSearchParams(location.search).get(k);
// The sky follows the clock: check every few minutes and swap the time-of-day class without redrawing.
setInterval(() => { const sc = document.querySelector('.scene'); if (!sc || skyOverride('tod')) return; const t = timeOfDay(); if (!sc.classList.contains('tod-' + t)) { sc.className = sc.className.replace(/tod-\w+/, 'tod-' + t); } }, 120000);
function sceneHTML() {
  const m = meters(S), H = S.conf?.hist || [], prev = H.length > 1 ? H[H.length - 2] : null;
  const deltas = Object.fromEntries(METERS.map(x => [x.k, prev ? Math.round(m[x.k] - prev[x.k]) : 0]));
  const t = S.mode === 'campaign' ? G.threat(S) : null, danger = !!(t && t.rank >= 3 && t.why[0]);
  const p = S.phase, e = (p === 'brief' || (p === 'campaign' && !S.outcome)) ? G.currentEvent(S) : null;
  const n = S.queue.length, k = S.qi + 1;
  const banner = p === 'brief' && e ? { kicker: n > 1 ? `On your desk · ${k} of ${n}` : 'On your desk', title: e.title }
    : p === 'campaign' ? { kicker: 'The campaign', title: e?.title || 'Election campaign' }
    : p === 'outcome' && S.qi + 1 < S.queue.length ? { kicker: `On your desk · ${S.qi + 2} of ${n}`, title: 'Next briefing' }
    : p === 'outcome' ? { kicker: 'Decision taken', title: S.outcome?.title || 'See what happened' }
    : p === 'quiet' ? { kicker: 'A quiet month', title: 'Nothing urgent: end the month' }
    : p === 'preelection' ? { kicker: 'General election', title: 'Parliament is dissolved' } : null;
  if (banner) banner.pending = true;
  return officeScene({ m, deltas, danger, dangerText: danger ? t.why[0] : '', turn: S.turn,
    tenure: S.turn ? `${tenureLong(S.turn)} in office` : 'First month', capital: S.country.capital,
    colour: S.party.colour, party: S.party.name, pm: S.pm.name, banner, still: matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...skyNow() });
}
// This month's weather (seeded, so it stays put for the month) and the time of day from the device's clock.
function skyNow() {
  const mo = (S.startMonth + S.turn) % 12;
  return { wx: skyOverride('wx') ? { kind: skyOverride('wx'), wind: !!skyOverride('wind'), season: skyOverride('season') || weatherFor('', mo).season } : weatherFor(`${S.id}:${S.turn}`, mo),
    tod: skyOverride('tod') || timeOfDay() };
}

function mainCard() {
  const p = S.phase;
  if (p === 'brief' || (p === 'campaign' && !S.outcome)) return briefingCard();
  if (p === 'outcome' || (p === 'campaign' && S.outcome)) return outcomeCard();
  if (p === 'quiet') return `<div class="card fadein"><h2 style="margin-bottom:10px">A quiet month in ${esc(S.country.capital)}</h2><p class="muted">No crisis demands your attention. Enjoy it while it lasts.</p><button class="btn primary" data-a="proceed">End the month</button></div>`;
  if (p === 'preelection') return electionBrief();
  return `<div class="card"><p>Nothing to do. <button class="btn" data-a="proceed">Continue</button></p></div>`;
}

function titleOf(def, ctx) {
  try { return fill(S, def.title, ctx || {}); } catch { return ''; }
}

function briefingCard() {
  const e = G.currentEvent(S);
  if (!e) return `<div class="card"><button class="btn primary" data-a="proceed">Continue</button></div>`;
  const item = S.queue[S.qi];
  const from = item.ctx?.from ? G.LIB[item.ctx.from] : item.ctx?.ptitle ? { title: item.ctx.ptitle } : null;
  const n = S.queue.length, k = S.qi + 1;
  const adv = e.advice;
  return `<article class="card brief memo">
    <header class="memo-lh">${CREST}<div><div class="memo-org">Office of the Prime Minister</div><div class="memo-place">The Chancellery · ${esc(S.country.capital)}</div></div></header>
    <div class="memo-tag"><span>${esc(e.cat)}</span><span>${S.phase === 'campaign' ? `Campaign · ${k} of ${n}` : n > 1 ? `Briefing ${k} of ${n}` : 'Briefing'}</span><span class="memo-stamp">Confidential</span></div>
    <dl class="memo-to">
      <dt>To</dt><dd>The Prime Minister, ${esc(S.pm.name)}</dd>
      <dt>From</dt><dd>${adv ? `${esc(adv.name)}, ${esc(adv.role)}` : 'The Cabinet Office'}</dd>
      <dt>Date</dt><dd>${esc(G.dateLabel(S))}</dd>
      ${from ? `<dt>Ref</dt><dd>Further to: ${esc(titleOf(from, item.ctx).replace(/\{[^}]+\}/g, '').slice(0, 48))}${item.ctx.prev ? `<br><span class="memo-prev">Your decision${item.ctx.prevT != null ? `, ${esc(G.dateLabel({ ...S, turn: item.ctx.prevT }))}` : ''}: “${esc(item.ctx.prev)}”</span>` : ''}</dd>` : ''}
    </dl>
    <h2>${esc(e.title)}</h2>
    <div class="body"><p>${esc(e.text)}</p>${e.memo ? `<p class="memo-mem">${esc(e.memo)}</p>` : ''}</div>
    ${e.bg ? `<details><summary>Background</summary><p class="muted" style="margin:6px 0 0">${esc(e.bg)}</p></details>` : ''}
    ${optionsHTML(e)}
  </article>`;
}
// An original seal for the letterhead: a ring, a star and two laurel sprigs.
const CREST = `<svg class="memo-crest" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="22" cy="22" r="16.5" fill="none" stroke="currentColor" stroke-width=".7"/><path d="M22 11.5l2.3 4.8 5.2.6-3.9 3.6 1.1 5.1-4.7-2.6-4.7 2.6 1.1-5.1-3.9-3.6 5.2-.6z" fill="currentColor"/>${[0, 1, 2, 3].map(i => `<ellipse cx="${14 - i * 0.6}" cy="${33 - i * 3.2}" rx="2.4" ry="1.1" transform="rotate(${-50 + i * 14} ${14 - i * 0.6} ${33 - i * 3.2})" fill="currentColor"/><ellipse cx="${30 + i * 0.6}" cy="${33 - i * 3.2}" rx="2.4" ry="1.1" transform="rotate(${50 - i * 14} ${30 + i * 0.6} ${33 - i * 3.2})" fill="currentColor"/>`).join('')}</svg>`;
// A hand-drawn ink ring for the chosen option.
const RING = '<svg class="ring" viewBox="0 0 44 44" aria-hidden="true"><path d="M24 4.5C34 5 40.5 12 39.5 22.5S29.5 40 20 39.5 4 31 4.5 21 13 4 25.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" pathLength="100"/></svg>';

// Options: tap to select, then confirm. One tap never commits a decision by accident.
const LETTERS = 'ABCDEF';
function optionsHTML(e) {
  const key = `${S.turn}:${S.qi}:${e.id}`;
  if (ui.selKey !== key) { ui.selKey = key; ui.sel = null; }
  const sel = e.opts.find(o => o.i === ui.sel);
  return `<div class="decide">
    <div class="decide-h"><b>For your decision</b><span>${e.opts.length} options</span></div>
    <div class="opts" role="radiogroup" aria-label="Options">${e.opts.map((o, j) => `<button class="opt ${ui.sel === o.i ? 'sel' : ''}" data-a="selopt" data-v="${o.i}" role="radio" aria-checked="${ui.sel === o.i}">
      <span class="ltr" aria-hidden="true">${LETTERS[j]}${RING}</span>
      <span class="ob"><span class="l">${esc(o.label)}</span>${o.risky ? '<span class="risk">Could backfire</span>' : ''}</span></button>`).join('')}</div>
    <div class="confirm">${sel ? `<button class="btn primary block stamp" data-a="choose" data-v="${sel.i}">Sign off ${LETTERS[e.opts.indexOf(sel)]}: ${esc(sel.label)}</button>` : `<p class="xs">Mark an option, then sign it off.</p>`}</div>
  </div>`;
}

function outcomeCard() {
  const o = S.outcome;
  const main = o.changes.filter(c => !c.faction && c.k !== 'campaign');
  const camp = o.changes.find(c => c.k === 'campaign');
  const goodUp = k => !['inflation', 'unemployment', 'opposition'].includes(k);
  const line = c => {
    const good = c.money ? c.d > 0 : goodUp(c.k) ? c.d > 0 : c.d < 0;
    const val = c.money ? `${c.d > 0 ? '+' : '−'}${fmtBn(Math.abs(c.d))}${c.perYear ? '/yr' : ''}` : c.k === 'growth' || c.k === 'inflation' || c.k === 'unemployment' ? `${signed(c.d)} pts` : signed(c.d, Math.abs(c.d) < 1 ? 1 : 0);
    return `<div class="chg"><span>${esc(c.label)}</span><b class="${good ? 'up' : 'down'}">${val}</b></div>`;
  };
  const last = S.phase === 'campaign' ? S.qi + 1 >= S.queue.length : S.qi + 1 >= S.queue.length;
  return `<article class="card outcome fadein">
    <div class="label">Decision</div>
    <h2 style="margin:6px 0 4px">${esc(o.choice)}</h2>
    <p class="muted">${esc(o.title)}</p>
    ${o.vote ? `<div class="vote"><span class="chip ${o.vote.pass ? 'good' : 'bad'}">${o.vote.pass ? 'Passed' : 'Defeated'}</span><span class="num">Ayes ${o.vote.ayes} · Noes ${o.vote.noes}${o.vote.rebels ? ` · ${o.vote.rebels} rebels` : ''}</span></div>` : ''}
    ${o.text ? `<p>${esc(o.text.trim())}</p>` : ''}
    ${camp ? `<div class="chg"><span>Campaign momentum</span><b class="${camp.d >= 0 ? 'up' : 'down'}">${camp.d >= 0 ? 'Gaining' : 'Losing'}</b></div>` : ''}
    ${o.meters && Object.keys(o.meters).length ? `<div class="changes">${METERS.filter(x => o.meters[x.k]).map(x => `<div class="chg"><span>${esc(x.label)}</span><b class="${o.meters[x.k] > 0 ? 'up' : 'down'}">${o.meters[x.k] > 0 ? '▲ +' : '▼ '}${o.meters[x.k]}</b></div>`).join('')}</div>` : '<p class="muted">No immediate change in confidence. Some effects take time to appear.</p>'}
    <p class="xs">Not every consequence is visible yet.</p>
    <button class="btn primary" data-a="${S.phase === 'campaign' ? 'campnext' : 'proceed'}">${S.phase === 'campaign' ? (last ? 'Go to the polls' : 'Next campaign decision') : last ? 'End the month' : 'Next briefing'}</button>
  </article>`;
}

const headlineHTML = n => `<div class="headline ${n.kind === 'satire' ? 'satire' : ''}"><span class="src"><span class="dot" style="background:${n.tone > 0.15 ? 'var(--good)' : n.tone < -0.15 ? 'var(--bad)' : 'var(--ink-3)'}"></span>${esc(n.outlet)} · ${esc(monthShort(n.t))}</span><span class="h">${esc(n.h)}</span></div>`;
const monthShort = t => { const m = (S.startMonth + t) % 12, y = S.startYear + Math.floor((S.startMonth + t) / 12); return `${MONTHS[m].slice(0, 3)} ${y}`; };

// ---------- elections ----------
function electionBrief() {
  const b = G.electionBrief(S);
  const wc = b.winChance;
  const seatColors = seatColours(b.seats);
  return `<article class="card fadein">
    <div class="meta row"><span class="chip gold">${S.electionReason === 'scheduled' ? 'General election' : S.electionReason === 'confidence' ? 'Election after confidence defeat' : 'Snap election'}</span></div>
    <h2 style="margin:8px 0 6px">Parliament is dissolved</h2>
    <p class="muted">Five weeks to polling day. This is the record you take to the country.</p>
    <div class="grid g2" style="margin-top:14px">
      <div>${hemicycle(seatColors)}<div class="row between xs" style="margin-top:6px"><span>${esc(S.party.name)} ${b.seats.gov}</span><span>Majority needs 226</span><span>${esc(S.opp.name)} ${b.seats.opp}</span></div></div>
      <div class="stack">
        <div class="proj"><div><span class="label">Your vote</span><b>${Math.round(b.vi.gov)}%</b></div><div><span class="label">${esc(S.opp.name)}</span><b>${Math.round(b.vi.opp)}%</b></div><div><span class="label">Majority chance</span><b>${Math.round(wc.majority * 100)}%</b></div></div>
        <p class="xs">Projection from current polling. Campaigns move votes, and polls are sometimes wrong.</p>
      </div>
    </div>
    <div class="grid g2" style="margin-top:16px">
      <div style="grid-column:1/-1"><h3>Confidence going into the campaign</h3>${meterGrid()}
        <p class="xs" style="margin-top:10px">Opposition strength: ${Math.round(b.opp.strength)} / 100 under ${esc(b.opp.leader)}.</p></div>
    </div>
    ${b.achievements.length ? `<h3 style="margin-top:16px">Defining decisions</h3><div class="list">${b.achievements.map(d => `<div class="xs"><b style="color:var(--ink)">${esc(d.title)}</b> · ${esc(d.choice)}</div>`).join('')}</div>` : ''}
    ${b.controversies.length || b.scandals ? `<h3 style="margin-top:12px">Controversies</h3><p class="xs">${b.scandals ? `${b.scandals} ministerial scandal${b.scandals > 1 ? 's' : ''}. ` : ''}${b.controversies.map(d => esc(d.title)).join(' · ')}</p>` : ''}
    <button class="btn primary" style="margin-top:14px" data-a="campaign">Begin the campaign</button>
  </article>`;
}
function seatColours(seats) {
  return [...Array(seats.gov).fill(S.party.colour), ...Array(seats.oth).fill('#8A93A3'), ...Array(seats.opp).fill(S.opp.colour)];
}

function renderElection() {
  const le = S.lastElection;
  if (!ui.elec || ui.elec.seed !== le.seed) {
    // A declaration order consistent with the final result, shuffled from the election's own seed.
    let x = le.seed >>> 0; const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
    const order = [...Array(le.seats.gov).fill('g'), ...Array(le.seats.opp).fill('o'), ...Array(le.seats.oth).fill('x')];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const names = order.map((_, i) => `${['North', 'South', 'East', 'West', 'Central', 'Upper', 'Lower'][i % 7]} ${REGIONS[i % REGIONS.length].replace('the ', '')}`);
    ui.elec = { seed: le.seed, order, names, k: 0, done: false };
  }
  const E = ui.elec;
  const cnt = { g: 0, o: 0, x: 0 }; for (let i = 0; i < E.k; i++) cnt[E.order[i]]++;
  const colors = [...Array(cnt.g).fill(S.party.colour), ...Array(cnt.x).fill('#8A93A3'), ...Array(450 - cnt.g - cnt.o - cnt.x).fill('rgba(255,255,255,.08)'), ...Array(cnt.o).fill(S.opp.colour)];
  const verdict = le.result === 'won' ? `${esc(S.party.name)} wins a majority` : le.result === 'minority' ? 'Hung parliament: you can form a minority government' : `${esc(S.opp.name)} wins. Your premiership is over.`;
  const lastDecl = E.k ? E.order.slice(Math.max(0, E.k - 3), E.k).map((p, i) => `${esc(E.names[E.k - 3 + i] || '')}: ${p === 'g' ? esc(S.party.name) : p === 'o' ? esc(S.opp.name) : 'Independent'}`).reverse().join(' · ') : 'Polls have closed. The first results are expected shortly.';
  app.innerHTML = `<div class="election screen"><div class="wrap" style="max-width:860px">
    <div class="label" style="color:var(--gold-2)">Election night · ${esc(G.dateLabel(S))}</div>
    <h1 style="margin:6px 0 18px;color:#F4F2EC">${E.done ? verdict : 'The country has voted'}</h1>
    <div class="card">${hemicycle(colors, { blank: 'rgba(255,255,255,.08)' })}
      <div class="row between" style="margin-top:14px"><div><div class="bigcount" style="color:${S.party.colour}">${cnt.g}</div><small>${esc(S.party.name)}</small></div><div style="text-align:center"><div class="num" style="font-size:22px">${E.k} / 450</div><small>declared · 226 for a majority</small></div><div style="text-align:right"><div class="bigcount" style="color:${S.opp.colour}">${cnt.o}</div><small>${esc(S.opp.name)}</small></div></div>
      <div class="seatbar" style="margin-top:14px"><i style="width:${cnt.g / 4.5}%;background:${S.party.colour}"></i><i style="width:${cnt.x / 4.5}%;background:#8A93A3"></i><i style="flex:1"></i><i style="width:${cnt.o / 4.5}%;background:${S.opp.colour}"></i><span class="maj"></span></div>
      <p class="decl" style="margin-top:12px">${lastDecl}</p>
    </div>
    ${E.done ? `<div class="card fadein" style="margin-top:16px"><div class="proj"><div style="background:transparent"><span class="label">Vote share</span><b>${round1(le.vi.gov)}%</b></div><div style="background:transparent"><span class="label">${esc(S.opp.name)}</span><b>${round1(le.vi.opp)}%</b></div><div style="background:transparent"><span class="label">Others</span><b>${round1(le.vi.oth)}%</b></div><div style="background:transparent"><span class="label">Seats change</span><b>${signed(le.seats.gov - le.prevGov, 0)}</b></div></div>
      <button class="btn gold" style="margin-top:14px" data-a="afterelection">${le.result === 'lost' ? 'See how it ended' : 'Form a government'}</button></div>`
      : `<div class="row" style="margin-top:16px"><button class="btn" style="color:#EDEAE2;border-color:#2E4260;background:transparent" data-a="skipcount">Skip to the result</button></div>`}
  </div></div>`;
  if (!E.done && !E.timer) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    E.timer = setInterval(() => { E.k = Math.min(450, E.k + (reduce ? 450 : E.k < 60 ? 3 : 9)); if (E.k >= 450) { E.done = true; clearInterval(E.timer); E.timer = null; } renderElection(); }, 90);
  }
}

// ---------- end of career ----------
function renderEnd() {
  document.querySelector('.toast')?.remove();
  const E = S.ended;
  const o = S.origin;
  const rows = [['Growth', pct1(o.growth), pct1(S.econ.growth)], ['Inflation', pct1(o.inflation), pct1(S.econ.inflation)], ['Unemployment', pct1(o.unemployment), pct1(S.econ.unemployment)], ['Debt (% of GDP)', Math.round(o.debtRatio), Math.round(S.econ.debtRatio)],
    ...IND_KEYS.map(k => [IND_LABEL[k], Math.round(o.ind[k]), Math.round(S.ind[k])]), ...SVC_KEYS.map(k => [SVC_LABEL[k], Math.round(o.svc[k]), Math.round(S.svc[k])])];
  const got = store.checkAchievements(S);
  const rec = store.addRecord(S);
  if (got.length) setTimeout(() => toasts(got.map(a => `Achievement unlocked: ${a.name}`)), 400);
  const st = E.stats || {};
  const share = S.mode === 'daily' ? `MANDATE Daily ${S.daily.key}: ${E.dailyScore} points · "${E.title}"` : S.mode === 'campaign' ? shareText(S, rec) : '';
  const campaign = S.mode === 'campaign';
  const who = { ousted_cab: `${E.successor} led a cabinet-backed challenge and won.`, ousted_bb: `${E.successor} rallied the backbenches and won the leadership contest.`, confidence: `Parliament withdrew its confidence, and ${E.successor} formed a government.`, lost: `The voters chose ${E.successor || 'the opposition'}.`, lost_conf: 'A lost confidence vote forced an election, and the voters chose change.', stooddown: 'You kept your promise and handed over at the election.' }[E.detail] || '';
  const ach = store.ACHIEVEMENTS.filter(a => a.check(S, { best: rec?.prevBest || 0 }));
  app.innerHTML = `<div class="screen setup"><div class="wrap fadein" style="max-width:900px">
    ${campaign ? `<div class="end-hero">
      <div class="label">${esc(E.date)}</div>
      <h1>Your premiership has ended</h1>
      <div class="big">${tenureLong(E.turn).toUpperCase()}</div>
      <p class="pb">${rec?.isBest ? `<span class="chip good">New personal best</span> ${rec.prevBest ? `Previous best: ${tenureLong(rec.prevBest)}` : 'Your first record'}` : rec ? `Personal best: ${tenureLong(rec.prevBest)} · this ranks ${rec.rank} of ${rec.of}` : ''}</p>
      <dl class="end-stats">
        <div><dt>Reason for departure</dt><dd>${esc(E.why || '')}</dd></div>
        <div><dt>Elections won</dt><dd>${st.elections ?? 0}</dd></div>
        <div><dt>Leadership challenges survived</dt><dd>${st.challengesWon ?? 0}</dd></div>
        ${ENDING_METER[E.detail] ? `<div><dt>The final straw</dt><dd>${esc(METERS.find(x => x.k === ENDING_METER[E.detail]).label)}</dd></div>` : ''}
      </dl>
      <div class="end-actions"><button class="btn primary" data-a="again">Start new career</button><button class="btn" data-a="records">View career records</button></div>
    </div>
    <div class="card"><h3>Political obituary</h3><p class="obit">${esc(`${S.pm.name} led ${/^(the|your) /i.test(S.party.name) ? S.party.name : 'the ' + S.party.name} for ${tenureLong(E.turn)}. ${who}`.replace(/\s+/g, ' ').trim())}</p>
      <p class="obit">${esc(comicSummary(S, E.title))}</p>
      ${E.factors?.length ? `<h4>Turning points</h4><ol class="tps">${E.factors.map(f => `<li>${esc(f)}</li>`).join('')}</ol>` : ''}
      ${ach.length ? `<h4>Milestones this career</h4><div class="row" style="flex-wrap:wrap;gap:6px">${ach.map(a => `<span class="chip gold">${esc(a.name)}</span>`).join('')}</div>` : ''}</div>`
    : `<div class="label">${esc(E.date)} · ${esc(E.why || '')}</div><h1 style="margin:6px 0 18px">The verdict of history</h1>`}
    ${!campaign ? `<div class="card"><div class="label">History's verdict</div><h2 style="margin:4px 0 6px">${esc(modeVerdict(E)[0])}</h2><p class="muted" style="margin:0">${esc(modeVerdict(E)[1])}</p>
      ${S.mode === 'crisis' ? `<p style="margin:10px 0 0"><span class="chip ${E.crisisSuccess ? 'good' : 'bad'}">${E.crisisSuccess ? 'Goal met' : 'Goal missed'}</span> <span class="xs">${esc(S.crisis.goal)}</span></p>` : ''}
      ${S.mode === 'daily' ? `<p style="margin:10px 0 0"><b class="num" style="font-size:22px">${E.dailyScore}</b> <span class="muted">points today</span></p>` : ''}</div>` : ''}
    <div class="card"><h3>Confidence when you left</h3>${endMeters()}</div>
    ${share ? `<div class="card"><h3>Share your result</h3><pre class="share-card" id="share-text">${esc(share)}</pre><button class="btn" data-a="copyshare">Copy</button></div>` : ''}
    <div class="sticky-actions"><button class="btn" data-a="home">Title screen</button><button class="btn primary" data-a="${campaign ? 'again' : 'new'}" data-mode="${esc(S.mode === 'crisis' ? 'crisis' : 'campaign')}">${campaign ? 'Start new career' : 'New career'}</button></div>
  </div></div>`;
}

// Crisis and Daily runs have a fixed length, so the verdict reads the meters, not the career length.
function modeVerdict(E) {
  const m = meters(S), v = METERS.map(x => m[x.k]), avg = v.reduce((a, b) => a + b, 0) / 4, lo = Math.min(...v);
  const low = METERS[v.indexOf(lo)].label;
  if (ENDING_METER[E.detail]) return ['Removed before the end', `The ${METERS.find(x => x.k === ENDING_METER[E.detail]).label.toLowerCase()} got you first.`];
  if (lo >= 60) return ['The Safe Pair of Hands', 'Everyone is still speaking to you. Nobody quite knows how.'];
  if (avg >= 60 && lo >= 45) return ['The Steady Hand', 'No disasters, and nobody plotting. Openly.'];
  if (lo < 25) return ['Survived, Technically', `You made it to the end. The ${low.toLowerCase()} would rather you hadn't.`];
  if (avg < 45) return ['Hanging On', 'Still in the building, but only just.'];
  return ['The Juggler', 'Some groups happy, some plotting, nobody sure what happens next.'];
}

function endMeters() {
  const m = meters(S), H = S.conf?.hist || [];
  return `<div class="stack" style="margin-top:10px">${METERS.map(x => `<div><div class="row between"><span>${esc(x.label)}</span><b class="${mtone(m[x.k])}">${Math.round(m[x.k])}% · ${esc(moodWord(m[x.k]))}</b></div><div class="bar ${mtone(m[x.k])}"><i style="width:${m[x.k]}%"></i></div></div>`).join('')}</div>
    ${H.length > 2 ? `<div style="margin-top:12px">${lineChart(METERS.map(x => ({ label: x.label, color: MCOL[x.k], values: H.map(h => h[x.k]) })), { min: 0, max: 100, ticks: [0, 50, 100], h: 170, xLabel: i => monthShort(H[i]?.t ?? 0) })}</div>` : ''}`;
}

// ---------- career records ----------
function renderRecords() {
  const st = store.recordStats(DEFAULT_DIFFICULTY);
  const have = store.achievements();
  const tile = (k, v, sub) => `<div class="rtile"><span class="label">${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const who = r => r ? esc(r.pm) : '';
  app.innerHTML = `<div class="screen setup records-screen"><div class="wrap fadein" style="max-width:960px">
    <header class="row between" style="align-items:center;margin-bottom:14px"><div><div class="label">MANDATE</div><h1 style="margin:2px 0 0">Career records</h1></div><button class="btn ghost" data-a="${S ? 'backend' : 'home'}">${icon('back')} Back</button></header>
    ${!st ? `<div class="card"><p class="muted">No finished campaign careers yet. Your first premiership will set the record to beat.</p></div>` : `
    <div class="rtiles">
      ${tile('Longest premiership', tenureLong(st.longest.months), who(st.longest))}
      ${tile('Average premiership', tenureLong(Math.round(st.avg)), `${st.careers} career${st.careers === 1 ? '' : 's'}`)}
      ${tile('Total time in office', tenureLong(st.total))}
      ${tile('Most elections won', st.elections?.elections || 0, who(st.elections))}
      ${tile('Most challenges survived', st.challenges?.challengesWon || 0, who(st.challenges))}
      ${tile('Highest approval', st.approval ? st.approval.peakApproval + '%' : '–', who(st.approval))}
      ${tile('Best economic recovery', st.recovery?.recovery ? '+' + st.recovery.recovery + ' pts' : '–', who(st.recovery))}
      ${tile('Most common exit', esc(st.common?.reason || '–'), st.common ? `${st.common.n} of ${st.careers}` : '')}
    </div>
    <div class="card" style="margin-top:16px"><h3>Ten longest premierships</h3><div class="lb">${st.top.map((r, i) => `<div class="lbr"><span class="n">${i + 1}</span><span class="who"><b>${esc(r.pm)}</b><small><span class="party-dot" style="background:${esc(r.colour || '#888')}"></span>${esc(r.party)}</small></span><span class="t"><b>${tenureLong(r.months)}</b><small>${r.elections || 0} election${r.elections === 1 ? '' : 's'} won · ${esc(r.why || r.how || '')}</small></span></div>`).join('')}</div></div>`}
    <div class="card" style="margin-top:16px"><h3>Milestones</h3><p class="xs">Unlocked once, across all careers. They never make the next career easier.</p><div class="achs">${store.ACHIEVEMENTS.map(a => `<div class="ach ${have[a.id] ? 'on' : ''}"><b>${esc(a.name)}</b><small>${esc(a.desc)}</small>${have[a.id] ? `<small class="by">${esc(have[a.id].pm)}</small>` : ''}</div>`).join('')}</div></div>
  </div></div>`;
}

// ---------- cabinet ----------
function attr(label, v) { return `<div class="attr"><span>${label}<b class="num">${Math.round(v)}</b></span><div class="bar ${tone(v)}"><i style="width:${v}%"></i></div></div>`; }
const leanLabel = l => ['Left wing', 'Centre-left', 'Centre', 'Centre-right', 'Right wing'][l + 2];
// The minister's personality, and what they've been up to lately.
function persLine(p, short) {
  const P = personaOf(p);
  if (!P) return '';
  const log = short ? [] : (p.log || []).slice(-2).reverse();
  return `<div class="pers"><span class="chip">${esc(P.label)}</span><div class="xs">${esc(P.blurb)}</div>${log.length ? `<ul class="plog">${log.map(l => `<li>${esc(l.h)} <span class="xs">(${esc(l.c)})</span></li>`).join('')}</ul>` : ''}</div>`;
}
function sheetHTML() {
  const sh = ui.sheet;
  let inner = '';
  if (sh.k === 'menu') {
    inner = `<h2>Menu</h2><p class="muted">${esc(S.pm.name)} · ${esc(S.party.name)} · autosaved ${esc(G.dateLabel(S))}</p><div class="stack" style="margin-top:12px">
      <button class="btn block" data-a="records">Career records</button>
      <button class="btn block" data-a="exit">Save and return to title</button>
      <button class="btn block" data-a="theme">Theme: ${esc(themeNow())}</button>
      <a class="btn block" href="help.html">How to play</a>
      ${G.canCallEarly(S) ? '<button class="btn block" data-a="early">Call an early election</button>' : ''}
      ${S.mode === 'campaign' && !['campaign', 'preelection'].includes(S.phase) ? '<button class="btn block danger" data-a="stepdown">Step down as Prime Minister</button>' : ''}
      <button class="btn block ghost" data-a="closesheet">Close</button></div>`;
  } else if (sh.k === 'meter') inner = meterSheet(sh.m);
  else if (sh.k === 'desk') inner = `<div class="desk-head"><span></span><button class="btn ghost" data-a="closesheet" aria-label="Close">${icon('close')}</button></div>${mainCard()}`;
  else if (sh.k === 'surv') inner = survivalHeader();
  else if (sh.k === 'export') inner = `<h2>Export save</h2><p class="muted">Keep this text somewhere safe, or download it as a file. Import it on any device.</p><textarea class="input" id="exp-text" rows="6" readonly style="font:12px ui-monospace,monospace">${esc(store.exportText(S))}</textarea><div class="row" style="margin-top:10px"><button class="btn primary" data-a="copyexport">Copy</button><button class="btn" data-a="download">Download file</button><button class="btn ghost" data-a="closesheet">Close</button></div>`;
  else if (sh.k === 'import') inner = `<h2>Import a save</h2><p class="muted">Choose a save file or paste its text.</p><input type="file" id="imp-file" accept=".json,.txt,application/json" class="input"><textarea class="input" id="imp-text" rows="6" placeholder="Paste save text here" style="margin-top:10px;font:12px ui-monospace,monospace"></textarea><p class="xs" id="imp-err" style="color:var(--bad)"></p><div class="row"><button class="btn primary" data-a="doimport">Import</button><button class="btn ghost" data-a="closesheet">Close</button></div>`;
  else if (sh.k === 'loads') inner = savesHTML();
  else if (sh.k === 'diag') inner = diagHTML();
  return `<div class="sheet-bg" data-a="bgclose"><div class="sheet sheet-${esc(sh.k)}" data-k="${esc(sh.k)}" role="dialog" aria-modal="true">${inner}</div></div>`;
}

function diagHTML() {
  const d = S.diag;
  const thisMonth = S.log.filter(l => l.t >= S.turn - 1).slice(-60);
  const wc = G.winChance(S, 300);
  const tbl = (rows, cols) => `<table>${rows.map(r => `<tr>${cols.map(c => `<td>${esc(typeof c === 'function' ? c(r) : r[c])}</td>`).join('')}</tr>`).join('')}</table>`;
  return `<div class="diag"><div class="row between"><h2 style="font-family:var(--sans)">Diagnostics</h2><button class="btn ghost" data-a="closesheet">${icon('close')}</button></div>
    <p>Seed <b>${S.seed}</b> · RNG state ${S.rng} · turn ${S.turn} · phase ${esc(S.phase)} · mode ${esc(S.mode)} · difficulty ${esc(S.difficulty)} · save ${Math.round(JSON.stringify(S).length / 1024)} KB</p>
    <h3>Event selection (last draw: ${d.poolSize ?? 0} eligible)</h3>${tbl(d.weights || [], ['id', 'cat', r => 'w ' + r.w, r => r.p + '%'])}
    <h3>Pending consequences (${S.pending.length})</h3>${tbl(S.pending.slice().sort((a, b) => a.due - b.due).slice(0, 40), [p => 'due ' + p.due, p => p.direct || p.src?.ev, p => { const L = p.direct ? null : (G.LIB[p.src.ev]?.[p.src.base ? 'later' : 'opts']); const x = p.direct ? null : p.src.base ? L?.[p.src.l] : L?.[p.src.o]?.later?.[p.src.l]; return x ? (x.ev || x.note || 'effect') + ' · p ' + (typeof x.p === 'function' ? Math.round(x.p(S, p.ctx) * 100) + '% now' : Math.round((x.p ?? 1) * 100) + '%') : ''; }])}
    <h3>Last consequence checks</h3>${tbl(d.pendingChecks || [], ['from', 'what', r => r.p + '%', r => (r.fired ? 'fired' : 'averted')])}
    <h3>Indicator changes and causes (this and last month)</h3>${tbl(thisMonth.slice().reverse(), ['t', 'k', r => (r.d > 0 ? '+' : '') + r.d, 'c'])}
    <h3>Economy</h3><pre>${esc(JSON.stringify({ growth: S.econ.growth, potential: S.econ.potential, inflation: S.econ.inflation, unemployment: S.econ.unemployment, rate: S.econ.rate, avgRate: S.econ.avgRate, premium: S.econ.premium, confidence: S.econ.confidence, productivity: S.econ.prod, globalCycle: S.econ.global, shocks: { growth: S.econ.growthShock, inflation: S.econ.infShock, unemployment: S.econ.unShock }, revenue: S.econ.revenue, spending: S.econ.spending, deficitPct: S.econ.deficitPct, debtRatio: S.econ.debtRatio, emissions: S.econ.emissions, effectiveSpend: S.econ.eff, approvalTarget: d.approvalTarget, expectations: S.expect }, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v), 1))}</pre>
    <h3>Survival engine</h3><pre>${esc(JSON.stringify({ threat: G.threat(S).score, parts: G.threat(S).parts, pc: S.surv.pc, bb: S.surv.bb, bbStage: S.surv.bbStage, fatigue: S.surv.fatigue, plot: S.surv.plot, crises: S.surv.crises, cabinetConfidence: G.cabinetConfidence(S), queue: S.dynQ }, (k, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v), 1))}</pre>
    <h3>Election probability (300 simulations now)</h3><pre>${esc(JSON.stringify({ majority: wc.majority, hung: wc.hung, votingIntentionTerms: S.vi.terms, lastElection: d.lastElection, lastVote: d.lastVote, lastContest: d.lastContest }, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v), 1))}</pre>
    <h3>State history (last 6 months)</h3><pre>${esc(JSON.stringify(S.history.slice(-6), null, 0))}</pre>
    <button class="btn" data-a="diagoff">Turn diagnostics off</button></div>`;
}

// ---------- events ----------
function openCareer(s) {
  S = s; ui.budget = null; ui.elec = null; ui.picks = []; screen = 'game';
  view = 'office';
  render(); scrollTo(0, 0);
}
// Subtle notes for a new personal best and newly unlocked milestones.
function milestones() {
  if (S.mode !== 'campaign' || S.ended) return;
  const msgs = [];
  const best = store.bestFor(S.difficulty, S.id);
  if (best && S.turn > best.months && !S.surv.pbNote) { S.surv.pbNote = true; persist(); msgs.push(`New personal best: past ${tenureLong(best.months)}`); }
  for (const a of store.checkAchievements(S)) msgs.push(`Achievement unlocked: ${a.name}`);
  if (msgs.length) setTimeout(() => toasts(msgs), 2900);
}
function monthSummary(before) {
  if (!before || !S.history.length || S.ended) return;
  const H = S.conf?.hist || [], a = H[H.length - 2], b = H[H.length - 1];
  if (!a || !b) return;
  const parts = METERS.map(x => [x.label, Math.round(b[x.k] - a[x.k])]).filter(([, d]) => d).map(([l, d]) => `${l} ${d > 0 ? '+' : ''}${d}`);
  toast(`${G.dateLabel(S)}${parts.length ? ' · ' + parts.join(' · ') : ' · confidence steady'}`);
}

app.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a, v = t.dataset.v;
  if (a === 'bgclose') { if (ev.target === t) closeSheet(); return; }
  const u = ui.setup;
  switch (a) {
    case 'new': startSetup(t.dataset.mode); break;
    case 'again': { const p = S; startSetup('campaign'); Object.assign(ui.setup, { name: p.pm.name, party: p.party.name, colour: p.party.colour, ideology: p.party.ideology, difficulty: DEFAULT_DIFFICULTY, step: 0 }); renderSetup(); scrollTo(0, 0); break; }
    case 'records': ui.sheet = null; screen = 'records'; render(); scrollTo(0, 0); break;
    case 'backend': screen = 'game'; render(); scrollTo(0, 0); break;
    case 'continue': { const s = store.load(t.dataset.id); ui.sheet = null; if (s) openCareer(s); else toast('That save could not be loaded'); break; }
    case 'loads': ui.confirmDel = null; ui.sheet = { k: 'loads' }; renderTitle(); app.insertAdjacentHTML('beforeend', sheetHTML()); break;
    case 'import': ui.sheet = { k: 'import' }; if (screen === 'title') { renderTitle(); app.insertAdjacentHTML('beforeend', sheetHTML()); } else render(); break;
    case 'delask': ui.confirmDel = t.dataset.id; ui.sheet = { k: 'loads' }; renderTitle(); app.insertAdjacentHTML('beforeend', sheetHTML()); break;
    case 'delcancel': ui.confirmDel = null; ui.sheet = { k: 'loads' }; renderTitle(); app.insertAdjacentHTML('beforeend', sheetHTML()); break;
    case 'delsave': store.remove(t.dataset.id); ui.confirmDel = null; toast('Career deleted'); ui.sheet = store.listSaves().length ? { k: 'loads' } : null; renderTitle(); if (ui.sheet) app.insertAdjacentHTML('beforeend', sheetHTML()); break;
    case 'delall': for (const x of store.listSaves()) store.remove(x.id); ui.confirmDel = null; ui.sheet = null; toast('All saved careers deleted'); renderTitle(); break;
    case 'theme': { const order = ['auto', 'light', 'dark']; setTheme(order[(order.indexOf(themeNow()) + 1) % 3]); render(); if (screen === 'title') renderTitle(); break; }
    case 'ver': { ui.verTaps = (ui.verTaps || 0) + 1; if (ui.verTaps >= 5) { ui.diag = !ui.diag; store.pref.set('diag', ui.diag ? '1' : '0'); ui.verTaps = 0; toast(ui.diag ? 'Diagnostics on' : 'Diagnostics off'); renderTitle(); } break; }
    case 'home': screen = 'title'; S = null; ui.sheet = null; history.replaceState(null, '', location.pathname + location.search); render(); break;
    case 'colour': u.colour = v; renderSetup(); break;
    case 'crisis': u.crisis = v; renderSetup(); break;
    case 'look': u.look = +v; renderSetup(); break;
    case 'rname': u.name = randomIdentity().name; renderSetup(); break;
    case 'rcv': { let c; do c = CVS[Math.floor(Math.random() * CVS.length)]; while (c === u.cv); u.cv = c; renderSetup(); break; }
    case 'rlook': u.look = (u.look + 1 + Math.floor(Math.random() * (LOOKS - 1))) % LOOKS; renderSetup(); break;
    case 'shuffle': { const daily = u.mode === 'daily'; Object.assign(u, randomIdentity(daily ? { ideology: 'centrist' } : {}));
      if (!daily) u.seed = rand32(); if (u.mode === 'crisis') u.crisis = G.CRISES[Math.floor(Math.random() * G.CRISES.length)].id; autoPicks(); renderSetup(); break; }
    case 'custom': u.step = 1; renderSetup(); scrollTo(0, 0); break;
    case 'takeoffice': { if (u.step === 1) { u.name = document.getElementById('f-name')?.value ?? u.name; u.party = document.getElementById('f-party')?.value ?? u.party; } const s = previewState(); G.startTerm(s, []); ui.setup = null; openCareer(s); persist(); break; }
    case 'sback': u.step--; renderSetup(); break;
    case 'nav': ui.sheet = null; render(); break;
    case 'selopt': { ui.sel = +v; render(); document.querySelector('.confirm')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break; }
    case 'choose': { if (S.phase === 'campaign') G.campaignChoose(S, +v); else G.choose(S, +v); persist(); render(); deskTop(); break; }
    case 'proceed': { const before = { ...S.ind }; const turn = S.turn; G.proceed(S); persist(); if (S.turn !== turn) ui.sheet = null; render(); deskTop(); if (S.turn !== turn) { monthSummary(before); milestones(); } break; }
    case 'campnext': G.campaignNext(S); persist(); render(); deskTop(); break;
    case 'campaign': G.beginCampaign(S); persist(); render(); deskTop(); break;
    case 'skipcount': if (ui.elec) { ui.elec.k = 450; ui.elec.done = true; clearInterval(ui.elec.timer); ui.elec.timer = null; } render(); break;
    case 'afterelection': G.afterElection(S); ui.elec = null; ui.sheet = null; if (S.phase === 'manifesto') G.startTerm(S, []); persist(); render(); scrollTo(0, 0); break;
    case 'meter': ui.sheet = { k: 'meter', m: v }; render(); break;
    case 'tobrief': ui.sheet = { k: 'desk' }; ui.sel = null; render(); break;
    case 'survopen': ui.sheet = { k: 'surv' }; render(); break;
    case 'menu': ui.sheet = { k: 'menu' }; render(); break;
    case 'diag': ui.sheet = { k: 'diag' }; render(); break;
    case 'diagoff': ui.diag = false; store.pref.set('diag', '0'); ui.sheet = null; render(); break;
    case 'closesheet': closeSheet(); break;
    case 'exit': persist(); screen = 'title'; S = null; ui.sheet = null; history.replaceState(null, '', location.pathname + location.search); render(); break;
    case 'export': ui.sheet = { k: 'export' }; render(); break;
    case 'copyexport': try { await navigator.clipboard.writeText(document.getElementById('exp-text').value); toast('Save copied'); } catch { document.getElementById('exp-text').select(); toast('Select the text and copy it'); } break;
    case 'download': { try { const blob = new Blob([store.exportText(S)], { type: 'application/json' }); const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `mandate-${S.pm.name.replace(/\W+/g, '-').toLowerCase()}-${G.dateLabel(S).replace(' ', '-').toLowerCase()}.json`; document.body.appendChild(link); link.click(); link.remove(); } catch { toast('Downloads are blocked here: use Copy'); } break; }
    case 'doimport': {
      const err = document.getElementById('imp-err');
      try {
        const f = document.getElementById('imp-file').files[0];
        const txt = f ? await f.text() : document.getElementById('imp-text').value;
        const s = store.importText(txt); store.save(s, G.dateLabel(s)); ui.sheet = null; openCareer(s); toast('Save imported');
      } catch (e) { err.textContent = e.message || 'Could not read that save.'; }
      break;
    }
    case 'early': ui.sheet = null; G.callEarly(S); persist(); view = 'office'; render(); break;
    case 'stepdown': if (t.dataset.confirm === '1' || ui.confirmStep) { ui.confirmStep = false; ui.sheet = null; G.retire(S); persist(); render(); } else { ui.confirmStep = true; t.textContent = 'Tap again to confirm'; } break;
    case 'copyshare': try { await navigator.clipboard.writeText(document.getElementById('share-text').textContent); toast('Copied'); } catch { toast('Select the text to copy it'); } break;
  }
});

app.addEventListener('input', ev => {
  const el = ev.target;
  if (el.id === 'f-name' && ui.setup) ui.setup.name = el.value;
  if (el.id === 'f-party' && ui.setup) ui.setup.party = el.value;
});

addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); } });

// ---------- boot ----------
function boot(data) {
  const id = data?.id;
  const s = id ? store.load(id) : null;
  if (s) { view = data.view || 'office'; openCareer(s); } else render();
}
try { if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(boot); else boot(hot?.data ?? null);
