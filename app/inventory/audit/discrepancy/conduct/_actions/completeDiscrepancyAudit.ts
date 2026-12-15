'use server'

import prisma from "@/lib/prisma"
import { getUser } from "@/actions/users/getUser"
import { discrepancyAuditStatuses } from "@/configs/staticRecords/discrepancyAuditStatuses"
import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses"
import { discrepancyAuditItemNoteTypes } from "@/configs/staticRecords/discrepancyAuditItemNoteTypes"
import { users } from "@/configs/staticRecords/users"

export const completeDiscrepancyAudit = async (auditId: string) => {

  const user = await getUser()

  return prisma.$transaction(async (tx) => {

    // read here rather than taken from the client, whose list can be stale when several people audit
    const incompleteItems = await tx.discrepancyAuditItem.findMany({
      where: {
        discrepancyAuditId: auditId,
        statusId: discrepancyAuditItemStatuses.notChecked,
      },
      select: {
        id: true,
      }
    });

    // make incomplete notes on audit items
    await tx.discrepancyAuditItemNote.createMany({
      data: incompleteItems.map((item) => ({
        auditItemId: item.id,
        noteTypeId: discrepancyAuditItemNoteTypes.automated,
        userId: users.lumexia,
        content: `This item had a status of incomplete when the discrepancy audit was closed by ${user.name}`
      }))
    });

    // change audit item statuses
    await tx.discrepancyAuditItem.updateMany({
      where: {
        id: {
          in: incompleteItems.map((item) => item.id),
        }
      },
      data: {
        statusId: discrepancyAuditItemStatuses.incomplete,
      }
    });

    // change the status of the audit
    return tx.discrepancyAudit.update({
      where: {
        id: auditId,
      },
      data: {
        statusId: discrepancyAuditStatuses.closed,
      }
    });
  });
}
