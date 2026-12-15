import { fractionalDigits } from "@/configs/data/fractionalDigits";

// State of the number being entered on the tablet count pad. Entry comes from the on-screen keys or a
// keyboard. A handheld scanner is also a keyboard, so a label scanned mid-count must not become digits.
export type CountEntry = {
  value: string;
  // value before the current run of fast keystrokes, restored if the run turns out to be a scan
  valueBeforeBurst: string;
  lastKeyAt: number;
  isScan: boolean;
};

const BURST_GAP_MS = 300;
const MAX_WHOLE_DIGITS = 9;

export const emptyCount: CountEntry = { value: "", valueBeforeBurst: "", lastKeyAt: 0, isScan: false };

const append = (value: string, key: string) => {
  if (key === ".") {
    if (value.includes(".")) return value;
    return value === "" ? "0." : `${value}.`;
  }

  const [whole, fraction] = value.split(".");
  if (fraction !== undefined) return fraction.length >= fractionalDigits.weight ? value : value + key;
  if (whole === "0") return key;
  return whole.length >= MAX_WHOLE_DIGITS ? value : value + key;
};

// on-screen keys
export const pressKey = (entry: CountEntry, key: string): CountEntry => {
  const value = key === "Backspace" ? entry.value.slice(0, -1) : append(entry.value, key);
  return { ...emptyCount, value };
};

// keyboard or scanner; `key` is a single character or "Backspace"
export const typeKey = (entry: CountEntry, key: string, now: number): CountEntry => {
  if (key === "Backspace") return pressKey(entry, key);

  const isSameBurst = now - entry.lastKeyAt < BURST_GAP_MS;
  const valueBeforeBurst = isSameBurst ? entry.valueBeforeBurst : entry.value;

  if ((isSameBurst && entry.isScan) || !/^[0-9.]$/.test(key)) {
    return { value: valueBeforeBurst, valueBeforeBurst, lastKeyAt: now, isScan: true };
  }

  return { value: append(entry.value, key), valueBeforeBurst, lastKeyAt: now, isScan: false };
};

export const toCount = (entry: CountEntry): number | null => {
  const count = parseFloat(entry.value);
  return Number.isFinite(count) ? count : null;
};

// Recorded quantities are sums of floats, so compare at the precision people see.
export const isSameCount = (a: number, b: number) =>
  Math.abs(a - b) < 0.5 * 10 ** -fractionalDigits.weight;
