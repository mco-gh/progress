// Everything the page works out from the data. No DOM here, so build/test.mjs can check it in Node.
export const DAY = 864e5;
export const ms = (date) => Date.parse(`${date}T00:00:00Z`);
export const slug = (name) => name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');
const byDate = (a, b) => a.date.localeCompare(b.date);

// The models that set a new high when they came out: the steps of the "best so far" line.
export function frontier(list, value) {
  const steps = [];
  for (const m of [...list].sort((a, b) => byDate(a, b) || value(b) - value(a))) {
    if (!steps.length || value(m) > value(steps.at(-1))) steps.push(m);
  }
  return steps;
}
const bestAt = (steps, time) => steps.findLast((m) => ms(m.date) <= time);

// Points gained by the best model over the past year, and over the year before that.
export function pace(models, now) {
  const steps = frontier(models, (m) => m.eci);
  const at = (years) => bestAt(steps, now - years * 365.25 * DAY)?.eci;
  return { past: steps.at(-1).eci - at(1), before: at(1) - at(2) };
}

// How far behind a group is: the time between anyone first reaching its best score, and the group doing so.
export function lag(models, isIn) {
  const steps = frontier(models, (m) => m.eci);
  const best = models.filter(isIn).sort((a, b) => b.eci - a.eci || byDate(a, b))[0];
  if (!best) return null;
  const first = steps.find((m) => m.eci >= best.eci);
  return { best, first, months: Math.max(0, (ms(best.date) - ms(first.date)) / DAY / 30.44) };
}

// Models whose range reaches the leader's range. The data can't say which of them is really best.
export function tied(models) {
  const top = models[0];
  return models.slice(1).filter((m) => m.hi != null && top.lo != null && m.hi >= top.lo);
}

// Each company's best model, best first (the models come sorted that way).
export function labs(models) {
  const out = new Map();
  for (const m of models) if (m.lab && !out.has(m.lab)) out.set(m.lab, m);
  return [...out.values()].map((best) => ({ lab: best.lab, country: best.country, best, months: lag(models, (m) => m.lab === best.lab).months }));
}

// Whether a benchmark can still tell the best models apart. The rule is explained on the page.
export const STATUS = {
  live: 'Still useful',
  near: 'Nearly maxed out',
  maxed: 'Maxed out',
  stale: 'Not updated lately',
};
export function benchStatus(b, now) {
  const share = b.ceiling ? b.results[0].score / b.ceiling : 0;
  if (share >= 0.97) return 'maxed';
  if (share >= 0.9) return 'near';
  const newest = Math.max(...b.results.map((r) => ms(r.date)));
  return now - newest > 183 * DAY ? 'stale' : 'live';
}

// Time from a benchmark's launch to the release of the first model that got 90% of the way to its ceiling.
export function lifespans(benchmarks) {
  return benchmarks.filter((b) => b.ceiling).map((b) => {
    const first = frontier(b.results, (r) => r.score).find((r) => r.score >= 0.9 * b.ceiling);
    return first && { b, first, years: Math.max(0, (ms(first.date) - ms(b.launch)) / DAY / 365.25) };
  }).filter(Boolean).sort((x, y) => x.b.launch.localeCompare(y.b.launch));
}

// New highs, newest first, dated by when the model came out.
export function records(benchmarks) {
  const out = [];
  for (const b of benchmarks) {
    if (b.group === 'old') continue;
    const steps = frontier(b.results, (r) => r.score);
    steps.forEach((r, i) => { if (i) out.push({ b, ...r, from: steps[i - 1].score, beat: steps[i - 1].name }); });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.b.name.localeCompare(b.b.name));
}

// One price per model: three parts input to one part output, a common mix.
export const blended = ([input, output]) => (3 * input + output) / 4;
export function costs(models, levels) {
  const steps = frontier(models, (m) => m.eci);
  return levels.map((level) => {
    const first = steps.find((m) => m.eci >= level);
    const cheapest = models.filter((m) => m.eci >= level && m.price).sort((a, b) => blended(a.price) - blended(b.price))[0];
    return first && { level, first, cheapest };
  }).filter(Boolean);
}
