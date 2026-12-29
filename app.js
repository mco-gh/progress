import { DAY, STATUS, benchStatus, blended, costs, frontier, labs, lag, lifespans, ms, pace, records, slug, tied } from './stats.js';
import { draw, spark } from './chart.js';

const $ = (s) => document.querySelector(s);
const now = Date.now();

// Text from the data is always added as text, never as HTML.
function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k in n && typeof v !== 'string') n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.flat().filter((k) => k != null && k !== false));
  return n;
}
const link = (href, text, cls) => h('a', { href, class: cls }, text);
const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);

// ───────── Formatting ─────────
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthFmt = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
const day = (d) => dateFmt.format(ms(d));
const month = (d) => monthFmt.format(ms(d));
const months = (n) => (n < 0.75 ? 'under a month' : `${Math.round(n)} month${Math.round(n) === 1 ? '' : 's'}`);
const trim = (n, d = 1) => n.toFixed(d).replace(/\.0+$/, '');
const pts = (n) => n.toFixed(1);
const usd = (n) => (n >= 10 ? `$${trim(n, 0)}` : `$${n.toFixed(n < 0.1 ? 3 : 2)}`);
const score = (b, v) => {
  if (b.unit === 'usd') return `$${Math.round(v).toLocaleString('en-US')}`;
  return b.unit === 'pts' ? trim(v) : `${trim(v * 100)}%`;
};
const sup = (n) => [...String(n)].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');
const flop = (v) => {
  const e = Math.floor(Math.log10(v));
  return `${trim(v / 10 ** e)} × 10${sup(e)}`;
};
const duration = (min) => {
  if (min < 1) return `${Math.round(min * 60)} seconds`;
  return min < 90 ? `${Math.round(min)} minutes` : `${trim(min / 60)} hours`;
};
const seriesOf = (m) => (m.open ? 'open' : 'closed');
const access = (m) => (m.open == null ? 'Not stated' : m.open ? 'Open weights' : 'Closed');

// ───────── Load ─────────
let data, status, log;
try {
  [data, status, log] = await Promise.all(['progress', 'status', 'log'].map(async (f) => {
    const res = await fetch(`./data/${f}.json`);
    if (!res.ok) throw new Error(`${f}: ${res.status}`);
    return res.json();
  }));
} catch (e) {
  $('#load-error').hidden = false;
  throw e;
}
const { models, benchmarks, groups, reviews = {} } = data;
const bySlug = new Map(models.map((m) => [slug(m.name), m]));
const byKey = new Map(benchmarks.map((b) => [b.key, b]));
const modelHref = (name) => (bySlug.has(slug(name)) ? `#/m/${slug(name)}` : null);
const modelName = (name, cls) => (modelHref(name) ? link(modelHref(name), name, cls) : h('span', { class: cls }, name));

// ───────── Shared pieces ─────────
const VERDICTS = { verified: 'Verified', flawed: 'Flawed', 'not-enough-info': 'Not enough info' };
const ICONS = {
  live: 'M5 12.5l4.5 4.5L19 7.5',
  near: 'M12 6v7M12 17v.5',
  maxed: 'M5 5h14M12 20V9M7.5 13L12 8.5l4.5 4.5',
  stale: 'M12 7v5l3.5 2M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z',
};
function badge(kind, text) {
  const s = h('span', { class: `badge ${kind}` });
  s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[kind]}"/></svg>`;
  s.append(text);
  return s;
}
const statusBadge = (b) => {
  const s = benchStatus(b, now);
  return badge(s, STATUS[s]);
};

