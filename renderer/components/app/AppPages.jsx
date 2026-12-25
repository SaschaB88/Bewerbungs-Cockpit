import React from 'react'
import DashboardPage from '../../pages/DashboardPage.jsx'
import ApplicationsPage from '../../pages/ApplicationsPage.jsx'
import CompaniesPage from '../../pages/CompaniesPage.jsx'
import ContactsPage from '../../pages/ContactsPage.jsx'
import ActivitiesPage from '../../pages/ActivitiesPage.jsx'
import ProofPage from '../../pages/ProofPage.jsx'
import EmailTemplatesPage from '../../pages/EmailTemplatesPage.jsx'
import TrashPage from '../../pages/TrashPage.jsx'
import DataPage from '../../pages/DataPage.jsx'
import SettingsPage from '../../pages/SettingsPage.jsx'

export default function AppPages({ page, onNavigate, searchRequest, toast }) {
  return (
    <>
      {page === 'dashboard' && <DashboardPage onOpenProof={() => onNavigate('proof')} />}
      {page === 'applications' && <ApplicationsPage searchRequest={searchRequest} />}
      {page === 'companies' && <CompaniesPage />}
      {page === 'contacts' && <ContactsPage />}
      {page === 'actions' && <ActivitiesPage />}
      {page === 'proof' && <ProofPage onOpenSettings={() => onNavigate('settings')} />}
      {page === 'templates' && <EmailTemplatesPage />}
      {page === 'trash' && <TrashPage toast={toast} />}
      {page === 'data' && <DataPage toast={toast} onOpenSettings={() => onNavigate('settings')} />}
      {page === 'settings' && <SettingsPage toast={toast} />}
    </>
  )
}
