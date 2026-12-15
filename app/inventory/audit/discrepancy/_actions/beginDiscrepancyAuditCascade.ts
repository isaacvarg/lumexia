'use server'

import { getOnHandByItem } from "@/actions/inventory/inventory/getOnHandByItem"
import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses"
import { discrepancyAuditStatuses } from "@/configs/staticRecords/discrepancyAuditStatuses"
import { itemTypes } from "@/configs/staticRecords/itemTypes"
import { procurementTypes } from "@/configs/staticRecords/procurementTypes"
import { recordStatuses } from "@/configs/staticRecords/recordStatuses"
import { uom } from "@/configs/staticRecords/unitsOfMeasurement"
import prisma from "@/lib/prisma"

const { warehouseSupplies, productionBase, officeSupplies, labSupplies, packaging } = itemTypes
const { purchased } = procurementTypes;


export const beginDiscrepancyAuditCascade = async (itemTypeId: string | null) => {

  // get the items
  const items = await prisma.item.findMany({
    where: {
      itemTypeId: itemTypeId ? itemTypeId : {
        notIn: [
          warehouseSupplies,
          productionBase,
          officeSupplies,
          labSupplies,
          packaging
        ]
      },
      procurementTypeId: purchased,
      recordStatusId: {
        not: recordStatuses.archived
      }
    },
    select: {
      id: true
    }
  });

  // get the item inventories

  const withInventory = await Promise.all(items.map(async (item) => {
    const results = await getOnHandByItem(item.id);


    const lotsCount = results.lots.length;
    const depletedLotsCount = results.lots.filter(l => l.totalQuantityOnHand <= 0).length;

    return {
      ...results,
      lotsCount,
      depletedLotsCount,
    }
  }))


  //create the audit
  const audit = await prisma.discrepancyAudit.create({
    data: {
      ...(itemTypeId && { itemTypeId }),
      statusId: discrepancyAuditStatuses.open,
    }
  });

  //create the audit items
  const defaultItemStatus = discrepancyAuditItemStatuses.notChecked;
  const lb = uom.pounds;
  await Promise.all(withInventory.map(async (item) => {
    const itemResponse = await prisma.discrepancyAuditItem.create({
      data: {
        itemId: item.item?.id || '',
        statusId: defaultItemStatus,
        discrepancyAuditId: audit.id,
        startingTotalQuantity: item.totalQuantityOnHand,
        quantitiesUomId: lb,
        startingLotsCount: item.lotsCount,
        startingDepletedLotsCount: item.depletedLotsCount,
      }
    })

    return itemResponse;
  }));

  return audit;
}
