// 3.12: cards that come from the government's own record (engine/memory.js) and from the shape of the term.
//   dyn-pledge-kept / dyn-pledge-missed: a promise falls due 8–12 months after the decision that made it
//   dyn-neglect: cuts made months ago start to show in a service
//   dyn-grudge: a minister you have overruled or sacked more than once wants a word
//   tm-*: cards for the honeymoon, the midterm and the run-up to the election
import { ev, o, vary } from './_h.js';

const PO = 'Public opinion', CD = 'Cabinet disputes', PE = 'Political events';
const CAT = { health: 'Healthcare', education: 'Education', transport: 'Transport', housing: 'Housing', safety: 'Home affairs', environment: 'Environment', economy: 'Economy' };
const AREA_L = { health: 'healthcare', education: 'education', transport: 'transport', housing: 'housing', safety: 'public safety', environment: 'the environment', economy: 'the economy' };
const AL = ctx => AREA_L[ctx?.area] || 'public services';
const Up = t => t.charAt(0).toUpperCase() + t.slice(1);
const boost = (ctx, v) => ({ [ctx?.area || 'services']: v });
const repTxt = s => { const k = s.mem ? (s.mem.kept - s.mem.missed) : 0; return k >= 2 ? ' This is becoming a habit, and the papers have noticed.' : k <= -2 ? ' After the last few, nobody expected it.' : ''; };

