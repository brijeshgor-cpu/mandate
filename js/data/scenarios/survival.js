// Political survival scenarios (v0.3): escalating crises, backbench rebellion, leadership plots,
// contests, confidence votes, cabinet revolts and unpredictable political events. Most are raised
// by the survival engine (js/engine/survival.js) when the state calls for them.
// Words follow docs/COMEDY.md: the politics can be funny, the stakes stay plain, and crises
// involving real hardship are written straight.
import { ev, o, inOffice, times } from './_h.js';
const L = 'Leadership', BB = 'Backbench rebellion', CR = 'Crisis', CD = 'Cabinet disputes', SC = 'Political scandals', PE = 'Political events';

// Small text helpers for this file.
const gapOf = s => Math.round(s.vi ? s.vi.opp - s.vi.gov : 0);
const pcOf = s => s.surv?.pc ?? 50;
// "{mname}, the {mrole}," for a minister, or "{mname}, from the backbenches," for a backbencher.
const hasRole = (s, ctx) => !!s.people[ctx?.m]?.role;
// Where the plotter sits: in cabinet, a junior post, the backbenches, or without the whip.
const seat = (s, ctx) => { const p = s.people[ctx?.m]; return p?.role ? 'cab' : p?.whipless ? 'ind' : p?.junior ? 'jun' : 'bb'; };
const whoIs = (s, ctx) => (hasRole(s, ctx) ? '{mname}, the {mrole},' : s.people[ctx?.m]?.whipless ? '{mname}, now sitting as an independent,' : s.people[ctx?.m]?.junior ? '{mname}, the {mrole},' : '{mname}, from the backbenches,');

// The plot ladder's soft and hard options depend on where the plotter sits (shared by every plot card).
const promoteL = { cab: 'Give {mname} a bigger job and a warm handshake', jun: 'Give {mname} a grander title and a warm handshake', bb: 'Bring {mname} back inside as your special envoy', ind: 'Restore the whip to {mname} and make them your special envoy' };
const sackL = { cab: 'Sack {mname}', jun: 'Sack {mname} as {mrole}', bb: 'Withdraw the whip from {mname}', ind: 'Have the whips brief against {mname}' };
const plotPromoteO = cabOut => o((s, ctx) => promoteL[seat(s, ctx)], { pc: -8, plot: -1, loyalty: 1 }, { tags: ['cautious'], act: 'plotPromote',
  out: (s, ctx) => ({ cab: cabOut, jun: 'A grander title, a bigger office and a photograph of the two of you laughing at something. Whether it lasts depends on how things go.' })[seat(s, ctx)] || '{mname} becomes your Special Envoy for something nobody can quite define, with a lanyard and a photograph of the two of you laughing. Whether it lasts depends on how things go.' });
const plotSackO = () => o((s, ctx) => sackL[seat(s, ctx)], { loyalty: -3, bb: 5, pc: -6 }, { tags: ['hardline'], act: 'plotSack',
  out: (s, ctx) => ({ cab: '{mname} is out, and now free to say on the record what they have been saying off it.', jun: '{mname} is out of government, and now free to say on the record what they have been saying off it.', ind: 'The whips spend a week telling anyone who will listen that {mname} was never very good. {mname} tells anyone who will listen that this proves their point.' })[seat(s, ctx)] || '{mname} loses the whip and now sits as an independent, free to say on the record what they have been saying off it.' });

// ---------- escalating crises ----------
// Text for stages 2-5 of each crisis. Stage 1 (an emerging issue) only makes the news.
// The hardship is written straight; the satire, where there is any, is aimed at the politics.
// Ministers are named by role placeholder ({health}, {chancellor}, {home}) so the text always
// names whoever holds the job when the card is shown.
const CRISIS_TEXT = {
  health: ['Waiting lists are at a record and patients are being treated in hospital corridors. Every morning brings another family\'s story, and every story ends with a question about your government.',
    'Health workers have voted to strike and patients\' groups are protesting outside hospitals across the country. The promise of "a winter plan" has reassured nobody, including the people writing it.',
    '{health}, the Health Secretary, has started saying "I serve at the pleasure of the Prime Minister" in interviews, which ministers tend to say shortly before they stop. MPs with struggling hospitals are in open revolt.',
    'Your own MPs say the state of the hospitals will cost them their seats. Several are now asking, on the record, whether you are the person to fix it. None has yet suggested who is.'],
  economy: ['Business confidence has slumped and firms are announcing job losses. Economists are using the word "recession" with the caution of people who have already written the article.',
    'Factory closures lead the news and unemployment is climbing every month. The {opp} has started calling it "your recession", and the name is catching on faster than any of your slogans did.',
    'Markets have turned on the government. Your MPs are briefing that {chancellor} has lost control of the economy, and the Chancellor\'s allies are briefing that the Chancellor was overruled.',
    'With the economy in freefall, senior MPs say the party cannot win an election under your leadership. They have started saying it in the tea room, which is where these things usually begin.'],
  prices: ['Prices are rising faster than wages. Food and energy bills dominate the phone-ins, and a junior minister\'s advice that people "shop around" has not been well received.',
    'Families are cutting back on heating and meals, and charities report record demand at food banks. Your MPs hear about it at every constituency surgery and have run out of things to say.',
    'Unions want pay rises to match inflation and your MPs want emergency help for households now. The whips have stopped asking MPs how they will vote and started asking how they are feeling.',
    'The cost of living has become a referendum on your government. MPs in marginal seats are printing leaflets that do not mention you, the party or, in a few cases, the party\'s colour.'],
  housing: ['Rents and house prices are outpacing incomes, and young families are being priced out of the towns they grew up in. Your housing target is now quoted mainly by the opposition.',
    'Homelessness is visibly rising and a housing charity\'s report leads every bulletin. Ministers have been asked not to describe the market as "buoyant" in any further interviews.',
    'Housing protests have spread to every major city. Your backbenchers demand a change of policy: about half want far more homes built, and the other half want none of them built near their voters.',
    'Housing has become the symbol of a government that has lost touch, and your leadership is openly questioned. The most anxious MPs, the whips note, are the ones with more than one home.'],
  safety: ['Recorded crime is up and police leaders say they cannot keep up with demand. The Home Secretary has called crime "a complex picture", which is true and has helped nobody.',
    'A run of violent incidents has frightened the public, and residents are holding street meetings to demand action. Your MPs are going to every one of them and coming back worried.',
    'Police morale has collapsed and {home}, the Home Secretary, is under fire. Backbenchers say the government looks weak on crime, and the {opp} has taken to holding press conferences outside police stations.',
    'MPs say voters no longer feel safe under your government, and some are openly calling for a new leader. "Tough on crime" is now a phrase your own side uses about you, as a question.'],
  unrest: ['Unions are balloting across several industries and talks are going nowhere, slowly, in a succession of rooms with poor ventilation and worse biscuits.',
    'Strikes are spreading. Commuters, patients and parents are all feeling the disruption, and every one of them has been told by somebody that it is your fault.',
    'A general strike is being discussed and protests have turned angry. Your MPs want the dispute ended at almost any price, provided the price is not paid in their constituencies.',
    'The country is grinding to a halt and MPs blame your handling. Talk of a leadership change is everywhere, including, you are told, on the picket lines.'],
};
const RELIEF = { health: { health: 3, mod: { health: 1.5 } }, economy: { economy: 2, growth: 0.3 }, prices: { groups: { families: 3, lowincome: 3 } }, housing: { housing: 3, homes: 1 }, safety: { safety: 3 }, unrest: { strikes: -1.5, stability: 2 } };
const LABEL = { health: 'Healthcare crisis', economy: 'Economic downturn', prices: 'Cost-of-living crisis', housing: 'Housing crisis', safety: 'Crime wave', unrest: 'Industrial unrest' };
const MIN = { health: 'health', economy: 'chancellor', prices: 'chancellor', housing: 'chancellor', safety: 'home', unrest: 'chancellor' };
const ROLE = { health: 'Health Secretary', chancellor: 'Chancellor', home: 'Home Secretary' };
// How each stage reads in the title: the seriousness must be obvious at a glance.
const STAGE_T = ['', '', 'a growing concern', 'now a national controversy', 'now a political crisis', 'now threatens your leadership'];
const stageOf = ctx => Math.max(2, Math.min(5, ctx?.stage || 2));
// What the task force is called, per area (the money is real; the name is the press office's).
const TASK = { health: 'the Hospital Recovery Taskforce', economy: 'the Jobs and Growth Council', prices: 'the Household Support Unit', housing: 'the Homes Delivery Board', safety: 'the Safer Streets Command', unrest: 'the Fair Settlement Group' };