// heads: [[text, isNumber]]. The first cell of each row is its header.
function table(caption, heads, rows, stack = true) {
  const cell = (c, i) => (i === 0
    ? h('th', { scope: 'row' }, c)
    : h('td', { class: heads[i][1] ? 'num' : null, 'data-label': heads[i][0] }, h('div', {}, c)));
  const t = h('table', { class: stack ? 'stack' : null },
    h('caption', { class: 'visually-hidden' }, caption),
    h('thead', {}, h('tr', {}, heads.map(([text, num]) => h('th', { scope: 'col', class: num ? 'num' : null }, text)))),
    h('tbody', {}, rows.map((cells) => h('tr', {}, cells.map(cell)))));
  return h('div', { class: 'table-wrap', tabIndex: 0, role: 'region', 'aria-label': caption }, t);
}
// Every chart has its numbers in a table too, built when it's opened.
function fillTable(id, build) {
  const d = $(id);
  d.ontoggle = () => { if (d.open && !d.querySelector('.table-wrap')) d.append(build()); };
}

// ───────── Overview ─────────
const top = models[0];
const CEILING = 16 * 60;   // METR: "Measurements above 16 hrs are unreliable with our current task suite."

const card = (what, value, ...detail) => h('div', { class: 'kind' },
  h('p', { class: 'kind-what' }, what), h('p', { class: 'kind-n' }, value), h('p', { class: 'kind-mem' }, ...detail));

function renderOverview() {
  renderHeadlines();
  renderIndex();
  renderLabs();
  renderRecords();
  renderMetr();
  renderSpans();
  renderCosts();
  renderArena();
  renderCompute();
}

function renderHeadlines() {
  const speed = pace(models, now), ratio = speed.past / speed.before;
  const trend = ratio > 1.15 ? 'faster than' : ratio < 0.87 ? 'slower than' : 'about the same as';
  $('#answer').textContent = `The best AI models gained ${Math.round(speed.past)} points on a combined index of benchmarks in the past year. That’s ${trend} the year before, when they gained ${Math.round(speed.before)}.`;

  const close = tied(models), open = lag(models, (m) => m.open === true);
  const longest = data.horizons.reduce((a, b) => (b.minutes > a.minutes ? b : a));
  $('#kinds').replaceChildren(
    card('Highest score overall', pts(top.eci), modelName(top.name), ` (${top.lab}). `,
      close.length ? `${close.length} other model${close.length > 1 ? 's are' : ' is'} too close to call.` : 'No other model is within its margin of error.'),
    card('Pace of progress', `+${Math.round(speed.past)} in a year`, 'Index points gained by the best model. For scale, GPT-5 scored 20 more than Claude 3.5 Sonnet, released 14 months earlier.'),
    card('Longest task AI can do', longest.minutes > CEILING ? '16+ hours' : duration(longest.minutes),
      `Of skilled human work, half the time.${longest.minutes > CEILING ? ' That’s the most METR can measure.' : ''} Doubling about every ${Math.round(data.doubling.days / 30.44)} months since 2023. Newest model measured: ${month(data.horizons.at(-1).date)}.`),
    card('Open models trail by', open.best === top ? 'Nothing' : months((now - ms(open.first.date)) / DAY / 30.44), 'The best open model, ', modelName(open.best.name),
      open.best === top ? ', has the highest score overall.'
        : open.first === open.best ? `, set a new high when it came out in ${month(open.best.date)}, but has been passed since.`
        : `, only matches what ${open.first.name} could do in ${month(open.first.date)}. It came out ${months(open.months)} after ${open.first.name}.`),
  );
}

