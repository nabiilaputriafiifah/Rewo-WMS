/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from './i18n/LanguageContext';
import { WmsProvider } from './context/WmsContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { InventoryPage } from './pages/InventoryPage';
import { InboundPage } from './pages/InboundPage';
import { OutboundPage } from './pages/OutboundPage';
import { TransfersPage } from './pages/TransfersPage';
import { BatchesPage } from './pages/BatchesPage';
import { OpnamePage } from './pages/OpnamePage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <LanguageProvider>
      <WmsProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<DashboardPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="inbound" element={<InboundPage />} />
              <Route path="outbound" element={<OutboundPage />} />
              <Route path="transfers" element={<TransfersPage />} />
              <Route path="batches" element={<BatchesPage />} />
              <Route path="opname" element={<OpnamePage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </WmsProvider>
    </LanguageProvider>
  );
}
