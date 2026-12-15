import { Prisma } from "@prisma/client";
import { uom } from "@/configs/staticRecords/unitsOfMeasurement";
import { recordStatuses } from "@/configs/staticRecords/recordStatuses";
import {
  allocatedBprStatusIds,
  softAllocatedBprStatusIds,
  unrecordedConsumptionBprStatusIds,
} from "@/lib/bpr/allocation";
import { DueReason, findDueSwitches, requiredByItem, switchStatuses } from "./evaluate";

type Db = Prisma.TransactionClient;

// Serializable, so server actions can return it to the browser.
export type MaterialSwitchBlock = {
  switchId: string;
  productName: string;
  fromItemName: string;
  toItemName: string;
  concentration: number;
  ownerId: string;
  ownerName: string;
  requiredQuantity: number;
  availableQuantity: number;
  reason: DueReason;
};

export class MaterialSwitchBlockedError extends Error {
  constructor(public blocks: MaterialSwitchBlock[]) {
    super(
      `Blocked by a planned material switch: ${blocks
        .map((b) => `${b.productName} must change from ${b.fromItemName} to ${b.toItemName}`)
        .join("; ")}.`,
    );
    this.name = "MaterialSwitchBlockedError";
  }
}

// Held until the transaction ends, so two requests can't both claim the last of a material.
export const lockMaterialSwitches = (tx: Db) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('planned_material_switches'))`;

// Pounds per unit, for the units with a standard conversion to pounds.
export const getPoundFactors = async (db: Db) => {
  const conversions = await db.unitOfMeasurementConversion.findMany({
    where: { OR: [{ uomAId: uom.pounds }, { uomBId: uom.pounds }] },
  });
  const factors = new Map<string, number>([[uom.pounds, 1]]);
  for (const c of conversions) {
    if (c.uomBId === uom.pounds) factors.set(c.uomAId, c.conversionFactor);
    else factors.set(c.uomBId, 1 / c.conversionFactor);
  }
  return factors;
};

// A lot in a unit that can't be converted is left out: better to block than to count stock we can't measure.
const getOnHandPounds = async (db: Db, itemId: string) => {
  const [lots, factors] = await Promise.all([
    db.lot.findMany({
      where: { itemId },
      select: {
        uomId: true,
        initialQuantity: true,
        transactions: { select: { amount: true, transactionType: { select: { deduction: true } } } },
      },
    }),
    getPoundFactors(db),
  ]);

  return lots.reduce((total, lot) => {
    const onHand = lot.transactions.reduce(
      (sum, t) => sum + (t.transactionType.deduction ? -t.amount : t.amount),
      lot.initialQuantity,
    );
    return total + onHand * (factors.get(lot.uomId) ?? 0);
  }, 0);
};

// On hand minus what other batches hold. A new batch comes after every existing one, drafts included. A
// draft being queued only comes after confirmed batches, so two drafts can't block each other.
export const getAvailablePounds = async (
  db: Db,
  itemId: string,
  options: { countDrafts: boolean; excludeBprId?: string },
) => {
  const statusIds = [
    ...allocatedBprStatusIds,
    ...unrecordedConsumptionBprStatusIds,
    ...(options.countDrafts ? softAllocatedBprStatusIds : []),
  ];

  const [onHand, committed] = await Promise.all([
    getOnHandPounds(db, itemId),
    db.bprBillOfMaterials.aggregate({
      _sum: { quantity: true },
      where: {
        bom: { itemId },
        bpr: { bprStatusId: { in: statusIds } },
        ...(options.excludeBprId ? { bprId: { not: options.excludeBprId } } : {}),
      },
    }),
  ]);

  return onHand - (committed._sum.quantity ?? 0);
};

const findBlocks = async (
  db: Db,
  producesItemId: string,
  required: Map<string, number>,
  options: { countDrafts: boolean; excludeBprId?: string },
): Promise<MaterialSwitchBlock[]> => {
  const switches = await db.plannedMaterialSwitch.findMany({
    where: {
      producesItemId,
      status: switchStatuses.open,
      fromItemId: { in: Array.from(required.keys()) },
      ...(options.excludeBprId ? { overrides: { none: { bprId: options.excludeBprId } } } : {}),
    },
    include: { producesItem: true, fromItem: true, toItem: true, owner: true },
  });
  if (switches.length === 0) return [];

  const available = new Map<string, number>();
  for (const s of switches) {
    available.set(s.fromItemId, await getAvailablePounds(db, s.fromItemId, options));
  }

  return findDueSwitches(switches, required, available, new Date()).map(
    ({ materialSwitch: s, requiredQuantity, availableQuantity, reason }) => ({
      switchId: s.id,
      productName: s.producesItem.name,
      fromItemName: s.fromItem.name,
      toItemName: s.toItem.name,
      concentration: s.concentration,
      ownerId: s.ownerId,
      ownerName: s.owner.name ?? "The switch owner",
      requiredQuantity,
      availableQuantity,
      reason,
    }),
  );
};

export const findBlocksForNewBatch = async (db: Db, mbprId: string, batchQuantity: number) => {
  const mbpr = await db.masterBatchProductionRecord.findUniqueOrThrow({
    where: { id: mbprId },
    select: {
      producesItemId: true,
      BillOfMaterial: {
        where: { recordStatusId: { not: recordStatuses.archived } },
        select: { itemId: true, concentration: true },
      },
    },
  });
  return findBlocks(db, mbpr.producesItemId, requiredByItem(mbpr.BillOfMaterial, batchQuantity), {
    countDrafts: true,
  });
};

export const findBlocksForBpr = async (db: Db, bprId: string) => {
  const bpr = await db.batchProductionRecord.findUniqueOrThrow({
    where: { id: bprId },
    select: {
      mbpr: { select: { producesItemId: true } },
      BprBillOfMaterials: { select: { quantity: true, bom: { select: { itemId: true } } } },
    },
  });

  const required = new Map<string, number>();
  for (const line of bpr.BprBillOfMaterials) {
    required.set(line.bom.itemId, (required.get(line.bom.itemId) ?? 0) + line.quantity);
  }

  return findBlocks(db, bpr.mbpr.producesItemId, required, { countDrafts: false, excludeBprId: bprId });
};

export const recordOverrides = (
  db: Db,
  blocks: MaterialSwitchBlock[],
  override: { bprId: string; userId: string; reason: string },
) =>
  db.plannedMaterialSwitchOverride.createMany({
    data: blocks.map((b) => ({ switchId: b.switchId, ...override })),
    skipDuplicates: true,
  });
