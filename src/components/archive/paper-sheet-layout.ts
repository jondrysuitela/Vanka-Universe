/**
 * Layout and decoration of the archive's paper sheet.
 *
 * Everything here is deterministic (seeded by position), so a photo keeps its
 * place, tilt and nearby flowers on every visit. The ornaments are SVG markup
 * built only from the constants in this file: no visitor or admin text ever
 * reaches it, so rendering it as markup is safe.
 */

/** Size of one print on the sheet, in sheet pixels. */
export const PRINT_WIDTH = 520;
export const PRINT_HEIGHT = 18 + 363 + 64; // border + photo + caption strip

const COLUMNS = 3;
const CELL_X = 780;
const CELL_Y = 720;
const MARGIN = 200;

export interface PrintPlacement {
  x: number;
  y: number;
  rotate: number;
  tape: "middle" | "left" | "right";
}

export interface Ornament {
  markup: string;
  x: number;
  y: number;
  rotate: number;
  scale: number;
  dried: boolean;
}

export interface SheetLayout {
  width: number;
  height: number;
  prints: PrintPlacement[];
  /** Ink path from each print to the next one. */
  routes: string[];
  /** Ornaments under the prints. */
  below: Ornament[];
  /** A few flowers tucked over a print corner. */
  above: Ornament[];
  /** Crease positions across the sheet. */
  creases: { x: number; y: number };
}

