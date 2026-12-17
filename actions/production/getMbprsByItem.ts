"use server"

import { recordStatuses } from "@/configs/staticRecords/recordStatuses";
import prisma from "@/lib/prisma"

export const getMbprsByItem = async (itemId: string) => {
   
    const mbprs = await prisma.masterBatchProductionRecord.findMany({
        where: {
            producesItemId: itemId,
        },
        include: {
            BatchSize: true,
            BillOfMaterial: { where: { recordStatusId: { not: recordStatuses.archived } } },
        }
    });

    return mbprs
};

export type MbprByItem = Awaited<ReturnType<typeof getMbprsByItem>>[number]
