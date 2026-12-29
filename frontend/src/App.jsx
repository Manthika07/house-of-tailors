import { useEffect, useState } from 'react';
import { RouterProvider, matchPath, useRouter } from './router';
import LoginPage from './pages/LoginPage';
import LayoutShell from './components/LayoutShell';

import { DashboardOverviewScreen, ScreenInventoryScreen } from './modules/DashboardScreens';
import {
  OrderDashboardScreen,
  OrderDetailScreen,
  OrderFormScreen,
  OrderListScreen,
  OrderPrintScreen,
} from './modules/OrderScreens';
import {
  CustomerDashboardScreen,
  CustomerFormScreen,
  CustomerListScreen,
  CustomerProfileScreen,
} from './modules/CustomerScreens';
import {
  MeasurementDetailScreen,
  MeasurementFormScreen,
  MeasurementListScreen,
  MeasurementTemplatesScreen,
} from './modules/MeasurementScreens';
import {
  DesignCatalogueScreen,
  DesignCategoriesScreen,
  DesignDetailScreen,
  DesignFormScreen,
} from './modules/DesignScreens';
import {
  MaterialCategoriesScreen,
  MaterialDashboardScreen,
  MaterialFormScreen,
  MaterialListScreen,
  StockHistoryScreen,
  StockMovementScreen,
} from './modules/MaterialScreens';
import {
  AlterationFormScreen,
  AlterationListScreen,
  DeliveryDashboardScreen,
  DeliveryFormScreen,
  DeliveryListScreen,
  ProductionDashboardScreen,
  ProductionDetailScreen,
  ProductionListScreen,
} from './modules/OperationsScreens';
import {
  InvoiceDetailScreen,
  InvoiceListScreen,
  PaymentDashboardScreen,
  PaymentFormScreen,
  PaymentListScreen,
  PosTerminalScreen,
} from './modules/BillingScreens';
import {
  EmployeeFormScreen,
  EmployeeListScreen,
  ExpenseDashboardScreen,
  ExpenseFormScreen,
  ExpenseListScreen,
  SupplierFormScreen,
  SupplierListScreen,
} from './modules/DirectoryScreens';
import {
  AppointmentFormScreen,
  AppointmentListScreen,
  ReportsHubScreen,
  SettingsScreen,
} from './modules/AdminReportScreens';

