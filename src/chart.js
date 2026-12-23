// Draws a state diagram and a rule table from the same data, and lights up one move in both.
const NS = 'http://www.w3.org/2000/svg';
const make = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; return e; };
const size = n => (n.wide ? { rx: 58, ry: 23 } : { rx: 34, ry: 34 });

// The point where a line from the centre of a node towards (x, y) leaves its outline.
function rim(n, x, y, gap) {
  const { rx, ry } = size(n), dx = x - n.x, dy = y - n.y, k = 1 / Math.hypot(dx / (rx + gap), dy / (ry + gap));
  return [n.x + dx * k, n.y + dy * k];
}

export function drawChart(svg, { nodes, rows, box, bends = {} }) {
  svg.setAttribute('viewBox', box);
  const by = Object.fromEntries(nodes.map(n => [n.id, n])), mid = [320, 245];
  const edges = {};
  for (const r of rows) for (const c of Object.values(r.cells)) (edges[r.id + '>' + c.to] ??= { from: r.id, to: c.to, labels: [] }).labels.push(c.edge);
  svg.replaceChildren(make('defs', {}));
  for (const id of ['tip', 'tipOn']) {
    const m = make('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse' });
    m.setAttribute('markerWidth', 13); m.setAttribute('markerHeight', 13);
    m.append(make('path', { d: 'M0 0 10 5 0 10Z', class: id })); svg.firstChild.append(m);
  }
  const lines = make('g', {}), labels = make('g', {}), dots = make('g', {});
  for (const [key, e] of Object.entries(edges)) {
    const a = by[e.from], b = by[e.to]; let d, lx, ly;
    if (a === b) {                                             // a loop on the side facing away from the middle
      const out = a.loop ?? Math.atan2(a.y - mid[1], a.x - mid[0]), v = a.wide ? a.loop ?? (a.y < mid[1] ? -Math.PI / 2 : Math.PI / 2) : out, ry = Math.abs(rim(a, a.x + Math.cos(v) * 9, a.y + Math.sin(v) * 9, 0)[0] - a.x) || size(a).ry, reach = a.wide ? 40 : 62;
      const p = rim(a, a.x + Math.cos(v - 0.45) * 100, a.y + Math.sin(v - 0.45) * 100, 1), q = rim(a, a.x + Math.cos(v + 0.45) * 100, a.y + Math.sin(v + 0.45) * 100, 4);
      const c = s => [a.x + Math.cos(v + s) * (ry + reach), a.y + Math.sin(v + s) * (ry + reach)];
      d = `M${p}C${c(-0.5)} ${c(0.5)} ${q}`; [lx, ly] = [a.x + Math.cos(v) * (ry + reach * 0.86), a.y + Math.sin(v) * (ry + reach * 0.86)];
    } else {                                                   // bend to one side, so a pair of opposite moves stays apart
      const len = Math.hypot(b.x - a.x, b.y - a.y), both = edges[e.to + '>' + e.from], bend = bends[key] ?? (both ? 0.16 : 0.05);
      const cx = (a.x + b.x) / 2 + (b.y - a.y) * bend, cy = (a.y + b.y) / 2 - (b.x - a.x) * bend;
      d = `M${rim(a, cx, cy, 1)}Q${cx} ${cy} ${rim(b, cx, cy, 4)}`;
      const t = len > 300 ? 0.36 : 0.5, m = 1 - t; lx = m * m * a.x + 2 * m * t * cx + t * t * b.x; ly = m * m * a.y + 2 * m * t * cy + t * t * b.y;
    }
    lines.append(make('path', { d, 'data-e': key, class: 'edge' }));
    const texts = a === b && a.wide ? [e.labels.join(', ')] : e.labels;
    if (a === b && !a.wide && Math.sin(a.loop ?? Math.atan2(a.y - mid[1], a.x - mid[0])) < -0.9) ly -= (texts.length - 1) * 8;
    texts.forEach((t, i) => labels.append(make('text', { x: lx, y: ly + (i - (texts.length - 1) / 2) * 17, 'data-e': key, class: 'on-edge' }, t)));
  }
  for (const n of nodes) {
    const g = make('g', { 'data-n': n.id, class: 'node' }), { rx, ry } = size(n);
    if (n.start) { const [x, y] = [n.x - rx - 34, n.y]; g.append(make('path', { d: `M${x} ${y}H${n.x - rx - 4}`, class: 'edge' })); }
    g.append(make('ellipse', { cx: n.x, cy: n.y, rx, ry }));
    if (n.accept) g.append(make('ellipse', { cx: n.x, cy: n.y, rx: rx - 5, ry: ry - 5, class: 'inner' }));
    g.append(make('text', { x: n.x, y: n.y }, n.label)); dots.append(g);
  }
  svg.append(lines, dots, labels);
}

export function drawTable(table, { columns, rows }) {
  table.innerHTML = `<thead><tr><th scope="col">State</th>${columns.map(c => `<th scope="col">${c.label}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr data-r="${r.id}"><th scope="row">${r.label}</th>${columns.map(c => `<td data-c="${c.id}">${r.cells[c.id]?.text ?? '<span class="none">never</span>'}</td>`).join('')}</tr>`).join('')}</tbody>`;
}

export function lightUp(svg, table, state, step) {
  const key = step ? step.from + '>' + step.to : '';
  svg.querySelectorAll('[data-e]').forEach(e => e.classList.toggle('on', e.dataset.e === key));
  svg.querySelectorAll('[data-n]').forEach(n => n.classList.toggle('on', n.dataset.n === state));
  table.querySelectorAll('.on').forEach(e => e.classList.remove('on'));
  table.querySelector(`tr[data-r="${state}"]`)?.classList.add('on');
  if (step) table.querySelector(`tr[data-r="${step.cell[0]}"] td[data-c="${step.cell[1]}"]`)?.classList.add('on');
}