function renderIndex() {
  const pick = $('#lab');
  pick.append(...labs(models).map((l) => h('option', {}, l.lab)));
  pick.onchange = () => drawIndex(pick.value);
  drawIndex('');
  fillTable('#index-table', () => table('Models that set a new high on the index',
    [['Model'], ['Company'], ['Released'], ['Index', 1], ['Likely range', 1]],
    frontier(models, (m) => m.eci).reverse().map((m) => [
      modelName(m.name, 'who'), m.lab, day(m.date), pts(m.eci), m.lo == null ? '–' : `${pts(m.lo)}–${pts(m.hi)}`,
    ])));
}
function drawIndex(lab) {
  const value = (m) => m.eci, line = (list) => frontier(list, value).map((m) => ({ date: m.date, y: m.eci }));
  draw($('#index-chart'), {
    label: 'Epoch Capabilities Index by model release date.',
    from: Date.UTC(2023, 0, 1),
    height: 420,
    y: {
      min: Math.floor(Math.min(...models.map(value)) / 10) * 10,
      max: Math.ceil((top.eci + 4) / 10) * 10,
      ticks: [60, 80, 100, 120, 140, 160, 180, 200, 220].filter((t) => t >= Math.min(...models.map(value)) && t <= top.eci + 5),
      format: String,
    },
    lines: [{ series: 'open', steps: line(models.filter((m) => m.open)) }, { series: 'closed', steps: line(models) }],
    points: models.map((m) => ({
      date: m.date, y: m.eci, series: seriesOf(m), faded: !!lab && m.lab !== lab, strong: !!lab && m.lab === lab,
      title: m.name, value: pts(m.eci), href: modelHref(m.name),
      sub: `${m.lab || 'Company not listed'} · ${day(m.date)}${m.lo != null ? ` · likely ${pts(m.lo)}–${pts(m.hi)}` : ''}`,
    })),
  });
}

function renderLabs() {
  const recent = labs(models).filter((l) => now - ms(l.best.date) < 365 * DAY);
  const width = (v) => `inline-size:${Math.max(2, (v - 100) / (top.eci - 100) * 100)}%`;
  $('#labs').replaceChildren(table('Each company’s best model',
    [['Company'], ['Best model'], ['Released'], ['Index', 1], ['Behind when released', 1]],
    recent.map((l) => [
      h('span', { class: 'who' }, l.lab, h('span', { class: 'where' }, l.country)),
      h('span', {}, modelName(l.best.name), l.best.open && [' ', h('span', { class: 'tag' }, 'open')]),
      day(l.best.date),
      h('span', { class: 'meter' }, h('span', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: width(l.best.eci) })), pts(l.best.eci)),
      l.months < 0.1 ? 'In the lead' : months(l.months),
    ])));
  const china = lag(models, (m) => m.country === 'China');
  $('#labs-note').textContent = `“Behind when released” is how much earlier anyone had reached the same score.${china ? ` By that measure, the best Chinese model, ${china.best.name}, was ${months(china.months)} behind.` : ''} Bars start at 100. Companies with no new best model in the past year are left out.`;
}

function renderRecords() {
  // Skip gains too small to show at one decimal place.
  const recs = records(benchmarks).filter((r) => score(r.b, r.score) !== score(r.b, r.from)), shown = 10;
  const item = (r) => h('li', { class: 'item' },
    h('time', { datetime: r.date, class: 'item-date' }, day(r.date)),
    h('div', { class: 'item-body' },
      h('span', {}, modelName(r.name, 'strong'), ' on ', link(`#/b/${r.b.key}`, r.b.name)),
      h('span', { class: 'item-sub' }, `Up from ${score(r.b, r.from)} (${r.beat})`)),
    h('span', { class: 'item-amt' }, score(r.b, r.score)));
  $('#records').replaceChildren(...recs.slice(0, shown).map(item));
  const more = $('#more-records');
  more.hidden = recs.length <= shown;
  more.onclick = () => { $('#records').append(...recs.slice(shown, 60).map(item)); more.hidden = true; };

  // What the nightly check has noticed since the site began
  if (!log.length) return;
  $('#found').hidden = false;
  $('#found-list').replaceChildren(...log.slice(0, 12).map((e) => {
    const b = byKey.get(e.bench), when = h('time', { datetime: e.date }, day(e.date));
    if (e.kind === 'model') return h('li', {}, when, modelName(e.name), ` was added to the index, at ${pts(e.score)}`);
    return h('li', {}, when, modelName(e.name), ' took the lead on ', b ? link(`#/b/${b.key}`, b.name) : e.bench, b && `, at ${score(b, e.score)}`);
  }));
}

