import React, { useEffect, useState } from 'react'
import DashboardPage from '../../pages/DashboardPage.jsx'
import ApplicationsPage from '../../pages/ApplicationsPage.jsx'
import CompaniesPage from '../../pages/CompaniesPage.jsx'
import ContactsPage from '../../pages/ContactsPage.jsx'
import ActivitiesPage from '../../pages/ActivitiesPage.jsx'
import ProofPage from '../../pages/ProofPage.jsx'
import ExpensesPage from '../../pages/ExpensesPage.jsx'
import EmailTemplatesPage from '../../pages/EmailTemplatesPage.jsx'
import TrashPage from '../../pages/TrashPage.jsx'
import DataPage from '../../pages/DataPage.jsx'
import HelpPage from '../../pages/HelpPage.jsx'
import SettingsPage from '../../pages/SettingsPage.jsx'

export default function AppPages({ page, onNavigate, searchRequest, toast }) {
  // Monat, den das Dashboard auf der Nachweis-Seite vorwählt. Gilt nur für
  // diesen Sprung; über die Seitenleiste beginnt sie mit dem laufenden Monat.
  const [proofPeriod, setProofPeriod] = useState(null)
  useEffect(() => {
    if (page !== 'proof') setProofPeriod(null)
  }, [page])
  const openProof = period => {
    setProofPeriod(period)
    onNavigate('proof')
  }
  return (
    <>
      {page === 'dashboard' && <DashboardPage onOpenProof={openProof} />}
      {page === 'applications' && <ApplicationsPage searchRequest={searchRequest} />}
      {page === 'companies' && <CompaniesPage />}
      {page === 'contacts' && <ContactsPage />}
      {page === 'actions' && <ActivitiesPage />}
      {page === 'proof' && <ProofPage initialPeriod={proofPeriod} onOpenSettings={() => onNavigate('settings')} />}
      {page === 'costs' && <ExpensesPage />}
      {page === 'templates' && <EmailTemplatesPage />}
      {page === 'trash' && <TrashPage toast={toast} />}
      {page === 'data' && <DataPage toast={toast} onOpenSettings={() => onNavigate('settings')} />}
      {page === 'settings' && <SettingsPage toast={toast} />}
      {page === 'help' && <HelpPage onNavigate={onNavigate} />}
    </>
  )
}
