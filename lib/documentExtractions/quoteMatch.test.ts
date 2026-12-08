import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { enclosing, findQuote, type TextRun } from "./quoteMatch";

// A page as a text layer gives it: runs split mid-sentence, with their own spacing.
const runs: TextRun[] = [
  { str: "SECTION 9: Physical and chemical properties", x: 0.1, y: 0.1, width: 0.5, height: 0.02 },
  { str: "Flash point:", x: 0.1, y: 0.3, width: 0.12, height: 0.02 },
  { str: " 93 °C (closed", x: 0.25, y: 0.3, width: 0.14, height: 0.02 },
  { str: "cup)", x: 0.1, y: 0.33, width: 0.04, height: 0.02 },
  { str: "Boiling point: 180 – 190 °C", x: 0.1, y: 0.4, width: 0.27, height: 0.02 },
];

describe("findQuote", () => {
  it("finds a quote split over runs and lines, one box per line", () => {
    const boxes = findQuote(runs, "Flash point: 93 °C (closed cup)");
    assert.ok(boxes);
    assert.equal(boxes.length, 2);
    assert.equal(boxes[0].y0, 0.3);
    assert.equal(boxes[0].x0, 0.1);
    assert.ok(Math.abs(boxes[0].x1 - 0.39) < 1e-9);
    assert.equal(boxes[1].y0, 0.33);
  });

  it("ignores spacing, case and dash styles", () => {
    assert.ok(findQuote(runs, "boiling point:180-190 °c"));
  });

  it("covers only the matched part of a run", () => {
    const [box] = findQuote(runs, "180 – 190")!;
    assert.ok(box.x0 > 0.1 && box.x1 < 0.37);
  });

  it("falls back to the start and end of a long quote the agent tidied", () => {
    const boxes = findQuote(runs, "SECTION 9: Physical & chemical properties");
    assert.deepEqual(boxes?.map((b) => b.y0), [0.1]);
  });

  it("returns null when the page doesn't contain the quote", () => {
    assert.equal(findQuote(runs, "Melting point: 12 °C"), null);
    assert.equal(findQuote([], "Flash point"), null);
  });
});

describe("enclosing", () => {
  it("wraps several boxes", () => {
    assert.deepEqual(enclosing([{ x0: 0.1, y0: 0.3, x1: 0.4, y1: 0.32 }, { x0: 0.1, y0: 0.33, x1: 0.15, y1: 0.35 }]), { x0: 0.1, y0: 0.3, x1: 0.4, y1: 0.35 });
  });
});