function renderMetr() {
  const list = data.horizons, d = data.doubling;
  draw($('#metr-chart'), {
    label: 'Length of task AI can finish half the time, by model release date.',
    from: Date.UTC(2023, 0, 1),
    height: 360,
    y: { min: 1, max: 6000, log: true, ticks: [1, 10, 60, 480, 2400], format: (v) => (v < 60 ? `${v} min` : `${v / 60} h`) },
    refs: [{ y: CEILING, label: '16 hours: unreliable above here' }],
    lines: [{ series: 'closed', steps: frontier(list, (m) => m.minutes).map((m) => ({ date: m.date, y: m.minutes })) }],
    points: list.map((m) => ({
      date: m.date, y: m.minutes, lo: m.lo, hi: m.hi, range: true, series: 'closed', strong: true,
      title: m.name, value: duration(m.minutes), sub: `Likely ${duration(m.lo)} to ${duration(m.hi)} · ${month(m.date)}`, href: modelHref(m.name),
    })),
  });
  $('#metr-fit').textContent = `Since 2023, that length has doubled about every ${Math.round(d.days)} days (likely between ${Math.round(d.lo)} and ${Math.round(d.hi)}).`;
  fillTable('#metr-table', () => table('Task length by model', [['Model'], ['Released'], ['Task length', 1], ['Likely range', 1]],
    [...list].reverse().map((m) => [
      modelName(m.name, 'who'), day(m.date), `${duration(m.minutes)}${m.minutes > CEILING ? ' (unreliable)' : ''}`, `${duration(m.lo)} to ${duration(m.hi)}`,
    ])));
}

function renderSpans() {
  const spans = lifespans(benchmarks), longest = Math.max(...spans.map((s) => s.years));
  $('#spans').replaceChildren(...spans.map((s) => h('li', {},
    h('span', { class: 'span-name' }, link(`#/b/${s.b.key}`, s.b.name), h('span', { class: 'where' }, `Launched ${month(s.b.launch)}`)),
    h('span', { class: 'span-bar' },
      h('i', { 'aria-hidden': 'true', style: `inline-size:calc((100% - 7rem) * ${s.years / longest})` }),
      h('span', {}, s.years < 1 ? months(s.years * 12) : `${trim(s.years)} years`)))));
}

function renderCosts() {
  const like = { 130: 'Claude 3.5 Sonnet’s level', 150: 'GPT-5’s level' };
  const rows = costs(models, [130, 140, 150, 160, 170, 180, 190, 200]).filter((c) => c.cheapest);
  $('#costs').replaceChildren(table('Cheapest model at each level of capability',
    [['Index score'], ['First reached by'], ['Cheapest today'], ['Price per million tokens', 1]],
    rows.map((c) => [
      h('span', { class: 'who' }, `${c.level} or more`, like[c.level] && h('span', { class: 'where' }, like[c.level])),
      h('span', {}, modelName(c.first.name), `, ${month(c.first.date)}`), modelName(c.cheapest.name), usd(blended(c.cheapest.price)),
    ])));
}

function renderArena() {
  if (!data.arena) return;
  const names = { text: 'Conversation', webdev: 'Building websites', vision: 'Understanding images' };
  const kind = $('#arena-kind');
  kind.append(...Object.entries(names).filter(([k]) => data.arena[k]).map(([k, v]) => h('option', { value: k }, v)));
  const show = () => {
    const a = data.arena[kind.value];
    $('#arena').replaceChildren(table(`Arena ranking: ${names[kind.value]}`,
      [['Model'], ['Rank', 1], ['Rating', 1], ['Likely range', 1], ['Votes', 1]],
      a.top.slice(0, 10).map((r) => [h('span', { class: 'who' }, r.name), r.rank, r.score.toLocaleString('en-US'), `${r.lo.toLocaleString('en-US')}–${r.hi.toLocaleString('en-US')}`, r.votes.toLocaleString('en-US')])));
    $('#arena-date').textContent = `Published ${day(a.date)}.`;
  };
  kind.onchange = show;
  show();
}

