"use server"

import prisma from "@/lib/prisma"

// The materials a batch uses in one step, from the batch's own list rather than the MBPR's current BOM.
// Includes materials deleted from the MBPR after the batch was created, because the batch still uses them.
export const getBprBomByStep = async (bprId: string, batchStepId: string) => {
  const lines = await prisma.bprBillOfMaterials.findMany({
    where: {
      bprId,
      bom: { stepId: batchStepId },
    },
    select: {
      id: true,
      bom: {
        select: {
          identifier: true,
          item: {
            select: {
              name: true,
              aliases: { select: { name: true } },
            },
          },
        },
      },
    },
  })

  return lines
    .map(({ id, bom }) => ({
      id,
      identifier: bom.identifier,
      itemName: bom.item.name,
      aliases: bom.item.aliases.map((alias) => alias.name).join(", "),
    }))
    .sort((a, b) => a.identifier.localeCompare(b.identifier, undefined, { numeric: true }))
}

export type BprStepMaterial = Awaited<ReturnType<typeof getBprBomByStep>>[number]
