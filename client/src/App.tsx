
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import MainLayout from "./components/layout/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";

import DashboardPage from "./pages/dashboard/DashboardPage";
import RegisterPage from "./pages/auth/RegisterPage";
import LoginPage from "./pages/auth/LoginPage";

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">
        This module is scheduled for implementation.
      </p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Protected application routes */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<DashboardPage />} />

          <Route
            path="/scanner/url"
            element={<PlaceholderPage title="URL Scanner" />}
          />

          <Route
            path="/scanner/email"
            element={<PlaceholderPage title="Email Analyzer" />}
          />

          <Route
            path="/history"
            element={<PlaceholderPage title="Scan History" />}
          />

          <Route
            path="/reports"
            element={<PlaceholderPage title="Threat Reports" />}
          />

          <Route
            path="/admin"
            element={<PlaceholderPage title="Administration" />}
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
