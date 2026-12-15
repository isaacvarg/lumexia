import { Prisma } from "@prisma/client";
import { bprBomLineStatuses } from "@/configs/staticRecords/bprBomLineStatuses";
import { uom } from "@/configs/staticRecords/unitsOfMeasurement";
import { recordStatuses } from "@/configs/staticRecords/recordStatuses";

// Copies the MBPR's materials to a new BPR as pounds. batchQuantity is assumed to be in pounds.
export const createBprBom = async (
  tx: Prisma.TransactionClient,
  bprId: string,
  mbprId: string,
  batchQuantity: number,
) => {
  const lines = await tx.billOfMaterial.findMany({
    where: { mbprId, recordStatusId: { not: recordStatuses.archived } },
  });

  await tx.bprBillOfMaterials.createMany({
    data: lines.map((line) => ({
      bprId,
      bomId: line.id,
      quantity: batchQuantity * (line.concentration * 0.01),
      uomId: uom.pounds,
      statusId: bprBomLineStatuses.pending,
    })),
  });
};
