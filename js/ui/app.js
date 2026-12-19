// MANDATE user interface. Reads the game state and calls the engine API; never
// changes the simulation directly. Plain template strings, re-rendered per view.
import * as G from '../engine/game.js';
import { IND_KEYS, IND_LABEL, SVC_KEYS, SVC_LABEL, fmtBn, round1, dateOf, MONTHS } from '../engine/core.js';
import { IDEOLOGIES, PARTY_COLOURS, DIFFICULTY, DEFAULT_DIFFICULTY, MANIFESTO, ROLES, GROUPS, FACTIONS, REGIONS } from '../data/world.js';
import { BUDGET_LABEL, LIMITS } from '../engine/economy.js';
import { groupApprovals, factionAvg } from '../engine/politics.js';
import { PART_LABEL } from '../engine/legacy.js';
import { LIBRARY_STATS } from '../data/scenarios/index.js';
import { spark, lineChart, hemicycle, ring } from './charts.js';
import * as store from './store.js';
import { statusQuip, comicSummary, shareText } from '../engine/wit.js';
import { personaOf } from '../data/personas.js';
import { officeScene } from './scene.js';
import { randomIdentity, autoManifesto, bust, LOOKS, CVS, partyFor } from './identity.js';
import { fill } from '../engine/events.js';
import { METERS, meters, moodWord, meterRead, extremes, ENDING_METER, tone as mtone } from '../engine/confidence.js';

const VERSION = '2.2.0';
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
const icon = (k, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

// ---------- app state ----------
let S = null;
let screen = 'title';
let view = 'office';
const ui = { setup: null, budget: null, elec: null, sheet: null, diag: false };
try { ui.diag = new URLSearchParams(location.search).has('diag') || store.pref.get('diag') === '1'; } catch {}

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
  if (screen === 'title') return renderTitle();
  if (screen === 'setup') return renderSetup();
  if (screen === 'records') return renderRecords();
  if (!S) { screen = 'title'; return renderTitle(); }
  if (S.phase === 'ended') return renderEnd();
  if (S.phase === 'result') return renderElection();
  if (S.phase === 'manifesto' && S.term > 1) return renderManifestoScreen();
  renderGame();
}

