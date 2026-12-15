"use server"

import { discrepancyAuditStatuses } from "@/configs/staticRecords/discrepancyAuditStatuses";
import { recordStatuses } from "@/configs/staticRecords/recordStatuses";
import prisma from "@/lib/prisma"

export const getActiveDiscrepancyAudits = async () => {
  const audits = await prisma.discrepancyAudit.findMany({
    where: {
      statusId: discrepancyAuditStatuses.open,
    },
    include: {
      itemType: true,
      items: {
        where: {
          item: {
            recordStatusId: {
              not: recordStatuses.archived,
            }
          }
        },
        select: {
          statusId: true,
        }
      },
      _count: {
        select: {
          items: true,
        }
      }
    },
  });

  return audits
};

export type ActiveDiscrepancyAudit = Awaited<ReturnType<typeof getActiveDiscrepancyAudits>>[number]