/** Small seeded generator (Park–Miller). */
function random(seed: number) {
  let state = Math.max(1, Math.floor(seed) % 2147483647);
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const round = (value: number) => Math.round(value * 10) / 10;

/* ---------- dried flowers ---------- */

function lavender(rnd: () => number, buds = 16) {
  let s = `<path d="M0 0 C 6 -90 -6 -170 2 -260" stroke="#7a6a45" stroke-width="2.4" fill="none"/>`;
  for (let i = 0; i < buds; i++) {
    const y = -120 - i * 9;
    const side = i % 2 ? 1 : -1;
    const x = round(side * 5 + (rnd() - 0.5) * 2);
    s += `<ellipse cx="${x}" cy="${y}" rx="4.5" ry="8" transform="rotate(${side * 25} ${side * 5} ${y})" fill="#8d76ad" opacity=".9"/>`;
  }
  return `${s}<path d="M1 -40 q 18 -14 26 -40" stroke="#7a6a45" stroke-width="1.6" fill="none"/><ellipse cx="27" cy="-84" rx="3.5" ry="7" fill="#8d76ad"/>`;
}

function daisy(rnd: () => number) {
  let s = `<path d="M0 0 C -10 60 6 120 -4 190" stroke="#7d7445" stroke-width="2.4" fill="none"/><path d="M-3 110 q -34 -6 -48 -30 q 30 0 48 30" fill="#8b8a55"/>`;
  for (let i = 0; i < 15; i++) {
    const angle = round(i * 24 + (rnd() - 0.5) * 10);
    s += `<ellipse cx="0" cy="-22" rx="5.5" ry="19" transform="rotate(${angle})" fill="#f4ecd6" stroke="#b39a68" stroke-width=".9"/>`;
  }
  return `${s}<circle r="10" fill="#c38f3a"/><circle r="10" fill="none" stroke="#8a5f22" stroke-dasharray="1.5 2.5" stroke-width="2"/>`;
}

function fern(leaves = 10) {
  let s = `<path d="M0 0 C 10 -100 0 -200 -12 -300" stroke="#6e6c3e" stroke-width="2.2" fill="none"/>`;
  for (let i = 1; i <= leaves; i++) {
    const t = i / (leaves + 1);
    const y = round(-t * 290);
    const x = round(-t * t * 12);
    const l = round(30 * (1 - t) + 10);
    s += `<ellipse cx="${round(x + l * 0.55)}" cy="${y}" rx="${round(l * 0.55)}" ry="5.5" transform="rotate(-28 ${x} ${y})" fill="#86884f" opacity=".85"/>`;
    s += `<ellipse cx="${round(x - l * 0.55)}" cy="${y}" rx="${round(l * 0.55)}" ry="5.5" transform="rotate(28 ${x} ${y})" fill="#86884f" opacity=".85"/>`;
  }
  return s;
}

function eucalyptus() {
  let s = `<path d="M0 0 C -14 -70 10 -150 -4 -230" stroke="#6b7766" stroke-width="2.2" fill="none"/>`;
  [-40, -80, -118, -152, -184, -212].forEach((y, i) => {
    const side = i % 2 ? -1 : 1;
    const r = round(17 - i * 1.6);
    const cx = round(side * (r + 2));
    s += `<circle cx="${cx}" cy="${y}" r="${r}" fill="#9db09a" stroke="#6f806c" stroke-width="1"/><path d="M0 ${y} L ${cx} ${y}" stroke="#6f806c" stroke-width="1"/>`;
  });
  return s;
}

function babysBreath(rnd: () => number) {
  let s = "";
  for (let b = 0; b < 6; b++) {
    const angle = ((-90 + (b - 2.5) * 16) * Math.PI) / 180;
    const len = 90 + rnd() * 70;
    const x = round(Math.cos(angle) * len);
    const y = round(Math.sin(angle) * len);
    s += `<path d="M0 0 Q ${round(x * 0.4 + (rnd() - 0.5) * 20)} ${round(y * 0.6)} ${x} ${y}" stroke="#8a8460" stroke-width="1.3" fill="none"/>`;
    for (let k = 0; k < 5; k++) {
      s += `<circle cx="${round(x + (rnd() - 0.5) * 28)}" cy="${round(y + (rnd() - 0.5) * 28)}" r="${round(3 + rnd() * 2.5)}" fill="#f7f1e2" stroke="#c1ad84" stroke-width=".7"/>`;
    }
  }
  return `${s}<path d="M0 0 L 0 70" stroke="#8a8460" stroke-width="1.6"/>`;
}

/* ---------- ink, stamps and stains ---------- */

function star(rnd: () => number, r = 16) {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.42 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? "L" : "M"}${round(Math.cos(a) * rr + (rnd() - 0.5) * 2.4)} ${round(Math.sin(a) * rr + (rnd() - 0.5) * 2.4)}`;
  }
  return `<path class="archive-ink" stroke-width="2" d="${d}Z"/>`;
}

const STAMP = `<rect x="-60" y="-75" width="120" height="150" fill="#efe3c8" stroke="#a88a5a" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round"/><rect x="-48" y="-63" width="96" height="104" fill="#c9a77a" opacity=".55"/><circle cx="0" cy="-12" r="22" fill="#e9c47a" opacity=".9"/><path d="M-48 41 L-20 5 L0 25 L20 0 L48 41Z" fill="#7d6a4a" opacity=".7"/><text x="0" y="64" text-anchor="middle" font-size="13" fill="#5b4128" font-family="Georgia, serif" letter-spacing="2">KENANGAN</text><circle cx="50" cy="-55" r="44" fill="none" stroke="#7b4a2a" stroke-width="2.5" opacity=".5"/><path d="M10 -70 q 40 -8 80 4 M8 -55 q 42 -8 84 4 M10 -40 q 40 -8 80 4" class="archive-ink" stroke-width="2" opacity=".5"/>`;

function coffee(r = 95) {
  return `<circle r="${r}" fill="none" stroke="rgba(130,85,30,.22)" stroke-width="7"/><circle r="${r - 4}" fill="rgba(140,95,40,.06)"/><path d="M${round(r * 0.7)} ${round(-r * 0.75)} A ${r + 8} ${r + 8} 0 0 1 ${r + 6} ${round(r * 0.2)}" fill="none" stroke="rgba(130,85,30,.18)" stroke-width="4"/>`;
}

const ARROW = `<path class="archive-ink" stroke-width="2.4" d="M0 0 C 60 30 120 30 190 -6 M170 -22 L192 -6 L168 6"/>`;
const WORDS = ["kenangan kita", "♡ selalu", "hari-hari indah", "♡"];

/** A hand-drawn rectangle around a print (for the sketch that draws itself). */
export function roughRectangle(seed: number, width: number, height: number): string {
  const rnd = random(seed * 97 + 13);
  const points: Array<[number, number]> = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
    [0, 0],
    [width * 0.3, 0],
  ];
  return points
    .map(([x, y], i) => `${i ? "L" : "M"}${round(x + (rnd() - 0.5) * 12)} ${round(y + (rnd() - 0.5) * 12)}`)
    .join(" ");
}

