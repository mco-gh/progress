// Rebuilds data/ from public sources. Node 20+, no dependencies; needs the `unzip` command.
//
//   node build/fetch.mjs
//
// Every source is fetched and checked on its own. If one can't be reached, or what it returns
// looks wrong, its last good copy stays in place and data/status.json says so, and the page
// shows it. Exits with 1 only if a source has been failing for more than 3 days, so GitHub
// sends an email about real breakage but not about a one-night blip.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BENCHMARKS, GROUPS } from './benchmarks.mjs';

const DATA = new URL('../data/', import.meta.url).pathname;
const readJson = (f, fallback) => existsSync(DATA + f) ? JSON.parse(readFileSync(DATA + f, 'utf8')) : fallback;
const old = readJson('progress.json', {});
const oldStatus = readJson('status.json', { sources: {} });
const now = new Date();
const today = now.toISOString().slice(0, 10);

// ───────── Helpers ─────────
async function get(url, as = 'text') {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(90_000), headers: { 'user-agent': 'ai-progress-tracker' } });
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
      return as === 'buffer' ? Buffer.from(await res.arrayBuffer()) : await res[as]();
    } catch (e) {
      if (attempt === 4) throw e;
      await new Promise((r) => setTimeout(r, 4000 * attempt));
    }
  }
}

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map((h) => h.replace(/^\uFEFF/, ''));
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const need = (ok, message) => { if (!ok) throw new Error(message); };
const num = (v) => (v === '' || v == null || !Number.isFinite(+v) ? null : +v);
const round = (v, d = 4) => +v.toFixed(d);
const isDate = (d) => /^\d{4}-\d\d-\d\d$/.test(d);
const COUNTRIES = { 'United States of America': 'US', 'United Kingdom': 'UK', 'United Arab Emirates': 'UAE' };
const country = (c) => { const first = c.split(',')[0]; return COUNTRIES[first] ?? first; };
const LABS = { Google: 'Google DeepMind', 'Microsoft Research': 'Microsoft', 'Z.ai (Zhipu AI)': 'Z.ai', 'Meta AI': 'Meta' };
// Joint releases are listed under the first organization named.
const lab = (o) => { const first = o.split(',')[0].trim(); return LABS[first] ?? first; };
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9.]/g, '');
const unescapeHtml = (s) => s.replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
// Astro pages embed their data with every value wrapped as [type, value]; type 1 is a list.
const astroValue = ([type, v]) => type === 1 ? v.map(astroValue)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([key, x]) => [key, astroValue(x)])) : v;
// A source that suddenly returns far fewer rows is broken, not shrinking.
const notShrunk = (what, count, before) => need(!before || count >= before * 0.8, `${what}: only ${count} rows, had ${before}`);

// ───────── Sources ─────────
// Each returns the sections of progress.json it owns.
const zipDir = mkdtempSync(join(tmpdir(), 'epoch-'));

