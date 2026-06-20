/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Workspace from './pages/Workspace';
import History from './pages/History';
import Compare from './pages/Compare';
import { ToastProvider } from './components/ToastProvider';

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/new" replace />} />
            <Route path="new" element={<Workspace />} />
            <Route path="results/:runId" element={<Workspace />} />
            <Route path="history" element={<History />} />
            <Route path="compare" element={<Compare />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
