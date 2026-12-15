'use client'

import TabButton from "./TabButton";

export type CompanySettingsTab = 'info' | 'images' | 'coa'

const TabSelector = () => {

  const tabs: CompanySettingsTab[] = ['info', 'images', 'coa'];

  return (
    <div className="flex items-center justify-start gap-6">
      {tabs.map(tab => <TabButton key={tab} tab={tab} />)}
    </div>
  )
}

export default TabSelector
