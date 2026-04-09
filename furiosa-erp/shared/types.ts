// ============ USER & AUTH ============
export interface User {
  id: number;
  username: string;
  email: string;
  password_hash?: string;
  role: 'admin' | 'skladnik' | 'nakupci';
  full_name: string;
  created_at: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: Omit<User, 'password_hash'>;
}

// ============ PRODUCTS ============
export interface Product {
  id: number;
  name: string;
  sku: string;
  description: string;
  category: string;
  price: number;
  cost_price: number;
  image_url: string;
  variant?: string;
  min_stock: number;
  reorder_point: number;
  reorder_quantity: number;
  current_stock: number;
  supplier_id: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export type ProductCategory =
  | 'Dámské oblečení'
  | 'Pánské oblečení'
  | 'Doplňky'
  | 'Obuv'
  | 'Tašky & Batohy'
  | 'Šperky';

// ============ ORDERS ============
export interface Order {
  id: number;
  order_number: string;
  customer_id: number;
  status: 'nová' | 'potvrzená' | 'expedovaná' | 'doručená' | 'zrušená';
  total_amount: number;
  notes?: string;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  customer?: Contact;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  quantity: number;
  unit_price: number;
  total_price: number;
  product?: Product;
}

// ============ INVOICES ============
export interface Invoice {
  id: number;
  invoice_number: string;
  order_id: number;
  customer_id: number;
  issue_date: string;
  due_date: string;
  status: 'vystavená' | 'zaplacená' | 'po splatnosti' | 'stornovaná';
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  notes?: string;
  created_at: string;
  order?: Order;
  customer?: Contact;
}

// ============ CONTACTS ============
export interface Contact {
  id: number;
  type: 'zákazník' | 'dodavatel';
  company_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  zip: string;
  ico?: string;
  dic?: string;
  delivery_days?: number; // for suppliers
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ============ WAREHOUSE ============
export interface StockMovement {
  id: number;
  product_id: number;
  type: 'příjem' | 'výdej' | 'inventura' | 'korekce';
  quantity: number;
  previous_stock: number;
  new_stock: number;
  reference?: string;
  notes?: string;
  user_id: number;
  created_at: string;
  product?: Product;
  user?: User;
}

export type StockStatus = 'ok' | 'low' | 'critical';

export interface StockAlert {
  product_id: number;
  product_name: string;
  current_stock: number;
  min_stock: number;
  reorder_point: number;
  status: StockStatus;
  days_until_stockout: number | null;
  supplier_name: string;
  delivery_days: number;
}

// ============ AI ============
export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AiPrediction {
  product_id: number;
  product_name: string;
  current_stock: number;
  avg_daily_sales: number;
  predicted_stockout_date: string;
  days_until_stockout: number;
  recommended_order_quantity: number;
  supplier_delivery_days: number;
  reorder_deadline: string;
  confidence: number;
}

export interface AiNotification {
  id: number;
  type: 'warning' | 'action' | 'info';
  title: string;
  message: string;
  product_id?: number;
  action_type?: 'reorder' | 'none';
  status: 'pending' | 'confirmed' | 'dismissed' | 'auto_executed';
  auto_mode: boolean;
  created_at: string;
  resolved_at?: string;
}

// ============ WORKFLOW ============
export interface WorkflowRun {
  id: number;
  workflow_type: 'stock_analysis' | 'auto_reorder' | 'daily_report';
  status: 'running' | 'completed' | 'failed';
  started_at: string;
  completed_at?: string;
  result?: string;
  details?: string;
}

export interface WorkflowConfig {
  id: number;
  name: string;
  enabled: boolean;
  cron_expression: string;
  last_run?: string;
  next_run?: string;
  config: Record<string, any>;
}

// ============ DASHBOARD ============
export interface DashboardKPIs {
  total_revenue: number;
  revenue_change: number;
  total_orders: number;
  orders_change: number;
  low_stock_count: number;
  critical_stock_count: number;
  avg_margin: number;
  margin_change: number;
  top_products: Array<{ name: string; revenue: number; quantity: number }>;
  recent_orders: Order[];
  stock_alerts: StockAlert[];
  revenue_chart: Array<{ date: string; revenue: number }>;
}

// ============ AUDIT ============
export interface AuditLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id?: number;
  user_id?: number;
  details: string;
  ai_generated: boolean;
  created_at: string;
}

// ============ SETTINGS ============
export interface SystemSettings {
  ordering_mode: 'semi-auto' | 'full-auto';
  stock_check_interval: number; // minutes
  default_tax_rate: number;
  company_name: string;
  company_ico: string;
  company_dic: string;
  company_address: string;
}
