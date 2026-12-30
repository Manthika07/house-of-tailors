import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import ordersRoutes from './routes/orders.js';
import customersRoutes from './routes/customers.js';
import measurementsRoutes from './routes/measurements.js';
import designsRoutes from './routes/designs.js';
import materialsRoutes from './routes/materials.js';
import productionRoutes from './routes/production.js';
import alterationsRoutes from './routes/alterations.js';
import deliveriesRoutes from './routes/deliveries.js';
import posRoutes from './routes/pos.js';
import paymentsLedgerRoutes from './routes/payments.js';
import suppliersMgmtRoutes from './routes/suppliers.js';
import employeesMgmtRoutes from './routes/employees.js';
import expensesMgmtRoutes from './routes/expenses.js';
import reportsMgmtRoutes from './routes/reports.js';
import appointmentsMgmtRoutes from './routes/appointments.js';
import settingsMgmtRoutes from './routes/settings.js';
import growthRoutes from './routes/growth.js';
import membershipRoutes from './routes/membership.js';
import membershipCardsRoutes from './routes/membershipCards.js';
import posPaymentsRoutes from './routes/posPayments.js';
import wmsRoutes from './routes/wms.js';
import smartStockRoutes from './routes/smartStock.js';
import serviceCatalogueRoutes from './routes/serviceCatalogue.js';
import orderTrackingRoutes from './routes/orderTracking.js';
import apiRoutes from './routes/api.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'house-of-tailors-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/measurements', measurementsRoutes);
app.use('/api/designs', designsRoutes);
app.use('/api/materials', materialsRoutes);
app.use('/api/production', productionRoutes);
app.use('/api/alterations', alterationsRoutes);
app.use('/api/deliveries', deliveriesRoutes);
app.use('/api/pos', posRoutes);
app.use('/api/payments-ledger', paymentsLedgerRoutes);
app.use('/api/suppliers-mgmt', suppliersMgmtRoutes);
app.use('/api/employees-mgmt', employeesMgmtRoutes);
app.use('/api/expenses-mgmt', expensesMgmtRoutes);
app.use('/api/reports-mgmt', reportsMgmtRoutes);
app.use('/api/appointments-mgmt', appointmentsMgmtRoutes);
app.use('/api/settings-mgmt', settingsMgmtRoutes);
app.use('/api/growth', growthRoutes);
app.use('/api/membership', membershipRoutes);
app.use('/api/membership-cards', membershipCardsRoutes);
app.use('/api/pos-payments', posPaymentsRoutes);
app.use('/api/wms', wmsRoutes);
app.use('/api/smart-stock', smartStockRoutes);
app.use('/api/service-catalogue', serviceCatalogueRoutes);
app.use('/api/order-tracking', orderTrackingRoutes);
app.use('/api/engagement', membershipRoutes);
app.use('/api', apiRoutes);

app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ message: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`House of Tailors API running on http://localhost:${PORT}`);
});