function renderCompute() {
  const list = data.compute, big = frontier(list, (m) => m.flop), leaders = new Set(big), last = big.at(-1);
  const doubt = (m) => (m.confidence && m.confidence !== 'Confident' ? ` · ${m.confidence.toLowerCase()} estimate` : '');
  draw($('#compute-chart'), {
    label: 'Computing power used to train the largest models, by release date.',
    from: Date.UTC(2018, 0, 1),
    height: 340,
    y: { min: 1e21, max: 1e28, log: true, ticks: [1e21, 1e22, 1e23, 1e24, 1e25, 1e26, 1e27, 1e28], format: (v) => `10${sup(Math.round(Math.log10(v)))}` },
    lines: [{ series: 'closed', steps: big.map((m) => ({ date: m.date, y: m.flop })) }],
    points: list.map((m) => ({
      date: m.date, y: m.flop, series: 'closed', strong: leaders.has(m), faded: !leaders.has(m),
      title: m.name, value: `${flop(m.flop)} operations`, sub: `${m.lab} · ${month(m.date)}${doubt(m)}`,
    })),
  });
  const before = big.findLast((m) => ms(m.date) <= ms(last.date) - 3 * 365 * DAY) ?? big[0];
  $('#compute-note').textContent = `The largest with a public estimate is ${last.name} (${month(last.date)}), at about ${Math.round(last.flop / before.flop)} times the power used for ${before.name.replace(/ \(.*\)$/, '')} (${month(before.date)}).`;
  fillTable('#compute-table', () => table('Largest training runs', [['Model'], ['Company'], ['Released'], ['Operations', 1], ['Confidence']],
    [...big].reverse().map((m) => [h('span', { class: 'who' }, m.name), m.lab, day(m.date), flop(m.flop), m.confidence || '–'])));
}

// ───────── Benchmarks ─────────
function renderBenchmarks() {
  const count = { live: 0, near: 0, maxed: 0, stale: 0 };
  for (const b of benchmarks) count[benchStatus(b, now)]++;
  $('#bench-summary').textContent = `Of the ${benchmarks.length} benchmarks here, ${count.live} can still tell the best models apart. Another ${count.near + count.maxed} are maxed out or close to it, and ${count.stale} have no results from a recent model.`;
  $('#bench-groups').replaceChildren(...groups.map(([id, title]) => h('section', { class: 'bench-group' },
    h('h2', { class: 'section-title' }, title),
    h('div', { class: 'bench-grid' }, benchmarks.filter((b) => b.group === id).map(benchCard)))));
}
function benchCard(b) {
  const steps = frontier(b.results, (r) => r.score).map((r) => ({ date: r.date, y: Math.max(r.score, 0) }));
  const best = b.results[0], verdict = reviews[b.review]?.verdict;
  return h('article', { class: 'bench' },
    h('h3', {}, link(`#/b/${b.key}`, b.name)),
    h('p', { class: 'bench-what' }, b.what),
    h('div', { class: 'bench-top' }, h('p', { class: 'bench-n' }, score(b, best.score)), spark(steps, { from: ms(steps[0].date), to: now, max: b.unit ? steps.at(-1).y : 1 })),
    h('p', { class: 'bench-who' }, `${best.name}, ${month(best.date)}`),
    h('p', { class: 'badges' }, statusBadge(b), verdict && h('span', { class: 'review' }, `Review: ${VERDICTS[verdict].toLowerCase()}`)));
}

