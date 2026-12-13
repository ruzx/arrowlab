# Arrow Lab: practise organic mechanisms by pushing the arrows yourself

For university students (1st–3rd year up to PhD) and their teachers. Static site, no build step for the website:
GitHub Pages, installs as an app (PWA), works offline, progress stays in the browser (localStorage).
Companion to the animated mechanisms at <https://ruzx.github.io/mechanisms/>.

**Start with the big ▶ button.** Each session (10–20 min, set in ⚙) is put together automatically from what is due,
what you got wrong, and one or two new mechanisms.

## What is inside

| Practice | What happens |
|---|---|
| **Draw the arrows** | The structure has tappable lone pairs, bonds and atoms. Tap where the electrons start, then where they go. Every arrow is checked as an electron move, so any correct order and any equivalent tap is accepted. Wrong arrows get a teacher-style explanation. |
| **Worked example → fading** | A new mechanism is first shown step by step with a "why?" question. Then the last step is left to you, then the last two, then all of them. |
| **Where is the charge?** | After some steps the charges are hidden and you tap the atom that became ⊕ or ⊖. |
| **Predict the product** | Structures to choose from, with wrong answers built from known mistakes (retention instead of inversion, anti-Markovnikov, SN2 at a tertiary carbon…). |
| **Order the steps** | The structures of a mechanism you have drawn are shuffled; tap them in the right order. |
| **Spot the mistake** | A worked example with one typical wrong arrow swapped in (taken from the mechanism's own list of mistakes). Find the faulty step; the feedback is the teacher's comment on that mistake. |
| **Reagents** | Reagent → what it does and what it does → reagent, generated from one line per reagent, plus chemoselectivity questions. |
| **Name reactions** | Name → what it does and back. Name reactions that are also in Arrow Lab link to their mechanism. |
| **pKa** | "Roughly what is the pKa of …?" and "Does this base deprotonate that acid?", generated from one list of acids (only pairs at least 3 pKa units apart are asked, so either convention for water gives the same answer). |
| **Your map** | Mechanisms grouped by electron-flow pattern, with 4 mastery dots each. No streaks, no timers, no "cards due". |

Content: all 27 mechanisms of the curriculum in `src/curriculum.json` (acid–base, SN1/SN2, E1/E2, additions to alkenes,
epoxide opening, carbonyl additions, acetals and imines, acyl substitution, enolate chemistry, Wittig, Diels–Alder and three
aromatic substitutions), 62 reagents in 12 groups, 10 chemoselectivity questions, 28 name reactions and 29 acids with pKa.
More are added one file or one line at a time (see “Adding mechanisms and reagents” below).

**Keyboard and screen readers:** in “Draw the arrows” every lone pair, bond and atom is a focusable button with a spoken
name (“lone pair on O 3”, “double bond C 1 to O 2”). Tab to the start, Enter, Tab to the end, Enter. Feedback is announced.

## The methods and the evidence

- **Retrieval practice and spacing:** every question is a retrieval attempt, and a hidden scheduler (FSRS-4.5, 90 % target recall) decides when each item comes back. Roediger & Karpicke, *Psychol. Sci.* 2006, 17, 249–255; Cepeda et al., *Psychol. Bull.* 2006, 132, 354–380; Dunlosky et al., *Psychol. Sci. Public Interest* 2013, 14, 4–58. FSRS: Ye, Su & Cao, *Proc. KDD* 2022.
- **Interleaving:** reviews are mixed so that two items of the same pattern rarely follow each other; brand-new mechanisms are taught in a block first. Rohrer & Taylor, *Instr. Sci.* 2007, 35, 481–498.
- **Worked examples with fading and self-explanation prompts:** Atkinson, Renkl & Merrill, *J. Educ. Psychol.* 2003, 95, 774–783; Renkl & Atkinson, *Educ. Psychol.* 2003, 38, 15–22; Chi et al., *Cognitive Science* 1989, 13, 145–182.
- **Patterns of electron flow, not chapters:** the map and the curriculum follow the "mechanisms before reactions" idea. Flynn & Ogilvie, *J. Chem. Educ.* 2015, 92, 803–810.
- **Meaningful use of curly arrows:** students often draw arrows mechanically, as decoration after they know the product. Here the arrow itself is the answer and is checked electron by electron. Bhattacharyya & Bodner, *J. Chem. Educ.* 2005, 82, 1402–1407; Ferguson & Bodner, *Chem. Educ. Res. Pract.* 2008, 9(2); Grove & Bretz, *Chem. Educ. Res. Pract.* 2012, 13, 201–208.
- **Targeted feedback on misconceptions:** arrows from H⁺ or a cation, backwards arrows, five-bonded carbon, wrong direction of bond breaking and wrong leaving group are detected automatically. Mechanism-specific mistakes are written into each mechanism file. Hattie & Timperley, *Rev. Educ. Res.* 2007, 77, 81–112.
- **Desirable difficulty, about 80–85 % success:** an Elo model (one rating per pattern and per item) picks new material and sets the number of answer options (2–4). Bjork, in *Metacognition*, MIT Press 1994, 185–205; Wilson et al., *Nat. Commun.* 2019, 10, 4646; Pelánek, *Comput. Educ.* 2016, 98, 169–179.
- **Confidence before feedback:** "Sure / Think so / Guessing" submits the answer. Errors made with high confidence are flagged and come back sooner (the hypercorrection effect: Butterfield & Metcalfe, *J. Exp. Psychol. Learn. Mem. Cogn.* 2001, 27, 1491–1494).
- **Low clutter, structure + short text:** one task per screen, large touch targets, no timers (Mayer, *Multimedia Learning*, 2nd ed., CUP 2009).

## Conventions (where textbooks differ)

Proton transfers are drawn with an explicit base (water, the solvent) rather than "−H⁺". The pKa of water is given as
≈ 14–15.7 because both conventions are in use. Enolates may be drawn as C⁻ or O⁻; Grignard reagents as a C–Mg bond;
Wittig reactions via the oxaphosphetane, without a betaine; hydroboration as one concerted four-centre step.
Each mechanism file has a `conventions` line for its own choices.

## Files

```
index.html, play.html        hub and practice page
js/strings.js                all interface text (translate here)
js/chem/arrows.js            curly-arrow logic (no DOM; unit-tested)
js/chem/scene.js             SVG drawing of structures and arrows
js/core/                     data loading, item generator, FSRS, Elo, session builder, storage
js/games/                    draw (fading), choice (one engine for all multiple-choice), order, spot (spot the mistake),
                             confirm (confidence row), index (kind → game)
src/                         authoring sources: mechanisms/*.json, reagents.json (+ name reactions), pka.json, curriculum.json
data/                        built by tools/mech.py (do not edit by hand)
tools/mech.py                builds data/ and checks every arrow (needs RDKit)
tools/gallery.html           every structure with its arrows, for checking new mechanisms by eye
tests/                       node --test tests/*.test.mjs   ·   python tests/e2e.py (Playwright; CHROME=path to use an installed Chrome)
```

After a change: `python tools/mech.py`, then `node --test tests/*.test.mjs`. Bump `VERSION` in `sw.js` before publishing.

## Adding mechanisms and reagents

Everything the games show is generated from three files in `src/`. You never write questions or game code by hand.

### A new reagent: one line in `src/reagents.json`

```json
{"id": "nabh4", "name": "NaBH₄", "cat": "reduce", "level": 1,
 "does": "Reduces aldehydes and ketones to alcohols",
 "note": "A mild hydride: esters, amides, acids and C=C are left alone."}
```

This automatically gives two practice items: name → what it does, and what it does → name. Wrong options come from the
same category first, which makes the question harder. `level` 1–3 sets when it is introduced and how hard it starts.
Free questions (chemoselectivity, "which reagent would you use") go under `"questions"`. They appear once the student has
met the reagents of that category.

### A name reaction: one line under `"names"` in `src/reagents.json`

```json
{"id": "wittig", "name": "Wittig reaction", "does": "Phosphonium ylide + aldehyde or ketone → alkene + Ph₃P=O", "level": 1, "mech": "wittig"}
```

`mech` (optional) links to the Arrow Lab mechanism with that id.

### An acid: one line in `src/pka.json`

```json
{"id": "phoh", "acid": "phenol", "base": "phenoxide (PhO⁻)", "pka": 10, "level": 1, "isBase": true}
```

`isBase: true` means the conjugate base is a common reagent, so it is used as the base in “does this base deprotonate
that acid?” questions.

### A new mechanism: one file in `src/mechanisms/`

Start from a copy (`python tools/mech.py new aldol` copies sn2.json), add the id to `"order"` in `src/curriculum.json`,
then run `python tools/mech.py check aldol` until it says ok.

- **states:** one SMILES per structure, **every atom with a map number** (`[CH3:4]`). Write rings in Kekulé form
  (`C1=CC=CC=C1`). Hydrogens that move must be written as atoms (`[H:6]`); all other H stay implicit.
  Use `[*:90]` + `"groups": {"90": "Ph"}` for abbreviations.
- **steps:** one fewer than states. `arrows` use the map numbers:
  - `["lp:1", "atom:2"]`: lone pair on 1 makes a bond to 2
  - `["bond:2-3", "atom:3"]`: bond 2–3 breaks, pair goes to 3
  - `["bond:4-7", "bond:2-4"]`: π/σ pair shifts into the neighbouring bond
  - `["bond:5-6>6", "atom:1"]`: bond 5–6 makes a new bond from atom 6 to 1 (the tool usually works out the end itself)
  - `also`: other correct arrow sets; `wrong`: typical wrong arrows with the feedback a teacher would give;
    `why`: one self-explanation question; `hint`, `explain`, `pattern` (an id from curriculum.json).
- **product:** the question with SMILES options, exactly one `"ok": true`, each wrong one with `"say"`.
- **Layout:** `"pin": {"2": [0, 0], "3": [1, 0]}` puts those atoms there (bond length 1). Each molecule then stays where
  it was in the following structures. `"layout": "next"` draws the reactants where they sit in the product (good for
  Diels–Alder). `"move"` and `"rotate"` shift one molecule. A molecule that arrives in a later structure is placed next to
  the atom it bonds to in the following structure. Molecules that would overlap are pushed apart automatically (a molecule
  with two or more pinned atoms stays put), so pins are only needed to choose a nice orientation.
- **Mistakes as a game:** every one-arrow `wrong` entry also becomes a "spot the mistake" question, so write the `say` as a
  teacher's comment that makes sense on its own.
- **3D (optional):** `"path3d": "sn2"` shows a "See it in 3D" panel after the mechanism, using
  `src/paths/sn2.json`. These are the GFN2-xTB reaction paths from the mechanism-video kit (copy the `paths[0]` object of
  a reaction page; the kit already rejects paths in which a bond forms or breaks that should not). The viewer library
  (`js/vendor/3Dmol-min.js`) loads only when the panel is opened.

**What the checker does:** for every step it moves the electron pairs as your arrows say, recomputes all formal charges
and compares the result with the next structure. It also flags C, N and O with more than eight electrons. A
missing, backwards or misplaced arrow therefore shows up as a clear message. Then:

```
python tools/mech.py                    # build data/
node --test tests/*.test.mjs            # every step drawable by tapping, in any arrow order
python -m http.server 8790              # then open http://localhost:8790/tools/gallery.html?m=aldol
```
