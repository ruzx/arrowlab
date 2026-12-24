// Which subfields are shown. Change one word here and nothing else:
//   'draft'  shown, with a note that the lessons are still being checked
//   'on'     shown without the note
//   'off'    hidden everywhere: no page, no link, no questions in the daily practice (progress is kept)
export const STATUS = {
  ste: 'draft',      // Shape and reactivity        shape.js
  cal: 'draft',      // Calibration and errors      calibration.js
  chr: 'draft',      // Chromatography              chromatography.js
  spe: 'draft',      // UV–vis and fluorescence     spectroscopy.js
  tit: 'draft',      // Titrations                  titrations.js
  ms: 'draft',       // Mass spectrometry           massspec.js
  ec: 'draft',       // Electrochemistry            echem.js
  kin: 'draft',      // Reaction rates              kinetics.js
  thm: 'draft',      // Energy and equilibrium      thermo.js
  qua: 'draft',      // Light and quantum ideas     quantum.js
  pmk: 'draft',      // Making polymers             polymerization.js
  pmp: 'draft',      // Polymer size, properties    polymers.js
  cpx: 'draft',      // Metal complexes             complexes.js
  omc: 'draft',      // Organometallics, catalysis  organomet.js
};