/** Where every print sits on the sheet, and what decorates it. */
export function layoutSheet(count: number): SheetLayout {
  const rows = Math.max(1, Math.ceil(count / COLUMNS));
  const columns = Math.min(COLUMNS, Math.max(count, 1));
  const width = MARGIN * 2 + columns * CELL_X - (CELL_X - PRINT_WIDTH);
  const height = MARGIN * 2 + rows * CELL_Y - (CELL_Y - PRINT_HEIGHT);

  const prints: PrintPlacement[] = [];
  const tapes: PrintPlacement["tape"][] = ["middle", "left", "right"];
  for (let i = 0; i < count; i++) {
    const rnd = random(i * 7919 + 1);
    const row = Math.floor(i / COLUMNS);
    const inRow = i % COLUMNS;
    // Snake order: left→right, then right→left, so the trail never jumps back.
    const column = row % 2 === 0 ? inRow : columns - 1 - inRow;
    prints.push({
      x: Math.round(MARGIN + column * CELL_X + (rnd() - 0.5) * 90),
      y: Math.round(MARGIN + row * CELL_Y + (rnd() - 0.5) * 70),
      rotate: round((rnd() - 0.5) * 10),
      tape: tapes[i % tapes.length],
    });
  }

  const centre = (p: PrintPlacement) => ({ x: p.x + PRINT_WIDTH / 2, y: p.y + PRINT_HEIGHT / 2 });
  const routes = prints.slice(1).map((p, k) => {
    const a = centre(prints[k]);
    const b = centre(p);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const bend = (k % 2 ? 1 : -1) * 140;
    const cx = round((a.x + b.x) / 2 - (dy / length) * bend);
    const cy = round((a.y + b.y) / 2 + (dx / length) * bend);
    return `M${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
  });

  const below: Ornament[] = [];
  const above: Ornament[] = [];
  prints.forEach((p, i) => {
    const rnd = random(i * 104729 + 7);
    const flowers = [
      () => lavender(rnd),
      () => daisy(rnd),
      () => fern(),
      () => eucalyptus(),
      () => babysBreath(rnd),
    ];
    const pick = () => flowers[Math.floor(rnd() * flowers.length)]();
    // A sprig in the gap to the right of the print, and one below it.
    below.push({
      markup: pick(),
      x: p.x + PRINT_WIDTH + 90 + rnd() * 60,
      y: p.y + 260 + rnd() * 120,
      rotate: round((rnd() - 0.5) * 60),
      scale: round(0.95 + rnd() * 0.3),
      dried: true,
    });
    below.push({
      markup: pick(),
      x: p.x + 80 + rnd() * 340,
      y: p.y + PRINT_HEIGHT + 150 + rnd() * 60,
      rotate: round(60 + rnd() * 60) * (rnd() < 0.5 ? -1 : 1),
      scale: round(0.85 + rnd() * 0.3),
      dried: true,
    });
    // Ink, stamps and stains, spread so not every print gets each.
    if (i % 3 === 0) {
      below.push({ markup: coffee(70 + Math.round(rnd() * 30)), x: p.x - 60, y: p.y + PRINT_HEIGHT + 40, rotate: 0, scale: 1, dried: false });
    }
    if (i % 4 === 1) {
      below.push({ markup: STAMP, x: p.x + PRINT_WIDTH + 130, y: p.y + 40, rotate: round((rnd() - 0.5) * 20), scale: 0.9, dried: false });
    }
    if (i % 2 === 0) {
      below.push({
        markup: `<text class="archive-script" font-size="44">${WORDS[(i / 2) % WORDS.length]}</text>`,
        x: p.x + 20,
        y: p.y - 40,
        rotate: round((rnd() - 0.5) * 8),
        scale: 1,
        dried: false,
      });
    } else {
      below.push({ markup: ARROW, x: p.x + PRINT_WIDTH - 120, y: p.y - 50, rotate: round((rnd() - 0.5) * 20), scale: 1, dried: false });
    }
    below.push({ markup: star(rnd), x: p.x + PRINT_WIDTH + 60, y: p.y + 30, rotate: 0, scale: 1, dried: false });
    below.push({ markup: star(rnd, 11), x: p.x - 50, y: p.y + PRINT_HEIGHT - 30, rotate: 0, scale: 1, dried: false });
    // Every third print gets a flower tucked over a corner.
    if (i % 3 === 2) {
      const right = rnd() < 0.5;
      above.push({
        markup: rnd() < 0.5 ? daisy(rnd) : eucalyptus(),
        x: right ? p.x + PRINT_WIDTH - 10 : p.x + 10,
        y: p.y + PRINT_HEIGHT - 10,
        rotate: right ? -140 : 140,
        scale: 0.8,
        dried: true,
      });
    }
  });

  return {
    width,
    height,
    prints,
    routes,
    below,
    above,
    creases: { x: Math.round(width * 0.48), y: Math.round(height * 0.45) },
  };
}
