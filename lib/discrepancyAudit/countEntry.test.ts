import test from "node:test";
import assert from "node:assert/strict";
import { emptyCount, isSameCount, pressKey, toCount, typeKey } from "./countEntry";

const press = (keys: string[]) => keys.reduce(pressKey, emptyCount);
const type = (text: string, gapMs: number, start = emptyCount, at = 10_000) =>
  text.split("").reduce((entry, key, i) => typeKey(entry, key, at + i * gapMs), start);

test("on-screen keys build a decimal number", () => {
  assert.equal(toCount(press(["1", "2", ".", "5"])), 12.5);
  assert.equal(press(["."]).value, "0.");
  assert.equal(press(["0", "7"]).value, "7");
  assert.equal(press(["1", ".", "2", "."]).value, "1.2");
  assert.equal(press(["1", "2", "Backspace"]).value, "1");
});

test("an empty entry is not a count of zero", () => {
  assert.equal(toCount(emptyCount), null);
  assert.equal(toCount(press(["0"])), 0);
});

test("entry stops at the stored precision", () => {
  assert.equal(press("1.23456".split("")).value, "1.2345");
});

test("a typed number is accepted", () => {
  const entry = type("42.5", 150);
  assert.equal(entry.value, "42.5");
  assert.equal(entry.isScan, false);
});

test("a scan mid-count leaves the entered number alone", () => {
  const entered = press(["1", "8"]);
  const entry = type("6eb843da-c763-46bf-8e3b-0a47f2721879", 10, entered);
  assert.equal(entry.value, "18");
  assert.equal(entry.isScan, true);
});

test("typing works again after a scan", () => {
  const scanned = type("12345678-c763", 10, press(["1", "8"]));
  assert.equal(typeKey(scanned, "5", 20_000).value, "185");
});

test("counts match at displayed precision", () => {
  assert.equal(isSameCount(0.1 + 0.2, 0.3), true);
  assert.equal(isSameCount(12.5, 12.4999), false);
});
