# Arrow Lab: instructions for a new chat

```mermaid
mindmap
  root((Arrow Lab))
    Done
      working site, offline PWA
      5 mechanisms, 28 reagents
      arrow checker + tests
      hidden FSRS + Elo sessions
      README, AUTHORING
    Next
      22 more mechanisms
      more reagents, name reactions, pKa
      order-the-steps, spot-the-mistake
    Publish
      GitHub repo arrowlab + Pages
      app card on ruzx.github.io
```

Paste this into a new chat, together with the original prompt (the "probable prompt" text), and ask Claude to continue.

## Where things are

- Folder: `Documents\GitHub\arrowlab\` (meant as its own GitHub repo, like `uen` and `englearn`; published at ruzx.github.io/arrowlab/ once the repo exists and Pages is switched on).
- Copy the architecture of `englearn`: `index.html` hub + `play.html`, `js/` ES modules (`core/storage.js`, `core/review.js`, `pwa.js`), `sw.js` (network-first for code, cache-first for media, file list in `data/files.json`), `tools/` in Python, README with the evidence.
- The mechanisms site (`/mechanisms/`, "Arrow by Arrow") is separate and finished; link the two later.

## Already done (working first version, 10 Dec 2026)

- Website runs end to end (hub, practice session, single mechanism `?m=sn2`, reagent group `?r=reduce`), offline PWA, settings, export/import.
- 5 mechanisms: acid_base, sn2, sn1, e2, hbr_add. 28 reagents + 6 chemoselectivity questions.
- `tools/mech.py` builds `data/` and checks the arrows electron by electron; `tools/gallery.html` shows every structure.
- Tests: `node --test tests/*.test.mjs` (12 pass, run over every mechanism) and `python tests/e2e.py` (full sessions, no JS errors).
- README (evidence, references checked) and the README section “Adding mechanisms and reagents” (how to add content).

## Decisions already made (keep them)

- Arrow check compares *effects*, not taps: lone pair → atom = new bond; bond → its own atom = heterolysis; bond → other atom = new bond from the nearer end; both ends tried when ambiguous. Tapping an atom that has lone pairs counts as its lone pair; tapping H or a cation as a start triggers the "arrows start at electrons" feedback.
- Generic misconception detectors (in addition to the authored `wrong` arrows): start without electrons, backwards arrow, >8 electrons, right source with wrong target (electron-rich target / wrong direction / wrong leaving group), right target with wrong source.
- After some steps, "tap the atom that is now positive/negative" (charges hidden until answered).
- Fading per mechanism: 0 worked example (with a self-explanation question) → 1 last step missing → 2 two missing → 3 alone. Up after ≤1 error and no full hint, down after many errors.
- Hidden FSRS-4.5 (same parameters as the mechanisms site), never show due counts. Answer → "Sure / Think so / Guess" buttons submit (confidence before feedback); a wrong answer marked "Sure" is scheduled sooner and repeated in the same session.
- Elo per pattern + item rating, aiming for 80–85 % success. Number of options (2–4) and fading level are the difficulty knobs.
- Session ≈ 15 min: due first, then weak, then 1–2 new mechanisms introduced in a block, then mixed reviews (no two of the same pattern in a row). Settings: session length, first-year vs. advanced start, dark mode, export/import/reset.
- Progress map by pattern with mastery dots; no streaks, no timers. All UI text in `js/strings.js`.
- Conventions to state in the README and per mechanism: proton transfers drawn directly or through solvent; H⁺ vs H₃O⁺; Wittig via oxaphosphetane (no betaine); enolate as C⁻ or O⁻; Grignard as a C–Mg bond; the acylium ion; pKa of water 14 vs 15.7; hydroboration as a concerted 4-centre step.

## Rules from the user (keep)

- Only README files go to GitHub. Every other Markdown file is gitignored (`*.md`, `!README.md`, `!**/README.md`); this note stays local.
- Repetition mechanics stay hidden: no due counts, no level names like "just missed"; shown progress only goes up. No penalty for mistakes; it should feel like a game.
- Every page has the "Found a mistake?" button (`js/report.js`: e-mail draft, copy text or GitHub issue; no server).
- Colour is never the only signal: right = blue + ✓, try again = orange + ↻ (colour-blind safe).

## Direction (user's wish for later versions)

Beautiful game graphics, accessible to most people (colour-blind, keyboard and other input tools, screen readers), voice acting (the
mechanisms kit already has a TTS pipeline), tasks wrapped in real gameplay with no penalty for mistakes, good performance on phones.

## Remaining work (in order)

1. Add the other 22 mechanisms from `src/curriculum.json` (one JSON file each, see the README section “Adding mechanisms and reagents”). Check each one in tools/gallery.html.
2. More reagents (aim ~60) and a name-reaction list (new item kind: add to js/core/items.js + js/games/index.js).
3. Two more games: order the steps (states shuffled) and spot the mistake (a `wrong` arrow swapped into a worked example).
4. pKa questions (data file + generated "can this base deprotonate that acid?" items).
5. Publish: create the GitHub repo `arrowlab`, push, switch on Pages. Then add an app card on ruzx.github.io (`content/profile.json` apps + `content/i18n/sv.json`) and run `node build.mjs` there.
