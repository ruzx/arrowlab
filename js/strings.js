// All interface text in one place. English is here; every other language is a file js/i18n/<code>.js with the same
// keys (a missing key falls back to English), loaded only when that language is chosen, so English pages stay light.
// To add a language: copy js/i18n/sv.js, translate, and add it to LANGS below.
// Chemistry content (mechanisms, reagents) lives in data/ and src/ and is in English for now.
export const LANGS = { en: 'English', sv: 'Svenska' };
export const STRINGS = {
  en: {
    appName: 'Arrow Lab',
    tagline: 'Push the arrows yourself',
    start: 'Start today’s practice',
    startSub: 'About {min} minutes, picked for you',
    continue: 'Continue', next: 'Next', check: 'Check', done: 'Done', home: 'Home', back: 'Back', close: 'Close',
    browse: 'Mechanisms', browseSub: 'Open any mechanism as a worked example',
    reagents: 'Reagents', patterns: 'Your map', patternsSub: 'Mechanisms grouped by how the electrons move. Dots fill as you practise over several days.',
    settings: 'Settings', install: 'Install',
    sessionDone: 'Done for today', sessionDoneSub: 'Come back tomorrow: a little often beats a lot at once.',
    strongH: 'Stronger today', strongFacts: 'Facts remembered', sessionStats: '{total} questions worked through. Nice.',
    nothing: 'Nothing to practise yet.',
    // drawing
    drawTask: 'Draw the arrow(s) for this step', drawTap1: 'Tap where the electrons start: a lone pair or a bond. Or drag the arrow from there.',
    drawTap2: 'Now tap where they go: an atom or a bond.',
    stepOf: 'Step {k} of {n}', worked: 'Worked example', yourTurn: 'Your turn',
    watch: 'Watch the arrows, then read why.',
    hint: 'Hint', hint2: 'Show the start', hint3: 'Show the arrow', given: 'Shown', moreArrows: 'Right. {n} more arrow(s) in this step.',
    stepDone: 'Step complete.', mechDone: 'Mechanism complete', see3d: 'See it in 3D', watchVideo: 'Watch this mechanism animated', no3d: 'The 3D view could not load.', pathPos: 'Position along the reaction path', orbShow: 'Orbitals:', orbOff: 'off', orbBonds: 'the bonds that change', orbFmo: 'HOMO and LUMO (start)', orbForm: 'blue, forming', orbBreak: 'orange, breaking', orbOther: 'purple', orbPhase: 'Dark and light shades are the two phases of one orbital. Watch a lone pair turn into the new bond while the old bond turns into a lone pair.', orbFmoStart: 'HOMO and LUMO are shown on the starting structure: move the slider back to the start.', orbFmoNote: 'The reaction starts where the filled HOMO of the nucleophile overlaps the empty LUMO of the other molecule.', orbGreen: 'green', tsChecked: '‡ checked: the top of the barrier has exactly one imaginary vibration ({f}i cm⁻¹), and following it downhill leads to the reactants one way and the products the other.', levelsH: 'Levels', stageOpen: 'open', stageSoon: 'in preparation', otherLevels: 'Other levels ({n})', learnedOf: '{k}/{n} learned', swNew: 'A new version is ready.', swReload: 'Reload', stageTrack: 'side track', stageOpensAfter: 'Opens when {name} is learned:', stageNeedM: '{d} of {dn} mechanisms with 2 dots', stageNeedF: '{f} of {fn} facts met', stageMechs: '{n} mechanisms', stageFacts: '{n} facts (reagents, name reactions, pKa)', stageOpened: 'New level open: {name}. Its first items come in your next practice.', sAuto2: 'Go to the next question by itself after a right answer', sSure: 'Ask how sure I am before showing the answer', sSound: 'Play short sounds when I draw arrows (for now in a few lessons)', sounds: 'Sounds', testOut: 'New to you, but you are doing well: try it on your own. Right with no hints, and you skip the worked example; otherwise the example comes next.', evHow: 'How do we know?', evPredict: 'Predict first:', evShow: 'Show the measurement', orbRed: 'red', play: 'Play', pause: 'Pause', legend3d: 'Drag to rotate, pinch or scroll to zoom. Dashed bonds are half-made: blue forming, orange breaking. ‡ marks the top of the barrier. Computed with GFN2-xTB.',
    chargeQ: 'Where is the {sign} charge now? Tap the atom.', chargeRight: 'Yes: formal charge counts lone pairs and bonds.',
    chargeWrong: 'Count bonds and lone pairs: the charge is on the highlighted atom.',
    plus: 'positive', minus: 'negative',
    why: 'Explain it to yourself',
    // choice
    howSure: 'How sure are you?', sure: 'Sure', think: 'Think so', guess: 'Guessing',
    right: 'Right', wrong: 'Not this one', overconfident: 'A surprising one: these are the answers people remember best afterwards.',
    productQ: 'Predict the product', reagentFn: 'What does this reagent do?', reagentPick: 'Which reagent does this?',
    nameFn: 'What does this name reaction do?', namePick: 'Which name reaction is this?', nameMech: 'You can draw this one yourself.', openMech: 'Open the mechanism ↗',
    pkaValue: 'Acidity', pkaValueQ: 'Roughly what is its pKa?', pkaThatIs: 'That is about the pKa of {acid}.',
    pkaExplain: '{acid}: pKa {pka}; its conjugate base is {base}. Lower pKa = stronger acid.',
    pkaBase: 'Can this base do it?', pkaBaseQ: 'Does {base} deprotonate {acid} (essentially completely)?',
    pkaYes: 'Yes, the equilibrium lies on the product side', pkaNo: 'No, hardly at all',
    pkaBaseYes: '{acid} (pKa {pa}) is a much stronger acid than {cacid} (pKa {pb}), the conjugate acid of {base}. Proton transfer goes towards the weaker acid, so yes.',
    pkaBaseNo: '{acid} (pKa {pa}) is a weaker acid than {cacid} (pKa {pb}), the conjugate acid of {base}. The equilibrium favours the weaker acid, so very little is deprotonated.',
    orderQ: 'Put the structures in order', orderHelp: 'Tap them in the order they appear in the mechanism. Tap again to take one back.', orderReset: 'Start again',
    orderRight: 'Right order.', orderWrong: 'Here is the right order:',
    sameQ: 'Same move?', sameHelp: 'Which step below moves its electrons in the same way?', sameHere: 'This step', sameBoth: 'Both steps: {name}.', sameSub: 'See one step, and find the same electron movement in another reaction.',
    doubtQ: 'It looks right, but…', doubtHelp: 'Every arrow below balances. One experiment does not agree. Which step cannot be true?', doubtExp: 'The experiment:', doubtRight: 'Step {k} dies.', doubtWrong: 'Step {k} is the one that dies.', doubtSub: 'A tidy mechanism, one experiment: which step dies?',
    spotQ: 'Spot the mistake', spotHelp: 'One step of this worked example has a wrong arrow. Which step?', spotRight: 'Found it.', spotWrong: 'The mistake is in step {k}.',
    namesGroup: 'Name reactions', pkaGroup: 'pKa',
    reagentSee: 'Know it by its structure', reagentSeeQ: 'Which reagent is this?', thatIs: 'That is {x}.',
    // home page and settings dialog (index.html, play.html)
    pageHome: 'Arrow Lab · practise organic mechanisms', pagePlay: 'Arrow Lab · practice',
    searchMech: 'Search mechanisms', familyH: 'More in {name}', searchFound: '{n} found', searchLater: '{n} more open later',
    mapH: 'Your map', mapText: 'Mechanisms grouped by how the electrons move. Tap one to see it as a worked example; the dots fill as you practise over several days.',
    reagentsH: 'Reagents, name reactions and pKa', otherSites: 'Animated mechanisms', mainSite: 'Main site',
    sLang: 'Language', sLangAuto: 'Same as this device', min: '{n} min', sResetBtn: 'Reset', notProgress: 'Not a progress file',

    // feedback for wrong arrows
    feedback: {
      noElectrons: 'Arrows start where the electrons are: a lone pair or a bond. This atom has no lone pair to give (an H⁺ or a cation never starts an arrow).',
      sameAtom: 'An arrow moves electrons somewhere else: start and end cannot be the same place.',
      badEnd: 'An arrow ends at an atom (new bond or new lone pair) or at a bond next to where it starts.',
      backwards: 'Backwards: the arrow goes from the electron-rich partner (lone pair or bond) to the electron-poor one.',
      octet: 'That would give {el} more than eight electrons. Something must leave at the same time, or this is the wrong target.',
      needsPartner: 'Good idea, but on its own it gives {el} more than eight electrons. Draw the arrow for the bond that breaks first.',
      lgDirection: 'When a bond breaks, both electrons go to the more electronegative atom.',
      electronRich: 'That atom is electron-rich (negative). Electrons flow towards an electron-poor atom.',
      rightSourceWrongTarget: 'Right electrons, wrong destination. Where is the electron-poor atom?',
      wrongSource: 'Right destination. Which electrons go there: which lone pair or bond?',
      wrongBond: 'A bond does break here, but a different one. Which group can leave as a stable species?',
      notThis: 'Not in this step. Look for the most electron-rich and the most electron-poor sites.',
      from_h: 'H⁺ has no electrons. Start the arrow at the lone pair or bond that grabs the proton.',
      too_early: 'Not yet: something else has to happen first in this step.',
      already: 'You have drawn that arrow already.'
    },
    // subjects other than organic
    subjectsH: 'Your subjects', subjectsText: 'Everything you switch on shares one daily practice. Choose “Reviews only” for what you have finished.', orgName: 'Organic chemistry', mechs: 'Mechanisms',
    mode: { new: 'Not started', learn: 'Learning', keep: 'Reviews only', off: 'Paused' }, tier: { e: 'Elementary', b: 'Basic', r: 'Recommended', x: 'Extra' },
    practise: 'Practise this', practiseSub: 'Only this. What you learn also joins your daily practice.', buildsOn: 'New to this? It builds on', draftNote: 'New: these lessons are still being checked. If something looks wrong, please use “Found a mistake?”.',
    onlyThis: 'Only {name}', allOf: 'All of {name}', moreSubjects: 'More subjects', linkTo: 'Link to this page', noPage: 'That address does not exist, so here is the start page.', ofFour: '{n} of 4', tryIt: 'Try it',
    listenBtn: 'Listen', listenSub: 'Questions, stories and step-by-step drills, hands-free',
    rmapBtn: 'Reaction map', rmapSub: 'What makes each group, and what it can become',
    rmap: {
      page: 'Arrow Lab · reaction map', title: 'Reaction map', intro: 'Pick a group. On one side is what makes it, on the other what it becomes. Tap a line to draw that mechanism.',
      made: 'Made from', becomes: 'What it becomes', none: 'Nothing here yet.', soon: 'no lesson yet',
    },
    listen: {
      page: 'Arrow Lab · listen', title: 'Listen', intro: 'For a walk, the bus or the lab bench. You don’t need to look at the screen.', recall: 'Ask and recall', recallD: 'A question, a pause for your answer, then the answer. What is hard for you comes first.', missed: 'What you missed', missedD: '{n} questions from your practice that did not stick yet. Each one comes back twice.',
      course: 'Courses', courseD: 'Short parts that build on each other, from basic to harder. Each one starts from a result that surprised chemists.', part: 'Part:', nextPart: 'The next part for me',
      story: 'Mechanism stories', storyD: 'One reaction told step by step, with short questions on the way.', build: 'Build the mechanism', buildD: 'Say the next step before the voice does. Every round starts again from the beginning and adds one step.', talk: 'Two chemists', talkD: 'A short conversation about one question. Nothing to answer, only to listen to.', people: 'Chemists', peopleD: 'A short life behind one of the names, with a fun fact and a question. Where the facts come from is shown on the card.', src: 'Source:', all: 'Everything', allD: 'One long session: questions, a story, build the mechanism, a conversation and a chemist, one after another.', which: 'Story:', auto: 'Choose for me', topic: 'Topic:', allTopics: 'All topics',
      length: 'Length', min: '{n} min', pause: 'Time to think', signal: 'Signal after a question', sig: { on: 'On', off: 'Off' }, short: 'Short', normal: 'Normal', long: 'Long', music: 'Background music', m: { off: 'Off', quiet: 'Quiet', rhythm: 'Rhythmic' }, style: 'Which one:', turns: 'Take turns', s: { lofi: 'Lo-fi', musicbox: 'Music box', bossa: 'Bossa', pop: 'Pop', funk: 'Funk' }, saveVoice: 'Save as MP3, voice only ({mb} MB)', go: 'Start', getAll: 'Download all audio ({mb} MB)', gotAll: 'Ready to use without internet', failed: 'The audio could not be loaded. Check your connection.', again: 'Try again', ph: { ask: 'Question', think: 'Your turn: say it', answer: 'Answer', tell: 'Listen' },
      hard: 'Hard for me', easy: 'I know this', back: 'Back', next: 'Next', speed: 'Speed', playB: 'Play', pauseB: 'Pause', lock: 'It is one track, so it should keep playing when the screen is off.', save: 'Save as MP3 ({mb} MB)', finish: 'Finish',
      done: 'Well done', look: 'When you have time to look, see it on the page:', draw: 'Draw it: {name}', another: 'Listen to more'
    },
    whatifQ: 'What if? One condition is changed',
    backQ: 'Work backwards', backPrompt: 'Which starting material gives this product under these conditions?', backThatIs: 'That one gives something else: {x}.',
    arrowWords: 'What each arrow does', mapShow: 'See the whole mechanism',
    say: {                                  // one sentence per arrow (chem/words.js)
      giveOne: '{a} gives one electron to {x}.',
      lpNew: 'A lone pair on {a} makes a new bond to {x}.',
      lpMore: 'A lone pair on {a} makes the bond to {x} one step stronger.',
      lpNewOne: 'The single electron on {a} makes half of a new bond to {x}.',
      lpMoreOne: 'The single electron on {a} goes into the bond to {x}.',
      siLeaves: 'The {a}–{b} bond breaks. {x} leaves with the pair.',
      siLp: 'The {a}–{b} bond breaks. {x} keeps the pair.',
      piLp: 'The π pair of the {a}–{b} bond moves onto {x}.',
      siLpOne: 'The {a}–{b} bond breaks. {x} keeps one electron.',
      piLpOne: 'One π electron of the {a}–{b} bond moves onto {x}.',
      siMore: 'The {a}–{b} bond breaks. Its pair moves to the next bond, {x}–{y}, and makes it one step stronger.',
      piMore: 'The π pair of the {a}–{b} bond moves to the next bond, {x}–{y}, and makes it one step stronger.',
      siMoreOne: 'The {a}–{b} bond breaks. One electron goes into the next bond, {x}–{y}.',
      piMoreOne: 'One π electron of the {a}–{b} bond goes into the next bond, {x}–{y}.',
      siNew: 'The {a}–{b} bond breaks. Its pair makes a new {v}–{x} bond.',
      piNew: 'The π pair of the {a}–{b} bond makes a new {v}–{x} bond.',
      siNewOne: 'The {a}–{b} bond breaks. One electron makes half of a new {v}–{x} bond.',
      piNewOne: 'One π electron of the {a}–{b} bond makes half of a new {v}–{x} bond.',
    },
    arrowOrder: 'The numbers show which way the electrons flow. All arrows of one step happen together.',
    fillHelp: 'Tap an orbital: once for one electron, twice for a pair, again to empty it.', fillCount: '{k} of {n} electrons', fillEmpty: 'empty', fillOne: 'one electron', fillPair: 'a pair', gridHelp: 'Tap a box to change its answer. Fill in all of them.', stepsHelp: 'Tap them in the right order. Tap again to take one back.',
    tapCurve: 'Tap the curve. You can drag, or use the arrow keys.', tapLine: 'Tap to place the line. You can drag, or use the arrow keys.', tapPos: 'Position on the curve', tuneAgain: 'Not there yet. Try the other direction, or go further.', tuneNot: 'Not there yet.',
    lab: 'Virtual potentiostat', labOpen: 'Open the virtual potentiostat', labSub: 'Change the experiment and watch the curve. Nothing here is graded.', labRate: 'Scan rate', labK0: 'Electron transfer rate k⁰', labKc: 'Product reacts away, k', labPulse: 'Pulse height', labPulseSub: 'A taller pulse gives more signal but wider peaks.',
    labPeak: 'Peak current {i} µA,', labSep: 'peaks {d} mV apart', labNoReturn: 'no return peak', labTwo: 'Two compounds, 150 mV apart: two peaks', labMerged: 'Two compounds, 150 mV apart: the peaks have merged',
    // settings
    sMinutes: 'Session length', sStart: 'Levels', sFirst: 'Level by level, from the start', sAdv: 'Everything open',
    sTheme: 'Theme', sAuto: 'Automatic', sLight: 'Light', sDark: 'Dark',
    sExport: 'Download progress', sImport: 'Load progress', sReset: 'Reset progress', sResetQ: 'Delete all progress in this browser?',
    sAbout: 'How this works',
    about: 'Practice mixes mechanisms, reagents and predictions. What you find hard comes back sooner, and what you know comes back later. Progress stays in this browser.'
  }
};
function pickLang() {                    // the setting, else the browser's language, else English
  let want = 'auto';
  try { want = JSON.parse(localStorage.getItem('arrowlab:settings') || '{}').lang || 'auto'; } catch { /* private mode */ }
  if (want !== 'auto') return LANGS[want] ? want : 'en';
  for (const l of navigator.languages || [navigator.language || 'en']) { const c = String(l).slice(0, 2).toLowerCase(); if (LANGS[c]) return c; }
  return 'en';
}
export const lang = pickLang();
if (lang !== 'en') {
  try { STRINGS[lang] = (await import(`./i18n/${lang}.js`)).default; } catch { /* offline and not cached: English */ }
}
const look = (L, key) => key.split('.').reduce((o, k) => (o ? o[k] : undefined), STRINGS[L]);
/** t('key', {vars}, fallback): text in the chosen language, else English, else fallback, else the key */
export function t(key, vars = {}, fallback) {
  const v = look(lang, key) ?? look('en', key) ?? fallback ?? key;
  return String(v).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
/** fill elements marked data-t="key" (text), data-t-aria="key" (aria-label), data-t-title="key" (page title) */
export function applyStrings(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  root.querySelectorAll('[data-t-aria]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.tAria)); });
  root.querySelectorAll('[data-t-ph]').forEach(e => { e.placeholder = t(e.dataset.tPh); e.setAttribute('aria-label', t(e.dataset.tPh)); });
  const tt = document.querySelector('[data-t-title]'); if (tt) document.title = t(tt.dataset.tTitle);
}
