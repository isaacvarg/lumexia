'use client'
import { Panels } from "@/components/Panels"
import ScanListener from "@/components/Scan/ScanListener"
import SectionTitle from "@/components/Text/SectionTitle"
import useToast from "@/hooks/useToast"
import { scanProblems } from "../_functions/scanProblems"
import { useDiscrepancyActions, useDiscrepancySelection } from "@/store/discrepancySlice"

const ScanPanel = () => {

    const { item } = useDiscrepancySelection()
    const { setSelectedItem } = useDiscrepancyActions()
    const { toast } = useToast()
    const handleScan = async (lotId: string) => {

        const result = await setSelectedItem(lotId);
        if (result !== 'opened') toast(scanProblems[result].title, scanProblems[result].description, 'error')
    }

    return (
        <Panels.Root>

            <SectionTitle size="small">{!item  ? 'Scan To Start' : 'Scan To Switch Items'}</SectionTitle>


            <ScanListener onScanComplete={handleScan} />

        </Panels.Root>
    )
}

export default ScanPanel