// ---------- title ----------
function renderTitle() {
  const saves = store.listSaves();
  const last = saves.find(x => !x.ended);
  app.innerHTML = `<div class="title screen">
    ${chamberArt()}
    <div class="hero fadein">
      <img class="emblem" src="icons/icon.svg" alt="" width="76" height="76">
      <div class="wordmark">MAND<b>A</b>TE</div>
      <p class="tagline">A political survival comedy.<span>Running a country is easy. Keeping your job is harder.</span></p>
      <div class="menu">
        ${last ? `<button class="btn primary" data-a="continue" data-id="${esc(last.id)}">Continue<small>${esc(last.pm)} · ${esc(last.label || '')}</small></button>` : ''}
        <button class="btn ${last ? '' : 'primary'}" data-a="new" data-mode="campaign">New career<small>Campaign</small></button>
        <button class="btn" data-a="new" data-mode="crisis">Crisis Mode<small>24 months</small></button>
        <button class="btn" data-a="new" data-mode="daily">Daily Mandate<small>${esc(G.dailyKey())}</small></button>
        ${saves.length ? `<button class="btn" data-a="loads">Saved careers<small>${saves.length}</small></button>` : ''}
        <button class="btn" data-a="import">Import a save</button>
        <a class="btn" href="help.html">How to play<small>Guide</small></a>
      </div>
      ${(() => { const st = store.recordStats(DEFAULT_DIFFICULTY); if (!st) return ''; return `<div class="records"><div class="label">Longest in office</div>${st.top.slice(0, 3).map((r, i) => `<div class="rec"><span class="n">${i + 1}</span><span class="who"><b>${esc(r.pm)}</b><small>${esc(r.party)}</small></span><b class="t">${tenureShort(r.months)}</b></div>`).join('')}<button class="btn ghost rec-link" data-a="records">All career records</button></div>`; })()}
    </div>
    <div class="foot"><span>${LIBRARY_STATS.playable} scenarios · ${LIBRARY_STATS.storylines} storylines · all characters fictional</span>
      <span><button data-a="theme">Theme: ${esc(themeNow())}</button> · <button data-a="ver">v${VERSION}${ui.diag ? ' · diagnostics on' : ''}</button></span></div>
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
// Preview the country, keep the party name clear of the opposition's, and choose five reachable promises.
function autoPicks() {
  const u = ui.setup;
  for (let i = 0; i < 8; i++) { u.preview = previewState(); if (u.preview.opp.name !== u.party) break; u.party = partyFor(u.ideology); }
  u.picks = autoManifesto(u.preview, u.ideology); u.pickKey = u.seed + ':' + u.ideology + ':' + u.crisis;
}
const DICE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="1.8"/><g fill="currentColor"><circle cx="8.5" cy="8.5" r="1.5"/><circle cx="15.5" cy="15.5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="15.5" cy="8.5" r="1.5"/><circle cx="8.5" cy="15.5" r="1.5"/></g></svg>';
function renderIntro() {
  const u = ui.setup, p = u.preview, cr = G.CRISES.find(c => c.id === u.crisis);
  const label = { campaign: 'New career', crisis: 'Crisis Mode', daily: 'Daily Mandate ' + G.dailyKey() }[u.mode];
  const mani = u.picks.map(id => MANIFESTO.find(m => m.id === id)).filter(Boolean);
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
        <p class="intro-party"><i></i>Leader of the ${esc(u.party.replace(/^the /i, ''))} · <span style="white-space:nowrap">${esc(IDEOLOGIES[u.ideology].label)}</span></p>
        <div class="intro-row"><span class="label">CV</span><em>${esc(u.cv)}</em><button class="dice-btn" data-a="rcv" aria-label="Another CV">${DICE}</button></div>
        ${u.mode === 'crisis' ? `<div class="intro-row"><span class="label">Crisis</span><b>${esc(cr.label)}</b></div>` : ''}
        ${u.mode === 'daily' ? `<p class="xs" style="margin:8px 0 0">Everyone plays the same country and the same events today. Only your name is yours.</p>` : ''}
        <div class="intro-mani"><span class="label">Manifesto</span><div>${mani.map(m => `<span class="chip">${esc(m.label)}</span>`).join('')}</div></div>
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
  const steps = `<div class="steps">${[1, 2, 3].map(i => `<i class="${i <= u.step ? 'on' : ''}"></i>`).join('')}</div>`;
  const head = (t, sub) => `<header><button class="btn ghost" data-a="sback" aria-label="Back">${icon('back')}</button><div><div class="label">${esc({ campaign: 'New career', crisis: 'Crisis Mode', daily: 'Daily Mandate ' + G.dailyKey() }[u.mode])}</div><h2>${t}</h2>${sub ? `<p class="muted" style="margin:4px 0 0">${sub}</p>` : ''}</div></header>${steps}`;
  let body = '';
  if (u.step === 0) { app.innerHTML = `<div class="screen setup"><div class="wrap" style="max-width:560px">${renderIntro()}</div></div>`; return; }
  if (u.step === 1) {
    body = `${head('Your political career', u.mode === 'daily' ? 'Everyone plays the same country and the same challenges today. Only your name is yours.' : 'Who you are and what you stand for.')}
      <div class="card">
        <div class="field"><label for="f-name">Prime Minister’s name</label><input class="input" id="f-name" autocomplete="off" maxlength="40" placeholder="e.g. Eleanor Marsh" value="${esc(u.name)}"></div>
        <div class="field"><label for="f-party">Party name</label><input class="input" id="f-party" autocomplete="off" maxlength="40" placeholder="e.g. Civic Union" value="${esc(u.party)}"></div>
        <div class="field"><label>Likeness</label><div class="looks">${Array.from({ length: LOOKS }, (_, i) => `<button data-a="look" data-v="${i}" aria-label="Likeness ${i + 1}" aria-pressed="${u.look === i}">${bust(i, u.colour, 56)}</button>`).join('')}</div></div>
        <div class="field"><label>Party colour</label><div class="swatches">${PARTY_COLOURS.map(c => `<button data-a="colour" data-v="${c}" aria-label="Colour ${c}" aria-pressed="${u.colour === c}" style="background:${c}"></button>`).join('')}</div></div>
        ${u.mode === 'daily' ? '' : `<div class="field"><label>Political ideology</label><div class="ideo">${Object.entries(IDEOLOGIES).map(([k, v]) => `<button data-a="ideo" data-v="${k}" aria-pressed="${u.ideology === k}"><b>${v.label}</b><span>${v.blurb}</span></button>`).join('')}</div>
          <p class="xs" style="margin-top:8px">Ideology shapes your voters, your party’s factions and what they expect. None has an in-built advantage.</p></div>
`}
        ${u.mode === 'crisis' ? `<div class="field"><label>Crisis</label><div class="ideo">${G.CRISES.map(c => `<button data-a="crisis" data-v="${c.id}" aria-pressed="${u.crisis === c.id}"><b>${esc(c.label)}</b><span>${esc(c.blurb)}</span></button>`).join('')}</div></div>` : ''}
      </div>
      <div class="sticky-actions"><button class="btn primary" data-a="s2">See the country you inherit</button></div>`;
  } else if (u.step === 2) {
    const p = previewState();
    u.preview = p;
    const maj = p.parl.gov - (450 - p.parl.gov);
    body = `${head(`The ${esc(p.country.adj)} inheritance`, `${esc(p.country.name)}, capital ${esc(p.country.capital)}. ${u.mode === 'crisis' ? esc(G.CRISES.find(c => c.id === u.crisis).goal) : 'Every new career deals a different hand.'}`)}
      <div class="card">
        <div class="facts">
          <div><span class="label">Growth</span><b>${pct1(p.econ.growth)}</b></div>
          <div><span class="label">Inflation</span><b>${pct1(p.econ.inflation)}</b></div>
          <div><span class="label">Unemployment</span><b>${pct1(p.econ.unemployment)}</b></div>
          <div><span class="label">National debt</span><b>${Math.round(p.econ.debtRatio)}% <small class="xs">of GDP</small></b></div>
          <div><span class="label">Deficit</span><b>${pct1(p.econ.deficitPct)}</b></div>
          <div><span class="label">Majority</span><b>${maj > 0 ? maj : 'None'}</b></div>
          <div><span class="label">Public services</span><b>${Math.round(p.ind.services)}</b></div>
          <div><span class="label">Social stability</span><b>${Math.round(p.ind.stability)}</b></div>
        </div>
        <p class="muted" style="margin:16px 0 0">The opposition is the <b>${esc(p.opp.name)}</b>, led by ${esc(p.opp.leader)}. ${p.ind.services < 45 ? 'Public services are already under strain.' : p.econ.debtRatio > 95 ? 'The public finances leave little room.' : p.econ.growth < 0.8 ? 'The economy is sluggish.' : 'The economy is in reasonable shape, for now.'}</p>
      </div>
      <div class="sticky-actions">${u.mode === 'daily' ? '' : `<button class="btn" data-a="reroll">Different country</button>`}<button class="btn primary" data-a="s3">Write the manifesto</button></div>`;
  } else {
    body = `${head('Your manifesto', 'Choose five promises. They are measured and tracked; voters will remember.')}
      ${manifestoPicker(u.picks, u.preview)}
      <div class="sticky-actions"><span class="muted" style="margin-right:auto;align-self:center">${u.picks.length} of 5 chosen</span><button class="btn primary" data-a="enter" ${u.picks.length === 5 ? '' : 'disabled'}>Enter office</button></div>`;
  }
  app.innerHTML = `<div class="screen setup"><div class="wrap fadein" style="max-width:820px">${body}</div></div>`;
}
function manifestoPicker(picks, s) {
  return `<div class="grid g2">${MANIFESTO.map(m => `<button class="promise" data-a="pick" data-v="${m.id}" aria-pressed="${picks.includes(m.id)}"><b>${esc(m.label)}</b><span>${esc(m.detail)}${s ? ' · ' + esc(startingNote(m.id, s)) : ''}</span></button>`).join('')}</div>`;
}
function startingNote(id, s) {
  const e = s.econ;
  return { debt: `now ${Math.round(e.debtRatio)}%`, health: `score ${Math.round(s.svc.health)}`, jobs: `now ${pct1(e.unemployment)}`, housing: `score ${Math.round(s.svc.housing)}`, education: `score ${Math.round(s.svc.education)}`, crime: `score ${Math.round(s.svc.safety)}`, tax: `now ${s.budget.incomeTax}%`, transport: `score ${Math.round(s.svc.transport)}`, carbon: 'from today', growth: `now ${pct1(e.growth)}`, balance: `deficit ${pct1(e.deficitPct)}`, standing: `now ${Math.round(s.ind.influence)}` }[id];
}

function renderManifestoScreen() {
  ui.picks ||= [];
  app.innerHTML = `<div class="screen setup"><div class="wrap fadein" style="max-width:820px">
    <header><div><div class="label">Term ${S.term} · ${esc(G.dateLabel(S))}</div><h2>A new manifesto</h2><p class="muted" style="margin:4px 0 0">You have a fresh mandate. Choose five promises for the next five years; progress is measured from today.</p></div></header>
    ${manifestoPicker(ui.picks, S)}
    <div class="sticky-actions"><span class="muted" style="margin-right:auto;align-self:center">${ui.picks.length} of 5 chosen</span><button class="btn primary" data-a="newterm" ${ui.picks.length === 5 ? '' : 'disabled'}>Begin term ${S.term}</button></div>
  </div></div>`;
}

// ---------- game shell ----------
function renderGame() {
  const views = { office: renderOffice, cabinet: renderCabinet, news: renderNews, career: renderCareer };
  if (!views[view]) view = 'office';
  const d = dateOf(S);
  const badge = { office: ['brief', 'preelection', 'campaign', 'quiet'].includes(S.phase) && view !== 'office' };
  app.innerHTML = `<div class="shell">
    <nav class="nav" aria-label="Sections">${[['office', 'Office'], ['cabinet', 'Cabinet'], ['news', 'News'], ['career', 'Career']].map(([k, l]) => `<button data-a="nav" data-v="${k}" ${view === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${l}</span>${badge[k] ? '<i class="badge"></i>' : ''}</button>`).join('')}</nav>
    <header class="topbar"><div class="in">
      <span class="brand">MAND<b>A</b>TE</span>
      <span class="chip party-chip"><span class="party-dot"></span>${esc(S.party.name)}</span>
      <div class="when"><b>${MONTHS[d.month]} ${d.year}</b><span class="xs">${S.mode === 'crisis' ? `Crisis · month ${S.turn + 1} of ${S.crisis.turns}` : S.mode === 'daily' ? `Daily · month ${S.turn + 1} of ${S.daily.turns}` : `${S.turn ? tenureShort(S.turn) + ' in office' : 'First month'} · Term ${S.term}`}</span></div>
      ${ui.diag ? `<button class="iconbtn" data-a="diag" aria-label="Diagnostics">${icon('diag')}</button>` : ''}
      <button class="iconbtn" data-a="menu" aria-label="Menu">${icon('menu')}</button>
    </div></header>
    <main class="main"><div class="wrap">${views[view]()}</div></main>
  </div>${ui.sheet ? sheetHTML() : ''}`;
  if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
}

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
  const cc = G.cabinetConfidence(S);
  const m = (label, word, tone2, pct) => `<div class="sm"><span>${label}</span><b class="${tone2}">${word}</b>${pct !== undefined ? `<div class="bar ${tone2}"><i style="width:${Math.max(3, pct)}%"></i></div>` : ''}</div>`;
  return `<details class="surv ${t.rank >= 3 ? t.tone : ""}" id="surv" ${ui.survOpen ? 'open' : ''}>
    <summary>
      <div class="tio"><span class="label">Time in office</span><b>${S.turn ? tenureLong(S.turn) : 'First month'}</b><small>${best ? (beat ? '<span class="chip good">New personal best</span>' : `Personal best: ${tenureLong(best.months)}`) : 'Your first premiership'}${V.lameDuck ? ' · <span class="chip">Standing down</span>' : ''}</small></div>
      <div class="lead"><small class="more">${ui.survOpen ? 'Hide' : 'What’s going on?'}</small></div>
      <p class="quip">${esc(statusQuip(S, t))}</p>
      ${t.rank >= 3 && t.why[0] ? `<p class="danger">${esc(t.why[0])}</p>` : ''}
    </summary>
    <div class="surv-body">
      <ul class="why">${why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
      <div class="sms">
        ${m('Political capital', `${Math.round(V.pc)} · ${WORDS.pc(V.pc, D.pcMax)}`, V.pc >= D.pcMax * 0.3 ? 'good' : V.pc >= 8 ? 'warn' : 'bad', V.pc / D.pcMax * 100)}
        ${m('Fatigue', WORDS.fat(V.fatigue), V.fatigue < 22 ? 'good' : V.fatigue < 35 ? 'warn' : 'bad')}
      </div>
      ${crises.length ? `<div class="crises">${crises.map(c => `<span class="chip ${c.stage >= 4 ? 'bad' : c.stage >= 2 ? 'warn' : ''}">${esc(G.CRISIS_AREAS[c.area].label)} · ${esc(G.STAGES[c.stage].toLowerCase())}</span>`).join('')}</div>` : ''}
      <p class="xs">Political capital pays for controversial votes, reshuffles and deals with rebels. It grows when you are popular and your party is united.</p>
    </div>
  </details>`;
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
  const H = S.conf?.hist || [], log = [...(S.conf?.log[k] || [])].reverse().slice(0, 12);
  return `<div class="msheet"><div class="row between"><div><span class="label">${esc(x.label)}</span><h2 style="margin:2px 0 0">${esc(moodWord(v))}</h2></div><b class="mbig ${mtone(v)}">${Math.round(v)}%</b></div>
    <div class="bar ${mtone(v)}" style="margin:10px 0"><i style="width:${v}%"></i></div>
    <p class="mread">${esc(meterRead(k, v))}</p>
    ${H.length > 2 ? lineChart([{ label: x.label, color: MCOL[k], values: H.map(h => h[k]) }], { min: 0, max: 100, ticks: [0, 50, 100], h: 140, xLabel: i => monthShort(H[i]?.t ?? 0) }) : ''}
    <h3 style="margin-top:14px">Recent impact</h3>
    ${log.length ? `<div class="impacts">${log.map(l => `<div class="imp"><span class="chip ${l.d > 0 ? 'good' : 'bad'}">${l.d > 0 ? '▲ +' : '▼ '}${l.d}</span><span class="ih">${esc(l.h)}</span><span class="xs">${esc(monthShort(l.t))}</span></div>`).join('')}</div>` : '<p class="muted">Nothing has moved this yet. Your decisions will show here.</p>'}
    <button class="btn ghost" style="margin-top:12px" data-a="closesheet">Close</button></div>`;
}

function renderOffice() {
  return `<div class="office-grid office-v2">
    <div class="o-scene">${sceneHTML()}</div>
    <div class="o-main" id="o-main">${mainCard()}</div>
    <aside class="stack o-side">${S.mode === 'campaign' ? survivalHeader() : ''}${sideColumn()}</aside>
  </div>`;
}

function sceneHTML() {
  const m = meters(S), H = S.conf?.hist || [], prev = H.length > 1 ? H[H.length - 2] : null;
  const deltas = Object.fromEntries(METERS.map(x => [x.k, prev ? Math.round(m[x.k] - prev[x.k]) : 0]));
  const t = S.mode === 'campaign' ? G.threat(S) : null, danger = !!(t && t.rank >= 3 && t.why[0]);
  const p = S.phase, e = (p === 'brief' || p === 'campaign') ? G.currentEvent(S) : null;
  const n = S.queue.length, k = S.qi + 1;
  const banner = p === 'brief' && e ? { kicker: n > 1 ? `On your desk · ${k} of ${n}` : 'On your desk', title: e.title }
    : p === 'campaign' ? { kicker: 'The campaign', title: e?.title || 'Election campaign' }
    : p === 'outcome' ? { kicker: 'Decision taken', title: S.outcome?.title || 'See what happened' }
    : p === 'quiet' ? { kicker: 'A quiet month', title: 'Nothing urgent tonight' }
    : p === 'preelection' ? { kicker: 'General election', title: 'Parliament is dissolved' } : null;
  return officeScene({ m, deltas, danger, dangerText: danger ? t.why[0] : '', turn: S.turn,
    tenure: S.turn ? `${tenureLong(S.turn)} in office` : 'First month', capital: S.country.capital,
    colour: S.party.colour, party: S.party.name, pm: S.pm.name, banner });
}

function mainCard() {
  const p = S.phase;
  if (p === 'brief' || (p === 'campaign' && !S.outcome)) return briefingCard();
  if (p === 'outcome' || (p === 'campaign' && S.outcome)) return outcomeCard();
  if (p === 'quiet') return `<div class="card fadein"><h2 style="margin-bottom:10px">A quiet month in ${esc(S.country.capital)}</h2><p class="muted">No crisis demands your attention. A good moment to check on your cabinet, or simply to enjoy it while it lasts.</p><button class="btn primary" data-a="proceed">Continue to next month</button></div>`;
  if (p === 'preelection') return electionBrief();
  if (p === 'manifesto') return `<div class="card"><button class="btn primary" data-a="nav" data-v="office">Choose a manifesto</button></div>`;
  return `<div class="card"><p>Nothing to do. <button class="btn" data-a="proceed">Continue</button></p></div>`;
}

function titleOf(def, ctx) {
  try { return fill(S, def.title, ctx || {}); } catch { return ''; }
}

function briefingCard() {
  const e = G.currentEvent(S);
  if (!e) return `<div class="card"><button class="btn primary" data-a="proceed">Continue</button></div>`;
  const item = S.queue[S.qi];
  const from = item.ctx?.from ? G.LIB[item.ctx.from] : null;
  const n = S.queue.length, k = S.qi + 1;
  return `<article class="card brief fadein">
    <div class="head">
      <div class="meta"><span class="chip">${esc(e.cat)}</span>${from ? `<span class="chip warn" title="A consequence of an earlier decision">Follows: ${esc(titleOf(from, item.ctx).replace(/\{[^}]+\}/g, '').slice(0, 42))}</span>` : ''}${S.phase === 'campaign' ? `<span class="chip gold">Campaign · ${k} of ${n}</span>` : n > 1 ? `<span class="xs">Briefing ${k} of ${n}</span>` : ''}</div>
      <h2>${esc(e.title)}</h2>
    </div>
    <div class="body"><p>${esc(e.text)}</p></div>
    ${e.bg ? `<details><summary>Background</summary><p class="muted" style="margin:6px 0 0">${esc(e.bg)}</p></details>` : ''}
    ${e.advice ? `<div class="advice"><span class="avatar" style="background:var(--navy-3)">${initials(e.advice.name)}</span><div><b>${esc(e.advice.name)}</b> <span class="xs">${esc(e.advice.role)}</span><br>${esc(e.advice.tone)} the minister recommends: <b>“${esc(e.advice.label)}”</b></div></div>` : ''}
    ${optionsHTML(e)}
  </article>`;
}

// Options: tap to select, then confirm. One tap never commits a decision by accident.
const LETTERS = 'ABCDEF';
function optionsHTML(e) {
  const key = `${S.turn}:${S.qi}:${e.id}`;
  if (ui.selKey !== key) { ui.selKey = key; ui.sel = null; }
  const sel = e.opts.find(o => o.i === ui.sel);
  return `<div class="decide">
    <div class="decide-h"><b>Your decision</b><span>Choose one of ${e.opts.length} options</span></div>
    <div class="opts" role="radiogroup" aria-label="Options">${e.opts.map((o, j) => `<button class="opt ${e.advice?.idx === o.i ? 'advised' : ''} ${ui.sel === o.i ? 'sel' : ''}" data-a="selopt" data-v="${o.i}" role="radio" aria-checked="${ui.sel === o.i}">
      <span class="ltr" aria-hidden="true">${LETTERS[j]}</span>
      <span class="ob"><span class="l">${esc(o.label)}</span>${e.advice?.idx === o.i ? '<span class="adv">Minister’s advice</span>' : ''}${o.hints.length ? `<span class="chips">${o.hints.map(h => `<span class="chip ${h.c}">${esc(h.t)}</span>`).join('')}</span>` : ''}</span>
      <span class="radio" aria-hidden="true"></span></button>`).join('')}</div>
    <div class="confirm">${sel ? `<button class="btn primary block" data-a="choose" data-v="${sel.i}">Confirm ${LETTERS[e.opts.indexOf(sel)]}: ${esc(sel.label)}</button>` : `<p class="xs">Tap an option to select it, then confirm.</p>`}</div>
  </div>`;
}

function outcomeCard() {
  const o = S.outcome;
  const main = o.changes.filter(c => !c.faction && c.k !== 'campaign');
  const fac = o.changes.filter(c => c.faction);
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
    ${fac.length ? `<details><summary class="xs">Party reaction</summary><div class="changes">${fac.map(c => `<div class="chg"><span>${esc(c.label)}</span><b class="${c.d > 0 ? 'up' : 'down'}">${c.d > 0 ? 'Pleased' : 'Unhappy'}</b></div>`).join('')}</div></details>` : ''}
    <p class="xs">Not every consequence is visible yet.</p>
    <button class="btn primary" data-a="${S.phase === 'campaign' ? 'campnext' : 'proceed'}">${S.phase === 'campaign' ? (last ? 'Go to the polls' : 'Next campaign decision') : last ? 'End the month' : 'Next briefing'}</button>
  </article>`;
}

function sideColumn() {
  const devs = S.developments.slice(-4).reverse();
  const news = S.news.slice(0, 4);
  const mani = G.manifestoDefs(S);
  return `${devs.length ? `<div class="card"><h3 style="margin-bottom:6px">Recent developments</h3><div class="list">${devs.map(d => `<div class="dev"><b>${esc(d.text)}</b></div>`).join('')}</div></div>` : ''}
  <div class="card"><div class="row between"><h3>Headlines</h3><button class="btn ghost xs" data-a="nav" data-v="news">All news</button></div><div class="list">${news.map(headlineHTML).join('') || '<p class="muted">The press is waiting.</p>'}</div></div>
  <div class="card"><div class="row between"><h3>Manifesto</h3><button class="btn ghost xs" data-a="nav" data-v="career">Details</button></div>
    <div class="stack" style="margin-top:8px">${mani.map(m => { const v = m.measure(S) * 100; return `<div><div class="row between xs"><span style="color:var(--ink)">${esc(m.label)}</span><span>${Math.round(v)}%</span></div><div class="bar ${v >= 99 ? 'good' : v > 40 ? 'warn' : 'bad'}"><i style="width:${v}%"></i></div></div>`; }).join('')}</div></div>`;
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
      <div><h3>Manifesto record</h3><div class="stack" style="margin-top:8px">${b.manifesto.map(m => `<div><div class="row between xs"><span style="color:var(--ink)">${esc(m.label)}</span><span>${m.p >= 0.999 ? 'Delivered' : Math.round(m.p * 100) + '%'}</span></div><div class="bar ${m.p >= 0.999 ? 'good' : m.p > 0.4 ? 'warn' : 'bad'}"><i style="width:${m.p * 100}%"></i></div></div>`).join('')}</div></div>
      <div><h3>Confidence going into the campaign</h3>${meterGrid()}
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
    <header class="row between" style="align-items:center;margin-bottom:14px"><div><div class="label">MANDATE</div><h1 style="margin:2px 0 0">Career records</h1></div><button class="btn ghost" data-a="${S?.ended ? 'backend' : 'home'}">${icon('back')} Back</button></header>
    ${!st ? `<div class="card"><p class="muted">No finished campaign careers yet. Your first premiership will set the record to beat.</p></div>` : `
    <div class="rtiles">
      ${tile('Longest premiership', tenureLong(st.longest.months), who(st.longest))}
      ${tile('Average premiership', tenureLong(Math.round(st.avg)), `${st.careers} career${st.careers === 1 ? '' : 's'}`)}
      ${tile('Total time in office', tenureLong(st.total))}
      ${tile('Most elections won', st.elections?.elections || 0, who(st.elections))}
      ${tile('Most challenges survived', st.challenges?.challengesWon || 0, who(st.challenges))}
      ${tile('Most promises delivered', st.pledges?.pledges || 0, who(st.pledges))}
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
function renderCabinet() {
  const deptPerf = role => ({ chancellor: ['Economy', S.ind.economy], home: ['Public safety', S.svc.safety], foreign: ['Global influence', S.ind.influence], health: ['Healthcare', S.svc.health], education: ['Education', S.svc.education], defence: ['Global influence', S.ind.influence], transport: ['Transport', S.svc.transport], environment: ['Environment', S.svc.environment] }[role]);
  const relText = r => (r >= 70 ? 'Close ally' : r >= 50 ? 'Supportive' : r >= 32 ? 'Cool' : 'Hostile');
  return `<div class="sec-h" style="margin-top:4px"><h2>Cabinet</h2><span class="xs">Party loyalty ${Math.round(S.ind.loyalty)} · ${S.reshuffles.filter(t => S.turn - t < 12).length} changes this year</span></div>
  <div class="grid g3">${Object.keys(ROLES).map(role => {
    const p = G.minister(S, role); const [dl, dv] = deptPerf(role);
    const settling = S.turn - p.since < 3;
    return `<div class="card minister"><div class="top"><span class="avatar">${initials(p.name)}</span><div><b>${esc(p.name)}</b><div class="xs">${esc(ROLES[role].label)} · ${leanLabel(p.lean)} · ${p.exp} yrs in parliament</div></div></div>
      ${persLine(p)}
      <div class="attrs">${attr('Competence', p.comp)}${attr('Loyalty', p.loy)}${attr('Ambition', p.amb)}${attr('Integrity', p.integ)}${attr('Popularity', p.pop)}${attr(esc(dl), dv)}</div>
      <div class="row between"><span class="rel">Relationship: <b>${relText(p.rel)}</b>${settling ? ' · <span class="chip warn">Settling in</span>' : ''}${p.amb > 75 && p.loy < 45 ? ' · <span class="chip bad">Leadership ambitions</span>' : ''}</span>
      <button class="btn" data-a="reshuffle" data-v="${role}" ${['campaign', 'preelection'].includes(S.phase) ? 'disabled' : ''}>Reshuffle</button></div></div>`;
  }).join('')}</div>
  <div class="sec-h"><h2>The party</h2><span class="xs">Factions react to the tags of your decisions</span></div>
  <div class="card"><div class="stack">${S.factions.map(f => `<div><div class="row between"><b>${esc(f.name)}</b><span class="xs">${Math.round(f.share * 100)}% of MPs · support ${Math.round(f.support)}</span></div><div class="bar ${tone(f.support)}"><i style="width:${f.support}%"></i></div><div class="xs">Likes ${FACTIONS[f.id].likes.join(', ')} · dislikes ${FACTIONS[f.id].dislikes.join(', ')}</div></div>`).join('')}</div>
    <p class="xs" style="margin-top:12px">${S.parl.grudges ? `${S.parl.grudges} sacked or overlooked MP${S.parl.grudges > 1 ? 's are' : ' is'} nursing a grudge on the backbenches. ` : ''}Recent parliamentary defeats: ${S.parl.defeats.filter(t => S.turn - t <= 12).length}.</p></div>`;
}
function reshuffleSheet(role) {
  const cur = G.minister(S, role);
  const cost = G.reshuffleCost(S, cur.id);
  const cands = [...S.bench.map(id => S.people[id]), ...Object.keys(ROLES).filter(r => r !== role).map(r => G.minister(S, r))];
  return `<h2>${esc(ROLES[role].label)}</h2><p class="muted">Replace ${esc(cur.name)} from the backbenches, or swap with another cabinet minister.</p>
    <div class="vote" style="display:block"><b>If you sack ${esc(cur.name)}:</b> <span class="muted">${cost.loyalty < -5 ? 'Party loyalty will fall sharply' : 'Party loyalty will dip'}${cost.approval < -1.5 ? '; voters will see chaos' : cost.approval > 0.5 ? '; voters will welcome it' : ''}${cost.grudge ? '; they will become a backbench critic' : ''}. New ministers need three months to settle in. A reshuffle uses 8 political capital (a swap uses 3); you have ${Math.round(S.surv?.pc ?? 0)}.</span></div>
    <div>${cands.map(p => `<div class="cand"><span class="avatar">${initials(p.name)}</span><div><b>${esc(p.name)}</b> ${p.role ? `<span class="chip">${esc(ROLES[p.role].label)}</span>` : p.grudge ? '<span class="chip bad">Grudge</span>' : ''}<div class="mini-attrs"><span>Competence ${p.comp}</span><span>Loyalty ${p.loy}</span><span>Ambition ${p.amb}</span><span>Integrity ${p.integ}</span><span>${leanLabel(p.lean)}</span></div>${persLine(p, true)}</div><button class="btn" data-a="appoint" data-role="${role}" data-v="${esc(p.id)}">${p.role ? 'Swap' : 'Appoint'}</button></div>`).join('')}</div>`;
}

function renderNews() {
  const H = S.history.slice(-60);
  const ga = groupApprovals(S);
  const vi = S.vi;
  return `<div class="sec-h" style="margin-top:4px"><h2>News & polling</h2><span class="xs">${esc(S.country.name)} · ${esc(G.dateLabel(S))}</span></div>
  <div class="grid g2">
    <div class="card"><h3>Voting intention</h3>${H.length > 1 ? lineChart([{ label: S.party.name, color: S.party.colour, values: H.map(h => h.vg) }, { label: S.opp.name, color: S.opp.colour, values: H.map(h => h.vo) }], { min: 0, max: 70, ticks: [0, 20, 40, 60], h: 190, xLabel: i => monthShort(H[i]?.t ?? 0) }) : `<p class="muted">Polling builds up month by month.</p>`}
      <div class="proj" style="margin-top:12px"><div><span class="label">${esc(S.party.name)}</span><b>${round1(vi.gov)}%</b></div><div><span class="label">${esc(S.opp.name)}</span><b>${round1(vi.opp)}%</b></div><div><span class="label">Others</span><b>${round1(vi.oth)}%</b></div></div>
      <p class="xs" style="margin-top:8px">Approval is not the same as votes: party loyalties, the opposition’s appeal, credibility and promises kept all count.</p></div>
    <div class="card"><h3>If an election were held today</h3>${hemicycle(seatColours(S.seatsProj))}<div class="row between xs" style="margin-top:8px"><span>${esc(S.party.name)} <b>${S.seatsProj.gov}</b></span><span>Others <b>${S.seatsProj.oth}</b></span><span>${esc(S.opp.name)} <b>${S.seatsProj.opp}</b></span></div>
      <div style="margin-top:14px"><div class="row between"><b>${esc(S.opp.name)}</b><span class="xs">Led by ${esc(S.opp.leader)}</span></div><div class="bar ${S.opp.strength > 55 ? 'bad' : S.opp.strength > 42 ? 'warn' : 'good'}"><i style="width:${S.opp.strength}%"></i></div><span class="xs">Opposition strength ${Math.round(S.opp.strength)}</span></div></div>
  </div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3>How each group sees you</h3><div class="stack" style="margin-top:10px">${Object.entries(GROUPS).map(([g, d]) => `<div><div class="row between xs"><span style="color:var(--ink)">${esc(d.label)}</span><span>Approval ${Math.round(ga[g])} · votes ${Math.round(vi.byGroup[g] / (1 - vi.oth / 100))}%</span></div><div class="bar ${tone(ga[g])}"><i style="width:${ga[g]}%"></i></div></div>`).join('')}</div></div>
    <div class="card"><h3>Headlines</h3><div class="list">${S.news.slice(0, 24).map(headlineHTML).join('')}</div></div>
  </div>`;
}

// ---------- career ----------
function renderCareer() {
  const H = S.conf?.hist || [], ex = extremes(S);
  const best = store.bestFor(S.difficulty, S.id);
  const mani = G.manifestoDefs(S);
  const big = [...S.decisions].sort((a, b) => b.impact - a.impact).slice(0, 8).sort((a, b) => a.t - b.t);
  const tile = (l, v, c = '') => `<div class="ctile"><span class="label">${l}</span><b class="${c}">${v}</b></div>`;
  return `<div class="sec-h" style="margin-top:4px"><h2>Your premiership</h2></div>
  <div class="pm-card">${bust(S.pm.look ?? 0, S.party.colour, 64)}<div><b>${esc(S.pm.name)}</b><span class="xs">${esc(S.party.name)}${S.pm.cv ? ` · <em>${esc(S.pm.cv)}</em>` : ''}</span></div></div>
  <div class="ctiles">
    ${tile('Time in office', S.turn ? tenureLong(S.turn) : 'First month')}
    ${tile('Personal best', best ? tenureLong(best.months) : 'None yet')}
    ${tile('Most fragile', `${esc(ex.weak.label)} ${Math.round(ex.weak.v)}%`, mtone(ex.weak.v))}
    ${tile('Strongest', `${esc(ex.strong.label)} ${Math.round(ex.strong.v)}%`, mtone(ex.strong.v))}
  </div>
  <div class="card" style="margin-top:16px"><h3>Confidence over time</h3>${H.length > 1 ? lineChart(METERS.map(x => ({ label: x.label, color: MCOL[x.k], values: H.map(h => h[x.k]) })), { min: 0, max: 100, ticks: [0, 25, 50, 75, 100], h: 220, w: innerWidth >= 900 ? 1100 : 640, xLabel: i => monthShort(H[i]?.t ?? 0) }) : '<p class="muted">The chart fills in month by month.</p>'}</div>
  ${S.mode === 'campaign' && !['campaign', 'preelection'].includes(S.phase) ? `<div class="row" style="margin-top:16px"><button class="btn danger" data-a="stepdown">Resign</button>${G.canCallEarly(S) ? '<button class="btn" data-a="early">Call an early election</button>' : ''}<button class="btn" data-a="records">Career records</button></div>` : ''}
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3>Manifesto promises</h3><div class="stack" style="margin-top:10px">${mani.map(m => { const v = m.measure(S) * 100; return `<div class="row between"><span>${esc(m.label)}</span>${v < 99 && S.termTurn < 12 ? `<span class="chip">Early days</span>` : `<span class="chip ${v >= 99 ? 'good' : v > 40 ? 'warn' : 'bad'}">${v >= 99 ? 'Kept' : v > 40 ? 'On track' : 'At risk'}</span>`}</div>`; }).join('')}</div></div>
    <div class="card"><h3>Defining decisions</h3><div class="timeline">${big.map(d => `<div><span class="xs">${esc(monthShort(d.t))}</span><span><b>${esc(d.title)}</b><br><span class="muted">${esc(d.choice)}</span></span></div>`).join('') || '<p class="muted">No decisions yet.</p>'}</div></div>
  </div>
  <div class="card" style="margin-top:16px"><h3>Elections</h3>${S.termRecords.length ? `<table class="cmp"><thead><tr><th>Term</th><th>Vote</th><th>Seats</th></tr></thead><tbody>${S.termRecords.map(t => `<tr><td>${t.term} · ${t.result === 'won' ? 'Won' : t.result === 'minority' ? 'Hung' : 'Lost'}</td><td>${round1(t.vi.gov)}%</td><td>${t.seats.gov}</td></tr>`).join('')}</tbody></table>` : `<p class="muted">Your first general election is due in ${60 - S.termTurn} months.</p>`}</div>`;
}

// ---------- sheets: menu, saves, import/export, diagnostics ----------
function sheetHTML() {
  const sh = ui.sheet;
  let inner = '';
  if (sh.k === 'menu') {
    inner = `<h2>Menu</h2><p class="muted">${esc(S.pm.name)} · ${esc(S.party.name)} · autosaved ${esc(G.dateLabel(S))}</p><div class="stack" style="margin-top:12px">
      <button class="btn block" data-a="exit">Save and return to title</button>
      <button class="btn block" data-a="export">Export this save</button>
      <button class="btn block" data-a="theme">Theme: ${esc(themeNow())}</button>
      <a class="btn block" href="help.html">How to play</a>
      ${G.canCallEarly(S) ? '<button class="btn block" data-a="early">Call an early election</button>' : ''}
      ${S.mode === 'campaign' && !['campaign', 'preelection'].includes(S.phase) ? '<button class="btn block danger" data-a="stepdown">Step down as Prime Minister</button>' : ''}
      <button class="btn block ghost" data-a="closesheet">Close</button></div>`;
  } else if (sh.k === 'reshuffle') inner = reshuffleSheet(sh.role);
  else if (sh.k === 'meter') inner = meterSheet(sh.m);
  else if (sh.k === 'export') inner = `<h2>Export save</h2><p class="muted">Keep this text somewhere safe, or download it as a file. Import it on any device.</p><textarea class="input" id="exp-text" rows="6" readonly style="font:12px ui-monospace,monospace">${esc(store.exportText(S))}</textarea><div class="row" style="margin-top:10px"><button class="btn primary" data-a="copyexport">Copy</button><button class="btn" data-a="download">Download file</button><button class="btn ghost" data-a="closesheet">Close</button></div>`;
  else if (sh.k === 'import') inner = `<h2>Import a save</h2><p class="muted">Choose a save file or paste its text.</p><input type="file" id="imp-file" accept=".json,.txt,application/json" class="input"><textarea class="input" id="imp-text" rows="6" placeholder="Paste save text here" style="margin-top:10px;font:12px ui-monospace,monospace"></textarea><p class="xs" id="imp-err" style="color:var(--bad)"></p><div class="row"><button class="btn primary" data-a="doimport">Import</button><button class="btn ghost" data-a="closesheet">Close</button></div>`;
  else if (sh.k === 'loads') inner = `<h2>Saved careers</h2><div>${store.listSaves().map(x => `<div class="cand"><span class="avatar" style="background:${esc(x.colour)}">${initials(x.pm)}</span><div><b>${esc(x.pm)}</b> <span class="xs">${esc(x.party)}</span><div class="mini-attrs"><span>${esc(x.mode)}</span><span>${esc(x.label || '')}</span><span>${x.ended ? 'Finished' : 'Term ' + x.term}</span></div></div><div class="row"><button class="btn" data-a="continue" data-id="${esc(x.id)}">${x.ended ? 'View' : 'Play'}</button><button class="btn ghost danger" data-a="delsave" data-id="${esc(x.id)}" aria-label="Delete">${icon('close')}</button></div></div>`).join('') || '<p class="muted">No saved careers.</p>'}</div><button class="btn ghost" style="margin-top:10px" data-a="closesheet">Close</button>`;
  else if (sh.k === 'diag') inner = diagHTML();
  return `<div class="sheet-bg" data-a="bgclose"><div class="sheet" role="dialog" aria-modal="true">${inner}</div></div>`;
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
  const h = location.hash.slice(1); view = ['office', 'cabinet', 'news', 'career'].includes(h) ? h : 'office';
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
  if (a === 'bgclose') { if (ev.target === t) { ui.sheet = null; render(); } return; }
  const u = ui.setup;
  switch (a) {
    case 'new': startSetup(t.dataset.mode); break;
    case 'again': { const p = S; startSetup('campaign'); Object.assign(ui.setup, { name: p.pm.name, party: p.party.name, colour: p.party.colour, ideology: p.party.ideology, difficulty: DEFAULT_DIFFICULTY, step: 2 }); renderSetup(); scrollTo(0, 0); break; }
    case 'records': screen = 'records'; render(); scrollTo(0, 0); break;
    case 'backend': screen = 'game'; render(); scrollTo(0, 0); break;
    case 'continue': { const s = store.load(t.dataset.id); ui.sheet = null; if (s) openCareer(s); else toast('That save could not be loaded'); break; }
    case 'loads': ui.sheet = { k: 'loads' }; renderTitle(); app.insertAdjacentHTML('beforeend', sheetHTML()); break;
    case 'import': ui.sheet = { k: 'import' }; if (screen === 'title') { renderTitle(); app.insertAdjacentHTML('beforeend', sheetHTML()); } else render(); break;
    case 'delsave': store.remove(t.dataset.id); ui.sheet = { k: 'loads' }; renderTitle(); app.insertAdjacentHTML('beforeend', sheetHTML()); break;
    case 'theme': { const order = ['auto', 'light', 'dark']; setTheme(order[(order.indexOf(themeNow()) + 1) % 3]); render(); if (screen === 'title') renderTitle(); break; }
    case 'ver': { ui.verTaps = (ui.verTaps || 0) + 1; if (ui.verTaps >= 5) { ui.diag = !ui.diag; store.pref.set('diag', ui.diag ? '1' : '0'); ui.verTaps = 0; toast(ui.diag ? 'Diagnostics on' : 'Diagnostics off'); renderTitle(); } break; }
    case 'home': screen = 'title'; S = null; ui.sheet = null; history.replaceState(null, '', location.pathname + location.search); render(); break;
    case 'colour': u.colour = v; renderSetup(); break;
    case 'ideo': u.ideology = v; renderSetup(); break;
    case 'crisis': u.crisis = v; renderSetup(); break;
    case 's2': u.name = document.getElementById('f-name').value; u.party = document.getElementById('f-party').value; u.step = 2; renderSetup(); scrollTo(0, 0); break;
    case 'reroll': u.seed = rand32(); renderSetup(); break;
    case 's3': u.step = 3; if (u.pickKey !== u.seed + ':' + u.ideology + ':' + u.crisis) { u.picks = autoManifesto(u.preview, u.ideology); u.pickKey = u.seed + ':' + u.ideology + ':' + u.crisis; } renderSetup(); scrollTo(0, 0); break;
    case 'look': u.look = +v; renderSetup(); break;
    case 'rname': u.name = randomIdentity().name; renderSetup(); break;
    case 'rcv': { let c; do c = CVS[Math.floor(Math.random() * CVS.length)]; while (c === u.cv); u.cv = c; renderSetup(); break; }
    case 'rlook': u.look = (u.look + 1 + Math.floor(Math.random() * (LOOKS - 1))) % LOOKS; renderSetup(); break;
    case 'shuffle': { const daily = u.mode === 'daily'; Object.assign(u, randomIdentity(daily ? { ideology: 'centrist' } : {}));
      if (!daily) u.seed = rand32(); if (u.mode === 'crisis') u.crisis = G.CRISES[Math.floor(Math.random() * G.CRISES.length)].id; autoPicks(); renderSetup(); break; }
    case 'custom': u.step = 1; renderSetup(); scrollTo(0, 0); break;
    case 'takeoffice': { const s = previewState(); G.startTerm(s, u.picks); ui.setup = null; persist(); openCareer(s); break; }
    case 'sback': u.step--; renderSetup(); break;
    case 'pick': { const list = screen === 'setup' ? u.picks : ui.picks; const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else if (list.length < 5) list.push(v); else toast('Five promises only: remove one first'); render(); break; }
    case 'enter': { const s = u.preview; G.startTerm(s, u.picks); ui.setup = null; persist(); openCareer(s); break; }
    case 'newterm': G.startTerm(S, ui.picks); ui.picks = []; persist(); view = 'office'; render(); scrollTo(0, 0); break;
    case 'nav': view = v; ui.sheet = null; render(); scrollTo(0, 0); break;
    case 'selopt': { ui.sel = +v; render(); document.querySelector('.confirm')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break; }
    case 'choose': { if (S.phase === 'campaign') G.campaignChoose(S, +v); else G.choose(S, +v); persist(); render(); document.querySelector('.outcome')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); break; }
    case 'proceed': { const before = { ...S.ind }; const turn = S.turn; G.proceed(S); persist(); render(); if (S.turn !== turn) { monthSummary(before); milestones(); scrollTo(0, 0); } break; }
    case 'campnext': G.campaignNext(S); persist(); render(); scrollTo(0, 0); break;
    case 'campaign': G.beginCampaign(S); persist(); render(); break;
    case 'skipcount': if (ui.elec) { ui.elec.k = 450; ui.elec.done = true; clearInterval(ui.elec.timer); ui.elec.timer = null; } render(); break;
    case 'afterelection': G.afterElection(S); ui.elec = null; ui.picks = []; persist(); render(); scrollTo(0, 0); break;
    case 'reshuffle': ui.sheet = { k: 'reshuffle', role: v }; render(); break;
    case 'meter': ui.sheet = { k: 'meter', m: v }; render(); break;
    case 'tobrief': document.getElementById('o-main')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
    case 'survopen': { ui.survOpen = true; render(); document.getElementById('surv')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); break; }
    case 'appoint': { G.reshuffle(S, t.dataset.role, v); ui.sheet = null; persist(); toast('Reshuffle complete'); render(); break; }
    case 'menu': ui.sheet = { k: 'menu' }; render(); break;
    case 'diag': ui.sheet = { k: 'diag' }; render(); break;
    case 'diagoff': ui.diag = false; store.pref.set('diag', '0'); ui.sheet = null; render(); break;
    case 'closesheet': ui.sheet = null; if (screen === 'title') renderTitle(); else render(); break;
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

app.addEventListener('toggle', ev => { if (ev.target.id === 'surv') { ui.survOpen = ev.target.open; const m = ev.target.querySelector('.more'); if (m) m.textContent = ui.survOpen ? 'Hide' : 'What’s going on?'; } }, true);
app.addEventListener('input', ev => {
  const el = ev.target;
  if (el.id === 'f-name' && ui.setup) ui.setup.name = el.value;
  if (el.id === 'f-party' && ui.setup) ui.setup.party = el.value;
});

addEventListener('hashchange', () => { const h = location.hash.slice(1); if (S && screen === 'game' && ['office', 'cabinet', 'news', 'career'].includes(h) && h !== view) { view = h; render(); } });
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
