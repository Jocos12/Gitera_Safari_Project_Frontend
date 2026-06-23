import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ManagerModuleAccessOutlet } from '@/components/permissions/ManagerModuleAccessOutlet';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { InventoryPage } from '@/pages/manager/InventoryPage';
import { StockPage } from '@/pages/manager/StockPage';
import { SuppliersPage } from '@/pages/manager/SuppliersPage';
import { SupplierReceiptsPage } from '@/pages/manager/SupplierReceiptsPage';
import { OrdersPage } from '@/pages/manager/OrdersPage';
import { PreOrdersPage } from '@/pages/manager/PreOrdersPage';
import { OrderDetailPage } from '@/pages/manager/OrderDetailPage';
import { DeliveriesPage } from '@/pages/manager/DeliveriesPage';
import { InvoicesPage } from '@/pages/manager/InvoicesPage';
import { PaymentsPage } from '@/pages/manager/PaymentsPage';
import { FinancialOverviewPage } from '@/pages/manager/FinancialOverviewPage';
import { DebtsManagerPage } from '@/pages/manager/DebtsManagerPage';
import { UsersPage } from '@/pages/manager/UsersPage';
import { ManagerCustomerUsersPage } from '@/pages/manager/ManagerCustomerUsersPage';
import { CustomerAdminCreditPage } from '@/pages/manager/CustomerAdminCreditPage';
import { AdminBroadcastPage } from '@/pages/manager/AdminBroadcastPage';
import { ManagerCredentialsPage } from '@/pages/manager/ManagerCredentialsPage';
import { AnalyticsPage } from '@/pages/manager/AnalyticsPage';
import { ReportsPage } from '@/pages/manager/ReportsPage';
import { ReportCategoryPage } from '@/pages/manager/ReportCategoryPage';
import { AuditLogsPage } from '@/pages/manager/AuditLogsPage';
import { AiAssistantPage } from '@/pages/manager/AiAssistant';
import { TraceabilityPage } from '@/pages/manager/TraceabilityPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { MyOrdersPage } from '@/pages/customer/MyOrdersPage';
import { CustomerNewOrderPage } from '@/pages/customer/CustomerNewOrderPage';
import { MyDebtsPage } from '@/pages/customer/MyDebtsPage';
import { MyDebtsEnhancedPage } from '@/pages/customer/MyDebtsEnhancedPage';
import { DebtClaimsAdminPage } from '@/pages/manager/DebtClaimsAdminPage';
import { MyDeliveriesPage } from '@/pages/customer/MyDeliveriesPage';
import { MyInvoicesPage } from '@/pages/customer/MyInvoicesPage';
import { GiteraSafariHomePage } from '@/pages/marketing/GiteraSafariHomePage';
import { GiteraSafariContactPage } from '@/pages/marketing/GiteraSafariContactPage';
import { GiteraSafariAboutPage } from '@/pages/marketing/GiteraSafariAboutPage';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">…</div>;
  if (user) return <Navigate to="/app/dashboard" replace />;
  return <GiteraSafariHomePage />;
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/contact" element={<GiteraSafariContactPage />} />
          <Route path="/about" element={<GiteraSafariAboutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<AppLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="profile" element={<ProfilePage />} />

              <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
                <Route path="new-order" element={<CustomerNewOrderPage />} />
                <Route path="my-orders" element={<MyOrdersPage />} />
                <Route path="my-debts" element={<MyDebtsEnhancedPage />} />
                <Route path="my-debts-classic" element={<MyDebtsPage />} />
                <Route path="my-deliveries" element={<MyDeliveriesPage />} />
                <Route path="my-invoices" element={<MyInvoicesPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={['ADMIN', 'MANAGER']} />}>
                <Route element={<ManagerModuleAccessOutlet />}>
                  <Route path="analytics" element={<AnalyticsPage />} />
                  <Route path="inventory" element={<InventoryPage />} />
                  <Route path="inventory/:productId" element={<InventoryPage />} />
                  <Route path="stock" element={<StockPage />} />
                  <Route path="suppliers" element={<SuppliersPage />} />
                  <Route path="supplier-receipts" element={<SupplierReceiptsPage />} />
                  <Route path="orders" element={<OrdersPage />} />
                  <Route path="pre-orders" element={<PreOrdersPage />} />
                  <Route path="orders/:id" element={<OrderDetailPage />} />
                  <Route path="deliveries" element={<DeliveriesPage />} />
                  <Route path="invoices" element={<InvoicesPage />} />
                  <Route path="payments" element={<PaymentsPage />} />
                  <Route path="finance" element={<FinancialOverviewPage />} />
                  <Route path="debts" element={<DebtsManagerPage />} />
                  <Route path="debt-claims" element={<DebtClaimsAdminPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="reports/:category" element={<ReportCategoryPage />} />
                  <Route path="traceability" element={<TraceabilityPage />} />
                  <Route path="ai-assistant" element={<AiAssistantPage />} />
                  <Route path="customer-users" element={<ManagerCustomerUsersPage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute roles={['ADMIN']} />}>
                <Route path="users" element={<UsersPage />} />
                <Route path="admin/customers/:customerProfileId" element={<CustomerAdminCreditPage />} />
                <Route path="admin/broadcast" element={<AdminBroadcastPage />} />
                <Route path="admin/manager-credentials" element={<ManagerCredentialsPage />} />
                <Route path="audit-logs" element={<AuditLogsPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
