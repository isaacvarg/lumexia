'use server'

import { recordStatuses } from "@/configs/staticRecords/recordStatuses";
import prisma from "@/lib/prisma"

// Only what the tablet worklist shows. getAllDiscrepancyAuditItems also loads every lot and transaction
// of every item, which is too slow to run between scans.
export const getAuditWorklist = async (auditId: string) => {
  return prisma.discrepancyAuditItem.findMany({
    where: {
      discrepancyAuditId: auditId,
      item: {
        recordStatusId: {
          not: recordStatuses.archived
        }
      }
    },
    select: {
      id: true,
      itemId: true,
      statusId: true,
      item: {
        select: {
          name: true,
          referenceCode: true,
        }
      }
    },
    orderBy: {
      item: {
        name: 'asc',
      }
    }
  });
}

export type AuditWorklistItem = Awaited<ReturnType<typeof getAuditWorklist>>[number]
