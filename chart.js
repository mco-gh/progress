// A small SVG chart: dots over time, with "best so far" step lines. It redraws to fit its box.
// Hover, tap or use the arrow keys to read a point; Enter or a click opens it.
// Names come from outside sources, so they're only ever set as text.
import { ms } from './stats.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (name, attrs = {}, text) => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  return n;
};
const html = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text ?? '' });

// points: [{ date, y, lo?, hi?, range?, series, title, value, sub, href, faded?, strong? }]
// lines:  [{ series, steps: [{ date, y }] }]
// y:      { min, max, log?, ticks, format }
// refs:   [{ y, label }]
export function draw(box, { label, points, lines = [], y, refs = [], from, to = Date.now(), height = 380 }) {
  box._observer?.disconnect();
  box.replaceChildren();
  box.className = 'chart';
  const tip = html('div', 'tip');
  tip.hidden = true;
  const said = html('p', 'visually-hidden');
  said.setAttribute('role', 'status');
  const sorted = points.filter((p) => ms(p.date) >= from).sort((a, b) => a.date.localeCompare(b.date) || a.y - b.y);
  let current = -1, placed = [], halo;

  const render = () => {
    const W = box.clientWidth;
    if (!W) return;
    const narrow = W < 560, H = narrow ? Math.min(height, 320) : height;
    const pad = { l: narrow ? 42 : 52, r: 14, t: 16, b: 28 };
    const X = (t) => pad.l + (t - from) / (to - from) * (W - pad.l - pad.r);
    const scale = y.log ? Math.log10 : (v) => v;
    const Y = (v) => H - pad.b - (scale(v) - scale(y.min)) / (scale(y.max) - scale(y.min)) * (H - pad.t - pad.b);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true' });

    for (const t of y.ticks) {
      svg.append(
        el('line', { class: 'grid', x1: pad.l, x2: W - pad.r, y1: Y(t), y2: Y(t) }),
        el('text', { class: 'tick', x: pad.l - 8, y: Y(t) + 4, 'text-anchor': 'end' }, y.format(t)),
      );
    }
    const first = new Date(from).getUTCFullYear(), last = new Date(to).getUTCFullYear();
    const every = Math.ceil((last - first + 1) / (narrow ? 5 : 9));
    for (let year = first; year <= last; year += every) {
      const x = X(Date.UTC(year, 0, 1));
      if (x < pad.l - 1 || x > W - pad.r - 12) continue;
      svg.append(
        el('line', { class: 'axis', x1: x, x2: x, y1: H - pad.b, y2: H - pad.b + 5 }),
        el('text', { class: 'tick', x, y: H - 7, 'text-anchor': x < pad.l + 12 ? 'start' : 'middle' }, year),
      );
    }
    svg.append(el('line', { class: 'axis', x1: pad.l, x2: W - pad.r, y1: H - pad.b, y2: H - pad.b }));
    for (const r of refs) {
      svg.append(
        el('line', { class: 'ref', x1: pad.l, x2: W - pad.r, y1: Y(r.y), y2: Y(r.y) }),
        el('text', { class: 'ref-label', x: pad.l + 6, y: Y(r.y) - 6 }, r.label),
      );
    }
    for (const p of sorted) {
      if (!p.range || p.lo == null) continue;
      const x = X(ms(p.date));
      svg.append(el('line', { class: `range ${p.series}`, x1: x, x2: x, y1: Y(Math.max(p.lo, y.min)), y2: Y(Math.min(p.hi, y.max)) }));
    }
    for (const line of lines) {
      let d = '', prev;
      for (const s of line.steps) {
        const x = X(ms(s.date)), yy = Y(s.y);
        if (ms(s.date) <= from) d = `M${pad.l} ${yy}`;   // already the best when the chart starts
        else d += prev == null ? `M${x} ${yy}` : `H${x}V${yy}`;
        prev = yy;
      }
      if (d) svg.append(el('path', { class: `step ${line.series}`, d: `${d}H${W - pad.r}` }));
    }
    placed = sorted.map((p) => {
      const at = { p, x: X(ms(p.date)), y: Y(p.y) };
      svg.append(el('circle', { class: `pt ${p.series}${p.faded ? ' faded' : ''}${p.strong ? ' strong' : ''}`, cx: at.x, cy: at.y, r: p.strong ? 5 : 4 }));
      return at;
    });
    halo = el('circle', { class: 'halo', r: 8 });
    halo.style.display = 'none';
    svg.append(halo);
    box.querySelector('svg')?.remove();
    box.prepend(svg);
    if (current >= 0) show(current);
  };

  const show = (i, speak) => {
    current = i;
    const { p, x, y: py } = placed[i];
    halo.style.display = '';
    halo.setAttribute('cx', x);
    halo.setAttribute('cy', py);
    tip.replaceChildren(html('strong', '', p.value), html('span', 'tip-title', p.title), ...(p.sub ? [html('span', 'tip-sub', p.sub)] : []));
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${Math.max(0, Math.min(x - w / 2, box.clientWidth - w))}px`;
    tip.style.top = `${py - h - 14 < 0 ? py + 16 : py - h - 14}px`;
    box.style.cursor = p.href ? 'pointer' : '';
    if (speak) said.textContent = `${p.title}: ${p.value}. ${p.sub ?? ''}`;
  };
  const hide = () => {
    current = -1;
    tip.hidden = true;
    box.style.cursor = '';
    if (halo) halo.style.display = 'none';
  };
  const nearest = (e) => {
    const r = box.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = -1, d = 45 ** 2;
    placed.forEach((q, i) => {
      const dist = (q.x - mx) ** 2 + (q.y - my) ** 2 + (q.p.faded ? 250 : 0);
      if (dist < d) { d = dist; best = i; }
    });
    return best;
  };
  const open = (i) => { if (placed[i]?.p.href) location.hash = placed[i].p.href; };

  box.tabIndex = 0;
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', `${label} Use the arrow keys to read each point, or see the table below.`);
  box.append(tip, said);
  box.onpointermove = (e) => {
    if (e.pointerType === 'touch') return;
    const i = nearest(e);
    if (i < 0) hide(); else show(i);
  };
  box.onpointerleave = (e) => { if (e.pointerType !== 'touch') hide(); };
  box.onblur = hide;
  let touched = -1;
  box.onclick = (e) => {
    const i = nearest(e);
    if (i < 0) { touched = -1; hide(); return; }
    // On a touch screen the first tap shows the point and a second one opens it.
    if (e.pointerType === 'touch' && touched !== i) { touched = i; show(i); return; }
    open(i);
  };
  box.onkeydown = (e) => {
    const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (move && placed.length) {
      e.preventDefault();
      const next = current < 0 ? (move > 0 ? 0 : placed.length - 1) : current + move;
      show(Math.min(Math.max(next, 0), placed.length - 1), true);
    } else if (e.key === 'Enter') open(current);
    else if (e.key === 'Escape') hide();
  };
  box._observer = new ResizeObserver(render);
  box._observer.observe(box);
  render();
}

// A tiny "best so far" line for a benchmark's card.
export function spark(steps, { from, to, max }) {
  const W = 120, H = 34;
  const X = (t) => 2 + Math.max(0, (t - from) / (to - from)) * (W - 8), Y = (v) => H - 4 - v / max * (H - 8);
  const svg = el('svg', { class: 'spark', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
  let d = '';
  for (const s of steps) d += d ? `H${X(ms(s.date))}V${Y(s.y)}` : `M${X(ms(s.date))} ${Y(s.y)}`;
  svg.append(
    el('path', { class: 'base', d: `M2 ${H - 4}H${W - 6}` }),
    el('path', { class: 'line', d: `${d}H${W - 6}` }),
    el('circle', { cx: W - 6, cy: Y(steps.at(-1).y), r: 3 }),
  );
  return svg;
}
