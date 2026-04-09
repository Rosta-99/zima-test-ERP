import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';

// Load env from project root
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

import { getDb } from './db/database';
import { authenticateToken } from './middleware/auth';
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import orderRoutes from './routes/orders';
import invoiceRoutes from './routes/invoices';
import contactRoutes from './routes/contacts';
import warehouseRoutes from './routes/warehouse';
import dashboardRoutes from './routes/dashboard';
import aiRoutes from './routes/ai';
import workflowRoutes from './routes/workflow';
import settingsRoutes from './routes/settings';
import { workflowEngine } from './services/workflow';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize database
getDb();
console.log('✓ Databáze inicializována');

// Public routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/products', authenticateToken, productRoutes);
app.use('/api/orders', authenticateToken, orderRoutes);
app.use('/api/invoices', authenticateToken, invoiceRoutes);
app.use('/api/contacts', authenticateToken, contactRoutes);
app.use('/api/warehouse', authenticateToken, warehouseRoutes);
app.use('/api/dashboard', authenticateToken, dashboardRoutes);
app.use('/api/ai', authenticateToken, aiRoutes);
app.use('/api/workflow', authenticateToken, workflowRoutes);
app.use('/api/settings', authenticateToken, settingsRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve static files in production
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get('*', (_req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Furiosa ERP server běží na http://localhost:${PORT}`);

  // Start workflow engine
  try {
    workflowEngine.start();
    console.log('✓ Workflow engine spuštěn');
  } catch (err) {
    console.log('⚠ Workflow engine se nepodařilo spustit:', (err as Error).message);
  }
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Ukončuji server...');
  workflowEngine.stop();
  const { closeDb } = require('./db/database');
  closeDb();
  process.exit(0);
});
