import type { PageBox } from "./types";

// Finding a fact's quote on its page when the agent didn't say where it sits, so the review screen can still
// highlight it. Works on the page's text layer: runs of text with their place on the page, as fractions of
// the page from its top left (the same space as PageBox). Scanned pages have no text layer and never match.

export type TextRun = { str: string; x: number; y: number; width: number; height: number };

// Text compared without spacing, case, typographic quotes and dashes, or ligatures: text layers split and
// space words unpredictably, and agents copy quotes with their own spacing.
const fold = (ch: string) =>
  ch
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[‐‑‒–—−]/g, "-");

type Position = { run: number; index: number };

const flatten = (runs: TextRun[]) => {
  let text = "";
  const positions: Position[] = [];
  runs.forEach((run, r) => {
    Array.from(run.str).forEach((ch, index) => {
      if (/\s/.test(ch)) return;
      for (const c of Array.from(fold(ch))) {
        if (/\s/.test(c)) continue;
        text += c;
        positions.push({ run: r, index });
      }
    });
  });
  return { text, positions };
};

const squeeze = (quote: string) => Array.from(quote).filter((ch) => !/\s/.test(ch)).map(fold).join("").replace(/\s/g, "");

// Where the quote's characters are in the page text: the whole quote, or failing that its start and end
// (agents sometimes tidy the middle of a long quote), or one of them alone.
const locate = (text: string, needle: string): [number, number] | null => {
  if (!needle) return null;
  const whole = text.indexOf(needle);
  if (whole >= 0) return [whole, whole + needle.length];
  if (needle.length < 16) return null;
  const size = Math.min(32, Math.floor(needle.length / 2));
  const head = text.indexOf(needle.slice(0, size));
  const tail = head >= 0 ? text.indexOf(needle.slice(-size), head + size) : text.indexOf(needle.slice(-size));
  if (head >= 0 && tail >= 0 && tail + size - head <= needle.length * 1.5) return [head, tail + size];
  if (head >= 0) return [head, head + size];
  if (tail >= 0) return [tail, tail + size];
  return null;
};

// The quote as one box per line of text it covers, or null when the page's text doesn't contain it.
export const findQuote = (runs: TextRun[], quote: string): PageBox[] | null => {
  const { text, positions } = flatten(runs);
  const span = locate(text, squeeze(quote));
  if (!span) return null;

  // the characters covered in each run
  const covered = new Map<number, { from: number; to: number }>();
  for (let i = span[0]; i < span[1]; i++) {
    const { run, index } = positions[i];
    const c = covered.get(run);
    covered.set(run, c ? { from: Math.min(c.from, index), to: Math.max(c.to, index) } : { from: index, to: index });
  }

  const pieces = Array.from(covered.entries()).map(([r, { from, to }]) => {
    const run = runs[r];
    const length = Math.max(Array.from(run.str).length, 1);
    return { x0: run.x + (run.width * from) / length, x1: run.x + (run.width * (to + 1)) / length, y0: run.y, y1: run.y + run.height };
  });

  // pieces on the same line become one box
  const lines: PageBox[] = [];
  for (const p of pieces.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)) {
    const line = lines.find((l) => Math.abs((l.y0 + l.y1) / 2 - (p.y0 + p.y1) / 2) < (p.y1 - p.y0) / 2);
    if (line) {
      line.x0 = Math.min(line.x0, p.x0);
      line.x1 = Math.max(line.x1, p.x1);
      line.y0 = Math.min(line.y0, p.y0);
      line.y1 = Math.max(line.y1, p.y1);
    } else lines.push({ ...p });
  }
  return lines;
};

// One box around several, e.g. to scroll a multi-line quote into view.
export const enclosing = (boxes: PageBox[]): PageBox => ({
  x0: Math.min(...boxes.map((b) => b.x0)),
  y0: Math.min(...boxes.map((b) => b.y0)),
  x1: Math.max(...boxes.map((b) => b.x1)),
  y1: Math.max(...boxes.map((b) => b.y1)),
});
