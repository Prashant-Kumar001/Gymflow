import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { FullPageLoader, GuestRoute, ProtectedRoute, RoleRoute } from '@/components/guards';

const Login = lazy(() => import('@/pages/auth/Login'));
const Register = lazy(() => import('@/pages/auth/Register'));
const ForgotPassword = lazy(() => import('@/pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/auth/ResetPassword'));
const VerifyEmail = lazy(() => import('@/pages/auth/VerifyEmail'));

const Overview = lazy(() => import('@/pages/dashboard/Overview'));
const Members = lazy(() => import('@/pages/dashboard/Members'));
const Team = lazy(() => import('@/pages/dashboard/Team'));
const Plans = lazy(() => import('@/pages/dashboard/Plans'));
const Memberships = lazy(() => import('@/pages/dashboard/Memberships'));
const Attendance = lazy(() => import('@/pages/dashboard/Attendance'));
const AuditLogs = lazy(() => import('@/pages/dashboard/AuditLogs'));
const Profile = lazy(() => import('@/pages/dashboard/Profile'));
const NotFound = lazy(() => import('@/pages/NotFound'));

export default function App() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>
        {/* Reachable from email links whether or not the visitor is signed in */}
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<AppShell />}>
            <Route index element={<Overview />} />
            <Route path="plans" element={<Plans />} />
            <Route path="memberships" element={<Memberships />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="profile" element={<Profile />} />

            <Route element={<RoleRoute roles={['admin', 'manager', 'trainer']} />}>
              <Route path="members" element={<Members />} />
            </Route>
            <Route element={<RoleRoute roles={['admin', 'manager']} />}>
              <Route path="team" element={<Team />} />
            </Route>
            <Route element={<RoleRoute roles={['admin']} />}>
              <Route path="audit" element={<AuditLogs />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
