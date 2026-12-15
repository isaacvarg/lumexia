"use server"

import prisma from "@/lib/prisma"
import { getLotsByItem } from "../auxiliary/getLotsByItem"
import { allocatedBprStatusIds, softAllocatedBprStatusIds } from "@/lib/bpr/allocation"
import { recordStatuses } from "@/configs/staticRecords/recordStatuses";
import { getOnOrderQuantity } from "./getOnOrderQuantity";


export const getInventory = async (itemId: string) => {

  const item = await prisma.item.findFirst({
    where: {
      id: itemId,
      recordStatusId: {
        not: recordStatuses.archived
      },
    },
    include: {
      inventoryUom: true
    }
  })
  const lots = await getLotsByItem(itemId);

  const allocated = await prisma.bprBillOfMaterials.findMany({
    where: {
      bom: {
        itemId,
      },
      bpr: {
        bprStatusId: { in: allocatedBprStatusIds }
      }
    },
    include: {
      bpr: {
        include: {
          mbpr: {
            include: {
              producesItem: true,
            }
          },
          status: true
        }
      },
      bom: true,
      uom: true,
    }
  })

  const softAllocated = await prisma.bprBillOfMaterials.findMany({
    where: {
      bom: {
        itemId,
      },
      bpr: {
        bprStatusId: { in: softAllocatedBprStatusIds },
      }
    }
  })

  const purchases = await prisma.purchaseOrderItem.findMany({
    where: {
      itemId,
    },
    orderBy: {
      purchaseOrders: {
        referenceCode: 'desc',
      },
    },
    include: {
      purchaseOrders: {
        include: {
          status: true
        }
      },
      purchaseOrderStatus: true
    },
    take: 5
  })

  const totalOnHand = lots.reduce(
    (accumulator: number, current: any) => accumulator + current.totalQuantityOnHand, 0
  );

  const totalQuantityAllocated = allocated.reduce((accumulator: number, current: any) => accumulator + current.quantity, 0)

  const totalQuantitySoftAllocated = softAllocated.reduce((accumulator: number, current: any) => accumulator + current.quantity, 0)

  const totalQuantityAvailable = totalOnHand - totalQuantityAllocated;

  const totalQuantitySoftAvailability = totalOnHand - totalQuantityAllocated - totalQuantitySoftAllocated;

  const totalQuantityOnOrder = await getOnOrderQuantity(itemId);


  return {
    item,
    lots,
    purchases,
    totalQuantityOnHand: totalOnHand,
    allocated,
    totalQuantityAllocated,
    totalQuantitySoftAllocated,
    totalQuantityAvailable,
    totalQuantitySoftAvailability,
    totalQuantityOnOrder,
  }

}

export type Inventory = Awaited<ReturnType<typeof getInventory>>

