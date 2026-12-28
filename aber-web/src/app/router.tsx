import { AlertsPage } from '@/presentation/features/AlertsPage';
import { PricingPage } from '@/presentation/features/PricingPage';
import { ProfilePage } from '@/presentation/features/ProfilePage';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { ProtectedRoute } from '@/presentation/components/shared/ProtectedRoute';
import { DashboardPage } from '@/presentation/features/dashboard/DashboardPage';
import { ForbiddenPage } from '@/presentation/features/errors/ForbiddenPage';
import { AdminTripsPage } from '@/presentation/features/admin/AdminTripsPage';
import { BranchesPage } from '@/presentation/features/admin/BranchesPage';
import { StaffPage } from '@/presentation/features/admin/StaffPage';
import { VehiclesPage } from '@/presentation/features/admin/VehiclesPage';
import { EstimatePage } from '@/presentation/features/estimate/EstimatePage';
import { SystemStatsPage } from '@/presentation/features/system/SystemStatsPage';
import { UsersPage } from '@/presentation/features/system/UsersPage';
import { BranchReportRoute } from '@/presentation/features/reports/BranchDailyReportPage';
import { ShipmentLabelPage } from '@/presentation/features/shipments/ShipmentLabelPage';
import { DriverTripsPage } from '@/presentation/features/trips/DriverTripsPage';
import { TripManifestPage } from '@/presentation/features/trips/TripManifestPage';
import { NewShipmentPage } from '@/presentation/features/shipments/NewShipmentPage';
import { ShipmentDetailPage } from '@/presentation/features/shipments/ShipmentDetailPage';
import { ShipmentsPage } from '@/presentation/features/shipments/ShipmentsPage';
import { TrackPage } from '@/presentation/features/tracking/TrackPage';
import { AppLayout } from '@/presentation/layouts/AppLayout';
import { AuthLayout } from '@/presentation/layouts/AuthLayout';

export const routes: RouteObject[] = [
  { path: '/', element: <TrackPage /> }, // Public tracking, no login.
  { path: '/estimate', element: <EstimatePage /> }, // Public price estimate, no login.
  {
    element: <AuthLayout />,
    children: [
      {
        path: '/register',
        lazy: async () => ({
          Component: (await import('@/presentation/features/RequestsPage')).RegisterPage,
        }),
      },
      {
        path: '/login',
        lazy: async () => ({
          Component: (await import('@/presentation/features/auth/LoginPage')).LoginPage,
        }),
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            element: <ProtectedRoute roles={['branch_manager']} />,
            children: [{ path: '/branch/team', element: <StaffPage /> }],
          },
          {
            element: (
              <ProtectedRoute
                roles={['customer', 'branch_staff', 'branch_manager', 'system_admin']}
              />
            ),
            children: [
              {
                path: '/requests',
                lazy: async () => ({
                  Component: (await import('@/presentation/features/RequestsPage')).RequestsPage,
                }),
              },
            ],
          },
          { path: '/alerts', element: <AlertsPage /> },
          { path: '/profile', element: <ProfilePage /> },
          { path: '/dashboard', element: <DashboardPage /> },
          {
            element: <ProtectedRoute roles={['system_admin']} />,
            children: [
              { path: '/admin/pricing', element: <PricingPage /> },
              { path: '/admin/branches', element: <BranchesPage /> },
              { path: '/admin/staff', element: <StaffPage /> },
              { path: '/admin/vehicles', element: <VehiclesPage /> },
              { path: '/admin/trips/:tripId', element: <TripManifestPage /> },
              { path: '/admin/trips', element: <AdminTripsPage /> },
            ],
          },
          {
            element: <ProtectedRoute roles={['system_admin']} />,
            children: [
              { path: '/system/stats', element: <SystemStatsPage /> },
              { path: '/system/users', element: <UsersPage /> },
            ],
          },
          {
            element: <ProtectedRoute roles={['branch_staff', 'branch_manager']} />,
            children: [
              { path: '/branch/trips', element: <DriverTripsPage branch /> },
              { path: '/branch/trips/:tripId', element: <TripManifestPage /> },
            ],
          },
          {
            element: <ProtectedRoute roles={['line_driver']} />,
            children: [
              { path: '/driver/trips', element: <DriverTripsPage /> },
              { path: '/driver/history', element: <DriverTripsPage archive /> },
              { path: '/driver/trips/:tripId', element: <TripManifestPage /> },
            ],
          },
          {
            element: <ProtectedRoute roles={['branch_staff', 'branch_manager', 'system_admin']} />,
            children: [
              { path: '/branch/shipments', element: <ShipmentsPage /> },
              { path: '/branch/shipments/new', element: <NewShipmentPage /> },
              { path: '/branch/shipments/:trackingNumber', element: <ShipmentDetailPage /> },
              {
                path: '/branch/shipments/:trackingNumber/receipt',
                element: <ShipmentLabelPage receipt />,
              },
              { path: '/branch/shipments/:trackingNumber/label', element: <ShipmentLabelPage /> },
              { path: '/branch/report', element: <BranchReportRoute /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '/403', element: <ForbiddenPage /> },
  { path: '*', element: <Navigate to="/" replace /> },
];

export const router = createBrowserRouter(routes);
