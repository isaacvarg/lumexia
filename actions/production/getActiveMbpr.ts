"use server"

import { recordStatuses } from "@/configs/staticRecords/recordStatuses";
import prisma from "@/lib/prisma"

export const getActiveMbpr = async (itemId: string) => {

  const mbpr = await prisma.masterBatchProductionRecord.findFirstOrThrow({
    where: {
      producesItemId: itemId,
      recordStatusId: recordStatuses.active,
    },
    include: {
      producesItem: true,
      BatchSize: {
        include: {
          recordStatus: true,
        }
      },
      BillOfMaterial: { where: { recordStatusId: { not: recordStatuses.archived } } },
    }
  });

  return mbpr
};

export type ActiveMbpr = Awaited<ReturnType<typeof getActiveMbpr>>
