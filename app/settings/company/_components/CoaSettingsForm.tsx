'use client'
import Card from "@/components/Card"
import { useAppForm } from "@/components/Form2"
import SectionTitle from "@/components/Text/SectionTitle"
import useToast from "@/hooks/useToast"
import { appActions } from "@/actions/app"
import { useRouter } from "next/navigation"
import { useMemo } from "react"
import CompanyImageCard from "./CompanyImageCard"
import { coaFieldGroups, coaFieldKeys } from "./companyFields"

type Props = {
  company: Record<string, string>
  logoUrl: string | null
}

const CoaSettingsForm = ({ company, logoUrl }: Props) => {

  const router = useRouter()
  const { toast } = useToast()

  const defaultValues = useMemo(
    () => Object.fromEntries(coaFieldKeys.map(key => [key, company[key] ?? ''])) as Record<string, string>,
    [company]
  )

  const form = useAppForm({
    defaultValues,
    onSubmit: async ({ value }) => {
      try {
        await appActions.configs.updateCoa(value)
        toast('COA settings saved', '', 'success')
        router.refresh()
      } catch (err) {
        toast('Failed to save COA settings', String(err), 'error')
      }
    }
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="flex flex-col gap-6"
    >
      <p className="text-sm text-base-content/70">
        These details print on Certificates of Analysis only. Leave every field blank to use the
        company info. Once any field is filled in, only these details print and blank ones are left off.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <CompanyImageCard
          imageKey="coaLogo"
          title="COA Logo"
          description="Shown on Certificates of Analysis instead of the company logo. Saved as soon as it uploads."
          url={logoUrl}
          emptyText="Using the company logo"
          removeLabel="Use company logo"
        />

        {coaFieldGroups.map(group => (
          <div key={group.title} className="flex flex-col gap-4">
            <SectionTitle size="normal">{group.title}</SectionTitle>

            <Card.Root>
              <div className="flex flex-col gap-4">
                {group.fields.map(field => (
                  <form.AppField key={field.key} name={field.key}>
                    {(f) => <f.TextField label={field.label} />}
                  </form.AppField>
                ))}
              </div>
            </Card.Root>
          </div>
        ))}
      </div>

      <div>
        <form.AppForm>
          <form.SubmitButton />
        </form.AppForm>
      </div>
    </form>
  )
}

export default CoaSettingsForm