const STATUS_WHY = {
  live: 'The best score is still well short of the maximum, so gains here mean something.',
  near: 'The best score has passed 90% of the highest realistic one, so there’s little room left to show progress.',
  maxed: 'The best score is within 3% of the highest realistic one. Small differences at the top are mostly noise.',
  stale: 'No model released in the past six months has a result, so this may not show what today’s best can do.',
};
function renderBench(b) {
  const s = benchStatus(b, now), review = reviews[b.review], best = b.results[0];
  $('#b-name').textContent = b.name;
  $('#b-what').textContent = b.what;
  $('#b-facts').replaceChildren(...[
    ['Best score', h('span', {}, score(b, best.score), ' by ', modelName(best.name))],
    b.human && ['People', `${score(b, b.human.score)} (${b.human.who})`],
    ['Is it still useful?', h('span', {}, statusBadge(b), ' ', STATUS_WHY[s])],
    review && ['Quality review', h('span', {}, h('strong', {}, VERDICTS[review.verdict]), `, by Epoch AI in ${month(review.date)}. `, out('https://epoch.ai/benchmarks/reviews', 'About the reviews'))],
    ['Results from', b.ran === 'epoch' ? 'Epoch AI, which ran every model itself' : `${b.ran[0].toUpperCase()}${b.ran.slice(1)}, collected by Epoch AI`],
    ['Launched', month(b.launch)],
    b.note && ['Keep in mind', b.note],
    ['More', out(`https://epoch.ai/benchmarks/${b.page}`, `${b.name} at Epoch AI`)],
  ].filter(Boolean).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));

  const steps = frontier(b.results, (r) => r.score), leaders = new Set(steps);
  const ticks = { usd: [0, 5000, 10000, 15000, 20000, 30000, 40000, 60000], pts: [0, 20, 40, 60, 80, 100] }[b.unit] ?? [0, 0.2, 0.4, 0.6, 0.8, 1];
  const max = b.unit ? best.score * 1.1 : 1;
  const start = Math.min(...b.results.map((r) => ms(r.date)));
  draw($('#b-chart'), {
    label: `${b.name} scores by model release date.`,
    from: start - (now - start) * 0.03,
    height: 360,
    y: { min: 0, max, ticks: ticks.filter((t) => t <= max), format: (v) => score(b, v) },
    refs: b.human ? [{ y: b.human.score, label: `People: ${score(b, b.human.score)}` }] : [],
    lines: [{ series: 'closed', steps: steps.map((r) => ({ date: r.date, y: Math.max(r.score, 0) })) }],
    points: b.results.map((r) => ({
      date: r.date, y: Math.max(r.score, 0), series: seriesOf(r), strong: leaders.has(r),
      title: r.name, value: score(b, r.score), sub: `${r.lab || 'Company not listed'} · ${day(r.date)}`, href: modelHref(r.name),
    })),
  });

  const first = 15, more = $('#b-more');
  const rank = (r) => b.results.findIndex((x) => x.score === r.score) + 1;   // equal scores share a rank
  const show = (n) => $('#b-results').replaceChildren(table(`${b.name} results`,
    [['Model'], ['Rank', 1], ['Released'], ['Access'], ['Score', 1]],
    b.results.slice(0, n).map((r) => [h('span', {}, modelName(r.name, 'who'), h('span', { class: 'where' }, r.lab)), rank(r), day(r.date), access(r), score(b, r.score)])));
  show(first);
  more.hidden = b.results.length <= first;
  more.textContent = `Show all ${b.results.length} results`;
  more.onclick = () => { show(Infinity); more.hidden = true; };
}

// ───────── Models ─────────
const COLS = { name: (m) => m.name, lab: (m) => m.lab, date: (m) => m.date, eci: (m) => m.eci, price: (m) => (m.price ? blended(m.price) : Infinity) };
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const sort = { key: 'eci', dir: -1 };
let modelRows;

