import PageTitle from "@/components/Text/PageTitle"
import { getUser } from "@/actions/users/getUser"
import { appActions } from "@/actions/app"
import { createConfigLookup } from "@/utils/data/createConfigLookup"
import { redirect } from "next/navigation"
import TabSelector from "./_components/shared/TabSelector"
import TabsContainer from "./_components/shared/TabsContainer"
import CompanySettingsHelper from "./_components/shared/CompanySettingsHelper"
import CompanyInfoForm from "./_components/CompanyInfoForm"
import CompanyImagesForm from "./_components/CompanyImagesForm"
import CoaSettingsForm from "./_components/CoaSettingsForm"

const CompanySettingsPage = async () => {

  // Access control: only system admins may manage company settings.
  const user = await getUser()
  if (!user.roles.isSystemAdmin) {
    redirect('/settings')
  }

  const companyConfigs = await appActions.configs.getByGroup('company')
  const company = createConfigLookup(companyConfigs)
  const imageUrls = await appActions.images.getUrls()

  return (
    <div className="flex flex-col gap-y-6">
      <CompanySettingsHelper />

      <PageTitle>Company Settings</PageTitle>

      <TabSelector />
      <TabsContainer
        info={<CompanyInfoForm company={company} />}
        images={<CompanyImagesForm images={imageUrls} />}
        coa={<CoaSettingsForm company={company} logoUrl={imageUrls.coaLogo} />}
      />
    </div>
  )
}

export default CompanySettingsPage
