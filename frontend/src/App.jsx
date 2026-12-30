import { Component, useEffect, useState } from 'react';
import { RouterProvider, matchPath, useRouter } from './router';
import LoginPage from './pages/LoginPage';
import LayoutShell from './components/LayoutShell';

import { DashboardOverviewScreen, ScreenInventoryScreen } from './modules/DashboardScreens';
import { OrderPrintScreen } from './modules/OrderScreens';
import OrderDashboardScreen from './modules/orders/OrderDashboardScreen';
import AllOrdersScreen from './modules/orders/AllOrdersScreen';
import OrderFormScreen from './modules/orders/OrderFormScreen';
import OrderDetailsScreen from './modules/orders/OrderDetailsScreen';
import {
  ArchivedOrdersScreen,
  DueOrdersScreen,
  OrderHistoryScreen,
  OrderTrackingScreen,
} from './modules/orders/OrderWorkflowScreens';
import {
  AllCategoriesScreen,
  CategoryDashboardScreen,
  CategoryDetailScreen,
  CreateCategoryScreen,
  CustomPricingRulesScreen,
  PriceListsScreen,
  ServiceCatalogueScreen,
  TailoringTypesScreen,
} from './modules/orders/ServiceCatalogueScreens';
import {
  AllOrderTrackingScreen,
  OrderTrackingDashboardScreen,
  OrderTrackingDetailScreen,
  PublicCustomerTrackerScreen,
} from './modules/orders/OrderTrackingSuiteScreens';
import CustomerDashboardScreen from './modules/customers/CustomerDashboardScreen';
import AllCustomersScreen from './modules/customers/AllCustomersScreen';
import CustomerDirectoryScreen from './modules/customers/CustomerDirectoryScreen';
import CustomerFormScreen from './modules/customers/CustomerFormScreen';
import CustomerProfileScreen from './modules/customers/CustomerProfileScreen';
import {
  ArchivedCustomersScreen,
  CustomerAlterationsScreen,
  CustomerAppointmentsScreen,
  CustomerHistoryScreen,
  CustomerMeasurementsScreen,
  CustomerOrdersScreen,
  CustomerPaymentsScreen,
} from './modules/customers/CustomerSubScreens';
import MeasurementDashboardScreen from './modules/measurements/MeasurementDashboardScreen';
import { AllMeasurementsScreen, CustomerMeasurementProfilesScreen } from './modules/measurements/MeasurementListScreens';
import MeasurementFormScreen from './modules/measurements/MeasurementFormScreen';
import MeasurementDetailScreen from './modules/measurements/MeasurementDetailScreen';
import {
  ArchivedMeasurementsScreen,
  MeasurementCompareScreen,
  MeasurementHistoryScreen,
  MeasurementSheetsScreen,
  MeasurementTemplatesScreen,
  TemplateFormScreen,
} from './modules/measurements/MeasurementToolsScreens';
import DesignsDashboardScreen from './modules/designs/DesignsDashboardScreen';
import AllDesignsScreen from './modules/designs/AllDesignsScreen';
import DesignFormScreen from './modules/designs/DesignFormScreen';
import DesignDetailScreen from './modules/designs/DesignDetailScreen';
import {
  ArchivedDesignsScreen,
  CategoriesScreen,
  CollectionFormScreen,
  CollectionsScreen,
  ColoursScreen,
  DesignGalleryScreen,
  DesignHistoryScreen,
  FabricsScreen,
} from './modules/designs/CatalogueAdminScreens';
import InventoryDashboardScreen from './modules/materials/InventoryDashboardScreen';
import {
  AllMaterialsScreen,
  MaterialCategoriesScreen,
  MaterialDetailScreen,
  MaterialFormScreen,
} from './modules/materials/MaterialCatalogScreens';
import {
  LowStockScreen,
  StockAdjustmentScreen,
  StockHistoryScreen,
  StockInScreen,
  StockOutScreen,
} from './modules/materials/StockOperationsScreens';
import {
  ArchivedMaterialsScreen,
  InventoryReportsScreen,
  PurchaseOrderFormScreen,
  PurchaseOrdersScreen,
  StockLocationsScreen,
} from './modules/materials/PurchaseLocationScreens';
import DeliveryDashboardScreen from './modules/deliveries/DeliveryDashboardScreen';
import {
  AllDeliveriesScreen,
  DeliveryDetailScreen,
  DeliveryFormScreen,
} from './modules/deliveries/DeliveryCoreScreens';
import {
  AssignDeliveryStaffScreen,
  DeliveryChargesScreen,
  DeliveryHistoryScreen,
  DeliveryScheduleScreen,
  DeliveryTrackingScreen,
  DoorstepDeliveryScreen,
  PickupManagementScreen,
} from './modules/deliveries/DeliveryOperationsScreens';
import AlterationDashboardScreen from './modules/alterations/AlterationDashboardScreen';
import {
  AllAlterationsScreen,
  AlterationDetailScreen,
  AlterationFormScreen,
} from './modules/alterations/AlterationCoreScreens';
import {
  AlterationAssessmentScreen,
  AlterationAssignScreen,
  AlterationChargesScreen,
  AlterationHistoryScreen,
  AlterationQCScreen,
  AlterationScheduleScreen,
  AlterationTrackingScreen,
} from './modules/alterations/AlterationWorkflowScreens';
import ProductionDashboardScreen from './modules/production/ProductionDashboardScreen';
import {
  ProductionOrderDetailScreen,
  ProductionOrderFormScreen,
  ProductionOrdersScreen,
} from './modules/production/ProductionOrdersScreens';
import { AssignTailorScreen, ProductionScheduleScreen } from './modules/production/ProductionScheduleAssignScreens';
import {
  ProductionTrackingScreen,
  TailorProfileScreen,
  TailorWorkloadScreen,
} from './modules/production/ProductionTrackingWorkloadScreens';
import PosDashboardScreen from './modules/pos/PosDashboardScreen';
import PosTerminalScreen from './modules/pos/PosTerminalScreen';
import { AllInvoicesScreen, EditDraftInvoiceScreen, InvoiceDetailScreen } from './modules/pos/PosInvoiceScreens';
import { PaymentDetailScreen, PaymentsScreen } from './modules/pos/PosPaymentScreens';
import { DiscountsScreen, RefundsScreen, TaxesScreen } from './modules/pos/PosAdminScreens';
import { CashRegisterScreen, ReceiptsScreen, SalesHistoryScreen } from './modules/pos/PosRegisterHistoryScreens';
import { PosHeldSalesScreen, PosShiftsScreen, PosSplitCheckoutScreen } from './modules/pos/PosAdvancedScreens';
import { AdvanceDashboardScreen, AdvanceListScreen, ReceiveAdvanceScreen } from './modules/pos/PosAdvanceScreens';
import {
  CreditApplicationsScreen,
  CreditCollectionsScreen,
  CreditCustomersScreen,
  CreditDashboardScreen,
  CreditHistoryScreen,
  CreditInstallmentsScreen,
  CreditSalesScreen,
  CreditSettingsScreen,
} from './modules/pos/PosCreditScreens';
import {
  PosCashMovementsScreen,
  PosPaymentAdminScreen,
  PosPaymentHubScreen,
  PosVouchersScreen,
} from './modules/pos/PosPaymentAdminScreens';
import {
  WarehouseLocationsScreen,
  WarehouseStockScreen,
  WarehousesListScreen,
  WmsDashboardScreen,
} from './modules/wms/WmsWarehouseScreens';
import {
  CreatePurchaseOrderScreen,
  GrnScreen,
  PurchaseOrdersScreen as WmsPurchaseOrdersScreen,
  QuotationsScreen,
  RequisitionsScreen,
  SupplierReturnsScreen,
} from './modules/wms/WmsPurchaseGrnScreens';
import {
  BatchesScreen,
  ReservationsScreen,
  StockCountsScreen,
  StockTransfersScreen,
} from './modules/wms/WmsTransferControlScreens';
import {
  SmartAgeingScreen,
  SmartAlertsScreen,
  SmartConfigScreen,
  SmartDiscrepanciesScreen,
  SmartForecastingScreen,
  SmartReorderScreen,
  SmartRequirementsScreen,
  SmartStockCheckScreen,
  SmartStockDashboardScreen,
  SmartWarehouseAvailabilityScreen,
} from './modules/wms/SmartStockScreens';
import PaymentDashboardScreen from './modules/payments/PaymentDashboardScreen';
import { PaymentLedgerScreen, TransactionDetailScreen } from './modules/payments/PaymentLedgerScreens';
import { AdvancePaymentsScreen, CustomerPaymentProfileScreen, CustomerPaymentsScreen as LedgerCustomerPaymentsScreen, ReceivePaymentScreen } from './modules/payments/ReceiveAndCustomerScreens';
import { OutstandingPaymentsScreen, PaymentRefundDetailScreen, PaymentRefundsScreen, SupplierPaymentsScreen } from './modules/payments/OutstandingSupplierRefundScreens';
import { PaymentMethodsScreen, PaymentReceiptDetailScreen, PaymentReceiptsScreen, PaymentReportsScreen, ReconciliationDetailScreen, ReconciliationScreen } from './modules/payments/ReceiptReconAdminScreens';
import ExpenseDashboardScreen from './modules/expenses/ExpenseDashboardScreen';
import { ArchivedExpensesScreen, ExpenseDetailScreen, ExpenseFormScreen, ExpenseListScreen } from './modules/expenses/ExpenseCoreScreens';
import { ExpenseApprovalsScreen, ExpenseCategoriesScreen, ExpenseHistoryScreen, ExpensePaymentsScreen, ExpenseReceiptsScreen, ExpenseReportsScreen } from './modules/expenses/ExpenseOpsScreens';
import EmployeeDashboardScreen from './modules/employees/EmployeeDashboardScreen';
import { EmployeeFormScreen, EmployeeListScreen, EmployeeProfileScreen } from './modules/employees/EmployeeCoreScreens';
import { AttendanceScreen, LeaveDetailScreen, LeaveScreen } from './modules/employees/AttendanceLeaveScreens';
import { PayslipDetailScreen, SalariesScreen, TailorPerformanceDetailScreen, TailorPerformanceScreen } from './modules/employees/SalaryPerformanceScreens';
import SupplierDashboardScreen from './modules/suppliers/SupplierDashboardScreen';
import { AllSuppliersScreen, ArchivedSuppliersScreen, SupplierFormScreen, SupplierProfileScreen } from './modules/suppliers/SupplierCoreScreens';
import { SupplierCategoriesScreen, SupplierMaterialDetailScreen, SupplierMaterialsScreen } from './modules/suppliers/SupplierCatalogScreens';
import { GoodsReceivedScreen, SupplierInvoiceDetailScreen, SupplierInvoicesScreen, SupplierPOsScreen } from './modules/suppliers/SupplierProcurementScreens';
import { SupplierHistoryScreen, SupplierPaymentsBridgeScreen, SupplierPerformanceScreen } from './modules/suppliers/SupplierAnalyticsScreens';
import SettingsDashboardScreen from './modules/settings/SettingsDashboardScreen';
import { CompanyProfileScreen, GeneralSettingsScreen, InvoicePaymentSettingsScreen, NotificationsSettingsScreen, SystemConfigScreen } from './modules/settings/SettingsConfigScreens';
import { AuditLogsScreen, BackupRestoreScreen, BranchesScreen, RolesRbacScreen, UserManagementScreen } from './modules/settings/SettingsAdminScreens';
import AppointmentDashboardScreen from './modules/appointments/AppointmentDashboardScreen';
import { AppointmentCalendarScreen, AppointmentDetailScreen, AppointmentFormScreen, AppointmentListScreen } from './modules/appointments/AppointmentCoreScreens';
import { AppointmentHistoryScreen, AppointmentRemindersScreen, CustomerAppointmentsMgmtScreen, StaffAvailabilityScreen } from './modules/appointments/AppointmentOpsScreens';
import ReportsDashboardScreen from './modules/reports/ReportsDashboardScreen';
import { ReportsHubScreen, ReportViewerScreen } from './modules/reports/ReportsHubAndViewer';
import { CustomReportBuilderScreen, ExportHistoryScreen, FinancialSummaryScreen, ReportComparisonScreen, SavedReportsScreen, ScheduledReportsScreen } from './modules/reports/ReportsAdvancedScreens';
import {
  PromotionDetailScreen,
  PromotionFormScreen,
  PromotionsDashboardScreen,
  PromotionsListScreen,
} from './modules/growth/PromotionsScreens';
import {
  LoyaltyDashboardScreen,
  LoyaltyMemberDetailScreen,
  LoyaltyMembersScreen,
  LoyaltyRewardsScreen,
  LoyaltyTiersScreen,
  LoyaltyTransactionsScreen,
} from './modules/growth/LoyaltyScreens';
import {
  PromoAnalyticsScreen,
  PromoApprovalsScreen,
  PromoAudiencesScreen,
  PromoCalendarScreen,
  PromoCouponsScreen,
  PromoDiscountRulesScreen,
  PromoExperimentsScreen,
  PromoFilteredTypeScreen,
  PromoHistoryScreen,
} from './modules/growth/PromotionsAdvancedScreens';
import {
  LoyaltyAdjustmentsScreen,
  LoyaltyAnalyticsScreen,
  LoyaltyCampaignsScreen,
  LoyaltyEarnRulesScreen,
  LoyaltyExpiryScreen,
  LoyaltyRedeemRulesScreen,
  LoyaltySegmentsScreen,
} from './modules/growth/LoyaltyAdvancedScreens';
import MembershipDirectoryScreen from './modules/membership/MembershipDirectoryScreen';
import {
  MembershipDashboardScreen,
  MembershipMemberProfileScreen,
  MembershipRegisterScreen,
} from './modules/membership/MembershipScreens';
import {
  MembershipAnalyticsScreen,
  MembershipApplicationsScreen,
  MembershipBenefitsScreen,
  MembershipCardsScreen,
  MembershipExpiryScreen,
  MembershipHistoryScreen,
  MembershipPaymentsScreen,
  MembershipPlanChangeScreen,
  MembershipPlansScreen,
  MembershipRenewalsScreen,
  MembershipTiersScreen,
} from './modules/membership/MembershipOpsScreens';
import {
  AllCardsScreen,
  CardDashboardScreen,
  CardDesignStudioScreen,
  CardTypesScreen,
} from './modules/membership/cards/CardsCoreScreens';
import {
  CardDetailScreen,
  CardHistoryScreen,
  CardIdentifiersScreen,
  CardManagementScreen,
  CardPreviewScreen,
  CardPrintingScreen,
  CardSettingsScreen,
  CardVerifyScreen,
  CustomerCardsScreen,
} from './modules/membership/cards/CardsOpsScreens';
import {
  MembershipAutomationScreen,
  MembershipFullProfileScreen,
  MembershipGroupsScreen,
  MembershipNotificationsScreen,
  MembershipReferralsScreen,
  MembershipSettingsScreen,
} from './modules/membership/MembershipEnterpriseScreens';
import {
  SupportCreateTicketScreen,
  SupportDashboardScreen,
  SupportKnowledgeBaseScreen,
  SupportLiveChatNoticeScreen,
  SupportTicketDetailScreen,
  SupportTicketsListScreen,
} from './modules/growth/SupportScreens';

class ScreenErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div className="hot-card" style={{ borderLeft: '4px solid #B42318', maxWidth: 640, margin: '1.5rem auto' }}>
          <h3 style={{ marginTop: 0, color: '#B42318' }}>Something went wrong loading this screen</h3>
          <div style={{ fontSize: '0.82rem', color: '#5D5A52', marginBottom: '0.9rem' }}>
            {String(this.state.error?.message || this.state.error)}
          </div>
          <button type="button" className="btn-gold" onClick={() => { this.setState({ error: null }); window.location.href = '/dashboard'; }}>
            Return to Dashboard
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRoutes({ user }) {
  const { path } = useRouter();
  let m = null;

  // Dashboard & Inventory
  if (path === '/' || path === '/dashboard') return <DashboardOverviewScreen user={user} />;
  if (path === '/screens') return <ScreenInventoryScreen />;

  // Orders (Complete 10-Screen Module)
  if (path === '/orders/dashboard' || path === '/orders/overview') return <OrderDashboardScreen />;
  if (path === '/orders') return <AllOrdersScreen />;
  if (path === '/orders/create' || path === '/orders/new') return <OrderFormScreen />;
  // Advanced Order Tracking Suite (replaces simple tracking view)
  if (path === '/orders/tracking/dashboard' || path === '/orders/tracking/reports') return <OrderTrackingDashboardScreen />;
  if (path === '/orders/tracking' || path === '/orders/tracking/live' || path === '/orders/tracking/history') return <AllOrderTrackingScreen />;
  if (path === '/orders/tracking/pending') return <AllOrderTrackingScreen view="pending" title="Pending Orders Tracking" />;
  if (path === '/orders/tracking/confirmed') return <AllOrderTrackingScreen view="confirmed" title="Confirmed Orders Tracking" />;
  if (path === '/orders/tracking/production') return <AllOrderTrackingScreen view="production" title="Production Tracking" />;
  if (path === '/orders/tracking/quality') return <AllOrderTrackingScreen view="quality" title="Quality Inspection Queue" />;
  if (path === '/orders/tracking/fitting' || path === '/orders/tracking/rework') return <AllOrderTrackingScreen view="fitting" title="Fitting & Rework Orders" />;
  if (path === '/orders/tracking/collection') return <AllOrderTrackingScreen view="collection" title="Ready for Collection" />;
  if (path === '/orders/tracking/delivery') return <AllOrderTrackingScreen view="delivery" title="Delivery Tracking" />;
  if (path === '/orders/tracking/delayed') return <AllOrderTrackingScreen view="delayed" title="Delayed Orders" />;
  if (path === '/orders/tracking/overdue') return <AllOrderTrackingScreen view="overdue" title="Overdue Orders" />;
  if (path === '/orders/tracking/completed') return <AllOrderTrackingScreen view="completed" title="Completed Orders Tracking" />;
  if (path === '/orders/tracking/cancelled') return <AllOrderTrackingScreen view="cancelled" title="Cancelled Orders Tracking" />;
  m = matchPath('/orders/tracking/:orderId', path);
  if (m) return <OrderTrackingDetailScreen orderId={m.orderId} />;
  m = matchPath('/track/:token', path);
  if (m) return <PublicCustomerTrackerScreen token={m.token} />;
  if (path === '/orders/due') return <DueOrdersScreen />;
  if (path === '/orders/overdue') return <DueOrdersScreen overdueOnly />;
  if (path === '/orders/history') return <OrderHistoryScreen />;
  if (path === '/orders/archived') return <ArchivedOrdersScreen />;
  // Tailoring Order Categories & Service Catalogue
  if (path === '/orders/categories/dashboard' || path === '/orders/categories/reports') return <CategoryDashboardScreen />;
  if (path === '/orders/categories') return <AllCategoriesScreen />;
  if (path === '/orders/categories/create') return <CreateCategoryScreen />;
  m = matchPath('/orders/categories/:id', path);
  if (m) return <CategoryDetailScreen categoryId={m.id} />;
  if (path === '/orders/tailoring-types') return <TailoringTypesScreen />;
  if (path === '/orders/service-catalogue') return <ServiceCatalogueScreen />;
  if (path === '/orders/category-pricing' || path === '/orders/price-lists') return <PriceListsScreen />;
  if (path === '/orders/custom-pricing') return <CustomPricingRulesScreen />;
  if (path === '/orders/draft') return <AllOrdersScreen initialStatus="Draft" />;
  if (path === '/orders/pending') return <AllOrdersScreen initialStatus="Pending" />;
  if (path === '/orders/confirmed') return <AllOrdersScreen initialStatus="Confirmed" />;
  if (path === '/orders/production') return <AllOrdersScreen initialStatus="In Production" />;
  if (path === '/orders/quality-checking') return <AllOrdersScreen initialStatus="Quality Checking" />;
  if (path === '/orders/ready') return <AllOrdersScreen initialStatus="Ready for Delivery" />;
  if (path === '/orders/delivered') return <AllOrdersScreen initialStatus="Delivered" />;
  if (path === '/orders/completed') return <AllOrdersScreen initialStatus="Completed" />;
  if (path === '/orders/cancelled') return <AllOrdersScreen initialStatus="Cancelled" />;
  m = matchPath('/orders/:id/edit', path);
  if (m) return <OrderFormScreen orderId={m.id} />;
  m = matchPath('/orders/:id/invoice', path);
  if (m) return <OrderPrintScreen orderId={m.id} mode="invoice" />;
  m = matchPath('/orders/:id/print', path);
  if (m) return <OrderPrintScreen orderId={m.id} mode="print" />;
  m = matchPath('/orders/:id', path);
  if (m) return <OrderDetailsScreen orderId={m.id} />;

  // Customers (Complete 13-Screen CRM Module)
  if (path === '/customers/dashboard' || path === '/customers/overview') return <CustomerDashboardScreen />;
  if (path === '/customers') return <AllCustomersScreen />;
  if (path === '/customers/new' || path === '/customers/create') return <CustomerFormScreen />;
  if (path === '/customers/directory') return <CustomerDirectoryScreen />;
  if (path === '/customers/measurements') return <CustomerMeasurementsScreen />;
  if (path === '/customers/orders') return <CustomerOrdersScreen />;
  if (path === '/customers/payments') return <CustomerPaymentsScreen />;
  if (path === '/customers/alterations') return <CustomerAlterationsScreen />;
  if (path === '/customers/appointments') return <CustomerAppointmentsScreen />;
  if (path === '/customers/history') return <CustomerHistoryScreen />;
  if (path === '/customers/archived') return <ArchivedCustomersScreen />;
  m = matchPath('/customers/:id/edit', path);
  if (m) return <CustomerFormScreen customerId={m.id} />;
  m = matchPath('/customers/:id/orders', path);
  if (m) return <CustomerProfileScreen customerId={m.id} initialTab="orders" />;
  m = matchPath('/customers/:id/measurements', path);
  if (m) return <CustomerProfileScreen customerId={m.id} initialTab="measurements" />;
  m = matchPath('/customers/:id/payments', path);
  if (m) return <CustomerProfileScreen customerId={m.id} initialTab="payments" />;
  m = matchPath('/customers/:id/alterations', path);
  if (m) return <CustomerProfileScreen customerId={m.id} initialTab="alterations" />;
  m = matchPath('/customers/:id/appointments', path);
  if (m) return <CustomerProfileScreen customerId={m.id} initialTab="appointments" />;
  m = matchPath('/customers/:id/history', path);
  if (m) return <CustomerProfileScreen customerId={m.id} initialTab="activity" />;
  m = matchPath('/customers/:id', path);
  if (m) return <CustomerProfileScreen customerId={m.id} initialTab="overview" />;

  // Measurements (Complete 15-Screen Module)
  if (path === '/measurements/dashboard') return <MeasurementDashboardScreen />;
  if (path === '/measurements') return <AllMeasurementsScreen />;
  if (path === '/measurements/new' || path === '/measurements/create') return <MeasurementFormScreen />;
  if (path === '/measurements/customers') return <CustomerMeasurementProfilesScreen />;
  if (path === '/measurements/men') return <AllMeasurementsScreen genderFilter="Men" />;
  if (path === '/measurements/women') return <AllMeasurementsScreen genderFilter="Women" />;
  if (path === '/measurements/templates') return <MeasurementTemplatesScreen />;
  if (path === '/measurements/templates/new') return <TemplateFormScreen />;
  m = matchPath('/measurements/templates/:id/edit', path);
  if (m) return <TemplateFormScreen templateId={m.id} />;
  if (path === '/measurements/history') return <MeasurementHistoryScreen />;
  if (path === '/measurements/compare') return <MeasurementCompareScreen />;
  if (path === '/measurements/sheets') return <MeasurementSheetsScreen />;
  if (path === '/measurements/archived') return <ArchivedMeasurementsScreen />;
  m = matchPath('/measurements/:id/edit', path);
  if (m) return <MeasurementFormScreen measurementId={m.id} />;
  m = matchPath('/measurements/:id/print', path);
  if (m) return <MeasurementDetailScreen measurementId={m.id} isPrint />;
  m = matchPath('/measurements/:id', path);
  if (m) return <MeasurementDetailScreen measurementId={m.id} />;

  // Designs & Styles (Complete 17-Screen Catalogue Module)
  if (path === '/designs/dashboard') return <DesignsDashboardScreen />;
  if (path === '/designs') return <AllDesignsScreen />;
  if (path === '/designs/new' || path === '/designs/create') return <DesignFormScreen />;
  if (path === '/designs/for-him') return <AllDesignsScreen audienceFilter="For Him" />;
  if (path === '/designs/for-her') return <AllDesignsScreen audienceFilter="For Her" />;
  if (path === '/designs/featured') return <AllDesignsScreen featuredOnly />;
  if (path === '/designs/collections') return <CollectionsScreen />;
  if (path === '/designs/collections/new') return <CollectionFormScreen />;
  if (path === '/designs/categories') return <CategoriesScreen />;
  if (path === '/designs/fabrics') return <FabricsScreen />;
  if (path === '/designs/colours') return <ColoursScreen />;
  if (path === '/designs/gallery') return <DesignGalleryScreen />;
  if (path === '/designs/history') return <DesignHistoryScreen />;
  if (path === '/designs/archived') return <ArchivedDesignsScreen />;
  m = matchPath('/designs/:id/edit', path);
  if (m) return <DesignFormScreen designId={m.id} />;
  m = matchPath('/designs/:id', path);
  if (m) return <DesignDetailScreen designId={m.id} />;

  // Materials & Stock (Complete 17-Screen Inventory Module)
  if (path === '/materials/dashboard' || path === '/materials/overview') return <InventoryDashboardScreen />;
  if (path === '/materials') return <AllMaterialsScreen />;
  if (path === '/materials/new' || path === '/materials/create') return <MaterialFormScreen />;
  if (path === '/materials/categories') return <MaterialCategoriesScreen />;
  if (path === '/materials/stock-in') return <StockInScreen />;
  if (path === '/materials/stock-out') return <StockOutScreen />;
  if (path === '/materials/adjustments') return <StockAdjustmentScreen />;
  if (path === '/materials/history') return <StockHistoryScreen />;
  if (path === '/materials/low-stock') return <LowStockScreen />;
  if (path === '/materials/purchases') return <PurchaseOrdersScreen />;
  if (path === '/materials/purchases/new') return <PurchaseOrderFormScreen />;
  if (path === '/materials/locations') return <StockLocationsScreen />;
  if (path === '/materials/reports') return <InventoryReportsScreen />;
  if (path === '/materials/archived') return <ArchivedMaterialsScreen />;

  // Advanced WMS, Purchase Orders, GRN & Inter-Warehouse Transfers
  if (path === '/inventory' || path === '/inventory/dashboard') return <WmsDashboardScreen />;
  if (path === '/inventory/warehouses') return <WarehousesListScreen />;
  if (path === '/inventory/warehouses/locations') return <WarehouseLocationsScreen />;
  if (path === '/inventory/warehouses/stock') return <WarehouseStockScreen />;
  if (path === '/inventory/purchases/dashboard' || path === '/inventory/purchases/orders') return <WmsPurchaseOrdersScreen />;
  if (path === '/inventory/purchases/orders/create') return <CreatePurchaseOrderScreen />;
  if (path === '/inventory/purchases/pending' || path === '/inventory/purchases/approvals') return <WmsPurchaseOrdersScreen statusFilter="Pending Approval" title="Pending PO Approvals" />;
  if (path === '/inventory/purchases/partial') return <WmsPurchaseOrdersScreen statusFilter="Partially Received" title="Partially Received POs" />;
  if (path === '/inventory/purchases/completed') return <WmsPurchaseOrdersScreen statusFilter="Fully Received" title="Completed POs" />;
  if (path === '/inventory/purchases/requisitions' || path === '/inventory/purchases/requisitions/create') return <RequisitionsScreen />;
  if (path === '/inventory/purchases/rfq' || path === '/inventory/purchases/quotations' || path === '/inventory/purchases/quotation-comparison') return <QuotationsScreen />;
  if (path === '/inventory/grn') return <GrnScreen />;
  if (path === '/inventory/supplier-returns') return <SupplierReturnsScreen />;
  if (path === '/inventory/transfers' || path === '/inventory/transfers/dashboard' || path === '/inventory/transfers/requests' || path === '/inventory/transfers/history') return <StockTransfersScreen />;
  if (path === '/inventory/transfers/in-transit' || path === '/inventory/transfers/receiving') return <StockTransfersScreen statusFilter="In Transit" title="Goods In Transit & Receiving" />;
  if (path === '/inventory/reservations') return <ReservationsScreen />;
  if (path === '/inventory/batches') return <BatchesScreen />;
  if (path === '/inventory/stock-counts') return <StockCountsScreen />;

  // Smart Stock Checking & Inventory Intelligence (19 Routes)
  if (path === '/inventory/smart-stock' || path === '/inventory/smart-stock/dashboard' || path === '/inventory/smart-stock/reports') return <SmartStockDashboardScreen />;
  if (path === '/inventory/smart-stock/check' || path === '/inventory/smart-stock/availability' || path === '/inventory/smart-stock/reservations') return <SmartStockCheckScreen />;
  if (path === '/inventory/smart-stock/requirements' || path === '/inventory/smart-stock/production-check') return <SmartRequirementsScreen />;
  if (path === '/inventory/smart-stock/reorder' || path === '/inventory/smart-stock/shortages' || path === '/inventory/smart-stock/replenishment') return <SmartReorderScreen />;
  if (path === '/inventory/smart-stock/forecasting' || path === '/inventory/smart-stock/consumption') return <SmartForecastingScreen />;
  if (path === '/inventory/smart-stock/discrepancies') return <SmartDiscrepanciesScreen />;
  if (path === '/inventory/smart-stock/warehouse-availability') return <SmartWarehouseAvailabilityScreen />;
  if (path === '/inventory/smart-stock/ageing' || path === '/inventory/smart-stock/slow-moving') return <SmartAgeingScreen />;
  if (path === '/inventory/smart-stock/alerts') return <SmartAlertsScreen />;
  if (path === '/inventory/smart-stock/config') return <SmartConfigScreen />;
  m = matchPath('/materials/:id/edit', path);
  if (m) return <MaterialFormScreen materialId={m.id} />;
  m = matchPath('/materials/:id', path);
  if (m) return <MaterialDetailScreen materialId={m.id} />;

  // Production (Complete 11-Screen Module)
  if (path === '/production/dashboard' || path === '/production/overview') return <ProductionDashboardScreen />;
  if (path === '/production' || path === '/production/orders') return <ProductionOrdersScreen />;
  if (path === '/production/orders/create') return <ProductionOrderFormScreen />;
  m = matchPath('/production/orders/:id/edit', path);
  if (m) return <ProductionOrderFormScreen productionId={m.id} />;
  m = matchPath('/production/orders/:id', path);
  if (m) return <ProductionOrderDetailScreen productionId={m.id} />;
  if (path === '/production/schedule') return <ProductionScheduleScreen />;
  if (path === '/production/assign-tailor' || path === '/production/assign') return <AssignTailorScreen />;
  if (path === '/production/tracking') return <ProductionTrackingScreen />;
  m = matchPath('/production/tracking/:id', path);
  if (m) return <ProductionTrackingScreen productionId={m.id} />;
  if (path === '/production/workload') return <TailorWorkloadScreen />;
  m = matchPath('/production/workload/:employeeId', path);
  if (m) return <TailorProfileScreen employeeId={m.employeeId} />;
  m = matchPath('/production/:id', path);
  if (m) return <ProductionOrderDetailScreen productionId={m.id} />;

  // Alterations (Complete 10-Screen Module)
  if (path === '/alterations/dashboard') return <AlterationDashboardScreen />;
  if (path === '/alterations') return <AllAlterationsScreen />;
  if (path === '/alterations/create' || path === '/alterations/new') return <AlterationFormScreen />;
  if (path === '/alterations/assessment') return <AlterationAssessmentScreen />;
  if (path === '/alterations/assign-tailor') return <AlterationAssignScreen />;
  if (path === '/alterations/tracking') return <AlterationTrackingScreen />;
  if (path === '/alterations/charges') return <AlterationChargesScreen />;
  if (path === '/alterations/schedule') return <AlterationScheduleScreen />;
  if (path === '/alterations/quality-inspection') return <AlterationQCScreen />;
  if (path === '/alterations/history') return <AlterationHistoryScreen />;
  m = matchPath('/alterations/:id/edit', path);
  if (m) return <AlterationFormScreen altId={m.id} />;
  m = matchPath('/alterations/:id', path);
  if (m) return <AlterationDetailScreen altId={m.id} />;

  // Deliveries (Complete 15-Route Module)
  if (path === '/deliveries/dashboard' || path === '/deliveries/overview') return <DeliveryDashboardScreen />;
  if (path === '/deliveries') return <AllDeliveriesScreen />;
  if (path === '/deliveries/create' || path === '/deliveries/new') return <DeliveryFormScreen />;
  if (path === '/deliveries/schedule') return <DeliveryScheduleScreen />;
  if (path === '/deliveries/assign-staff') return <AssignDeliveryStaffScreen />;
  if (path === '/deliveries/tracking') return <DeliveryTrackingScreen />;
  m = matchPath('/deliveries/tracking/:id', path);
  if (m) return <DeliveryTrackingScreen deliveryId={m.id} />;
  if (path === '/deliveries/pickups') return <PickupManagementScreen />;
  m = matchPath('/deliveries/pickups/:id', path);
  if (m) return <DeliveryDetailScreen deliveryId={m.id} />;
  if (path === '/deliveries/doorstep') return <DoorstepDeliveryScreen />;
  m = matchPath('/deliveries/doorstep/:id', path);
  if (m) return <DeliveryDetailScreen deliveryId={m.id} />;
  if (path === '/deliveries/charges') return <DeliveryChargesScreen />;
  if (path === '/deliveries/history') return <DeliveryHistoryScreen />;
  m = matchPath('/deliveries/:id/edit', path);
  if (m) return <DeliveryFormScreen deliveryId={m.id} />;
  m = matchPath('/deliveries/:id', path);
  if (m) return <DeliveryDetailScreen deliveryId={m.id} />;

  // POS & Billing (Complete 11-Screen Module)
  if (path === '/pos/dashboard' || path === '/pos/overview') return <PosDashboardScreen />;
  if (path === '/pos' || path === '/pos/terminal' || path === '/pos/new') return <PosTerminalScreen />;
  if (path === '/pos/invoices') return <AllInvoicesScreen />;
  m = matchPath('/pos/invoices/:id/edit', path);
  if (m) return <EditDraftInvoiceScreen invoiceId={m.id} />;
  m = matchPath('/pos/invoices/:id', path);
  if (m) return <InvoiceDetailScreen invoiceId={m.id} />;
  if (path === '/pos/payments') return <PaymentsScreen />;
  m = matchPath('/pos/payments/:id', path);
  if (m) return <PaymentDetailScreen paymentId={m.id} />;
  if (path === '/pos/discounts') return <DiscountsScreen />;
  if (path === '/pos/discounts/create') return <DiscountsScreen createMode />;
  if (path === '/pos/taxes') return <TaxesScreen />;
  if (path === '/pos/taxes/create') return <TaxesScreen createMode />;
  if (path === '/pos/refunds') return <RefundsScreen />;
  if (path === '/pos/refunds/create') return <RefundsScreen createMode />;
  if (path === '/pos/register') return <CashRegisterScreen mode="overview" />;
  if (path === '/pos/register/open') return <CashRegisterScreen mode="open" />;
  if (path === '/pos/register/close') return <CashRegisterScreen mode="close" />;
  if (path === '/pos/held-sales') return <PosHeldSalesScreen />;
  m = matchPath('/pos/checkout/:id', path);
  if (m) return <PosSplitCheckoutScreen invoiceId={m.id} />;
  if (path === '/pos/shifts') return <PosShiftsScreen />;
  if (path === '/pos/history') return <SalesHistoryScreen />;
  if (path === '/pos/receipts') return <ReceiptsScreen />;

  // Consolidated POS Payment Management Hub, Vouchers, Cash Movements & Admin
  if (path === '/pos/payment-hub') return <PosPaymentHubScreen />;
  if (path === '/pos/vouchers') return <PosVouchersScreen />;
  if (path === '/pos/cash-movements') return <PosCashMovementsScreen />;
  if (path === '/pos/payment-admin/gateways') return <PosPaymentAdminScreen section="gateways" />;
  if (path === '/pos/payment-admin/banks') return <PosPaymentAdminScreen section="banks" />;
  if (path === '/pos/payment-admin/fees') return <PosPaymentAdminScreen section="fees" />;
  if (path === '/pos/payment-admin/approvals') return <PosPaymentAdminScreen section="approvals" />;
  if (path === '/pos/payment-admin/numbering' || path === '/pos/payment-admin/settings') return <PosPaymentAdminScreen section="numbering" />;

  // Advance Payment Management (10 Routes)
  if (path === '/pos/advance-payments/dashboard' || path === '/pos/advance-payments/reports') return <AdvanceDashboardScreen />;
  if (path === '/pos/advance-payments' || path === '/pos/advance-payments/history') return <AdvanceListScreen />;
  if (path === '/pos/advance-payments/create') return <ReceiveAdvanceScreen />;
  if (path === '/pos/advance-payments/customers') return <AdvanceListScreen title="Customer Advances" subtitle="Advances grouped by customer master record" />;
  if (path === '/pos/advance-payments/orders') return <AdvanceListScreen scope="orders" title="Order Advances" subtitle="Advances linked directly to bespoke tailoring orders" />;
  if (path === '/pos/advance-payments/unallocated') return <AdvanceListScreen scope="unallocated" title="Unallocated Advances" subtitle="Available customer deposits awaiting invoice allocation" />;
  if (path === '/pos/advance-payments/allocations') return <AdvanceListScreen scope="unallocated" title="Advance Allocations" subtitle="Allocate available customer advances to open invoices" />;
  if (path === '/pos/advance-payments/refunds') return <AdvanceListScreen scope="refunded" title="Advance Refunds" subtitle="Tracked advance refund & reversal history" />;

  // Credit Payment Management (16 Routes)
  if (path === '/pos/credit/dashboard' || path === '/pos/credit/reports') return <CreditDashboardScreen />;
  if (path === '/pos/credit/customers' || path === '/pos/credit/limits') return <CreditCustomersScreen />;
  if (path === '/pos/credit/outstanding' || path === '/pos/credit/settlements' || path === '/pos/credit/statements') return <CreditCustomersScreen title="Outstanding Credit & Settlements" onlyOutstanding />;
  if (path === '/pos/credit/applications') return <CreditApplicationsScreen />;
  if (path === '/pos/credit/approvals') return <CreditApplicationsScreen title="Credit Approvals" />;
  if (path === '/pos/credit/sales') return <CreditSalesScreen />;
  if (path === '/pos/credit/overdue') return <CreditSalesScreen onlyOverdue title="Overdue Credit Sales" />;
  if (path === '/pos/credit/installments') return <CreditInstallmentsScreen />;
  if (path === '/pos/credit/collections') return <CreditCollectionsScreen />;
  if (path === '/pos/credit/history' || path === '/pos/credit/adjustments') return <CreditHistoryScreen />;
  if (path === '/pos/credit/settings') return <CreditSettingsScreen />;

  // Payments & Receipts (Complete 17-Route Central Ledger Module)
  if (path === '/payments/dashboard' || path === '/payments/overview') return <PaymentDashboardScreen />;
  if (path === '/payments' || path === '/payments/ledger' || path === '/payments/history') return <PaymentLedgerScreen />;
  m = matchPath('/payments/transactions/:id', path);
  if (m) return <TransactionDetailScreen transactionId={m.id} />;
  if (path === '/payments/receive' || path === '/payments/new') return <ReceivePaymentScreen />;
  if (path === '/payments/customer-payments') return <LedgerCustomerPaymentsScreen />;
  m = matchPath('/payments/customer-payments/:customerId', path);
  if (m) return <CustomerPaymentProfileScreen customerId={m.customerId} />;
  if (path === '/payments/advance') return <AdvancePaymentsScreen />;
  if (path === '/payments/outstanding' || path === '/payments/pending') return <OutstandingPaymentsScreen />;
  if (path === '/payments/supplier-payments') return <SupplierPaymentsScreen />;
  if (path === '/payments/refunds') return <PaymentRefundsScreen />;
  m = matchPath('/payments/refunds/:id', path);
  if (m) return <PaymentRefundDetailScreen refundId={m.id} />;
  if (path === '/payments/receipts') return <PaymentReceiptsScreen />;
  m = matchPath('/payments/receipts/:id', path);
  if (m) return <PaymentReceiptDetailScreen receiptId={m.id} />;
  if (path === '/payments/reconciliation') return <ReconciliationScreen />;
  m = matchPath('/payments/reconciliation/:id', path);
  if (m) return <ReconciliationDetailScreen sessionId={m.id} />;
  if (path === '/payments/methods') return <PaymentMethodsScreen />;
  if (path === '/payments/reports') return <PaymentReportsScreen />;
  m = matchPath('/payments/:id', path);
  if (m) return <TransactionDetailScreen transactionId={m.id} />;

  // Suppliers (Complete 16-Route Module)
  if (path === '/suppliers/dashboard' || path === '/suppliers/overview') return <SupplierDashboardScreen />;
  if (path === '/suppliers') return <AllSuppliersScreen />;
  if (path === '/suppliers/create' || path === '/suppliers/new') return <SupplierFormScreen />;
  if (path === '/suppliers/categories') return <SupplierCategoriesScreen />;
  if (path === '/suppliers/materials') return <SupplierMaterialsScreen />;
  m = matchPath('/suppliers/materials/:id', path);
  if (m) return <SupplierMaterialDetailScreen materialId={m.id} />;
  if (path === '/suppliers/purchase-orders' || path === '/suppliers/purchases') return <SupplierPOsScreen />;
  if (path === '/suppliers/goods-received') return <GoodsReceivedScreen />;
  if (path === '/suppliers/invoices') return <SupplierInvoicesScreen />;
  m = matchPath('/suppliers/invoices/:id', path);
  if (m) return <SupplierInvoiceDetailScreen invoiceId={m.id} />;
  if (path === '/suppliers/payments') return <SupplierPaymentsBridgeScreen />;
  if (path === '/suppliers/performance') return <SupplierPerformanceScreen />;
  if (path === '/suppliers/history') return <SupplierHistoryScreen />;
  if (path === '/suppliers/archived') return <ArchivedSuppliersScreen />;
  m = matchPath('/suppliers/:id/edit', path);
  if (m) return <SupplierFormScreen supplierId={m.id} />;
  m = matchPath('/suppliers/:id', path);
  if (m) return <SupplierProfileScreen supplierId={m.id} />;

  // Employees (Complete 16-Route Module)
  if (path === '/employees/dashboard' || path === '/employees/overview') return <EmployeeDashboardScreen />;
  if (path === '/employees') return <EmployeeListScreen />;
  if (path === '/employees/create' || path === '/employees/new') return <EmployeeFormScreen />;
  if (path === '/employees/attendance' || path === '/employees/attendance/daily') return <AttendanceScreen mode="daily" />;
  if (path === '/employees/attendance/monthly') return <AttendanceScreen mode="monthly" />;
  if (path === '/employees/leave') return <LeaveScreen />;
  if (path === '/employees/leave/create') return <LeaveScreen createMode />;
  m = matchPath('/employees/leave/:id', path);
  if (m) return <LeaveDetailScreen leaveId={m.id} />;
  if (path === '/employees/salaries') return <SalariesScreen />;
  if (path === '/employees/salaries/payroll') return <SalariesScreen payrollMode />;
  m = matchPath('/employees/salaries/:id', path);
  if (m) return <PayslipDetailScreen payrollId={m.id} />;
  if (path === '/employees/tailor-performance' || path === '/employees/performance') return <TailorPerformanceScreen />;
  m = matchPath('/employees/tailor-performance/:id', path);
  if (m) return <TailorPerformanceDetailScreen employeeId={m.id} />;
  m = matchPath('/employees/:id/edit', path);
  if (m) return <EmployeeFormScreen employeeId={m.id} />;
  m = matchPath('/employees/:id', path);
  if (m) return <EmployeeProfileScreen employeeId={m.id} />;

  // Expenses (Complete 12-Route Module)
  if (path === '/expenses/dashboard' || path === '/expenses/overview') return <ExpenseDashboardScreen />;
  if (path === '/expenses') return <ExpenseListScreen />;
  if (path === '/expenses/create' || path === '/expenses/new') return <ExpenseFormScreen />;
  if (path === '/expenses/categories') return <ExpenseCategoriesScreen />;
  if (path === '/expenses/receipts') return <ExpenseReceiptsScreen />;
  if (path === '/expenses/approvals') return <ExpenseApprovalsScreen />;
  if (path === '/expenses/payments') return <ExpensePaymentsScreen />;
  if (path === '/expenses/reports') return <ExpenseReportsScreen />;
  if (path === '/expenses/history') return <ExpenseHistoryScreen />;
  if (path === '/expenses/archived') return <ArchivedExpensesScreen />;
  m = matchPath('/expenses/:id/edit', path);
  if (m) return <ExpenseFormScreen expenseId={m.id} />;
  m = matchPath('/expenses/:id', path);
  if (m) return <ExpenseDetailScreen expenseId={m.id} />;

  // Reports & Analytics (All 20 Reports + BI Suite)
  if (path === '/reports/dashboard') return <ReportsDashboardScreen />;
  if (path === '/reports') return <ReportsHubScreen />;
  if (path === '/reports/custom') return <CustomReportBuilderScreen />;
  if (path === '/reports/saved') return <SavedReportsScreen />;
  if (path === '/reports/scheduled') return <ScheduledReportsScreen />;
  if (path === '/reports/exports') return <ExportHistoryScreen />;
  if (path === '/reports/comparison') return <ReportComparisonScreen />;
  if (path === '/reports/financial-summary') return <FinancialSummaryScreen />;
  if (path === '/reports/operations') return <ReportViewerScreen reportId="production-summary" />;
  if (path === '/reports/sales' || path === '/reports/sales/summary') return <ReportViewerScreen reportId="sales-summary" />;
  if (path === '/reports/sales/category') return <ReportViewerScreen reportId="sales-category" />;
  if (path === '/reports/sales/customer') return <ReportViewerScreen reportId="sales-customer" />;
  if (path === '/reports/sales/daily') return <ReportViewerScreen reportId="sales-daily" />;
  if (path === '/reports/sales/monthly') return <ReportViewerScreen reportId="sales-monthly" />;
  if (path === '/reports/profit-loss') return <ReportViewerScreen reportId="profit-loss" />;
  if (path === '/reports/expenses') return <ReportViewerScreen reportId="expense-summary" />;
  if (path === '/reports/payments') return <ReportViewerScreen reportId="payment-collection" />;
  if (path === '/reports/production' || path === '/reports/production/summary') return <ReportViewerScreen reportId="production-summary" />;
  if (path === '/reports/production/tailor') return <ReportViewerScreen reportId="tailor-performance" />;
  if (path === '/reports/production/stages') return <ReportViewerScreen reportId="production-stages" />;
  if (path === '/reports/production/delays') return <ReportViewerScreen reportId="production-delays" />;
  if (path === '/reports/production/quality') return <ReportViewerScreen reportId="production-quality" />;
  if (path === '/reports/inventory' || path === '/reports/inventory/current-stock') return <ReportViewerScreen reportId="material-stock" />;
  if (path === '/reports/inventory/valuation') return <ReportViewerScreen reportId="inventory-valuation" />;
  if (path === '/reports/inventory/low-stock') return <ReportViewerScreen reportId="inventory-low-stock" />;
  if (path === '/reports/inventory/consumption') return <ReportViewerScreen reportId="material-consumption" />;
  if (path === '/reports/inventory/movements') return <ReportViewerScreen reportId="inventory-movements" />;
  if (path === '/reports/inventory/purchases') return <ReportViewerScreen reportId="purchase-summary" />;
  if (path === '/reports/customers') return <ReportViewerScreen reportId="customer-analysis" />;
  if (path === '/reports/orders') return <ReportViewerScreen reportId="order-summary" />;
  if (path === '/reports/delivery') return <ReportViewerScreen reportId="delivery-performance" />;
  if (path === '/reports/employees') return <ReportViewerScreen reportId="employee-attendance" />;
  m = matchPath('/reports/:reportId', path);
  if (m) return <ReportViewerScreen reportId={m.reportId} />;

  // Appointments (Complete 11-Route Module)
  if (path === '/appointments/dashboard' || path === '/appointments/overview') return <AppointmentDashboardScreen />;
  if (path === '/appointments/calendar') return <AppointmentCalendarScreen />;
  if (path === '/appointments') return <AppointmentListScreen />;
  if (path === '/appointments/create' || path === '/appointments/new') return <AppointmentFormScreen />;
  if (path === '/appointments/customers') return <CustomerAppointmentsMgmtScreen />;
  m = matchPath('/appointments/customers/:customerId', path);
  if (m) return <CustomerProfileScreen customerId={m.customerId} initialTab="appointments" />;
  if (path === '/appointments/staff-availability') return <StaffAvailabilityScreen />;
  if (path === '/appointments/reminders') return <AppointmentRemindersScreen />;
  if (path === '/appointments/history') return <AppointmentHistoryScreen />;
  m = matchPath('/appointments/:id/edit', path);
  if (m) return <AppointmentFormScreen appointmentId={m.id} />;
  m = matchPath('/appointments/:id', path);
  if (m) return <AppointmentDetailScreen appointmentId={m.id} />;

  // Settings & Administration (Complete 11-Route Module)
  if (path === '/settings') return <SettingsDashboardScreen />;
  if (path === '/settings/company') return <CompanyProfileScreen />;
  if (path === '/settings/users') return <UserManagementScreen />;
  if (path === '/settings/roles') return <RolesRbacScreen />;
  if (path === '/settings/branches') return <BranchesScreen />;
  if (path === '/settings/invoice-payment' || path === '/settings/billing') return <InvoicePaymentSettingsScreen />;
  if (path === '/settings/audit-logs' || path === '/settings/audit') return <AuditLogsScreen />;
  if (path === '/settings/backup-restore' || path === '/settings/backup') return <BackupRestoreScreen />;
  if (path === '/settings/general') return <GeneralSettingsScreen />;
  if (path === '/settings/notifications') return <NotificationsSettingsScreen />;
  if (path === '/settings/system') return <SystemConfigScreen />;

  // Promotion Campaigns (Complete 19-Route Module)
  if (path === '/promotions/dashboard') return <PromotionsDashboardScreen />;
  if (path === '/promotions') return <PromotionsListScreen />;
  if (path === '/promotions/create' || path === '/promotions/new') return <PromotionFormScreen />;
  if (path === '/promotions/active') return <PromotionsListScreen statusFilter="Active" />;
  if (path === '/promotions/scheduled') return <PromotionsListScreen statusFilter="Scheduled" />;
  if (path === '/promotions/drafts') return <PromotionsListScreen statusFilter="Draft" />;
  if (path === '/promotions/expired') return <PromotionsListScreen statusFilter="Expired" />;
  if (path === '/promotions/coupons') return <PromoCouponsScreen />;
  if (path === '/promotions/discount-rules') return <PromoDiscountRulesScreen />;
  if (path === '/promotions/bundles') return <PromoFilteredTypeScreen typeMatch="bundle" title="Bundle & Package Offers" subtitle="Multi-garment bespoke & wedding suite bundles" />;
  if (path === '/promotions/seasonal') return <PromoFilteredTypeScreen typeMatch="season" title="Seasonal Promotions" subtitle="Avurudu, Christmas, New Year & festive tailoring offers" />;
  if (path === '/promotions/audiences') return <PromoAudiencesScreen />;
  if (path === '/promotions/calendar') return <PromoCalendarScreen />;
  if (path === '/promotions/approvals') return <PromoApprovalsScreen />;
  if (path === '/promotions/analytics') return <PromoAnalyticsScreen />;
  if (path === '/promotions/experiments') return <PromoExperimentsScreen />;
  if (path === '/promotions/history') return <PromoHistoryScreen />;
  m = matchPath('/promotions/:id/edit', path);
  if (m) return <PromotionFormScreen campaignId={m.id} />;
  m = matchPath('/promotions/:id', path);
  if (m) return <PromotionDetailScreen campaignId={m.id} />;

  // Customer Loyalty & Discounts (Complete 17-Route Module)
  if (path === '/loyalty/dashboard') return <LoyaltyDashboardScreen />;
  if (path === '/loyalty/members') return <LoyaltyMembersScreen />;
  m = matchPath('/loyalty/members/:customerId', path);
  if (m) return <LoyaltyMemberDetailScreen customerId={m.customerId} />;
  if (path === '/loyalty/tiers' || path === '/loyalty/discounts') return <LoyaltyTiersScreen />;
  if (path === '/loyalty/points' || path === '/loyalty/transactions' || path === '/loyalty/history') return <LoyaltyTransactionsScreen />;
  if (path === '/loyalty/earn-rules') return <LoyaltyEarnRulesScreen />;
  if (path === '/loyalty/redeem-rules') return <LoyaltyRedeemRulesScreen />;
  if (path === '/loyalty/rewards') return <LoyaltyRewardsScreen />;
  if (path === '/loyalty/reward-campaigns') return <LoyaltyCampaignsScreen kind="Reward Campaign" title="Reward Campaigns" subtitle="Special limited-time reward drops for loyalty members" />;
  if (path === '/loyalty/bonus-points') return <LoyaltyCampaignsScreen kind="Bonus Points" title="Bonus Points Campaigns" subtitle="Double and triple points events" />;
  if (path === '/loyalty/birthday-rewards') return <LoyaltyCampaignsScreen kind="Birthday" title="Birthday Rewards" subtitle="Automated birthday month bonus point campaigns" />;
  if (path === '/loyalty/anniversary-rewards') return <LoyaltyCampaignsScreen kind="Anniversary" title="Anniversary Rewards" subtitle="Customer tailoring anniversary thank-you offers" />;
  if (path === '/loyalty/expiry') return <LoyaltyExpiryScreen />;
  if (path === '/loyalty/adjustments') return <LoyaltyAdjustmentsScreen />;
  if (path === '/loyalty/segments') return <LoyaltySegmentsScreen />;
  if (path === '/loyalty/analytics') return <LoyaltyAnalyticsScreen />;

  // Membership Management (Complete 18-Route Module)
  if (path === '/membership' || path === '/membership/dashboard') return <MembershipDashboardScreen />;
  if (path === '/membership/members') return <MembershipDirectoryScreen />;
  if (path === '/membership/register') return <MembershipRegisterScreen />;
  m = matchPath('/membership/members/:id', path);
  if (m) return <MembershipFullProfileScreen memberId={m.id} />;
  if (path === '/membership/plans') return <MembershipPlansScreen />;
  if (path === '/membership/tiers') return <MembershipTiersScreen />;
  if (path === '/membership/benefits') return <MembershipBenefitsScreen />;
  // Membership Cards Suite (13 Routes)
  if (path === '/membership/cards/dashboard') return <CardDashboardScreen />;
  if (path === '/membership/cards') return <AllCardsScreen />;
  if (path === '/membership/cards/types') return <CardTypesScreen />;
  if (path === '/membership/cards/design-studio') return <CardDesignStudioScreen />;
  if (path === '/membership/cards/customers') return <CustomerCardsScreen />;
  if (path === '/membership/cards/identifiers') return <CardIdentifiersScreen />;
  if (path === '/membership/cards/printing') return <CardPrintingScreen />;
  if (path === '/membership/cards/management') return <CardManagementScreen />;
  if (path === '/membership/cards/verify') return <CardVerifyScreen />;
  if (path === '/membership/cards/history') return <CardHistoryScreen />;
  if (path === '/membership/cards/settings') return <CardSettingsScreen />;
  m = matchPath('/membership/cards/preview/:id', path);
  if (m) return <CardPreviewScreen cardId={m.id} />;
  m = matchPath('/membership/cards/:cardId', path);
  if (m) return <CardDetailScreen cardId={m.cardId} />;
  if (path === '/membership/applications') return <MembershipApplicationsScreen />;
  if (path === '/membership/renewals') return <MembershipRenewalsScreen />;
  if (path === '/membership/upgrades') return <MembershipPlanChangeScreen mode="upgrade" />;
  if (path === '/membership/downgrades') return <MembershipPlanChangeScreen mode="downgrade" />;
  if (path === '/membership/expiry') return <MembershipExpiryScreen />;
  if (path === '/membership/payments') return <MembershipPaymentsScreen />;
  if (path === '/membership/approvals') return <MembershipApplicationsScreen title="Membership Approvals" />;
  if (path === '/membership/analytics') return <MembershipAnalyticsScreen />;
  if (path === '/membership/history') return <MembershipHistoryScreen />;
  if (path === '/membership/inactive') return <MembershipDirectoryScreen statusFilter="inactive" title="Cancelled & Suspended Members" />;
  if (path === '/membership/suspended') return <MembershipDirectoryScreen statusFilter="Suspended" title="Suspended Members" />;
  if (path === '/membership/cancelled') return <MembershipDirectoryScreen statusFilter="Cancelled" title="Cancelled Members" />;
  if (path === '/membership/reports') return <MembershipAnalyticsScreen />;
  if (path === '/membership/notifications') return <MembershipNotificationsScreen />;
  if (path === '/membership/automation') return <MembershipAutomationScreen />;
  if (path === '/membership/family-corporate') return <MembershipGroupsScreen />;
  if (path === '/membership/referrals') return <MembershipReferralsScreen />;
  if (path === '/membership/settings') return <MembershipSettingsScreen />;

  // Customer Support Centre (Advanced POS Add-on)
  if (path === '/support/dashboard') return <SupportDashboardScreen />;
  if (path === '/support/tickets' || path === '/support/history') return <SupportTicketsListScreen />;
  if (path === '/support/create' || path === '/support/new') return <SupportCreateTicketScreen />;
  if (path === '/support/enquiries') return <SupportTicketsListScreen categoryFilter="Enquiry" title="Customer Enquiries" />;
  if (path === '/support/complaints') return <SupportTicketsListScreen categoryFilter="Complaint" title="Customer Complaints" />;
  if (path === '/support/service-requests') return <SupportTicketsListScreen categoryFilter="Alteration" title="Service & Alteration Requests" />;
  if (path === '/support/live-chat') return <SupportLiveChatNoticeScreen />;
  if (path === '/support/knowledge-base') return <SupportKnowledgeBaseScreen />;
  m = matchPath('/support/tickets/:id', path);
  if (m) return <SupportTicketDetailScreen ticketId={m.id} />;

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

  // Public Customer-Facing Order Tracker (safe opaque token, no staff login required)
  const pubTrackPath = typeof window !== 'undefined' ? window.location.pathname : '';
  const pubTrackMatch = matchPath('/track/:token', pubTrackPath);
  if (pubTrackMatch) {
    return <PublicCustomerTrackerScreen token={pubTrackMatch.token} />;
  }

  if (!user) {
    return <LoginPage onLoginSuccess={(loggedInUser) => setUser(loggedInUser)} />;
  }

  return (
    <RouterProvider>
      <LayoutShell user={user} onLogout={handleLogout}>
        <ScreenErrorBoundary resetKey={typeof window !== 'undefined' ? window.location.pathname : ''}>
          <AppRoutes user={user} />
        </ScreenErrorBoundary>
      </LayoutShell>
    </RouterProvider>
  );
}
