'use server'

import { getOnHandByItem } from "@/actions/inventory/inventory/getOnHandByItem";
import { purchaseOrderStatuses } from "@/configs/staticRecords/purchaseOrderStatuses";
import { recordStatuses } from "@/configs/staticRecords/recordStatuses";
import prisma from "@/lib/prisma"

// An item has one audit item row per discrepancy audit it was ever part of, so the lookup must be
// scoped to the audit being conducted. Returns null when the item isn't part of that audit.
export const getDisrepancyItem = async (itemId: string, auditId: string) => {

  const item = await prisma.discrepancyAuditItem.findFirst({
    where: {
      itemId,
      discrepancyAuditId: auditId,
      item: {
        recordStatusId: {
          not: recordStatuses.archived
        }
      }
    },
    include: {
      notes: {
        include: {
          noteType: true,
          user: true,
        }
      },
      item: true,
      status: true,
      discrepancyAuditItemTransaction: {
        include: {
          transaction: {
            include: {
              user: true
            }
          },

        },
        orderBy: {
          createdAt: 'desc'
        }
      }
    }
  });

  if (!item) return null;

  const inventory = await getOnHandByItem(item.itemId);
  const lastInventoryAudit = inventory.lastAudited;

  // across every discrepancy audit, not only this one
  const lastDiscrepancyAudit = await prisma.discrepancyAuditItemTransaction.findFirst({
    where: {
      auditItem: {
        itemId: item.itemId,
      }
    },
    include: {
      transaction: {
        include: {
          user: true
        }
      },
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  const lastPo = await prisma.purchaseOrderItem.findFirst({
    where: {
      itemId: item.item.id,
      purchaseOrderStatusId: purchaseOrderStatuses.received,
    },
    include: {
      purchaseOrders: true,

    },
    orderBy: {
      updatedAt: 'desc',
    },
  });

  return {
    ...item,
    lots: inventory.lots,
    lastPo,
    lastInventoryAudit,
    lastDiscrepancyAudit,
  }

}


export type DiscrepancyItem = NonNullable<Awaited<ReturnType<typeof getDisrepancyItem>>>
