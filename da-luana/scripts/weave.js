// Draws the site's textile artwork as SVG, imitating Sardinian "pibiones"
// weaving: every cell of the grid is one raised knot of yarn.
// Run with: npm run weave
import { writeFileSync } from 'node:fs';

const C = 10; // size of a knot in SVG units
const out = new URL('../public/img/', import.meta.url);

const shade = (hex, k) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

class Cloth {
  constructor(w, h) {
    Object.assign(this, { w, h, cells: Array.from({ length: h }, () => Array(w).fill(null)) });
  }
  set(x, y, colour) {
    if (colour && x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y][x] = colour;
  }
  fill(fn) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, fn(x, y));
  }
  sprite(rows, x0, y0, palette, flip = false) {
    rows.forEach((row, y) => [...row].forEach((c, x) => this.set(x0 + (flip ? row.length - 1 - x : x), y0 + y, palette[c])));
  }
  svg() {
    // Runs of one colour become one dashed line: zero-length round dashes draw the knots.
    const runs = {};
    this.cells.forEach((row, y) => {
      for (let x = 0; x < this.w; ) {
        const colour = row[x];
        let end = x + 1;
        while (end < this.w && row[end] === colour) end++;
        if (colour) (runs[colour] ??= []).push([x, y, end - x]);
        x = end;
      }
    });
    const ground = Object.entries(runs).map(([c, list]) =>
      `<path stroke="${shade(c, 0.86)}" d="${list.map(([x, y, n]) => `M${x * C} ${y * C + C / 2}h${n * C}`).join('')}"/>`);
    const knots = Object.entries(runs).map(([c, list]) =>
      `<path stroke="${c}" d="${list.map(([x, y, n]) => `M${x * C + C / 2} ${y * C + C / 2}h${(n - 1) * C + 0.1}`).join('')}"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w * C} ${this.h * C}" fill="none">` +
      `<g stroke-width="${C + 0.4}">${ground.join('')}</g>` +
      `<g stroke-width="${C * 0.86}" stroke-linecap="round" stroke-dasharray="0 ${C}">${knots.join('')}</g></svg>`;
  }
}

const RED = '#c4262e', WHITE = '#fff6ee', PINK = '#f58f84', DEEP = '#0d5561', TEAL = '#17717d',
  FOAM = '#7fc0bf', PLUM = '#7d3350', ROSE = '#cf6a72', YELLOW = '#f2b632', INK = '#12292d';

/* ---------- hero: flamingos in the lagoon at sunset ---------- */
const STANDING = [
  '...ppp.........', '..ppppp........', '.kkp.pp........', '.k....pp.......', '......pp.......',
  '.....pp........', '....pp.........', '...pp..........', '...pp....ppp...', '...pp..ppppppp.',
  '...pppppppppprr', '....pppppppprrr', '.....pppppprrr.', '......pppppr...', '........l.l....',
  '........l.l....', '........l.l....', '........l.l....', '........l.l....', '........l.l....',
];
const FEEDING = [
  '.......pppp....', '.....pppppppp..', '...pppppppppprr', '..ppp.ppppppprr', '.pp....ppppprr.',
  '.pp.....l.l....', '.pp.....l.l....', '.ppp....l.l....', '..pp....l.l....', '.kpp....l.l....',
  '.kk.....l.l....', '........l.l....',
];
const bird = { p: PINK, r: RED, k: INK, l: '#fbc3b6' };
const blush = { p: WHITE, r: PINK, k: INK, l: '#fbc3b6' };