function setupModels() {
  modelRows = models.map((m) => ({
    m,
    tr: h('tr', {},
      h('th', { scope: 'row' }, modelName(m.name, 'who'), m.open && [' ', h('span', { class: 'tag' }, 'open')]),
      h('td', { 'data-label': 'Company' }, h('div', {}, m.lab || '–')),
      h('td', { 'data-label': 'Released' }, h('div', {}, day(m.date))),
      h('td', { class: 'num', 'data-label': 'Index' }, h('div', {}, pts(m.eci), h('span', { class: 'where' }, m.lo == null ? 'fixed' : `${pts(m.lo)}–${pts(m.hi)}`))),
      h('td', { class: 'num', 'data-label': 'Price' }, h('div', {}, m.price ? usd(blended(m.price)) : '–'))),
  }));
  $('#models tbody').append(...modelRows.map((r) => r.tr));
  $('#m-lab').append(...[...new Set(models.map((m) => m.lab).filter(Boolean))].sort(collator.compare).map((l) => h('option', {}, l)));
  $('#filters').oninput = filterModels;
  $('#filters').onsubmit = (e) => e.preventDefault();
  for (const b of document.querySelectorAll('#models thead button')) b.onclick = () => sortModels(b);
  filterModels();
}
function sortModels(button) {
  const th = button.closest('th'), { key } = th.dataset;
  // Scores and dates start with the highest or newest; names and prices with the lowest.
  sort.dir = sort.key === key ? -sort.dir : key === 'eci' || key === 'date' ? -1 : 1;
  sort.key = key;
  for (const other of th.parentNode.cells) other.removeAttribute('aria-sort');
  const direction = sort.dir > 0 ? 'ascending' : 'descending';
  th.setAttribute('aria-sort', direction);
  const get = COLS[key];
  modelRows.sort((a, b) => {
    const x = get(a.m), y = get(b.m);
    if (x === Infinity || y === Infinity) return x === y ? 0 : x === Infinity ? 1 : -1;   // no price: always last
    return sort.dir * (typeof x === 'number' ? x - y : collator.compare(x, y));
  });
  $('#models tbody').append(...modelRows.map((r) => r.tr));
  $('#sort-status').textContent = `Sorted by ${button.textContent.trim()}, ${direction}`;
}
function filterModels() {
  const q = $('#q').value.trim().toLowerCase(), lab = $('#m-lab').value, open = $('#m-access').value;
  let n = 0;
  for (const { m, tr } of modelRows) {
    const ok = `${m.name} ${m.lab}`.toLowerCase().includes(q) && (!lab || m.lab === lab) && (!open || m.open === (open === 'open'));
    tr.hidden = !ok;
    n += ok;
  }
  $('#models-summary').textContent = n ? `${n} model${n === 1 ? '' : 's'}` : 'No models match. Try a shorter name, or clear the filters.';
}
function renderModel(m) {
  $('#m-name').textContent = m.name;
  $('#m-meta').textContent = [m.lab, m.country, `released ${day(m.date)}`].filter(Boolean).join(' · ');
  $('#m-facts').replaceChildren(...[
    ['Index score', m.lo == null ? `${pts(m.eci)} (one of the two models that fix the scale)` : `${pts(m.eci)}, likely between ${pts(m.lo)} and ${pts(m.hi)}`],
    ['Rank', `${models.findIndex((x) => x.eci === m.eci) + 1} of ${models.length}`],
    ['Access', m.open == null ? 'Not stated' : m.open ? 'Open weights: you can download it and run it yourself, under its license' : 'Closed: only its maker, or companies it chooses, can run it'],
    ['Price', m.price ? `${usd(m.price[0])} in and ${usd(m.price[1])} out, per million tokens on OpenRouter` : 'No matching OpenRouter listing'],
  ].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
  const rows = benchmarks.flatMap((b) => {
    const r = b.results.find((x) => x.name === m.name);
    if (!r) return [];
    return [[link(`#/b/${b.key}`, b.name, 'who'), score(b, r.score), `${b.results.findIndex((x) => x.score === r.score) + 1} of ${b.results.length}`, score(b, b.results[0].score)]];
  });
  $('#m-results').replaceChildren(rows.length
    ? table(`${m.name} benchmark results`, [['Benchmark'], ['Score', 1], ['Rank', 1], ['Best by any model', 1]], rows)
    : h('p', { class: 'help' }, 'No results on the benchmarks followed here.'));
}

// ───────── Update status and sources ─────────
const SOURCE_LINKS = {
  epoch: 'https://epoch.ai/benchmarks',
  reviews: 'https://epoch.ai/benchmarks/reviews',
  metr: 'https://metr.org/time-horizons/',
  compute: 'https://epoch.ai/data/ai-models',
  arena: 'https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset',
  prices: 'https://openrouter.ai/models',
};
function renderStatus() {
  const list = Object.entries(status.sources), bad = list.filter(([, s]) => s.error).length;
  const late = now - new Date(status.checked) > 2 * DAY;
  $('#checked-date').textContent = dateTimeFmt.format(new Date(status.checked));
  $('#checked-date').dateTime = status.checked;
  $('#updated-note').textContent = late ? 'The nightly check hasn’t run lately.' : bad ? `${bad} of ${list.length} sources couldn’t be read.` : '';
  $('#updated').classList.toggle('warn', late || bad > 0);
  $('#updated').hidden = false;
  $('#u-checked').textContent = timeFmt.format(new Date(status.checked));
  $('#u-changed').textContent = timeFmt.format(new Date(status.changed));
  const state = (s) => {
    if (s.error) return badge('near', s.good ? `Failed. Using ${dateFmt.format(new Date(s.good))}` : 'Not read yet');
    return s.problems ? badge('near', 'Some parts missing') : badge('live', dateFmt.format(new Date(s.good)));
  };
  for (const id of ['#u-sources', '#sources']) {
    $(id).replaceChildren(table('Sources', [['Source'], ['Last read']], list.map(([k, s]) => [out(SOURCE_LINKS[k], s.name), state(s)]), false));
  }
}

// ───────── Settings and dialogs ─────────
const scheme = $('meta[name="color-scheme"]');
for (const r of document.querySelectorAll('[name=scheme]')) {
  r.checked = r.value === scheme.content;
  r.onchange = () => {
    scheme.content = r.value;
    try { localStorage.setItem('progress:scheme', r.value); } catch {}
  };
}
// Browsers without command/commandfor still need the buttons to open their dialogs.
if (!('commandForElement' in HTMLButtonElement.prototype)) {
  for (const b of document.querySelectorAll('[command="show-modal"]')) b.onclick = () => document.getElementById(b.getAttribute('commandfor')).showModal();
}
for (const a of document.querySelectorAll('dialog a[href^="#"]')) a.addEventListener('click', () => a.closest('dialog').close());

// ───────── Routing ─────────
const done = new Set();
const once = (name, fn) => { if (!done.has(name)) { done.add(name); fn(); } };
const TITLES = { benchmarks: 'Benchmarks', models: 'Models', method: 'How it works' };

function route() {
  const [page = '', id = ''] = location.hash.replace(/^#\/?/, '').split('/');
  const bench = page === 'b' && byKey.get(id), model = page === 'm' && bySlug.get(id);
  const view = bench ? 'bench' : model ? 'model' : page in TITLES ? page : 'home';
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== `view-${view}`;
  const tab = { bench: 'benchmarks', model: 'models' }[view] ?? view;
  for (const a of document.querySelectorAll('.header-actions a[href^="#"]')) {
    if (a.getAttribute('href') === `#/${tab}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const title = bench?.name ?? model?.name ?? TITLES[view];
  document.title = title ? `${title} · AI Progress` : 'AI Progress';
  // The view has to be visible before its charts are drawn, so they can measure their box.
  if (view === 'home') once('home', renderOverview);
  if (view === 'benchmarks') once('benchmarks', renderBenchmarks);
  if (view === 'models') once('models', setupModels);
  if (bench) renderBench(bench);
  if (model) renderModel(model);
}
renderStatus();
// Going back restores the old scroll position; following a link starts at the top.
let viaLink = false;
addEventListener('click', (e) => { viaLink = !!e.target.closest?.('a[href^="#"], .chart'); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Enter') viaLink = true; }, true);
const kept = new Map();
let here = location.hash;
addEventListener('scroll', () => kept.set(here, scrollY), { passive: true });
addEventListener('hashchange', () => {
  const y = viaLink ? 0 : kept.get(location.hash) ?? 0;
  here = location.hash;
  route();
  scrollTo(0, y);
  viaLink = false;
});
route();
