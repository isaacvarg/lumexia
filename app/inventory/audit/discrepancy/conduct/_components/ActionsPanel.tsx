import { Panels } from "@/components/Panels"
import SectionTitle from "@/components/Text/SectionTitle"
import { useDiscrepancyActions, useDiscrepancySelection } from "@/store/discrepancySlice"
import Alert from "@/components/Alert"
import { useState } from "react"
import useDialog from "@/hooks/useDialog"
import useToast from "@/hooks/useToast"
import { completeDiscrepancyAudit } from "../_actions/completeDiscrepancyAudit"
import { useRouter } from "next/navigation"
import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses"

const ActionsPanel = () => {

  const { setDiscrepancyAppMode, completeItem } = useDiscrepancyActions()
  const { showDialog, resetDialogContext } = useDialog();
  const { toast } = useToast();
  const router = useRouter();
  const { mode, item, auditItems, audit, isCompleting } = useDiscrepancySelection()
  const [missingAuditsCount, setMissingAuditsCount] = useState<number>(0)

  const handleModeClick = () => {
    if (mode === 'view') {
      setDiscrepancyAppMode('item')
      return;
    }
    setDiscrepancyAppMode('view')
  }

  const completeDiscrepancyAuditConfirmation = async () => {

    if (!audit) return;
    await completeDiscrepancyAudit(audit.id)
    router.push('/inventory/audit')
  }

  const handleDiscrepancyAuditClose = () => {
    const incompletes = auditItems.filter(i => i.statusId === discrepancyAuditItemStatuses.notChecked);

    if (incompletes.length !== 0) {
      setMissingAuditsCount(incompletes.length);
      showDialog('completeAuditAlert')
      return;
    }

    completeDiscrepancyAuditConfirmation();

  }

  const handleCompleteItem = async () => {
    if (!item) return;
    const name = item.item.name;
    const isCompleted = await completeItem();

    if (!isCompleted) {
      toast('Not completed', `${name} could not be marked as audited. Please try again.`, 'error')
      return;
    }

    // back to the scan prompt, ready for the next item
    window.scrollTo({ top: 0 })
  }

  return (
    <Panels.Root>
      <Alert.Root identifier='completeAuditAlert'>
        <Alert.Content
          title="Not All Items Audited"
          action={() => completeDiscrepancyAuditConfirmation()}
          actionLabel="Close Anyway"
          actionColor="warning"
          cancelAction={() => resetDialogContext()}
        >
          It looks like there is still {missingAuditsCount} items that have yet to be audited.
        </Alert.Content>
      </Alert.Root>

      <SectionTitle size="small">Actions</SectionTitle>

      <div className="grid grid-cols-1 gap-4">

        {(item && mode === 'item') && <button className="btn btn-success btn-lg" disabled={isCompleting} onClick={() => handleCompleteItem()}>Complete Audit For Item</button>}
        <button className="btn btn-lg" onClick={() => handleModeClick()} >{mode === 'item' ? 'View Audit Progress' : 'Conduct Audit'}</button>

        {mode === 'view' && <button onClick={() => handleDiscrepancyAuditClose()} className="btn btn-error" >Close Entire Discrepancy Audit</button>}




      </div>


    </Panels.Root>
  )
}

export default ActionsPanel
