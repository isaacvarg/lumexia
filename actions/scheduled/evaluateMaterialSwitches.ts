import prisma from "@/lib/prisma"
import { closeDoneSwitches, findDueForProduct, markSwitchDue } from "@/lib/materialSwitch/due"
import { switchStatuses } from "@/lib/materialSwitch/evaluate"

// Warns the owner as soon as the next batch would be blocked, before anyone runs into it. Also closes finished
// switches and retries Notion tasks that failed.
export const evaluateMaterialSwitches = async () => {
  const products = await prisma.plannedMaterialSwitch.findMany({
    where: { status: switchStatuses.open },
    distinct: ['producesItemId'],
    select: { producesItemId: true },
  })

  for (const { producesItemId } of products) {
    try {
      await closeDoneSwitches(producesItemId)
      const due = await findDueForProduct(producesItemId)
      for (const block of Array.from(due.values())) {
        await markSwitchDue(block.switchId, block)
      }
    } catch (err) {
      console.error(`[evaluateMaterialSwitches] failed for product ${producesItemId}:`, err)
    }
  }
}