function AppRoutes({ user }) {
  const { path } = useRouter();

  // Dashboard & Inventory
  if (path === '/' || path === '/dashboard') return <DashboardOverviewScreen user={user} />;
  if (path === '/screens') return <ScreenInventoryScreen />;

  // Orders
  if (path === '/orders/overview') return <OrderDashboardScreen />;
  if (path === '/orders') return <OrderListScreen title="All Orders" />;
  if (path === '/orders/new') return <OrderFormScreen />;
  if (path === '/orders/tracking') return <OrderListScreen title="Order Tracking & Status Management" isTracking />;
  if (path === '/orders/pending') return <OrderListScreen title="Pending Orders" statusFilter="Pending" />;
  if (path === '/orders/confirmed') return <OrderListScreen title="Confirmed Orders" statusFilter="Confirmed" />;
  if (path === '/orders/production') return <OrderListScreen title="Production Orders" statusFilter="In Production" />;
  if (path === '/orders/completed') return <OrderListScreen title="Completed Orders" statusFilter="Completed" />;
  if (path === '/orders/cancelled') return <OrderListScreen title="Cancelled Orders" statusFilter="Cancelled" />;
  if (path === '/orders/history') return <OrderListScreen title="Order History" />;
  let m = matchPath('/orders/:id/edit', path);
  if (m) return <OrderFormScreen orderId={m.id} />;
  m = matchPath('/orders/:id/invoice', path);
  if (m) return <OrderPrintScreen orderId={m.id} mode="invoice" />;
  m = matchPath('/orders/:id/print', path);
  if (m) return <OrderPrintScreen orderId={m.id} mode="print" />;
  m = matchPath('/orders/:id', path);
  if (m) return <OrderDetailScreen orderId={m.id} />;

  // Customers
  if (path === '/customers/overview') return <CustomerDashboardScreen />;
  if (path === '/customers') return <CustomerListScreen />;
  if (path === '/customers/new') return <CustomerFormScreen />;
  m = matchPath('/customers/:id/edit', path);
  if (m) return <CustomerFormScreen customerId={m.id} />;
  m = matchPath('/customers/:id/orders', path);
  if (m) return <CustomerProfileScreen customerId={m.id} activeTab="orders" />;
  m = matchPath('/customers/:id/measurements', path);
  if (m) return <CustomerProfileScreen customerId={m.id} activeTab="measurements" />;
  m = matchPath('/customers/:id/payments', path);
  if (m) return <CustomerProfileScreen customerId={m.id} activeTab="payments" />;
  m = matchPath('/customers/:id/alterations', path);
  if (m) return <CustomerProfileScreen customerId={m.id} activeTab="alterations" />;
  m = matchPath('/customers/:id', path);
  if (m) return <CustomerProfileScreen customerId={m.id} activeTab="overview" />;

  // Measurements
  if (path === '/measurements') return <MeasurementListScreen />;
  if (path === '/measurements/new') return <MeasurementFormScreen />;
  if (path === '/measurements/templates') return <MeasurementTemplatesScreen />;
  if (path === '/measurements/history') return <MeasurementListScreen isHistory />;
  m = matchPath('/measurements/:id/edit', path);
  if (m) return <MeasurementFormScreen measurementId={m.id} />;
  m = matchPath('/measurements/:id/print', path);
  if (m) return <MeasurementDetailScreen measurementId={m.id} isPrint />;
  m = matchPath('/measurements/:id', path);
  if (m) return <MeasurementDetailScreen measurementId={m.id} />;

  // Designs & Styles
  if (path === '/designs') return <DesignCatalogueScreen />;
  if (path === '/designs/new') return <DesignFormScreen />;
  if (path === '/designs/categories') return <DesignCategoriesScreen />;
  m = matchPath('/designs/:id/edit', path);
  if (m) return <DesignFormScreen designId={m.id} />;
  m = matchPath('/designs/:id', path);
  if (m) return <DesignDetailScreen designId={m.id} />;

  // Materials & Stock
  if (path === '/materials/overview') return <MaterialDashboardScreen />;
  if (path === '/materials') return <MaterialListScreen />;
  if (path === '/materials/new') return <MaterialFormScreen />;
  if (path === '/materials/stock-in') return <StockMovementScreen movementType="IN" />;
  if (path === '/materials/stock-out') return <StockMovementScreen movementType="OUT" />;
  if (path === '/materials/adjustments') return <StockMovementScreen movementType="ADJUST" />;
  if (path === '/materials/history') return <StockHistoryScreen />;
  if (path === '/materials/low-stock') return <MaterialListScreen lowStockOnly />;
  if (path === '/materials/categories') return <MaterialCategoriesScreen />;

  // Production
  if (path === '/production/overview') return <ProductionDashboardScreen />;
  if (path === '/production') return <ProductionListScreen mode="list" />;
  if (path === '/production/schedule') return <ProductionListScreen mode="schedule" />;
  if (path === '/production/assign') return <ProductionListScreen mode="assign" />;
  if (path === '/production/tracking') return <ProductionListScreen mode="tracking" />;
  if (path === '/production/workload') return <ProductionListScreen mode="workload" />;
  m = matchPath('/production/:id', path);
  if (m) return <ProductionDetailScreen productionId={m.id} />;

  // Alterations
  if (path === '/alterations') return <AlterationListScreen />;
  if (path === '/alterations/new') return <AlterationFormScreen />;
  if (path === '/alterations/tracking') return <AlterationListScreen title="Alteration Tracking" />;
  if (path === '/alterations/history') return <AlterationListScreen title="Alteration History" />;

  // Deliveries
  if (path === '/deliveries/overview') return <DeliveryDashboardScreen />;
  if (path === '/deliveries') return <DeliveryListScreen />;
  if (path === '/deliveries/new') return <DeliveryFormScreen />;
  if (path === '/deliveries/tracking') return <DeliveryListScreen title="Delivery Tracking" />;
  if (path === '/deliveries/history') return <DeliveryListScreen title="Delivery History" />;

  // POS & Billing
  if (path === '/pos') return <PosTerminalScreen title="POS Terminal" />;
  if (path === '/pos/new') return <PosTerminalScreen title="Create Invoice" />;
  if (path === '/pos/invoices' || path === '/pos/history') return <InvoiceListScreen title="Invoice List & Billing History" />;
  if (path === '/pos/refunds') return <InvoiceListScreen refundsOnly title="Refunds & Credit Notes" />;
  m = matchPath('/pos/invoices/:id', path);
  if (m) return <InvoiceDetailScreen invoiceId={m.id} />;

  // Payments
  if (path === '/payments/overview') return <PaymentDashboardScreen />;
  if (path === '/payments' || path === '/payments/history') return <PaymentListScreen mode="all" />;
  if (path === '/payments/new') return <PaymentFormScreen />;
  if (path === '/payments/pending') return <PaymentListScreen mode="pending" />;
  if (path === '/payments/refunds') return <PaymentListScreen mode="refunds" />;

  // Suppliers
  if (path === '/suppliers') return <SupplierListScreen mode="list" />;
  if (path === '/suppliers/new') return <SupplierFormScreen />;
  if (path === '/suppliers/purchases') return <SupplierListScreen mode="purchases" />;
  if (path === '/suppliers/payments') return <SupplierListScreen mode="payments" />;

  // Employees
  if (path === '/employees') return <EmployeeListScreen mode="list" />;
  if (path === '/employees/new') return <EmployeeFormScreen />;
  if (path === '/employees/attendance') return <EmployeeListScreen mode="attendance" />;
  if (path === '/employees/salaries') return <EmployeeListScreen mode="salaries" />;
  if (path === '/employees/performance') return <EmployeeListScreen mode="performance" />;

  // Expenses
  if (path === '/expenses/overview') return <ExpenseDashboardScreen />;
  if (path === '/expenses' || path === '/expenses/categories' || path === '/expenses/reports') return <ExpenseListScreen />;
  if (path === '/expenses/new') return <ExpenseFormScreen />;

  // Reports
  if (path === '/reports') return <ReportsHubScreen section="hub" />;
  if (path === '/reports/sales') return <ReportsHubScreen section="sales" />;
  if (path === '/reports/profit-loss') return <ReportsHubScreen section="profit-loss" />;
  if (path === '/reports/production') return <ReportsHubScreen section="production" />;
  if (path === '/reports/inventory') return <ReportsHubScreen section="inventory" />;

  // Appointments
  if (path === '/appointments/calendar') return <AppointmentListScreen isCalendar />;
  if (path === '/appointments') return <AppointmentListScreen />;
  if (path === '/appointments/new') return <AppointmentFormScreen />;

  // Settings
  if (path === '/settings') return <SettingsScreen section="company" />;
  if (path === '/settings/users') return <SettingsScreen section="users" />;
  if (path === '/settings/roles') return <SettingsScreen section="roles" />;
  if (path === '/settings/branches') return <SettingsScreen section="branches" />;
  if (path === '/settings/billing') return <SettingsScreen section="billing" />;
  if (path === '/settings/audit') return <SettingsScreen section="audit" />;
  if (path === '/settings/backup') return <SettingsScreen section="backup" />;

  return <DashboardOverviewScreen user={user} />;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('hot_token') || sessionStorage.getItem('hot_token');
    if (!token) {
      setCheckingSession(false);
      return;
    }

    fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
        else {
          localStorage.removeItem('hot_token');
          sessionStorage.removeItem('hot_token');
        }
      })
      .catch(() => {})
      .finally(() => setCheckingSession(false));
  }, []);

  function handleLogout() {
    localStorage.removeItem('hot_token');
    sessionStorage.removeItem('hot_token');
    setUser(null);
  }

  if (checkingSession) {
    return (
      <div style={{ minHeight: '100vh', background: '#171717', color: '#C49A3A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Montserrat', sans-serif", letterSpacing: '0.08em' }}>
        HOUSE OF TAILORS...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={(loggedInUser) => setUser(loggedInUser)} />;
  }

  return (
    <RouterProvider>
      <LayoutShell user={user} onLogout={handleLogout}>
        <AppRoutes user={user} />
      </LayoutShell>
    </RouterProvider>
  );
}