const SOURCES = {
  epoch: {
    name: 'Epoch AI benchmarks and capabilities index',
    async load() {
      const zip = join(zipDir, 'data.zip');
      writeFileSync(zip, await get('https://epoch.ai/data/benchmark_data.zip', 'buffer'));
      execFileSync('unzip', ['-qo', zip, '-d', join(zipDir, 'x')]);
      const csv = (f) => parseCsv(readFileSync(join(zipDir, 'x', f), 'utf8'));

      const models = csv('epoch_capabilities_index/eci_scores.csv')
        .filter((r) => num(r.eci) != null && isDate(r.date))
        .map((r) => ({
          name: r['Display name'] || r.Model, lab: lab(r.Organization), country: country(r['Country (of organization)']), date: r.date,
          eci: round(+r.eci, 1),
          // The two models that fix the scale, Claude 3.5 Sonnet (130) and GPT-5 (150), have no range.
          lo: r.eci_ci_low ? round(+r.eci_ci_low, 1) : null, hi: r.eci_ci_high ? round(+r.eci_ci_high, 1) : null,
          open: { 'Open weights': true, 'Closed weights': false }[r['Accessibility group']] ?? null,
        }))
        .sort((a, b) => b.eci - a.eci);
      need(models.length > 150, `index: only ${models.length} models`);
      need(models.every((m) => m.eci > 0 && m.eci < 1000 && (m.lo == null || m.lo <= m.eci) && (m.hi == null || m.hi >= m.eci)), 'index: scores out of range');
      notShrunk('index', models.length, old.models?.length);

      const groupOf = new Map(csv('model_metadata.csv').filter((m) => m.model_version).map((m) => [m.model_version, m]));
      const meta = new Map(csv('benchmark_metadata.csv').map((m) => [m.benchmark, m]));
      const files = new Set(readdirSync(join(zipDir, 'x')));
      const problems = [];

      const benchmarks = BENCHMARKS.map((b) => {
        const before = old.benchmarks?.find((x) => x.key === b.key);
        try {
          need(files.has(b.file), `${b.name}: ${b.file} is missing`);
          const rows = csv(b.file);
          need(rows.length && b.col in rows[0], `${b.name}: no "${b.col}" column`);
          // Models are tested at several settings; keep each model's best.
          const best = new Map();
          for (const r of rows) {
            const raw = num(r[b.col]);
            if (raw == null || !isDate(r['Release date'])) continue;
            const m = groupOf.get(r['Model version']);
            const name = m?.model_group || r.Name || r['Model version'];
            const score = b.unit ? round(raw, 1) : round(raw * (b.scale ?? 1));
            if (!(best.get(name)?.score >= score)) {
              best.set(name, { name, lab: lab(r.Organization || m?.organization || ''), date: r['Release date'], score, open: m?.accessibility ? m.accessibility.startsWith('Open') : null });
            }
          }
          const results = [...best.values()].sort((x, y) => y.score - x.score || x.date.localeCompare(y.date));
          need(results.length >= 5, `${b.name}: only ${results.length} results`);
          if (!b.unit) need(results.every((r) => r.score >= -0.01 && r.score <= 1.001), `${b.name}: scores aren't between 0 and 1`);
          notShrunk(b.name, results.length, before?.results.length);
          const { file, col, scale, meta: metaName, ...rest } = b;
          const info = meta.get(metaName);
          need(info, `${b.name}: not in benchmark_metadata.csv`);
          return { ...rest, launch: info.release_date, ceiling: b.unit ? null : num(info.score_ceiling) ?? 1, results };
        } catch (e) {
          problems.push(e.message);
          return before;
        }
      }).filter(Boolean);
      need(benchmarks.length > BENCHMARKS.length / 2, `most benchmarks unreadable: ${problems[0]}`);

      const horizons = new Map();
      for (const r of csv('metr_time_horizons_external.csv')) {
        // Only version 1.1 of METR's task set, so every point was measured the same way.
        const v = num(r['Time horizon']);
        if (r['METR version'] !== 'METR-Horizon-v1.1' || v == null) continue;
        const name = groupOf.get(r['Model version'])?.model_group || r['Model version'];
        horizons.set(name, { name, lab: lab(r.Organization), date: r['Release date'], minutes: round(v, 1), lo: round(+r.CI_low, 1), hi: round(+r.CI_high, 1) });
      }
      need(horizons.size >= 10, 'METR results missing from the archive');
      return { data: { models, benchmarks, horizons: [...horizons.values()].sort((a, b) => a.date.localeCompare(b.date)) }, problems };
    },
  },

  reviews: {
    name: 'Epoch AI benchmark reviews',
    async load() {
      // No data file for these, so read the list embedded in the page.
      const page = await get('https://epoch.ai/benchmarks/reviews');
      const props = page.match(/props="([^"]*&quot;reviews&quot;:[^"]*)"/)?.[1];
      need(props, 'no list of reviews found; the page may have changed');
      const list = astroValue([0, JSON.parse(unescapeHtml(props))]).reviews;
      need(Array.isArray(list), 'the list of reviews is not a list; the page may have changed');
      const reviews = {};
      for (const { slug, title, verdict, date } of list) {
        const day = String(date).slice(0, 10);
        if (slug && title && isDate(day) && ['verified', 'flawed', 'not-enough-info'].includes(verdict)) reviews[slug] = { title, verdict, date: day };
      }
      const count = Object.keys(reviews).length;
      need(count >= 20, `only ${count} reviews found; the page may have changed`);
      notShrunk('reviews', count, Object.keys(old.reviews ?? {}).length);
      return { data: { reviews } };
    },
  },

  metr: {
    name: 'METR time horizons',
    async load() {
      const yaml = await get('https://metr.org/assets/benchmark_results_1_1.yaml');
      const block = yaml.match(/from_2023_on:\s*\n((?:\s{4,}.*\n)+)/)?.[1] ?? '';
      const value = (k) => num(block.match(new RegExp(`${k}:\\s*([\\d.]+)`))?.[1]);
      const doubling = { days: value('point_estimate'), lo: value('ci_low'), hi: value('ci_high') };
      need(doubling.days > 10 && doubling.days < 2000 && doubling.lo && doubling.hi, 'doubling time not found');
      return { data: { doubling } };
    },
  },

  compute: {
    name: 'Epoch AI models database',
    async load() {
      const rows = parseCsv(await get('https://epoch.ai/data/all_ai_models.csv'))
        .map((r) => ({ name: r.Model, lab: lab(r.Organization), date: r['Publication date'], flop: num(r['Training compute (FLOP)']), confidence: r.Confidence }))
        .filter((r) => r.flop && isDate(r.date) && r.date <= today);
      need(rows.length > 500, `only ${rows.length} models with training compute`);
      notShrunk('compute', rows.length, old.computeCount);
      // Every model trained with at least a tenth of the biggest run so far, from GPT-2's time on.
      rows.sort((a, b) => a.date.localeCompare(b.date));
      let max = 0;
      const compute = rows.filter((r) => { max = Math.max(max, r.flop); return r.date >= '2018' && r.flop >= max / 10; })
        .map((r) => ({ ...r, flop: +r.flop.toPrecision(3) }));
      return { data: { compute, computeCount: rows.length } };
    },
  },

  arena: {
    name: 'Arena leaderboards',
    async load() {
      const arena = {};
      for (const [key, config] of [['text', 'text_style_control'], ['webdev', 'webdev'], ['vision', 'vision_style_control']]) {
        const q = new URLSearchParams({ dataset: 'lmarena-ai/leaderboard-dataset', config, split: 'latest', where: `"category"='overall'`, orderby: '"rank"', length: '20' });
        const { rows } = await get(`https://datasets-server.huggingface.co/filter?${q}`, 'json');
        need(rows?.length >= 10, `${key}: only ${rows?.length} rows`);
        arena[key] = { date: rows[0].row.leaderboard_publish_date, top: rows.map(({ row: r }) => ({ name: r.model_name, lab: r.organization, rank: +r.rank, score: Math.round(r.rating), lo: Math.round(r.rating_lower), hi: Math.round(r.rating_upper), votes: +r.vote_count })) };
        need(arena[key].top.every((r) => r.score > 500 && r.score < 3000), `${key}: ratings out of range`);
      }
      return { data: { arena } };
    },
  },

  prices: {
    name: 'OpenRouter prices',
    async load() {
      const { data } = await get('https://openrouter.ai/api/v1/models', 'json');
      need(data?.length > 100, `only ${data?.length} models`);
      const prices = {};
      for (const m of data) {
        const input = +m.pricing.prompt * 1e6, output = +m.pricing.completion * 1e6;
        // Skip free trials, and variants such as ":free" or ":batch".
        if (!(input > 0 && output > 0) || m.id.includes(':')) continue;
        prices[norm(m.name.split(': ').pop())] = [+input.toPrecision(4), +output.toPrecision(4)];
      }
      need(Object.keys(prices).length > 80, 'too few priced models');
      return { data: { prices } };
    },
  },
};

