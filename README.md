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
| **Reagents** | Reagent (with its structure) → what it does, what it does → reagent, and "which reagent is this structure?", generated from one line per reagent, plus chemoselectivity questions. |
| **Name reactions** | Name → what it does and back. Name reactions that are also in Arrow Lab link to their mechanism. |
| **pKa** | "Roughly what is the pKa of …?" and "Does this base deprotonate that acid?", generated from one list of acids (only pairs at least 3 pKa units apart are asked, so either convention for water gives the same answer). |
| **Your map** | Mechanisms grouped by electron-flow pattern, with 4 mastery dots each. No streaks, no timers, no "cards due". |

Content: 30 mechanisms (acid–base, SN1/SN2, Finkelstein, Williamson, E1/E2, additions to alkenes,
epoxide opening, carbonyl additions, acetals and imines, acyl substitution, enolate chemistry, Wittig, Diels–Alder, three
aromatic substitutions and the Appel reaction), 70 reagents in 12 groups (48 drawn as structures, e.g. Dess–Martin,
Martin sulfurane, Burgess reagent), 10 chemoselectivity questions, 28 name reactions and 29 acids with pKa.

**Languages:** English and Swedish (⚙ → Language; by default the device language). The interface is translated;
the chemistry texts are in English for now.
More are added regularly.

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

## License

Copyright © 2026 the author of Arrow Lab. All rights reserved: you are welcome to use the site, but the code, the
mechanism data and the texts may not be copied, changed or republished without permission. See LICENSE.
