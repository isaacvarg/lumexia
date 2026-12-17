'use server'

import prisma from "@/lib/prisma"
import { visibleBomArchives } from "@/lib/pricing/bomArchiveFilter"

export const getProducedPricingByItem = async (itemId: string) => {

    const examinations = await prisma.pricingExamination.findMany({
        where: {
            examinedItemId: itemId,
        },
        include: {
            producedPricingDataArchives: true,
            BomPricingDataArchive: {
                where: visibleBomArchives,
                include: {
                    item: true
                }
            }

        },
    })


    return examinations

};

export type ProducedPricingExaminationForDashboard = Awaited<ReturnType<typeof getProducedPricingByItem>>[number]


