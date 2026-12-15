"use server"

import { purchaseOrderStatuses } from "@/configs/staticRecords/purchaseOrderStatuses";
import prisma from "@/lib/prisma";
import { createActivityLog } from "@/utils/auxiliary/createActivityLog";

export type RemoveLineItemResult = 'removed' | 'received' | 'missing';

export const removeLineItem = async (poItemId: string): Promise<RemoveLineItemResult> => {

  const line = await prisma.purchaseOrderItem.findUnique({
    where: { id: poItemId },
    include: {
      item: { select: { name: true } },
      _count: { select: { receiptLines: true } },
    }
  });

  if (!line) return 'missing';

  // a line added to an already received PO takes on its status, so an empty one hasn't actually been received
  const hasReceivedStatus = line.purchaseOrderStatusId === purchaseOrderStatuses.received && line.quantity > 0;
  if (line.lotId || line._count.receiptLines > 0 || hasReceivedStatus) return 'received';

  // repeats the lot and receipt checks so a line received in the meantime is kept;
  // deleting nothing means rolling the details back too
  const isRemoved = await prisma.$transaction(async (tx) => {
    await tx.purchaseOrderItemDetail.deleteMany({ where: { poItemId } });
    const { count } = await tx.purchaseOrderItem.deleteMany({
      where: { id: poItemId, lotId: null, receiptLines: { none: {} } },
    });
    if (count === 0) throw new LineChangedError();
    return true;
  }).catch((error) => {
    if (error instanceof LineChangedError) return false;
    throw error;
  });

  if (!isRemoved) {
    const stillExists = await prisma.purchaseOrderItem.count({ where: { id: poItemId } });
    return stillExists ? 'received' : 'missing';
  }

  await createActivityLog('Remove Order Item', 'purchaseOrder', line.purchaseOrderId, { context: `${line.item.name} was removed` })

  return 'removed';
}

class LineChangedError extends Error { }
