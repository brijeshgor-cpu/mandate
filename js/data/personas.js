// Cabinet personalities. Every minister gets one, from their traits plus a little luck. A personality
// changes how they behave in the simulation (the hooks are listed under `fx`) and which scenarios
// are written about them (scenarios with `who: '<id>'`). Players should come to recognise them.
//
// fit(p): how well a minister's traits suit the personality (0 = not at all). The best fit wins,
// with a random tie-break, so two ministers with similar traits can still differ.
export const PERSONAS = {
  climber: {
    label: 'The leader-in-waiting', blurb: 'Permanently preparing for a leadership contest that has not been called.',
    fit: p => (p.amb - 68) / 10 + (55 - p.loy) / 25,
    fx: { rival: 1.35, adviceApproval: 1.5, sackGrudge: true },
  },
  teflon: {
    label: 'The untouchable', blurb: 'Not very good at the job. Inexplicably popular. Nothing sticks.',
    fit: p => (50 - p.comp) / 10 + (p.pop - 55) / 10,
    fx: { sackApproval: -2.5 },
  },
  loyalist: {
    label: 'The loyalist', blurb: 'Will defend you on any programme that will have them, which is part of the problem.',
    fit: p => (p.loy - 72) / 8,
    fx: { rival: 0.55, defends: 2 },
  },
  veteran: {
    label: 'The survivor', blurb: 'Has served under several prime ministers and intends to serve under your successor.',
    fit: p => (p.exp - 15) / 4 + (p.comp - 55) / 30,
    fx: { comp: 5, sackBB: 5, rival: 0.8 },
  },
  announcer: {
    label: 'The announcer', blurb: 'Announces policy on breakfast television, then tells the cabinet.',
    fit: p => (p.pop - 55) / 12 + (p.amb - 60) / 15 + (60 - p.loy) / 40,
    fx: { adviceApproval: 1.4 },
  },
  scandal: {
    label: 'The liability', blurb: 'Their private life is a standing item on the government grid.',
    fit: p => (40 - p.integ) / 7,
    fx: { scandal: 1.8 },
  },
  inquirer: {
    label: 'The process person', blurb: 'Believes every problem deserves an independent review, ideally two.',
    fit: p => (p.integ - 62) / 12 + (52 - p.amb) / 15,
    fx: { adviceInquiry: 3, crisisEsc: 0.85 },
  },
  gaffe: {
    label: 'The open microphone', blurb: 'Says what they think. Has never once checked whether the microphone is on.',
    fit: p => (p.pop - 50) / 20 + (48 - p.integ) / 25 + (p.amb - 55) / 30 + 0.4,
    fx: { gaffe: 1 },
  },
};
export const PERSONA_IDS = Object.keys(PERSONAS);

// Chosen once, when the person is created (or when an older save is loaded).
export function choosePersona(p, rand) {
  let best = null, bv = -1e9;
  for (const id of PERSONA_IDS) {
    const v = PERSONAS[id].fit(p) + rand() * 1.2;
    if (v > bv) { bv = v; best = id; }
  }
  return bv > 0.3 ? best : 'steady';
}
// The ministers who fit no type: no hooks, but they still get a line on their card.
const STEADY = { label: 'The safe pair of hands', blurb: 'Does the job, avoids the cameras, and is quietly baffled by everyone else.', fx: {} };
export const personaOf = p => PERSONAS[p?.pers] || (p?.pers === 'steady' ? STEADY : null);
export const pfx = (p, k, d = 1) => personaOf(p)?.fx?.[k] ?? d;
