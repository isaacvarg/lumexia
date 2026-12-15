// Rules for planned material switches. No database access, so they can be tested on their own.
// All quantities are in pounds, like BPR materials.

export const switchStatuses = {
  open: "open",
  completed: "completed",
  cancelled: "cancelled",
} as const;

// Concentrations are floats, so a batch that uses exactly what's left can be off by a rounding error.
const tolerance = 1e-6;

type Line = { itemId: string; concentration: number };

export const requiredByItem = (lines: Line[], batchQuantity: number) => {
  const required = new Map<string, number>();
  for (const line of lines) {
    const quantity = batchQuantity * (line.concentration * 0.01);
    required.set(line.itemId, (required.get(line.itemId) ?? 0) + quantity);
  }
  return required;
};

export const isShort = (required: number, available: number) => required > available + tolerance;

export type DueReason = "stock" | "date";

// The switches a batch can't go ahead of: it uses the old material, and there isn't enough left or the
// switch-by date has come.
export const findDueSwitches = <T extends { fromItemId: string; switchBy: Date | null }>(
  switches: T[],
  required: Map<string, number>,
  available: Map<string, number>,
  now: Date,
) =>
  switches.flatMap((materialSwitch) => {
    const requiredQuantity = required.get(materialSwitch.fromItemId) ?? 0;
    const availableQuantity = available.get(materialSwitch.fromItemId) ?? 0;
    if (requiredQuantity <= 0) return [];

    let reason: DueReason;
    if (isShort(requiredQuantity, availableQuantity)) reason = "stock";
    else if (materialSwitch.switchBy && materialSwitch.switchBy <= now) reason = "date";
    else return [];
    return [{ materialSwitch, requiredQuantity, availableQuantity, reason }];
  });

// Done once every active version uses the new material and none uses the old one.
export const isSwitchDone = (
  materialSwitch: { fromItemId: string; toItemId: string },
  activeVersions: { itemId: string }[][],
) =>
  activeVersions.length > 0 &&
  activeVersions.every(
    (lines) =>
      lines.some((line) => line.itemId === materialSwitch.toItemId) &&
      !lines.some((line) => line.itemId === materialSwitch.fromItemId),
  );
