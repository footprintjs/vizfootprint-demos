import { colors, type Recipe } from '../contract.js';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function overlaps(a: Box, b: Box) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/** Place a word and its dot as one rectangle, preferring the nearest free edge to the center. */
function place(boxes: Box[], w: number, h: number, width: number, height: number) {
  const x0 = (width - w) / 2,
    y0 = (height - h) / 2;
  const xs = [x0, ...boxes.flatMap((b) => [b.left - w, b.right])];
  const ys = [y0, ...boxes.flatMap((b) => [b.top - h, b.bottom])];
  let best: Box | undefined;
  let distance = Infinity;
  for (const left of xs) {
    if (left < 5 || left + w > width - 5) continue;
    for (const top of ys) {
      if (top < 5 || top + h > height - 5) continue;
      const score = ((left - x0) / width) ** 2 + ((top - y0) / height) ** 2;
      if (score >= distance) continue;
      const candidate = { left, top, right: left + w, bottom: top + h };
      if (boxes.some((b) => overlaps(b, candidate))) continue;
      best = candidate;
      distance = score;
    }
  }
  return best;
}

const counts = [
  ['harbor', 34],
  ['pier', 30],
  ['ferry', 26],
  ['sunset', 23],
  ['walk', 20],
  ['boats', 18],
  ['cove', 15],
  ['reef', 14],
  ['gulls', 13],
  ['beach', 12],
  ['sand', 10],
  ['wind', 8],
  ['sail', 7],
  ['surf', 6],
  ['tide', 5],
  ['bay', 4],
] as const;

export function cloud(width: number, height: number, edited: boolean) {
  const words = counts.map(([label, n], i) => ({
    label,
    value: edited && label === 'cove' ? n + 18 : n,
    color: colors[i % colors.length]!,
  }));
  const boxes: Box[] = [];
  // Keep point order fixed even when the edit changes placement order.
  const placed = new Map<string, Box>();
  const scale = Math.min(width / 360, 1.3);
  const size = (n: number) => Math.round((13 + n) * scale);
  for (const word of [...words].sort((a, b) => b.value - a.value)) {
    const font = size(word.value);
    const letters = word.label.replace(/[ilt]/g, '').length;
    const length = Math.ceil(font * (letters * 0.56 + (word.label.length - letters) * 0.28));
    const box = place(boxes, length + 34, Math.max(28, font + 6), width, height);
    if (box) {
      boxes.push(box);
      placed.set(word.label, box);
    }
  }
  return words.flatMap((word) => {
    const box = placed.get(word.label);
    return box ? [{ ...word, box, font: size(word.value) }] : [];
  });
}

export default {
  title: 'Word cloud',
  unit: 'mentions',
  encoding:
    'Larger words appear more often in harbor visitors’ comments. Each dot gives the total number of mentions of the word beside it.',
  edit: 'Add 18 mentions of cove',
  draw({ width, height, edited }) {
    const words = cloud(width, height, edited);
    const points = words.map(({ label, value, color, box }) => ({
      label,
      value,
      color,
      x: box.left + 12,
      y: (box.top + box.bottom) / 2,
    }));
    const drawing = words.map(({ label, box, font, color }) => (
      <text
        key={label}
        fontFamily="Arial, sans-serif"
        fontSize={font}
        fontWeight={700}
        fill={color}
        x={box.left + 28}
        y={(box.top + box.bottom) / 2 + font * 0.31}
        textLength={box.right - box.left - 34}
        lengthAdjust="spacingAndGlyphs"
      >
        {label}
      </text>
    ));
    return {
      points,
      drawing,
      omitted: counts.length - words.length,
      note: 'These are aggregate word counts. Color and position help separate words and carry no additional data.',
    };
  },
} satisfies Recipe;
