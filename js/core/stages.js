// Stages ("levels"): six first-year levels (m1, m1b ... m1f), then Toolkit, Selectivity ... (src/curriculum.json "stages").
// A stage opens when the stage it follows is learned: every mechanism in it has at least 2 of its 4 dots and
// at least 80 % of its facts (reagents, name reactions, pKa) have been met. An opened stage stays open, and
// "Everything open" in Settings opens all of them. Only NEW items wait for their stage; reviews always continue.
export const FACT_SHARE = 0.8;

/** the stage of an item: set in the data, else by level (level 3 reagents and name reactions belong to Toolkit) */
export function stageOf(src, kind) {
  if (src.stage) return src.stage;
  return kind !== 'mech' && (src.level || 1) >= 3 ? 'm2' : 'm1';
}

/** how far a stage is learned: {draws, drawsDone, facts, factsSeen, done} */
export function progress(items, stage, level, seen) {
  const its = items.filter(i => i.stage === stage);
  const draws = its.filter(i => i.kind === 'draw'), facts = its.filter(i => ['reagentFn', 'nameFn', 'pkaValue'].includes(i.kind));
  const drawsDone = draws.filter(i => level(i.id) >= 2).length, factsSeen = facts.filter(i => seen(i.id)).length;
  const done = its.length > 0 && drawsDone === draws.length && factsSeen >= Math.ceil(FACT_SHARE * facts.length);
  return { draws: draws.length, drawsDone, facts: facts.length, factsSeen, done };
}

/** which stages are open now. `opened` is the remembered set (never shrinks); returns {open, fresh} with the newly opened ones */
export function openStages(stages, items, level, seen, everything, opened = []) {
  const open = new Set(opened), fresh = [];
  let grew = true;
  while (grew) {
    grew = false;
    for (const s of stages) {
      if (open.has(s.id)) continue;
      if (everything || !s.after || (open.has(s.after) && progress(items, s.after, level, seen).done)) {
        open.add(s.id); grew = true;
        if (s.after && !everything) fresh.push(s.id);
      }
    }
  }
  return { open, fresh };
}

/** Levels saved before the first level was split (v24), as one 'm1': whoever had started keeps all six parts open. */
export function splitFirst(saved, started) {
  return started && saved.includes('m1') ? [...new Set([...saved, 'm1b', 'm1c', 'm1d', 'm1e', 'm1f'])] : saved;
}
