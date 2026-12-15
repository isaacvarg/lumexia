import Link from 'next/link'
import PageTitle from '@/components/Text/PageTitle'
import { getSwitches } from './_actions/getSwitches'
import { getFormOptions } from './_actions/getFormOptions'
import NewSwitchDialog from './_components/NewSwitchDialog'
import SwitchesTable from './_components/SwitchesTable'

export const dynamic = 'force-dynamic'

const MaterialSwitchesPage = async () => {

  const [switches, options] = await Promise.all([getSwitches(), getFormOptions()])

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-col gap-2'>
        <PageTitle>Planned Material Switches</PageTitle>
        <p className='text-base-content/70 max-w-3xl'>
          Replace a material in one product or in every product that uses it, when it runs out or on a set
          date. From then on, batches with the old material are blocked until the product&apos;s new MBPR
          version is active.
        </p>
      </div>

      <div className='flex gap-3'>
        <NewSwitchDialog options={options} />
        <Link href='/production/mbpr' className='btn'>All MBPRs</Link>
      </div>

      <SwitchesTable switches={switches} />
    </div>
  )
}

export default MaterialSwitchesPage
