import PageWrapper from "@/components/App/PageWrapper"
import StateSetter from "./_components/StateSetter"
import Main from "./_components/Main"
import ViewMode from "./_components/ViewMode"
import TabletConduct from "./_components/tablet/TabletConduct"
import ViewSwitch from "../_components/ViewSwitch"
import { getDiscrepancyAuditView } from "../_actions/discrepancyAuditView"

const ConductDiscrepancyAuditPage = async ({ searchParams }: { searchParams: { id: string } }) => {

    const view = await getDiscrepancyAuditView()

    return (
        <>
            {/* shared by both views, so an open item survives switching between them */}
            <StateSetter auditId={searchParams.id} />

            {view === 'classic' ? (
                <PageWrapper pageTitle={'Conduct Discrepancy Audit'}>

                    <div className="flex justify-end">
                        <ViewSwitch current={view} />
                    </div>

                    <Main />
                    <ViewMode />

                </PageWrapper>
            ) : (
                <TabletConduct />
            )}
        </>
    )
}

export default ConductDiscrepancyAuditPage