// ───────── Run them all ─────────
const next = { ...old, groups: GROUPS };
const status = { checked: now.toISOString(), changed: oldStatus.changed, sources: {} };
await Promise.all(Object.entries(SOURCES).map(async ([id, s]) => {
  const was = oldStatus.sources[id] ?? {};
  try {
    const { data, problems = [] } = await s.load();
    Object.assign(next, data);
    status.sources[id] = { name: s.name, good: now.toISOString(), ...(problems.length && { problems }) };
    console.log(`✓ ${s.name}${problems.length ? `, with problems:\n  ${problems.join('\n  ')}` : ''}`);
  } catch (e) {
    status.sources[id] = { name: s.name, good: was.good ?? null, error: e.message };
    console.error(`✗ ${s.name}: ${e.message}`);
  }
}));
rmSync(zipDir, { recursive: true, force: true });
status.sources = Object.fromEntries(Object.keys(SOURCES).map((id) => [id, status.sources[id]]));
if (!next.models || !next.benchmarks) { console.error('No usable data; nothing written.'); process.exit(1); }

// Prices are matched by exact name only. A model without a match just shows no price.
for (const m of next.models) {
  const p = next.prices?.[norm(m.name)];
  if (p) m.price = p; else delete m.price;
}

// ───────── What changed since last time ─────────
// Logged with the date it was noticed here, which can be later than the model's release.
const log = readJson('log.json', []);
if (old.models) {
  const known = new Set(old.models.map((m) => m.name));
  const recent = new Date(now - 120 * 864e5).toISOString().slice(0, 10);   // ignore old models being backfilled
  for (const m of next.models) if (!known.has(m.name) && m.date >= recent) log.unshift({ date: today, kind: 'model', name: m.name, lab: m.lab, score: m.eci });
  for (const b of next.benchmarks) {
    const before = old.benchmarks.find((x) => x.key === b.key)?.results[0], top = b.results[0];
    if (before && top.score > before.score) log.unshift({ date: today, kind: 'record', bench: b.key, name: top.name, lab: top.lab, score: top.score, from: before.score });
  }
}

const text = JSON.stringify(next);
if (text !== JSON.stringify(old)) status.changed = now.toISOString();
writeFileSync(DATA + 'progress.json', text);
writeFileSync(DATA + 'log.json', JSON.stringify(log.slice(0, 300)));
writeFileSync(DATA + 'status.json', JSON.stringify(status, null, 1));
console.log(`${next.models.length} models, ${next.benchmarks.length} benchmarks, ${next.models.filter((m) => m.price).length} with prices, ${Math.round(text.length / 1024)} KB`);

const stuck = Object.values(status.sources).filter((s) => s.error && now - new Date(s.good ?? 0) > 3 * 864e5);
if (stuck.length) { console.error(`Failing for over 3 days: ${stuck.map((s) => s.name).join(', ')}`); process.exitCode = 1; }
