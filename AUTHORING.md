# Adding mechanisms and reagents

Everything the games show is generated from three files in `src/`. You never write questions or game code by hand.

## A new reagent: one line in `src/reagents.json`

```json
{"id": "nabh4", "name": "NaBH₄", "cat": "reduce", "level": 1,
 "does": "Reduces aldehydes and ketones to alcohols",
 "note": "A mild hydride: esters, amides, acids and C=C are left alone."}
```

This automatically gives two practice items: name → what it does, and what it does → name. Wrong options come from the
same category first, which makes the question harder. `level` 1–3 sets when it is introduced and how hard it starts.
Free questions (chemoselectivity, "which reagent would you use") go under `"questions"`. They appear once the student has
met the reagents of that category.

## A new mechanism: one file in `src/mechanisms/`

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
  Diels–Alder). `"move"` and `"rotate"` shift one molecule.

**What the checker does:** for every step it moves the electron pairs as your arrows say, recomputes all formal charges
and compares the result with the next structure. It also flags C, N and O with more than eight electrons. A
missing, backwards or misplaced arrow therefore shows up as a clear message. Then:

```
python tools/mech.py                    # build data/
node --test tests/*.test.mjs            # every step drawable by tapping, in any arrow order
python -m http.server 8790              # then open http://localhost:8790/tools/gallery.html?m=aldol
```