{
  const W = 200, H = 78, sea = 46, sun = { x: 142, y: 26, r: 17 };
  const c = new Cloth(W, H);
  // sun, stamped like a pintadera (the carved bread seal of nuragic Sardinia)
  c.fill((x, y) => {
    const dx = x - sun.x + 0.5, dy = y - sun.y + 0.5, d = Math.hypot(dx, dy);
    if (d > sun.r) return null;
    if (d > sun.r - 2.6) return RED;
    if (d > sun.r - 4.2) return WHITE;
    if (Math.abs(dx) < 1 || Math.abs(dy) < 1) return RED;
    return (Math.abs(dx) + Math.abs(dy)) % 5 < 3 ? RED : WHITE;
  });
  // two ranges of stepped hills
  const ridge = (x, a, b, k) => Math.round((Math.sin(x / a) + Math.sin(x / b + k)) * 1.6) * 2;
  c.fill((x, y) => (y < sea && y >= 38 + ridge(Math.floor(x / 3) * 3, 17, 9, 1) ? ROSE : null));
  c.fill((x, y) => {
    const top = 42 + ridge(Math.floor(x / 4) * 4, 23, 12, 4);
    return y < sea && y >= top ? (y === top && x % 4 < 2 ? ROSE : PLUM) : null;
  });
  // nuraghe: courses of stone, lit from the sun's side
  for (let y = 22; y < sea; y++) {
    const half = 7 + Math.floor((y - 22) / 4);
    for (let x = -half; x <= half; x++) {
      const joint = y % 3 === 0 && (x + y) % 4 === 0;
      c.set(100 + x, y, joint ? PLUM : x > half * 0.35 ? '#e8a08c' : '#a34a5a');
    }
  }
  for (let y = 38; y < sea; y++) for (let x = -2; x <= 2; x++) if (y > 38 || Math.abs(x) < 2) c.set(100 + x, y, INK);
  // lagoon with zigzag ripples and the sun's reflection
  const ripple = [0, 0, 1, 1, 2, 2, 1, 1];
  c.fill((x, y) => {
    if (y < sea) return null;
    const d = y - sea;
    const half = 16 - Math.floor(d / 3) + (d % 6 ? 0 : 3);
    if (d % 3 === 1 && Math.abs(x - sun.x + 0.5) < half) return d % 2 ? RED : PINK;
    const row = d + ripple[x % 8];
    if (row % 8 === 4 && (x + Math.floor(row / 8) * 21) % 40 < 24) return FOAM;
    return d < 9 ? TEAL : DEEP;
  });
  c.sprite(STANDING, 164, 42, bird);
  c.sprite(STANDING, 118, 44, blush, true);
  c.sprite(FEEDING, 146, 53, bird);
  c.sprite(STANDING, 72, 45, bird);
  c.sprite(FEEDING, 90, 53, blush, true);
  c.sprite(FEEDING, 34, 52, bird);
  c.sprite(STANDING, 14, 43, blush);
  c.sprite(FEEDING, 182, 54, blush, true);
  // woven border
  c.fill((x, y) => {
    const b = y - (H - 9);
    if (b < 0) return null;
    if (b === 0 || b === 8) return WHITE;
    const d = Math.abs((x % 10) - 5) + Math.abs(b - 4);
    return d < 1 ? RED : d < 3 ? YELLOW : d === 3 ? WHITE : RED;
  });
  writeFileSync(new URL('hero.svg', out), c.svg());
}

/* ---------- rugs: stand in for photographs until they arrive ---------- */
function rug(name, [ground, line, core, spark], unit) {
  const W = 72, H = 54, c = new Cloth(W, H);
  c.fill((x, y) => {
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (edge < 1) return line;
    if (edge < 4) return (x + y) % 4 < 2 ? core : ground;
    if (edge < 5) return line;
    const u = Math.abs(((x - W / 2 + 0.5 + unit * 50) % unit) - unit / 2);
    const v = Math.abs(((y - H / 2 + 0.5 + unit * 50) % unit) - unit / 2);
    const d = Math.floor(unit - u - v);
    if (d < unit * 0.16) return spark;
    if (d < unit * 0.3) return core;
    if (d < unit * 0.42) return line;
    if (d > unit * 0.86) return core;
    if (d > unit * 0.74) return line;
    return ground;
  });
  writeFileSync(new URL(`rug-${name}.svg`, out), c.svg());
}
rug('premium', [RED, WHITE, YELLOW, INK], 22);
rug('standard', [TEAL, WHITE, PINK, RED], 16);
rug('terrace', [ROSE, WHITE, PLUM, YELLOW], 22);
rug('kitchen', [YELLOW, WHITE, RED, DEEP], 16);
rug('table', [PLUM, WHITE, PINK, YELLOW], 16);
rug('dough', [WHITE, YELLOW, RED, DEEP], 22);

/* ---------- favicon: the sun on its own ---------- */
{
  const c = new Cloth(17, 17);
  c.fill((x, y) => {
    const dx = x - 8, dy = y - 8, d = Math.hypot(dx, dy);
    if (d > 8.4) return null;
    if (d > 6.6) return RED;
    if (d > 5.6) return WHITE;
    if (!dx || !dy) return RED;
    return (Math.abs(dx) + Math.abs(dy)) % 4 < 2 ? RED : WHITE;
  });
  writeFileSync(new URL('sun.svg', out), c.svg());
}
