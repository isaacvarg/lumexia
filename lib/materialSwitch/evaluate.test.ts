import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { findDueSwitches, isShort, isSwitchDone, requiredByItem } from "./evaluate";

const euxyl = "euxyl";
const endiguard = "endiguard";
const now = new Date("2026-12-15T12:00:00Z");
const pomade = { id: "s1", fromItemId: euxyl, toItemId: endiguard, switchBy: null as Date | null };

const due = (batchQuantity: number, available: number, lines = [{ itemId: euxyl, concentration: 1 }], switchBy: Date | null = null) =>
  findDueSwitches([{ ...pomade, switchBy }], requiredByItem(lines, batchQuantity), new Map([[euxyl, available]]), now);

describe("planned material switches", () => {
  it("allows a batch the old material still covers", () => {
    assert.equal(due(1000, 14).length, 0);
    assert.equal(due(1400, 14).length, 0);
  });

  it("is due before stock reaches zero", () => {
    const [block] = due(1000, 3);
    assert.equal(block.materialSwitch.id, "s1");
    assert.equal(block.requiredQuantity, 10);
    assert.equal(block.availableQuantity, 3);
    assert.equal(block.reason, "stock");
  });

  it("is due from the switch-by date even with plenty of stock", () => {
    const uses = [{ itemId: euxyl, concentration: 1 }];
    assert.equal(due(1000, 500, uses, new Date("2026-12-16T00:00:00Z")).length, 0);
    assert.equal(due(1000, 500, uses, now)[0].reason, "date");
    assert.equal(due(1000, 500, [{ itemId: endiguard, concentration: 1 }], now).length, 0);
  });

  it("is due before the switch-by date if stock runs out first", () => {
    const uses = [{ itemId: euxyl, concentration: 1 }];
    assert.equal(due(1000, 3, uses, new Date("2027-01-01T00:00:00Z"))[0].reason, "stock");
  });

  it("still allows a smaller batch that fits what's left", () => {
    assert.equal(due(300, 3).length, 0);
  });

  it("is due when stock is committed past zero or there is none on record", () => {
    assert.equal(due(1000, -5).length, 1);
    assert.equal(findDueSwitches([pomade], requiredByItem([{ itemId: euxyl, concentration: 1 }], 10), new Map(), now).length, 1);
  });

  it("ignores batches that don't use the old material", () => {
    assert.equal(due(1000, 0, [{ itemId: endiguard, concentration: 1 }]).length, 0);
  });

  it("adds up a material used in several steps", () => {
    const lines = [{ itemId: euxyl, concentration: 0.6 }, { itemId: euxyl, concentration: 0.4 }];
    assert.equal(due(1000, 9, lines).length, 1);
    assert.equal(due(1000, 10, lines).length, 0);
  });

  it("doesn't block on a rounding error", () => {
    assert.equal(isShort(0.1 + 0.2, 0.3), false);
  });

  it("is done only when every active version has changed over", () => {
    const oldVersion = [{ itemId: euxyl }];
    const newVersion = [{ itemId: endiguard }];
    assert.equal(isSwitchDone(pomade, [newVersion]), true);
    assert.equal(isSwitchDone(pomade, [oldVersion]), false);
    assert.equal(isSwitchDone(pomade, [newVersion, oldVersion]), false);
    assert.equal(isSwitchDone(pomade, [[...newVersion, ...oldVersion]]), false);
    assert.equal(isSwitchDone(pomade, [[{ itemId: "other" }]]), false);
    assert.equal(isSwitchDone(pomade, []), false);
  });
});
