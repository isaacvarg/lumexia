import itemTypeActions from "@/actions/inventory/itemTypeActions"
import PageWrapper from "@/components/App/PageWrapper"
import NewButton from "./_components/NewButton"
import NewAuditDialog from "./_components/NewAuditDialog"
import { getActiveDiscrepancyAudits } from "./_actions/getActiveDiscrepancyAudits"
import { getDiscrepancyAuditView } from "./_actions/discrepancyAuditView"
import ActiveAudits from "./_components/ActiveAudits"
import ViewSwitch from "./_components/ViewSwitch"
import TabletLanding from "./_components/tablet/TabletLanding"

const DiscrepancyPage = async () => {

    const itemTypes = await itemTypeActions.getAll()
    const activeAudits = await getActiveDiscrepancyAudits();
    const view = await getDiscrepancyAuditView();

    return (
        <PageWrapper pageTitle={'Discrepancy Audit'}>

            {view === 'classic' ? (
                <>
                    <NewAuditDialog itemTypes={itemTypes} />

                    <div className="flex justify-between items-center">

                        <NewButton />
                        <ViewSwitch current={view} />
                    </div>


                    <ActiveAudits actives={activeAudits} />
                </>
            ) : (
                <>
                    <TabletLanding actives={activeAudits} itemTypes={itemTypes} />
                    <div className="flex justify-end">
                        <ViewSwitch current={view} />
                    </div>
                </>
            )}

        </PageWrapper>
    )
}

export default DiscrepancyPage
