import { Route, Routes } from 'react-router'

import { Layout } from './components/Layout/Layout'
import { Page } from './components/Page/Page'
import { Empty } from './components/States/States'
import { ContactPage } from './features/contacts/ContactPage'
import { ContactsPage } from './features/contacts/ContactsPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { DealPage } from './features/deals/DealPage'
import { DealsPage } from './features/deals/DealsPage'
import { OrganizationPage } from './features/organizations/OrganizationPage'
import { OrganizationsPage } from './features/organizations/OrganizationsPage'
import { PipelinePage } from './features/pipeline/PipelinePage'

export const App = () => (
  <Routes>
    <Route element={<Layout />}>
      <Route index element={<DashboardPage />} />
      <Route path="pipeline" element={<PipelinePage />} />
      <Route path="deals" element={<DealsPage />} />
      <Route path="deals/:id" element={<DealPage />} />
      <Route path="organizations" element={<OrganizationsPage />} />
      <Route path="organizations/:id" element={<OrganizationPage />} />
      <Route path="contacts" element={<ContactsPage />} />
      <Route path="contacts/:id" element={<ContactPage />} />
      <Route
        path="*"
        element={
          <Page title="Not found">
            <Empty>There is no page at this address.</Empty>
          </Page>
        }
      />
    </Route>
  </Routes>
)
