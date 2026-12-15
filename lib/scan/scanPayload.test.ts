import test from "node:test";
import assert from "node:assert/strict";
import { findScanPayload } from "./scanPayload";

const id = "6eb843da-c763-46bf-8e3b-0a47f2721879";

test("finds a payload on its own, with or without a type", () => {
  assert.equal(findScanPayload(id), id);
  assert.equal(findScanPayload(`lot:${id}`), `lot:${id}`);
  assert.equal(findScanPayload(`sample:${id} `), `sample:${id}`);
});

test("drops characters typed before the scan", () => {
  assert.equal(findScanPayload(`.5${id}`), id);
  assert.equal(findScanPayload(`wax lot:${id}`), `lot:${id}`);
});

test("returns null when there is no payload", () => {
  assert.equal(findScanPayload("espresso"), null);
  assert.equal(findScanPayload(""), null);
});