// A crisis can worsen soon after its last briefing. The returning card picks up from what you did last time,
// with its own title, opening and option wording (3.10.2); the options' effects are unchanged.
const AGO = m => (m <= 1 ? 'last month' : `${['', 'one', 'two', 'three', 'four', 'five'][m] || m} months ago`);
const lastCrisis = (s, area) => { const d = [...(s.decisions || [])].reverse().find(x => x.id === 'crisis-' + area); return d && s.turn - d.t <= 5 ? d : null; };
const crisisBack = (s, area) => {
  const d = lastCrisis(s, area); if (!d) return '';
  const ago = AGO(s.turn - d.t), c = d.choice || '';
  if (/emergency|task force/i.test(c)) return `${TASK[area][0].toUpperCase() + TASK[area].slice(1)}, funded ${ago}, has a logo and a weekly press release. The problem has read neither. `;
  if (/plan/i.test(c)) return `The long-term plan you unveiled ${ago} is still in its first year, and the crisis has not agreed to wait for the second. `;
  if (/blame|nerve/i.test(c)) return `The global conditions you blamed ${ago} have been asked for comment and have not replied. Voters have noticed who has. `;
  if (/replace|fresh/i.test(c)) return `The new ${ROLE[MIN[area]]}, appointed ${ago}, has inherited the crisis, the department and a drawer of the last one's notes. `;
  return `Since the last briefing ${ago}, it has got worse. `;
};
const again = (area, first, repeat) => (s => (lastCrisis(s, area) ? repeat : first));

const crisisEvents = Object.keys(CRISIS_TEXT).map(area => ev('crisis-' + area, CR, MIN[area], (s, ctx) => `${LABEL[area]}${lastCrisis(s, area) ? ' worsens' : ''}: ${STAGE_T[stageOf(ctx)]}`,
  (s, ctx) => { const t = CRISIS_TEXT[area][Math.max(0, Math.min(3, (ctx?.stage || 2) - 2))], back = crisisBack(s, area); return back ? back + t.slice(0, t.indexOf('. ') + 1 || t.length) : t; },
  [ o(again(area, 'Emergency money and a task force, starting today', 'More emergency money, and a second task force'), { cost: 4, pc: -6, approval: 1, relief: 1, hold: 3, ...RELIEF[area] }, { tags: ['spend'], act: 'emergency',
      out: `The money is announced by lunchtime and ${TASK[area]} has a logo by teatime. Whether it works depends on what caused the crisis in the first place.` }),
    o(again(area, 'Unveil a long-term plan to fix it properly', 'Relaunch the plan with a shorter timetable'), { approval: 0.5, hold: 1, credibility: -0.5 }, { tags: ['cautious'], act: 'announce',
      out: (s, ctx) => (stageOf(ctx) >= 4 ? 'A ten-year plan, launched in the middle of a crisis. It buys a little time, and voters will be watching the first year very closely.' : 'A detailed plan with a ten-year timetable. It buys a little time. Voters will judge it on whether anything happens in the first year.') }),
    o(again(area, 'Blame global conditions and hold your nerve', 'Blame global conditions again, more firmly'), { approval: -1.5, credibility: -2, pc: 2 }, { tags: ['spin', 'blame'],
      out: 'Your spokesman lists six international factors and a difficult inheritance. You keep your powder dry. The problem is still there in the morning.' }),
    o(again(area, `Replace the ${ROLE[MIN[area]]} and promise a fresh start`, `Replace the ${ROLE[MIN[area]]} and promise a fresher start`), { approval: 1, credibility: 1, relief: 1, pc: -5, loyalty: -2 }, { tags: ['hardline'], act: 'crisisSack',
      out: `The outgoing ${ROLE[MIN[area]]} leaves with a warm letter and a cold expression. A new face brings a new approach; the old one takes a grudge to the backbenches.` }) ],
  { dyn: true, cd: 0, recur: true, tone: 'serious',
    say: ['Money now, questions later. It is the only thing anyone will notice.',
      'A proper plan, properly costed. It will not lead the news, which is rather the point.',
      'We hold our nerve. Spend now and every crisis after this one will expect the same.',
      'If you think a fresh face would help, Prime Minister, I will not stand in the way. Much.'] }));

