'use server'

import prisma from "@/lib/prisma"
import { createNote } from "./createNote"
import { getUser } from "@/actions/users/getUser"
import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses"
import { discrepancyAuditItemNoteTypes } from "@/configs/staticRecords/discrepancyAuditItemNoteTypes"
import { users } from "@/configs/staticRecords/users"

export const completeAuditItem = async (auditItemId: string) => {

  const user = await getUser()

  // change status
  const response = await prisma.discrepancyAuditItem.update({
    where: {
      id: auditItemId,
    },
    data: {
      statusId: discrepancyAuditItemStatuses.audited,
    },
    include: {
      item: true,
    }
  })


  // make a note
  await createNote({
    auditItemId,
    userId: users.lumexia,
    noteTypeId: discrepancyAuditItemNoteTypes.automated,
    content: `${user.name} completed the audit of the ${response.item.name}`
  });

  return response;
}
