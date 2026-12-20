// Checks the sums the page shows, first on made-up data and then on the real data for sanity.
//   node build/test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { benchStatus, costs, frontier, labs, lag, lifespans, ms, pace, records, slug, tied } from '../stats.js';

const m = (name, date, eci, o = {}) => ({ name, date, eci, lo: eci - 2, hi: eci + 2, lab: 'A', open: false, ...o });
const set = [m('D', '2026-06-01', 160), m('C', '2026-03-01', 158.5, { open: true, lab: 'B' }), m('B', '2025-06-01', 140), m('B2', '2025-07-01', 139), m('A', '2024-06-01', 130)];
const now = ms('2026-06-10');
assert.deepEqual(frontier(set, (x) => x.eci).map((x) => x.name), ['A', 'B', 'C', 'D']);
assert.deepEqual(pace(set, now), { past: 20, before: 10 });
assert.deepEqual(tied(set).map((x) => x.name), ['C']);
assert.equal(lag(set, (x) => x.name === 'B2').first.name, 'B');
assert.equal(Math.round(lag(set, (x) => x.name === 'B2').months), 1);
assert.deepEqual(labs(set).map((l) => [l.lab, l.best.name]), [['A', 'D'], ['B', 'C']]);
assert.equal(costs([m('x', '2025-01-01', 150, { price: [4, 8] }), m('y', '2025-02-01', 150, { price: [1, 2] })], [150])[0].cheapest.name, 'y');
const r = (score, date) => ({ name: `n${score}`, score, date });
const bench = (scores, o = {}) => ({ key: 'k', name: 'K', group: 'math', launch: '2025-01-01', ceiling: 1, results: scores, ...o });
assert.equal(benchStatus(bench([r(0.98, '2026-05-01')]), now), 'maxed');
assert.equal(benchStatus(bench([r(0.92, '2026-05-01')]), now), 'near');
assert.equal(benchStatus(bench([r(0.5, '2026-05-01')]), now), 'live');
assert.equal(benchStatus(bench([r(0.5, '2025-05-01')]), now), 'stale');
assert.equal(Math.round(lifespans([bench([r(0.95, '2026-01-01'), r(0.5, '2025-05-01')])])[0].years), 1);
assert.deepEqual(records([bench([r(0.95, '2026-01-01'), r(0.5, '2025-05-01')])]).map((x) => [x.score, x.from]), [[0.95, 0.5]]);

const d = JSON.parse(readFileSync(new URL('../data/progress.json', import.meta.url)));
assert.equal(new Set(d.models.map((x) => slug(x.name))).size, d.models.length, 'two models share an address');
const p = pace(d.models, Date.now());
assert.ok(p.past >= 0 && Number.isFinite(p.before));
for (const b of d.benchmarks) assert.ok(b.results.every((x, i, a) => !i || a[i - 1].score >= x.score), `${b.key} isn't sorted`);
console.log('All good.', { pace: p, tied: tied(d.models).length });
