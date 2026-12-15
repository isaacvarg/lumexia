'use client'
import { useDiscrepancySelection } from "@/store/discrepancySlice"
import ActionsPanel from "./ActionsPanel"
import AuditItemTable from "./AuditItemTable"
import ViewModeStateSetter from "./ViewModeStateSetter"
import AuditStatusPanel from "./AuditStatusPanel"
import dynamic from "next/dynamic"

// apexcharts touches `window` on import, which crashes the server render
const ProgressChart = dynamic(() => import("./ProgressChart"), { ssr: false })

const ViewMode = () => {
    const { mode } = useDiscrepancySelection()

    if (mode !== 'view') return false
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

            <ViewModeStateSetter />

            <ActionsPanel />
            <ProgressChart />
            <AuditStatusPanel />


            <AuditItemTable />

        </div>
    )
}

export default ViewMode
