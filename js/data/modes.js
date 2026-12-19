// Crisis Mode scenarios and Daily Mandate settings. Each crisis reshapes a fresh
// country, sets a time limit and a goal, and seeds the storyline that caused it.
import { meters } from '../engine/confidence.js';

export const CRISES = [
  { id: 'recession', label: 'Economic recession', blurb: 'Output is falling, firms are failing and unemployment is climbing fast.', turns: 24,
    goal: 'Steer the country through it with Public confidence at 50% or more after 24 months.',
    setup: s => { Object.assign(s.econ, { growth: -2.4, unemployment: 8.8, confidence: 28 }); s.econ.growthShock = -1.5; s.ind.economy = 26; s.ind.approval = 42; },
    check: s => meters(s).public >= 50 },
  { id: 'debt', label: 'Government debt crisis', blurb: 'Lenders are losing faith. Borrowing costs are soaring and the deficit is out of control.', turns: 24,
    goal: 'Restore trust: end the 24 months with Media confidence at 55% or more.',
    setup: s => { s.econ.debt = s.econ.gdp * 1.32; s.econ.debtRatio = 132; s.budget.health += 0.8; s.budget.welfare += 1.6; s.econ.confidence = 25; s.cred = 34; s.econ.avgRate += 2.4; },
    check: s => meters(s).media >= 55 },
  { id: 'health', label: 'Healthcare collapse', blurb: 'Hospitals are overwhelmed, staff are leaving and waiting lists are at record levels.', turns: 24,
    goal: 'Hold the public’s trust: end with Public confidence at 55% or more.',
    setup: s => { s.svc.health = 18; s.svcBase.health = 30; s.svcMod.health = -8; s.ind.approval = 40; s.strikes = 2; s.flags.healthStrain = 1; },
    check: s => meters(s).public >= 55 },
  { id: 'hung', label: 'Hung parliament', blurb: 'You lead a minority government. Every vote is a negotiation and your party is restless.', turns: 24,
    goal: 'Survive 24 months with Backbenchers at 50% or more and lead the opposition in the polls.',
    setup: s => { s.parl.gov = 205; s.parl.oth = 52; s.parl.opp = 193; s.ind.loyalty = 48; s.ind.approval = 44; },
    check: s => meters(s).backbench >= 50 && s.vi.gov > s.vi.opp },
  { id: 'energy', label: 'National energy crisis', blurb: 'Gas prices have tripled, bills are unaffordable and industry is warning of shutdowns.', turns: 24,
    goal: 'Keep everyone on side: end with all four confidence meters at 40% or more.',
    setup: s => { s.econ.inflation = 9.4; s.econ.infShock = 4; s.ind.stability = 36; s.ind.approval = 41; s.flags.energyCrisis = 1; },
    check: s => Object.values(meters(s)).every(v => v >= 40) },
  { id: 'strikes', label: 'Widespread industrial action', blurb: 'Rail, health and education unions are striking together. The country is grinding to a halt.', turns: 24,
    goal: 'End with both the Public and the Backbenchers at 50% or more.',
    setup: s => { s.strikes = 5; s.ind.stability = 30; s.ind.approval = 39; s.flags.strikeWave = 1; s.econ.inflation = 6.2; },
    check: s => meters(s).public >= 50 && meters(s).backbench >= 50 },
];

export const DAILY = { turns: 12 };