export default [
  ev('dyn-pledge-kept', PO, null, (s, ctx) => `The ${AL(ctx)} promise: delivered`,
    (s, ctx) => `{Prevago} you chose to {prev}. You said ${AL(ctx)} would be better by now, and it is: the government's own figures and, more awkwardly for the opposition, everyone else's say so.${repTxt(s)} How do you want to play it?`,
    [ o('Take a victory lap', (s, ctx) => ({ approval: 3, credibility: 1, pc: 3 }), { tags: ['populist'], act: 'pledgeKept',
        out: 'You visit three sites in a day and stand in front of something new at each. The photographs are good. One columnist calls it "a lap of honour around a very small track".' }),
      o('Thank the staff and say there is more to do', (s, ctx) => ({ approval: 2, credibility: 3, pc: 2, loyalty: 1 }), { tags: ['cautious'], act: 'pledgeKept',
        out: 'You credit the people who did the work and promise more. It is the least quotable thing you have said all year, and the most believed.' }),
      o('Make a bigger promise while you are ahead', (s, ctx) => ({ approval: 2, credibility: 1, ...boost(ctx, 1.5) }), { tags: ['reform'], act: 'pledgeKept', risk: true,
        out: 'You raise the target. Officials who had been planning a quiet year start planning a busy one.' }) ],
    { dyn: true, cd: 0, recur: true, noMemo: true, tone: 'good' }),

  ev('dyn-pledge-missed', PO, null, (s, ctx) => `The ${AL(ctx)} promise falls due`,
    (s, ctx) => `{Prevago} you chose to {prev}, and said ${AL(ctx)} would be better by now. It isn't. The opposition has a chart, the chart has a red line, and the red line is going the wrong way.${repTxt(s)}`,
    [ o('Admit it fell short and set a new deadline', (s, ctx) => ({ credibility: -1, approval: -1, pc: -3 }), { tags: ['integrity'], act: 'pledgeRetry',
        out: 'You say it plainly: not good enough, and here is the new plan. It is a bad day, but a short one.' }),
      o('Blame the previous government', { credibility: -3, approval: -1 }, { tags: ['blame', 'spin'], act: 'pledgeMissed',
        out: 'The previous government is blamed for the third time this year. It has been out of office long enough that some of its ministers are now on television defending you.' }),
      o('Insist the promise has been kept', { credibility: -5, approval: -1 }, { tags: ['spin'], act: 'pledgeMissed', risk: true,
        out: 'Your spokesperson says the target has been "met in spirit". A fact-checking site gives the claim its lowest rating, a drawing of a pair of trousers on fire.' }),
      o('Throw money at it now', (s, ctx) => ({ cost: 5, ...boost(ctx, 4), approval: 1, credibility: -1 }), { tags: ['spend'], act: 'pledgeMissed',
        out: 'A late cheque is written. The improvement will come, eventually. The promise, technically, has still been missed.' }) ],
    { dyn: true, cd: 0, recur: true, noMemo: true, tone: 'bad' }),

  ev('dyn-neglect', PO, null, (s, ctx) => `The bill for ${AL(ctx)} arrives`,
    (s, ctx) => `{Prevago} you chose to {prev}. It saved money at the time. ${vary(s, ctx, [
      'Now the backlog has a backlog, and the people who run the service are saying so on the record.',
      'Now the savings have been spent several times over on agency staff, emergency repairs and a consultant who explains why things are worse.',
      'Now the numbers are moving the wrong way every month, and the papers have started a countdown.'])} ${Up(AL(ctx))} will keep sliding unless something changes.`,
    [ o('Fund it properly', (s, ctx) => ({ cost: 7, ...boost(ctx, 2), approval: 1, credibility: 1 }), { tags: ['spend'], act: 'neglectFund',
        out: 'The money goes back in. Nobody thanks you for fixing a problem you caused, but the slide stops.' }),
      o('Patch it for now', (s, ctx) => ({ cost: 2, ...boost(ctx, 1) }), { tags: ['cautious'], act: 'neglectPatch', risk: true,
        out: 'A one-off sum keeps the worst of it out of the headlines. It will be back.' }),
      o('Blame the managers and order a review', { credibility: -2, loyalty: -1 }, { tags: ['blame', 'inquiry'],
        out: 'The review will report in a year. The service will be worse by then, and the review will say so.' }) ],
    { dyn: true, cd: 0, recur: true, noMemo: true, tone: 'bad' }),

  ev('dyn-grudge', CD, null, '{mname} has a long memory',
    (s, ctx) => { const p = s.people[ctx?.m], n = (p?.mem || []).filter(x => x.k !== 'b' && s.turn - x.t <= 24).length; return `{mname}, the {mrole}, asks for ten minutes and takes forty. You have gone against them ${['three', 'four', 'five', 'six', 'seven', 'eight'][Math.min(5, n - 3)] || 'three'} times in two years, and they have kept a list. They are not threatening anything. They are just making sure you know they are counting.`; },
    [ o('Give them a win on their next big call', { loyalty: 1, pc: -3 }, { tags: ['cautious'], act: 'relup',
        out: '{mname} leaves with a promise and a better mood. Your diary secretary moves their next three meetings to the morning, when you are nicer.' }),
      o('Tell them disagreement comes with the job', { loyalty: -1 }, { tags: ['hardline'], act: 'reldown', risk: true,
        out: 'You tell {mname} that cabinet is a team and you are its captain. They say they had noticed. The list gets longer.' }),
      o('Move them to a job they will hate', { loyalty: -2, approval: -1 }, { tags: ['hardline'], act: 'demote', junior: 'Minister for Paperwork Reduction',
        out: '{mname} is moved on. They take the list with them.' }) ],
    { dyn: true, cd: 0, recur: true, cond: (s, ctx) => !!s.people[ctx?.m]?.role, tone: 'dilemma' }),

  // ---------- the shape of the term ----------
  ev('tm-honeymoon', PE, 'chancellor', 'Spend the honeymoon',
    'Your strategists say the honeymoon is the cheapest time to do something difficult: the public blames the last lot for the pain and gives you credit for the courage. It will not last.',
    [ o('Do the hard reform now', { approval: -2, credibility: 3, economy: 2, growth: 0.2, pc: -4 }, { tags: ['reform'], lean: 1,
        out: 'You go early and go big. Your approval dips. The pain will be old news by the election.' }),
      o('Bank the goodwill for later', { approval: 1, pc: 4 }, { tags: ['cautious'],
        out: 'You keep your powder dry. Your strategists say this is wise. Their predecessors said the same thing.' }),
      o('Spend it on a popular giveaway', { approval: 3, cost: 4, credibility: -1 }, { tags: ['populist', 'spend'], lean: -1,
        out: 'The giveaway is popular. The honeymoon ends anyway, a month early, with a bill attached.' }) ],
    { w: 3, cd: 60, max: 4, cond: s => s.mode === 'campaign' && s.termTurn >= 1 && s.termTurn <= 7 }),

  ev('tm-midterm', PO, null, 'The midterm blues',
    (s) => `${s.termTurn >= 24 ? 'Two years in' : 'Halfway through the term'}, the polls have the look of a long Tuesday afternoon. Voters are not angry, just bored, and boredom is how governments lose. Your advisers want a relaunch.`,
    [ o('A big relaunch speech', { approval: 2, credibility: -1, pc: -2 }, { tags: ['spin'], risk: true,
        out: 'The relaunch is slick, with a new slogan, a new backdrop and the same government. It works for about a fortnight.' }),
      o('Quietly get on with delivery', { credibility: 2, services: 1, fatigue: -2 }, { tags: ['cautious'],
        out: 'No speeches, no slogans. Officials are told to finish what was started. Nobody notices, which is the point, until they do.' }),
      o('Pick a fight with the opposition', { approval: 1, opposition: -2, loyalty: 2 }, { tags: ['hardline'],
        out: 'You pick a fight on your strongest ground. Your MPs cheer. The country briefly looks up from its phone.' }) ],
    { w: 3, cd: 60, max: 4, cond: s => s.mode === 'campaign' && s.termTurn >= 18 && s.termTurn <= 40 }),

  ev('tm-selection', PE, null, 'Candidate selection rows',
    'With the election in sight, local parties are choosing candidates. Three sitting MPs face deselection by activists who think they are not loyal enough, and the newspapers are calling it a purge.',
    [ o('Protect the sitting MPs', { loyalty: 3, groups: { young: -1 } }, { tags: ['cautious'],
        out: 'You step in to protect the incumbents. The MPs are grateful. The activists put up posters about you instead.' }),
      o('Let local parties decide', { loyalty: -2, approval: 1, bb: 3 }, { tags: ['liberal'],
        out: 'Local democracy runs its course. Two of the three are deselected and become the most quoted backbenchers in the country.' }),
      o('Impose your own candidates', { loyalty: -3, credibility: -1, pc: -3 }, { tags: ['hardline'], risk: true,
        out: 'Head office imposes its picks. They are competent, loyal and from somewhere else, and the local papers say so.' }) ],
    { w: 2.5, cd: 60, max: 4, cond: s => s.mode === 'campaign' && s.termTurn >= 44 && s.termTurn <= 56 }),

  ev('tm-giveaway', PE, 'chancellor', 'A pre-election giveaway?',
    (s) => `The election is ${60 - s.termTurn} months away. The Chancellor says there is room for something popular, "if we are careful". The last government that said "if we are careful" was not careful.`,
    [ o('A tax cut for working families', { approval: 3, cost: 6, credibility: -2, groups: { families: 4 } }, { tags: ['taxdown', 'populist'], lean: 1,
        out: 'The tax cut is announced to cheers. Economists warn about borrowing. Voters warn about economists.' }),
      o('Money for hospitals and schools', { approval: 2, cost: 6, health: 2, education: 2 }, { tags: ['spend'], lean: -1,
        out: 'The money goes to services. It will not arrive before polling day, but the announcement does.' }),
      o('No giveaways: run on your record', { credibility: 3, approval: -1, economy: 1 }, { tags: ['cautious'],
        out: 'You refuse to bribe the voters with their own money. It is a good line. Whether it is a winning one, you will find out.' }) ],
    { w: 3, cd: 60, max: 4, cond: s => s.mode === 'campaign' && s.termTurn >= 46 && s.termTurn <= 57 }),

  ev('tm-date', PE, null, 'When to go to the country',
    (s) => `Speculation about the election date is now its own news category. ${s.vi && s.vi.gov > s.vi.opp ? 'You are ahead in the polls, and some of your MPs want to go now.' : 'You are behind, and some of your MPs want you to wait as long as the law allows.'}`,
    [ o('Rule out an early election', { credibility: 2, loyalty: 1 }, { tags: ['cautious'],
        out: 'You say the election will come when it is due. Half the commentators believe you.' }),
      o('Keep everyone guessing', { opposition: -1, credibility: -1 }, { tags: ['spin'],
        out: 'You decline to rule anything in or out. The opposition books campaign buses it may not need.' }),
      o('Call it now', {}, { act: 'election',
        out: 'You go to the palace in the morning. By lunchtime, every poster in the country is out of date.' }) ],
    { w: 2, cd: 60, max: 4, keepOrder: true, cond: s => s.mode === 'campaign' && s.termTurn >= 40 && s.termTurn <= 54 }),
];
