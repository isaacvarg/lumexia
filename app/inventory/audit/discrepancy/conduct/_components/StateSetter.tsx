'use client'

import { useDiscrepancyActions, useDiscrepancySelection } from "@/store/discrepancySlice"
import { useEffect } from "react"

const StateSetter = ({ auditId }: { auditId: string }) => {

    const { item } = useDiscrepancySelection()
    const { getNoteTypes, getNotes, getDiscrepancyAudit, reset } = useDiscrepancyActions()

    useEffect(() => {
        getDiscrepancyAudit(auditId)

        // the store outlives the page: don't carry an item or its quantities into the next visit
        return () => reset()
    }, [auditId, getDiscrepancyAudit, reset])

    useEffect(() => {
        getNotes()
    }, [item, getNotes])

    useEffect(() => {
        getNoteTypes()
    }, [getNoteTypes])

    return false
}

export default StateSetter