export default [
...crisisEvents,

// ---------- backbench rebellion: escalating stages ----------
ev('bb-1', BB, null, 'Backbenchers start grumbling in public',
  'Six of your MPs have written newspaper columns this month about "the direction of travel", which nobody in parliament mistakes for an interest in transport. Two of the columns share a paragraph, word for word.',
  [ o('Hold listening sessions for backbench MPs, with sandwiches', { pc: -4, bb: -8, loyalty: 1 }, { tags: ['cautious'], out: 'Forty MPs attend, thirty-eight speak, and all of them feel heard. The sandwiches are described as "a step in the right direction".' }),
    o('Tell them to keep disagreements inside the party', { loyalty: -1, bb: 3, credibility: 0.5 }, { tags: ['hardline'], out: 'The message goes out through the whips. Within the hour, one of the columnists has described it to a journalist as "a gagging order".', news: 'PM to MPs: take your complaints to us, not to the papers' }),
    o('Ignore the noise and get on with governing', {}, { tags: ['cautious'], out: 'You get on with governing. The columns continue, and one now has a regular slot and a photograph of its author gazing out of a window.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'comic' }),
ev('bb-2', BB, null, 'Rebels threaten to vote down your bill',
  'About thirty of your MPs say they will vote against your next major bill unless they are "properly listened to". They have a group chat called "Constructive Friends" and, the whips report, a logo.',
  [ o('Sit down with the rebels and negotiate', { pc: -8, bb: -12, credibility: -1 }, { tags: ['cautious'], out: 'A deal is done over two long evenings. The rebels go home pleased, and have made a careful note of how it worked.' }),
    o('Withdraw the whip from the ringleaders', { bb: -5, loyalty: -3, seats: -2 }, { tags: ['hardline'], act: 'whipRemove', out: 'The ringleaders lose the whip and gain a great deal of airtime. The rest fall quiet. The exiles do not.', news: 'Rebel MPs stripped of the whip; ringleaders "delighted to be free to speak"' }),
    o('Quietly pull the bill', { bb: -10, reversal: 1, approval: -0.5 }, { tags: ['cautious'], out: 'The bill is "paused to allow further reflection". Every MP in the building now knows that threats work, and three have started drafting theirs.' }),
    o('Push on and dare them to do it', { pc: 2, bb: 4 }, { tags: ['hardline'], vote: 0.55, out: 'You hold your nerve and the bill passes. Several rebels abstain on a point of principle they will explain later, once they have found one.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),
ev('bb-1b', BB, null, 'Backbenchers form a "study group"',
  'Twenty of your MPs have formed a study group to "think about the party\'s future". Its first paper is called "Options". It has no author, a great many footnotes and a chapter headed "After".',
  [ o('Invite the study group in for a long talk, with sandwiches', { pc: -4, bb: -8, loyalty: 1 }, { tags: ['cautious'], out: 'The group is delighted to be asked. Its second paper thanks you warmly in the footnotes.' }),
    o('Tell them to keep disagreements inside the party', { loyalty: -1, bb: 3, credibility: 0.5 }, { tags: ['hardline'], out: 'The whips pass on the message. The study group studies it, and publishes its findings.', news: 'PM tells MPs: think less loudly' }),
    o('Ignore the noise and get on with governing', {}, { tags: ['cautious'], out: 'You get on with governing. The study group meets weekly and now has a reading list.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'comic' }),
ev('bb-1c', BB, null, 'Your MPs have stopped laughing at your jokes',
  'At the weekly meeting of your MPs, your best line got a polite cough. Afterwards a dozen of them stayed behind to talk to each other, and stopped when you came back for your umbrella. The whips call this "a mood". They do not say whose.',
  [ o('Hold listening sessions for backbench MPs, with sandwiches', { pc: -4, bb: -8, loyalty: 1 }, { tags: ['cautious'], out: 'You listen for three evenings. The mood lifts a little. Someone laughs at a joke, possibly by accident.' }),
    o('Tell them to keep disagreements inside the party', { loyalty: -1, bb: 3, credibility: 0.5 }, { tags: ['hardline'], out: 'The whips deliver the message. The coughing at the next meeting is noticeably more organised.', news: 'PM to MPs: no more briefing' }),
    o('Ignore the noise and get on with governing', {}, { tags: ['cautious'], out: 'You get on with governing, and stop telling jokes. Nobody seems to notice either.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'comic' }),
ev('bb-2b', BB, null, 'Rebels table an amendment to your own bill',
  'About thirty of your MPs have put their names to an amendment that would remove most of your next major bill and replace it with a review. They say it is "a friendly amendment". The whips say it has the friendliness of a removal van.',
  [ o('Sit down with the rebels and negotiate', { pc: -8, bb: -12, credibility: -1 }, { tags: ['cautious'], out: 'A compromise clause is drafted at midnight. The rebels withdraw the amendment and keep the draft, for next time.' }),
    o('Withdraw the whip from the ringleaders', { bb: -5, loyalty: -3, seats: -2 }, { tags: ['hardline'], act: 'whipRemove', out: 'The ringleaders lose the whip and their amendment, and gain a great deal of airtime.', news: 'Rebel MPs stripped of the whip over "friendly" amendment' }),
    o('Quietly pull the bill', { bb: -10, reversal: 1, approval: -0.5 }, { tags: ['cautious'], out: 'The bill is "paused to allow further reflection". The amendment\'s authors reflect that this went rather well.' }),
    o('Push on and dare them to do it', { pc: 2, bb: 4 }, { tags: ['hardline'], vote: 0.55, out: 'You hold your nerve and the amendment falls. Several rebels abstain, citing a dentist appointment.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),
ev('bb-2c', BB, null, 'Rebels send you a letter with forty signatures',
  'Forty of your MPs have signed a letter setting out "constructive concerns" about your next major bill. It is eleven pages long. You learn of it from the evening news, which had it first.',
  [ o('Sit down with the rebels and negotiate', { pc: -8, bb: -12, credibility: -1 }, { tags: ['cautious'], out: 'You meet all forty, in four batches. They leave pleased, and already drafting a second letter.' }),
    o('Withdraw the whip from the ringleaders', { bb: -5, loyalty: -3, seats: -2 }, { tags: ['hardline'], act: 'whipRemove', out: 'The organisers lose the whip. The remaining signatories ask, through a spokesman, to have their names taken off.', news: 'PM strips whip from letter organisers' }),
    o('Quietly pull the bill', { bb: -10, reversal: 1, approval: -0.5 }, { tags: ['cautious'], out: 'The bill is "paused". The letter is framed and hung in a corridor.' }),
    o('Push on and dare them to do it', { pc: 2, bb: 4 }, { tags: ['hardline'], vote: 0.55, out: 'You push on and the bill passes. Eleven signatories vote for it, having read the bill for the first time.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),
ev('bb-3', BB, null, 'Rebels demand a U-turn',
  (s) => { const d = [...s.decisions].reverse().find(x => s.turn - x.t <= 12 && x.impact > 3 && x.id !== 'budget'); return `Rebel MPs want you to reverse course${d ? ` on ${d.title.toLowerCase()}` : ' on your least popular policies'}. They say the party cannot win an election on it. Most of them voted for it, and two of them wrote the press release.`; },
  [ o('Make the U-turn and call it listening', { bb: -15, approval: 1, reversal: 1 }, { tags: ['cautious'], out: 'The party calms at once. Your press office calls it "a recalibration"; one paper prints a diagram of your turning circle.', news: 'Government U-turn is "an evolution", insists minister' }),
    o('Offer a compromise and an independent review', { pc: -8, bb: -8, credibility: -1 }, { tags: ['cautious', 'inquiry'], out: 'The review will report in eighteen months, which both sides privately regard as a victory.' }),
    o('Refuse: the government will not be dictated to', { bb: 5, pc: 3, loyalty: -2 }, { tags: ['hardline'], out: 'You stand firm. The rebels are furious, and a few colleagues admire your nerve from a safe distance, with their phones on silent.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),
ev('bb-4', BB, null, 'Your own MPs call for you to go',
  (s) => `A dozen of your MPs have publicly called for you to resign after ${inOffice(s)} in office. Several more say they "fully support the Prime Minister at this time", which everyone understands has an expiry date.`,
  [ o('Address the parliamentary party and promise change', { pc: -10, bb: -12, fatigue: -2 }, { tags: ['cautious'], out: 'A packed committee room, a good speech and a great deal of desk-banging. The mood steadies, for now.' }),
    o('Promise to stand down before the next election', { bb: -30 }, { act: 'lameduck', out: 'The pressure lifts at once, and so does your authority. You are now a caretaker, and the cabinet has started measuring the curtains.' }),
    o('Sack the ministers who agree with them', { loyalty: -4, bb: 4, pc: -5 }, { tags: ['hardline'], out: 'You make an example of them. The backbenches are now larger, angrier, better informed and have their own whiteboard.' }),
    o('Tough it out', {}, { tags: ['cautious'], out: 'You carry on as though nothing has happened. Your MPs carry on as though something has.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),

// ---------- leadership plots: warning signs before a challenge ----------
ev('plot-2', L, null, s => (s.fired['plot-2'] ? '{mname} talks about "what comes next", again' : '{mname} talks about "what comes next"'),
  (s, ctx) => `In a long interview, ${whoIs(s, ctx)} declined three times to back your policies and spoke warmly about "the party's next chapter". The capital has read it as an opening move${times(s, ctx, 'plot-2') ? ', and not for the first time' : ', which is presumably how it was meant'}.`,
  [ o((s, ctx) => ({ cab: 'Give {mname} a bigger job and a warm handshake', jun: 'Give {mname} a grander title and a warm handshake', bb: 'Bring {mname} back inside as your special envoy', ind: 'Restore the whip to {mname} and make them your special envoy' })[seat(s, ctx)], { pc: -8, plot: -1, loyalty: 1 }, { tags: ['cautious'], act: 'plotPromote',
      out: (s, ctx) => (hasRole(s, ctx) ? 'A bigger job and a photograph of the two of you laughing at something. Whether it lasts depends on how things go.' : seat(s, ctx) === 'jun' ? 'A grander title, a bigger office and a photograph of the two of you laughing at something. Whether it lasts depends on how things go.' : '{mname} becomes your Special Envoy for something nobody can quite define, with a lanyard and a photograph of the two of you laughing. Whether it lasts depends on how things go.') }),
    o('Slap {mname} down in public', { loyalty: -2, bb: 3, credibility: 0.5 }, { tags: ['hardline'], act: 'plotRebuke', risk: true, out: 'Your spokesman tells the lobby that the Prime Minister "has read the interview with interest", which the lobby reads as a declaration of war.' }),
    o((s, ctx) => ({ cab: 'Sack {mname}', jun: 'Sack {mname} as {mrole}', bb: 'Withdraw the whip from {mname}', ind: 'Have the whips brief against {mname}' })[seat(s, ctx)], { loyalty: -3, bb: 5, pc: -6 }, { tags: ['hardline'], act: 'plotSack',
      out: (s, ctx) => ({ cab: '{mname} is out, and now free to say on the record what they have been saying off it.', jun: '{mname} is out of government, and now free to say on the record what they have been saying off it.', ind: 'The whips spend a week telling anyone who will listen that {mname} was never very good. {mname} tells anyone who will listen that this proves their point.' })[seat(s, ctx)] || ('{mname} loses the whip and now sits as an independent, free to say on the record what they have been saying off it.') }),
    o('Ignore it', {}, { tags: ['cautious'], out: 'You ignore it. {mname} gives another interview, slightly longer, with a photo shoot in a kitchen.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'comic' }),
ev('plot-3', L, null, s => (s.fired['plot-3'] ? 'MPs are organising behind {mname}, again' : 'MPs are organising behind {mname}'),
  s => `${s.fired['plot-3'] ? 'The group chat you thought had gone quiet has a new name, "Fresh Start (Social) 2", and more members. ' : ''}The whips report private meetings about your future, a lot of nodding towards {mname} and a group chat called "Fresh Start (Social)". Several ministers now call you "a personal friend". The whips say that is the worst sign of all.`,
  [ o(s => (s.fired['plot-3'] ? 'Meet the waverers again, with better biscuits' : 'Meet the waverers one by one, and listen'), { pc: -7, bb: -10, plot: -1 }, { tags: ['cautious'], out: 'Hours of tea and grievance. Some MPs come back on side. One leaves with a promise you do not remember making.' }),
    o(s => (s.fired['plot-3'] ? 'Promise a change of direction, a different one' : 'Promise a change of direction'), { bb: -12, plot: -1, reversal: 1 }, { tags: ['cautious'], out: 'The waverers are reassured. The direction you are changing from was, the papers point out, your own.' }),
    o(s => (s.fired['plot-3'] ? 'Have the whips mention deselection, more slowly' : 'Have the whips mention deselection'), { bb: -3, loyalty: -3, credibility: -1 }, { tags: ['hardline'], act: 'plotThreaten', risk: true, out: 'The whips make a series of friendly calls about "the mood in your local association".' }),
    o(s => (s.fired['plot-3'] ? 'Ignore it, again' : 'Ignore it'), {}, { tags: ['cautious'], out: 'You carry on. So do the meetings, which now have a sign-up sheet, a rota for biscuits and an agenda item called "timing".' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'comic' }),
ev('plot-4', L, null, s => (s.fired['plot-4'] ? 'The plotters book the same table' : 'Cabinet discusses replacing you, over dinner'),
  s => s.fired['plot-4'] ? 'The same cabinet ministers have had dinner again, at the same restaurant, and again discussed whether {mname} should take over. The waiter now knows their orders. A formal challenge may be only weeks away.' : 'Several cabinet ministers met over dinner to discuss whether {mname} should take over. Each has since told you, separately, that it was "purely social". A formal challenge may be only weeks away.',
  [ o(s => (s.fired['plot-4'] ? 'Demand loyalty pledges again, this time in writing' : 'Demand public declarations of loyalty from the cabinet'), { pc: -10, plot: -1, loyalty: 2 }, { tags: ['cautious'], out: 'Every minister says the right words on camera. Some mean them. One says them while checking their phone.' }),
    o(s => (s.fired['plot-4'] ? 'Reshuffle everyone who was at the restaurant' : 'Reshuffle the dinner guests out of the cabinet'), { pc: -12, loyalty: -3, credibility: -2, bb: 6 }, { tags: ['hardline'], act: 'plotPurge', out: 'A brutal reshuffle. The plotters are out, with nothing left to lose and a great deal of free time.', news: 'PM clears cabinet of dinner guests in brutal reshuffle' }),
    o(s => (s.fired['plot-4'] ? 'Set out a second bold new agenda' : 'Set out a bold new agenda'), { pc: -6, approval: 2, fatigue: -3 }, { tags: ['reform'], out: 'A fresh agenda gives the party something to argue about other than you. It may be enough, if nobody reads it too closely.' }),
    o(s => (s.fired['plot-4'] ? 'Do nothing, and book the table yourself' : 'Do nothing and hope it passes'), {}, { tags: ['cautious'], out: 'You hope it passes. The restaurant, you learn, has taken a booking for the same table next week.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),
// Other versions of each plot stage, so the same card doesn't turn up in every career (the engine picks one).
ev('plot-2b', L, null, s => (s.fired['plot-2b'] ? '{mname}\'s podcast is back for a second series' : '{mname} launches a podcast'),
  (s, ctx) => `${whoIs(s, ctx)} has launched a weekly podcast called "The Long View". It is about leadership in general. Every guest so far has been asked what they would do "if the job came up", and every guest has laughed and then answered at length.`,
  [ plotPromoteO('You offer a bigger job. The podcast goes "on a short break", which nobody believes is the end of it.'),
    o('Have your spokesman call it "a nice hobby"', { loyalty: -2, bb: 3, credibility: 0.5 }, { tags: ['hardline'], act: 'plotRebuke', risk: true, out: 'Your spokesman calls the podcast "a nice hobby". Downloads triple.' }),
    plotSackO(),
    o('Ignore it', {}, { tags: ['cautious'], out: 'You ignore it. Episode four is called "Is it time?" and is two hours long.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'comic' }),
ev('plot-2c', L, null, s => (s.fired['plot-2c'] ? '{mname} makes another speech about "values"' : '{mname} makes a speech about "values"'),
  (s, ctx) => `At a think-tank breakfast, ${whoIs(s, ctx)} gave a 40-minute speech about "values", "renewal" and "the courage to change course". It mentioned you once, in the past tense. The pastries were, by all accounts, excellent.`,
  [ plotPromoteO('A bigger job and a joint visit to a bakery. The next speech is mostly about bread.'),
    o('Ask {mname} which values they had in mind', { loyalty: -2, bb: 3, credibility: 0.5 }, { tags: ['hardline'], act: 'plotRebuke', risk: true, out: 'You ask, in public. The question is either a masterstroke or a gift to a rival, and the papers cannot decide which.' }),
    plotSackO(),
    o('Ignore it', {}, { tags: ['cautious'], out: 'You ignore it. The speech is printed as a pamphlet, with a foreword by nobody in particular.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'comic' }),
ev('plot-3b', L, null, s => (s.fired['plot-3b'] ? 'The spreadsheet has a new tab' : 'A spreadsheet about you is circulating'),
  s => `The whips have found a spreadsheet passed between your MPs. Every colleague is colour-coded: "solid", "persuadable", "wants a select committee" and, for one MP, "will do whatever the last person said". The column headed "{mname}" is filling up.${s.fired['plot-3b'] ? ' There is now a second tab, called "timing".' : ''}`,
  [ o('See the persuadables one by one', { pc: -7, bb: -10, plot: -1 }, { tags: ['cautious'], out: 'You work down the list. Several cells change colour. One MP asks to be moved to "solid" in writing.' }),
    o('Promise a change of direction', { bb: -12, plot: -1, reversal: 1 }, { tags: ['cautious'], out: 'The persuadables are persuaded. The direction you are changing from was, the papers note, your own.' }),
    o('Let it be known that the whips have a copy', { bb: -3, loyalty: -3, credibility: -1 }, { tags: ['hardline'], act: 'plotThreaten', risk: true, out: 'The whips let it be known that they have read the spreadsheet, including the comments.' }),
    o('Ignore it', {}, { tags: ['cautious'], out: 'You ignore it. Someone adds conditional formatting.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'comic' }),
ev('plot-3c', L, null, s => (s.fired['plot-3c'] ? '{mname} throws another party' : '{mname}\'s drinks are very well attended'),
  s => `${s.fired['plot-3c'] ? 'It is {mname}\'s "half-birthday". ' : ''}Sixty-one of your MPs went to drinks hosted by {mname} last night, which is a lot for a birthday party, given that their birthday is in a different month. The whips report a short speech, long applause and a cake with no candles, "for reasons of discretion".`,
  [ o('Host bigger drinks of your own', { pc: -7, bb: -10, plot: -1 }, { tags: ['cautious'], out: 'Your drinks are better attended. Several MPs go to both and say so cheerfully.' }),
    o('Promise a change of direction', { bb: -12, plot: -1, reversal: 1 }, { tags: ['cautious'], out: 'The guests are reassured. The direction you are changing from was, the papers note, your own.' }),
    o('Have the whips ask for the guest list', { bb: -3, loyalty: -3, credibility: -1 }, { tags: ['hardline'], act: 'plotThreaten', risk: true, out: 'The whips ask for the guest list, politely, in a corridor, in front of the guests.' }),
    o('Ignore it', {}, { tags: ['cautious'], out: 'You ignore it. The next party has a theme: "fresh starts".' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'comic' }),
ev('plot-4b', L, null, s => (s.fired['plot-4b'] ? 'Another draft resignation letter turns up' : 'A resignation letter is found in the printer'),
  s => `A cabinet minister's draft resignation letter was left in the Chancellery printer. It begins "It is with a heavy heart", calls for "new leadership" and suggests {mname} by name. ${s.fired['plot-4b'] ? 'This one is on better paper.' : 'Nobody has claimed it.'} Three other ministers have asked, casually, how the printer works. A formal challenge may be only weeks away.`,
  [ o('Demand public declarations of loyalty from the cabinet', { pc: -10, plot: -1, loyalty: 2 }, { tags: ['cautious'], out: 'Every minister says the right words on camera. The printer is replaced, at the request of several of them.' }),
    o('Reshuffle the likely authors out of the cabinet', { pc: -12, loyalty: -3, credibility: -2, bb: 6 }, { tags: ['hardline'], act: 'plotPurge', out: 'A brutal reshuffle. The suspects are out, and now have the time to finish their letters.', news: 'PM clears out cabinet after "printer plot"' }),
    o('Set out a bold new agenda', { pc: -6, approval: 2, fatigue: -3 }, { tags: ['reform'], out: 'A fresh agenda gives the party something to argue about other than you. It is printed somewhere else.' }),
    o('Do nothing and hope it passes', {}, { tags: ['cautious'], out: 'You hope it passes. The printer jams the next morning on a second copy.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),
ev('plot-4c', L, null, s => (s.fired['plot-4c'] ? 'The dentist is busy again' : 'Half the cabinet has the same dentist appointment'),
  s => `Your diary secretary has noticed that five cabinet ministers have blocked out the same Thursday afternoon, each marked "dentist". The dentist, it turns out, is {mname}'s flat. ${s.fired['plot-4c'] ? 'This time there are seven appointments, and one minister has booked a follow-up.' : 'Nobody has had any dental work.'} A formal challenge may be only weeks away.`,
  [ o('Demand public declarations of loyalty from the cabinet', { pc: -10, plot: -1, loyalty: 2 }, { tags: ['cautious'], out: 'Every minister says the right words on camera, smiling widely. Their teeth look fine.' }),
    o('Reshuffle the patients out of the cabinet', { pc: -12, loyalty: -3, credibility: -2, bb: 6 }, { tags: ['hardline'], act: 'plotPurge', out: 'A brutal reshuffle. The patients are out, and their Thursday afternoons are now completely free.', news: 'PM clears out cabinet after "dentist" meetings' }),
    o('Set out a bold new agenda', { pc: -6, approval: 2, fatigue: -3 }, { tags: ['reform'], out: 'A fresh agenda, announced on a Thursday afternoon. Attendance at the dentist is down.' }),
    o('Do nothing and hope it passes', {}, { tags: ['cautious'], out: 'You hope it passes. The following Thursday, the dentist has a waiting list.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),
ev('dyn-challenge', L, null, '{mname} challenges you for the leadership',
  (s) => { const g = gapOf(s); return `It is happening. {mname} has the nominations to force a leadership contest${g > 3 ? `, citing a ${g}-point poll deficit` : ''}, and insists, with visible reluctance, that it is purely for the good of the party. How you fight will shape the result. Nothing can guarantee it.`; },
  [ o('Work the party\'s factions, one wing at a time', { pc: -14, loyalty: 1 }, { act: 'contest', cm: 0.55, out: 'You spend a week assuring each wing of the party that you have always privately agreed with it.' }),
    o('Give the rebels the policy changes they want', { credibility: -4, bb: -8 }, { act: 'contest', cm: 0.45, out: 'You give the rebels most of what they asked for. They seem slightly put out to have nothing left to complain about.' }),
    o('Offer cabinet jobs to the challenger\'s backers', { pc: -8, loyalty: 2, credibility: -2 }, { act: 'contest', cm: 0.4, out: 'Several of {mname}\'s supporters are offered jobs. Each promises to give it very careful thought until the ballot closes.' }),
    o('Make the speech of your life to the parliamentary party', {}, { act: 'contest', cm: 'speech', risk: true, out: 'You speak for twenty minutes without notes. The applause is loud; how much of it is sincere, you are about to find out.' }),
    o('Have your allies dig into {mname}\'s past', { credibility: -4 }, { act: 'contest', cm: 'smear', risk: true, out: 'A thick folder appears on a political editor\'s desk. Nobody in your office has ever seen it before, and the office printer has been sent for repair.' }),
    o('Fight on your record and offer nothing', {}, { act: 'contest', cm: 0, out: 'No deals, no jobs, no concessions: only your record. It is either very brave or a very short campaign.' }),
    o('Resign rather than put the party through a contest', {}, { act: 'resign', why: 'resigned_ch', out: 'You resign with a speech about the party coming first. {mname}\'s tribute to you is generous, and lasts nearly a minute.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),

// ---------- confidence votes ----------
ev('dyn-confidence', L, null, 'Motion of no confidence',
  (s) => `The ${s.opp.name} has tabled a motion of no confidence. You have ${s.flags.minority ? 'no majority of your own' : `a working majority of ${Math.max(0, s.parl.gov - (s.parl.total - s.parl.gov))}`} and the vote is in days. Lose, and the government falls; if nobody else can command a majority, there is an election. All fact-finding trips abroad are cancelled.`,
  [ o('Whip hard: make it a test of loyalty', { loyalty: 1 }, { act: 'confidence', cm: { reb: 0.8 }, out: 'Every MP is reminded, individually and at length, what loyalty means and how long the whips\' memories are.' }),
    o('Win over the minor parties with a policy deal', { pc: -12, credibility: -2 }, { act: 'confidence', cm: { oth: 0.3 }, out: 'The minor parties extract a bypass, a review and a promise you will regret by the spring.' }),
    o('Buy off your own rebels with concessions', { pc: -8, credibility: -2, bb: -10 }, { act: 'confidence', cm: { reb: 0.5 }, out: 'Your rebels are offered most of what they wanted. Several are surprised by how much that turns out to be.' }),
    o('Call a general election instead', {}, { act: 'election', out: 'If you are to be judged, you would rather it was by the voters than by the people sitting behind you.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),

// ---------- cabinet revolt ----------
ev('dyn-warning', CD, null, '{mname} would like a quiet word',
  '{mname}, the {mrole}, has asked to see you privately "before this becomes a conversation". They are uneasy about the direction of the government and want you to hear it from them, rather than from the Sunday papers.',
  [ o('Reassure {mname} and give ground on their concerns', { pc: -3 }, { tags: ['cautious'], act: 'relup', out: '{mname} leaves reassured and slightly taller. Other ministers will notice that complaining works.' }),
    o('Thank them and change nothing', {}, { tags: ['cautious'], out: 'You thank {mname} for their candour. They thank you for your time. Both of you know what that means.' }),
    o('Remind {mname} who appointed them', { loyalty: -1 }, { tags: ['hardline'], act: 'reldown', out: '{mname} takes the point, and makes a note of the date, the time and what you were wearing.' }) ],
  { dyn: true, cd: 0, recur: true, cond: (s, ctx) => !!s.people[ctx?.m]?.role, tone: 'dilemma' }),
ev('dyn-public-split', CD, null, '{mname} breaks ranks on live television',
  'On a Sunday politics show, {mname} disagreed with government policy, then disagreed with the presenter\'s summary of their disagreement. Collective responsibility is in pieces, and journalists want to know whether you are still in charge.',
  [ o('Rebuke {mname} and demand discipline', { credibility: 1, loyalty: -1 }, { tags: ['hardline'], act: 'reldown', out: '{mname} is told privately and firmly what collective responsibility means. By lunchtime the rest of the lobby has been told too.' }),
    o('Let it go: a broad church has room for debate', { credibility: -1, bb: 2 }, { tags: ['cautious'], out: 'You call it healthy debate. Three other ministers take this as an invitation.', news: 'PM welcomes "healthy debate" as cabinet discovers it has opinions' }),
    o('Sack {mname}', { loyalty: -3, bb: 3, pc: -5 }, { tags: ['hardline'], act: 'sack', out: '{mname} is out by teatime, and already booked for next Sunday\'s show.' }) ],
  { dyn: true, cd: 0, recur: true, cond: (s, ctx) => !!s.people[ctx?.m]?.role, tone: 'comic' }),
ev('dyn-walkout', CD, null, 'Ministers threaten to resign together',
  (s) => `Several cabinet ministers, led by {mname}, say they will resign together unless the government changes course. A coordinated walkout could bring you down. They have, you hear, already drafted the letters and agreed on a font.`,
  [ o('Give in to their demands', { pc: -12, reversal: 1 }, { tags: ['cautious'], act: 'walkoutGive', out: 'The cabinet stays, and everybody in it knows who won.' }),
    o('Accept the resignations and rebuild the cabinet', { bb: 8, loyalty: -4 }, { tags: ['hardline'], act: 'walkout', out: 'You tell them the door is open, in both directions.' }),
    o('Peel off the waverers one by one', { pc: -8 }, { tags: ['cautious'], act: 'walkoutSplit', risk: true, out: 'You spend an evening on the phone, telling each of them that they are the only one you can rely on.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),
ev('dyn-ultimatum', L, null, 'A delegation arrives at your office',
  (s) => `Senior ministers have arrived at your office together, which never happens by accident. They tell you that you have lost the confidence of the party and ask you to name a date for your departure.${pcOf(s) < 15 ? ' Your whips confirm you have very little goodwill left to spend.' : ''}`,
  [ o('Refuse: if they want you gone, they can challenge you', { pc: 3 }, { tags: ['hardline'], act: 'ultRefuse', out: 'You thank them for coming and show them the door, which they had already located.' }),
    o('Agree to stand down before the next election', { bb: -25 }, { act: 'lameduck', out: 'You agree a date, comfortably far away. The pressure lifts, and the cabinet begins addressing its remarks to the future.' }),
    o('Win them round with a new agenda and a reshuffle', { pc: -15, fatigue: -3 }, { tags: ['reform'], act: 'ultWin', risk: true, out: 'You produce a new agenda and a reshuffle on the spot, with more confidence than detail.' }),
    o('Resign now', {}, { act: 'resign', why: 'resigned_ult', out: 'You resign that afternoon, with a statement that is gracious in all the places your advisers insisted on.' }) ],
  { dyn: true, cd: 0, recur: true, tone: 'dilemma' }),
ev('dyn-messages', SC, null, '{mname}\'s group chat goes public',
  'A newspaper has obtained messages from a ministers\' group chat in which {mname}, the {mrole}, mocks colleagues and calls government policy "nonsense we have to sell". Several of the colleagues are in the group.',
  [ o('Stand by {mname}', { credibility: -3, approval: -2, pc: -6 }, { tags: ['spin'], act: 'scandal', out: 'You stand by {mname}. The paper prints the next batch of messages on Monday, and promises more.' }),
    o('Demand an apology and move on', { credibility: -1, approval: -1 }, { tags: ['cautious'], act: 'relup', out: '{mname} apologises "for the tone", and is visibly grateful to still have a job to be sorry in.' }),
    o('Sack {mname}', { credibility: 2, loyalty: -2 }, { tags: ['integrity'], act: 'sack', out: '{mname} is sacked. Their last message to the group is a thumbs-up, which nobody quite knows how to read.' }) ],
  { dyn: true, cd: 0, recur: true, cond: (s, ctx) => !!s.people[ctx?.m]?.role, tone: 'comic' }),

// ---------- unpredictable political events (weighted by the state of the government) ----------
ev('leak-docs', PE, null, 'Leaked papers embarrass the government',
  'A cache of internal government papers has leaked, showing ministers knew about problems they denied in public. One document is marked "On no account let this leak", which the papers have used as a headline.',
  [ o('Admit the mistakes and publish everything', { credibility: 2, approval: -2 }, { tags: ['integrity'], out: 'You publish the lot. It is a bad week, and then, unusually, it is over. The papers feel cheated.', news: 'Government publishes its own leaked papers in full, to general bewilderment' }),
    o('Insist the documents are out of context', { credibility: -3, approval: -1 }, { tags: ['spin'], out: 'Your spokesman says the papers are out of context. The papers publish the context.' }),
    o('Launch a leak hunt', { loyalty: -2, credibility: -1, bb: 3 }, { tags: ['hardline'], out: 'The leak hunt begins. Within a week, the list of ministers it has questioned has leaked.' }) ],
  { cd: 18, max: 2, w: s => 0.25 + (60 - (s.surv ? avgRel(s) : 55)) / 80, cond: s => s.turn > 6, tone: 'comic' }),
ev('donor-row', SC, null, 'A generous donor wins a lucky contract',
  'A party donor has won a 40 million contract three weeks after a generous donation and a weekend at the Prime Minister\'s country residence. He calls the timing a coincidence. The contract is for a service the department did not know it needed.',
  [ o('Return the donation and order an inquiry', { credibility: 2, pc: -4, approval: -1 }, { tags: ['integrity', 'inquiry'], out: 'The money goes back and an inquiry begins. The party treasurer has asked whether "goes back" could be in instalments.' }),
    o('Insist proper process was followed', { credibility: -3, approval: -2 }, { tags: ['spin'], out: 'You say proper process was followed. Journalists ask to see the process.', later: [{ fx: { credibility: -2, approval: -2 }, in: [2, 4], p: 0.4, note: 'New emails emerge in the donor row', news: 'Fresh emails deepen donor row' }] }),
    o('Ban large donations altogether', { credibility: 3, loyalty: -3, pc: -6 }, { tags: ['reform'], out: 'A principled reform that wins applause and costs the party its three most generous friends, who say so in a jointly signed letter.' }) ],
  { cd: 20, max: 2, w: s => 0.2 + Math.max(0, 60 - s.cred) / 40, cond: s => s.turn > 8, tone: 'comic' }),
ev('media-probe', SC, null, 'Forty-seven questions by Friday',
  'A respected newspaper has spent months investigating how your government really works. Its first story runs on Sunday, and your press office has been sent forty-seven questions, several of them about the press office.',
  [ o('Answer every question in full', { credibility: 1, approval: -1 }, { tags: ['integrity'], out: 'Your officials answer all forty-seven questions in full. It takes a week, and the answers are longer than the story.', later: [{ fx: { credibility: 1 }, in: [1, 2], p: 0.6, note: 'The investigation finds less than feared' }] }),
    o('Get your version out first', { approval: 0.5, credibility: -1 }, { tags: ['spin'], risk: true, out: 'You brief a friendlier paper on Saturday night. The investigation\'s authors take it personally.', later: [{ fx: { credibility: -3, approval: -2 }, in: [1, 2], p: s => 0.3 + (s.scandals || 0) * 0.08, note: 'The investigation lands hard', news: 'Investigation reveals culture of secrecy at the heart of government' }] }),
    o('Refuse to engage', { credibility: -2 }, { tags: ['hardline'], out: 'Your press office replies to all forty-seven questions that it does not comment on speculation.', later: [{ fx: { credibility: -2, approval: -1 }, in: [1, 2], p: 0.5, note: 'The investigation runs unchallenged' }] }) ],
  { cd: 24, max: 2, w: s => 0.15 + (s.scandals || 0) * 0.15, cond: s => s.turn > 10, tone: 'dilemma' }),
ev('talks-fail', PE, 'foreign', 'Talks with the {bloc} collapse',
  'Talks on a trade and security deal with the {bloc} have collapsed after nine days and one very long dinner. Each side says the other walked out first. Your opponents say you were outmanoeuvred.',
  [ o('Walk away: no deal is better than a bad deal', { influence: -3, approval: 1, economy: -1 }, { tags: ['hardline'], out: 'You declare that no deal is better than a bad deal. Business leaders ask, politely, which of the two they are now holding.' }),
    o('Offer new concessions to restart talks', { influence: 1, loyalty: -3, bb: 3 }, { tags: ['cautious'], out: 'Talks resume within a week. Your backbenchers read the concessions and ask who, exactly, won.' }),
    o('Blame the other side, loudly and often', { influence: -4, approval: 1, credibility: -1 }, { tags: ['populist', 'blame'], out: 'The blame goes down well at home and badly in the {bloc}, where they will remember it at the next summit.', news: 'Talks with {bloc} collapse as both sides blame each other, loudly' }) ],
  { cd: 24, max: 2, w: s => 0.2 + Math.max(0, 50 - s.ind.influence) / 60, cond: s => s.turn > 6, tone: 'dilemma',
    say: ['We can afford to wait. They need this more than we do, I think.', 'A small concession now saves a large one later.', 'It will play well at home, Prime Minister. Only at home.'] }),
ev('emergency-spend', PE, 'chancellor', 'Storm damage the budget did not plan for',
  'Severe storms have wrecked roads, rail lines and homes in {region}, and families are still in temporary shelter. Councils say rebuilding will cost billions and cannot wait for the next budget.',
  [ o('Fund the full rebuild', { cost: 5, approval: 2, stability: 1 }, { tags: ['spend'], out: 'The money is committed in full and rebuilding starts within weeks. The Treasury has begun looking for savings elsewhere.' }),
    o('Offer emergency help and a review of what else is needed', { cost: 2, approval: -1 }, { tags: ['cautious', 'inquiry'], out: 'Emergency funds arrive quickly. The rest depends on a review, which councils point out they have already done for you.' }),
    o('Tell councils to use their reserves', { approval: -3, stability: -2, bb: 3 }, { tags: ['cut'], out: 'Councils say their reserves went on the last storm. The pictures from {region} keep running.' }) ],
  { cd: 24, max: 2, w: 0.3, tone: 'serious',
    say: ['It is the right thing to do. We will find the money somewhere, and I will be the one finding it.', 'Help now and a proper assessment after. Nobody can call that careless.', 'Councils hold reserves for exactly this. We cannot be the insurer of last resort for every storm.'] }),
ev('mood-shift', PE, null, 'A video the whole country has watched',
  'A video of a young mother in tears at a council office has been watched by millions and has crystallised a feeling that the government has stopped listening. Your poll ratings dipped overnight.',
  [ o('Visit her and promise to help people like her', { approval: 2, credibility: -1, cost: 1 }, { tags: ['populist'], out: 'You visit, and you listen, and the cameras record you listening. Help is promised. Critics ask why it took a video.' }),
    o('Set out what the government has already done', { approval: -1, credibility: 1 }, { tags: ['cautious'], out: 'A minister lists eleven schemes on the radio. The presenter asks which of them would have helped her.' }),
    o('Say nothing and let the story pass', { approval: -2 }, { tags: ['cautious'], out: 'You say nothing. The video keeps saying it for you.' }) ],
  { cd: 24, max: 2, w: s => 0.15 + (s.surv?.fatigue || 0) / 80, cond: s => s.turn > 12, tone: 'dilemma' }),
ev('shock-defeat', BB, null, 'Ambushed in parliament',
  'With half your MPs at a fundraising dinner, the opposition forced a snap vote on an amendment and won by four. It is a small defeat, but the cartoonists are delighted.',
  [ o('Overturn it at the next opportunity', { pc: -4, loyalty: -1, defeat: 1 }, { tags: ['hardline'], out: 'The amendment is reversed a fortnight later, with MPs summoned back from three time zones and one christening.' }),
    o('Accept the amendment gracefully', { credibility: -1, defeat: 1 }, { tags: ['cautious'], out: 'You welcome it as "a sensible addition" you had been meaning to make yourself. Nobody believes you, but it reads well.' }),
    o('Sack the chief whip', { loyalty: -2, bb: -3, credibility: 1, defeat: 1 }, { tags: ['hardline'], out: 'The chief whip is sacked. The new one\'s first act is a rota for dinners.', news: 'Chief whip sacked after MPs found to be "at dinner" during vote' }) ],
  { cd: 18, max: 2, w: s => 0.1 + (s.surv?.bb || 0) / 100, cond: s => s.turn > 6, tone: 'comic' }),
];

function avgRel(s) { const v = Object.values(s.cabinet).map(id => s.people[id]?.rel ?? 50); return v.reduce((a, b) => a + b, 0) / Math.max(1, v.length); }
