// All interface text in one place, so the site can be translated (copy this object, e.g. sv, and switch in t()).
// Chemistry content (mechanisms, reagents) lives in data/ and src/.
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
    sessionStats: '{total} questions worked through. Nice.',
    nothing: 'Nothing to practise yet.',
    // drawing
    drawTask: 'Draw the arrow(s) for this step', drawTap1: 'Tap where the electrons start: a lone pair or a bond.',
    drawTap2: 'Now tap where they go: an atom or a bond.',
    stepOf: 'Step {k} of {n}', worked: 'Worked example', yourTurn: 'Your turn',
    watch: 'Watch the arrows, then read why.',
    hint: 'Hint', hint2: 'Show the start', hint3: 'Show the arrow', given: 'Shown', moreArrows: 'Right. {n} more arrow(s) in this step.',
    stepDone: 'Step complete.', mechDone: 'Mechanism complete', see3d: 'See it in 3D', watchVideo: 'Watch this mechanism animated', no3d: 'The 3D view could not load.', pathPos: 'Position along the reaction path', play: 'Play', pause: 'Pause', legend3d: 'Drag to rotate, pinch or scroll to zoom. Dashed bonds are half-made: blue forming, orange breaking. ‡ marks the top of the barrier. Computed with GFN2-xTB.',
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
    spotQ: 'Spot the mistake', spotHelp: 'One step of this worked example has a wrong arrow. Which step?', spotRight: 'Found it.', spotWrong: 'The mistake is in step {k}.',
    namesGroup: 'Name reactions', pkaGroup: 'pKa',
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
    // settings
    sMinutes: 'Session length', sStart: 'Starting point', sFirst: 'First-year: start with the basics', sAdv: 'Advanced: everything unlocked',
    sTheme: 'Theme', sAuto: 'Automatic', sLight: 'Light', sDark: 'Dark',
    sExport: 'Download progress', sImport: 'Load progress', sReset: 'Reset progress', sResetQ: 'Delete all progress in this browser?',
    sAbout: 'How this works',
    about: 'Practice mixes mechanisms, reagents and predictions. What you find hard comes back sooner, and what you know comes back later. Progress stays in this browser.'
  }
};
let lang = 'en';
export function t(key, vars = {}) {
  const v = key.split('.').reduce((o, k) => (o ? o[k] : undefined), STRINGS[lang]) ?? key;
  return String(v).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
