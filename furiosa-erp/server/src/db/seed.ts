import { getDb } from './database';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const TODAY = '2026-04-09';
const HISTORY_START = '2026-01-09'; // 3 months of sales data

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function isoDateTime(d: Date): string {
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min: number, max: number, decimals = 2): number {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals));
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function dateRange(start: string, end: string): string[] {
  const dates: string[] = [];
  const cur = new Date(start);
  const last = new Date(end);
  while (cur <= last) {
    dates.push(isoDate(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

// ---------------------------------------------------------------------------
// Seed data definitions
// ---------------------------------------------------------------------------

const USERS = [
  { username: 'admin',    email: 'admin@furiosa.cz',    password: 'admin123',  role: 'admin',    full_name: 'Administrátor Systému' },
  { username: 'skladnik', email: 'sklad@furiosa.cz',    password: 'sklad123',  role: 'skladnik', full_name: 'Jan Novotný' },
  { username: 'nakupci',  email: 'nakup@furiosa.cz',    password: 'nakup123',  role: 'nakupci',  full_name: 'Petra Dvořáková' },
];

interface SupplierDef {
  company_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  zip: string;
  ico: string;
  dic: string;
  delivery_days: number;
  notes: string;
}

const SUPPLIERS: SupplierDef[] = [
  {
    company_name: 'TextilPro s.r.o.',
    contact_person: 'Milan Kratochvíl',
    email: 'obchod@textilpro.cz',
    phone: '+420 601 111 222',
    address: 'Průmyslová 42',
    city: 'Brno',
    zip: '61200',
    ico: '12345678',
    dic: 'CZ12345678',
    delivery_days: 5,
    notes: 'Hlavní dodavatel textilních materiálů',
  },
  {
    company_name: 'ModaTex a.s.',
    contact_person: 'Eva Šimková',
    email: 'eva.simkova@modatex.cz',
    phone: '+420 602 333 444',
    address: 'Na Příkopě 15',
    city: 'Praha',
    zip: '11000',
    ico: '23456789',
    dic: 'CZ23456789',
    delivery_days: 7,
    notes: 'Prémiové látky a materiály',
  },
  {
    company_name: 'Elegance Import s.r.o.',
    contact_person: 'Tomáš Herák',
    email: 'info@eleganceimport.cz',
    phone: '+420 603 555 666',
    address: 'Italská 8',
    city: 'Praha',
    zip: '12000',
    ico: '34567890',
    dic: 'CZ34567890',
    delivery_days: 14,
    notes: 'Import italských a francouzských materiálů',
  },
  {
    company_name: 'LeatherCraft CZ',
    contact_person: 'David Kůže',
    email: 'david@leathercraft.cz',
    phone: '+420 604 777 888',
    address: 'Kožní 3',
    city: 'Zlín',
    zip: '76001',
    ico: '45678901',
    dic: 'CZ45678901',
    delivery_days: 10,
    notes: 'Specialista na kůži a kožené doplňky',
  },
  {
    company_name: 'BijouStyle s.r.o.',
    contact_person: 'Lenka Briliantová',
    email: 'objednavky@bijoustyle.cz',
    phone: '+420 605 999 000',
    address: 'Zlatnická 21',
    city: 'Jablonec nad Nisou',
    zip: '46601',
    ico: '56789012',
    dic: 'CZ56789012',
    delivery_days: 3,
    notes: 'Bižuterie a šperky',
  },
];

interface CustomerDef {
  company_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  zip: string;
  ico: string;
  dic: string;
  notes: string;
}

const CUSTOMERS: CustomerDef[] = [
  { company_name: 'Boutique Elegance s.r.o.',     contact_person: 'Kateřina Marková',     email: 'katerina@boutique-elegance.cz',  phone: '+420 721 001 001', address: 'Pařížská 12',          city: 'Praha',             zip: '11000', ico: '67890123', dic: 'CZ67890123', notes: 'VIP zákazník, prémiový segment' },
  { company_name: 'Fashion House Praha a.s.',      contact_person: 'Lukáš Černý',          email: 'lukas.cerny@fashionhouse.cz',    phone: '+420 721 002 002', address: 'Vodičkova 33',         city: 'Praha',             zip: '11000', ico: '78901234', dic: 'CZ78901234', notes: 'Velkoobchodní odběratel' },
  { company_name: 'Módní svět Brno',              contact_person: 'Barbora Procházková',   email: 'barbora@modnisvet.cz',           phone: '+420 721 003 003', address: 'Masarykova 5',         city: 'Brno',              zip: '60200', ico: '89012345', dic: 'CZ89012345', notes: 'Stálý zákazník od 2024' },
  { company_name: 'Šaty pro radost',              contact_person: 'Martina Nová',          email: 'info@satypro radost.cz',         phone: '+420 721 004 004', address: 'Náměstí Svobody 9',    city: 'Olomouc',           zip: '77900', ico: '90123456', dic: 'CZ90123456', notes: 'Zaměření na dámské oblečení' },
  { company_name: 'Style Corner s.r.o.',           contact_person: 'Pavel Horák',           email: 'pavel@stylecorner.cz',           phone: '+420 721 005 005', address: 'Česká 22',             city: 'Brno',              zip: '60200', ico: '01234567', dic: 'CZ01234567', notes: 'Multibrand obchod' },
  { company_name: 'Luxury Outlet Ostrava',         contact_person: 'Zuzana Tichá',          email: 'zuzana@luxuryoutlet.cz',         phone: '+420 721 006 006', address: 'Nádražní 18',          city: 'Ostrava',           zip: '70200', ico: '11223344', dic: 'CZ11223344', notes: 'Outletový prodej' },
  { company_name: 'Designová Garderoba',           contact_person: 'Jana Veselá',           email: 'jana@designgarderoba.cz',        phone: '+420 721 007 007', address: 'Dlouhá 7',             city: 'Plzeň',             zip: '30100', ico: '22334455', dic: 'CZ22334455', notes: 'Zaměření na český design' },
  { company_name: 'E-shop Oblečení24.cz',          contact_person: 'Tomáš Malý',            email: 'tomas@obleceni24.cz',            phone: '+420 721 008 008', address: 'Technologická 1',      city: 'Praha',             zip: '16000', ico: '33445566', dic: 'CZ33445566', notes: 'Největší e-shop partner' },
  { company_name: 'Galerie Módy Liberec',          contact_person: 'Alena Svobodová',       email: 'alena@galeriemody.cz',           phone: '+420 721 009 009', address: 'Moskevská 14',         city: 'Liberec',           zip: '46001', ico: '44556677', dic: 'CZ44556677', notes: 'Regionální partner' },
  { company_name: 'Módní Ateliér Karlovy Vary',    contact_person: 'Renáta Králová',        email: 'renata@modni-atelier.cz',        phone: '+420 721 010 010', address: 'Tržiště 5',            city: 'Karlovy Vary',      zip: '36001', ico: '55667788', dic: 'CZ55667788', notes: 'Luxusní segment, lázeňská klientela' },
];

// supplier_index refers to position in SUPPLIERS (0-4), will be mapped to actual id
interface ProductDef {
  name: string;
  sku: string;
  description: string;
  category: string;
  price: number;
  cost_price: number;
  variant: string;
  min_stock: number;
  reorder_point: number;
  reorder_quantity: number;
  current_stock: number;
  supplier_index: number;
  sales_rate: 'high' | 'medium' | 'low'; // affects daily sales generation
}

const PRODUCTS: ProductDef[] = [
  // --- Dámské oblečení (8) ---
  { name: 'Furiosa Letní šaty Scarlet',       sku: 'FUR-DO-001', description: 'Elegantní letní šaty v ohnivě červené barvě s asymetrickým střihem',                  category: 'Dámské oblečení', price: 3490, cost_price: 1570, variant: 'S/M/L',   min_stock: 5,  reorder_point: 10, reorder_quantity: 30, current_stock: 65,  supplier_index: 1, sales_rate: 'high' },
  { name: 'Furiosa Hedvábná halenka Noir',     sku: 'FUR-DO-002', description: 'Černá hedvábná halenka s jemnými detaily u výstřihu',                                  category: 'Dámské oblečení', price: 2290, cost_price: 1030, variant: 'XS/S/M/L', min_stock: 5,  reorder_point: 8,  reorder_quantity: 25, current_stock: 28,  supplier_index: 0, sales_rate: 'medium' },
  { name: 'Furiosa Koktejlové šaty Blaze',     sku: 'FUR-DO-003', description: 'Koktejlové šaty s metalickým leskem pro večerní akce',                                 category: 'Dámské oblečení', price: 4990, cost_price: 2245, variant: 'S/M/L',   min_stock: 3,  reorder_point: 6,  reorder_quantity: 15, current_stock: 7,   supplier_index: 2, sales_rate: 'low' },
  { name: 'Furiosa Kašmírový svetr Luna',      sku: 'FUR-DO-004', description: 'Luxusní kašmírový svetr v barvě měsíčního svitu',                                      category: 'Dámské oblečení', price: 3990, cost_price: 1795, variant: 'S/M/L/XL', min_stock: 5,  reorder_point: 10, reorder_quantity: 20, current_stock: 52,  supplier_index: 0, sales_rate: 'high' },
  { name: 'Furiosa Džínová bunda Storm',       sku: 'FUR-DO-005', description: 'Oversized džínová bunda s ručně malovanými detaily',                                    category: 'Dámské oblečení', price: 2990, cost_price: 1345, variant: 'S/M/L',   min_stock: 3,  reorder_point: 8,  reorder_quantity: 20, current_stock: 3,   supplier_index: 0, sales_rate: 'medium' },
  { name: 'Furiosa Plisovaná sukně Vortex',    sku: 'FUR-DO-006', description: 'Plisovaná midi sukně s dynamickým vzorem',                                              category: 'Dámské oblečení', price: 1890, cost_price: 850,  variant: 'XS/S/M/L', min_stock: 5,  reorder_point: 10, reorder_quantity: 30, current_stock: 18,  supplier_index: 1, sales_rate: 'medium' },
  { name: 'Furiosa Oversized kabát Inferno',   sku: 'FUR-DO-007', description: 'Teplý oversized kabát v ohnivě oranžovém provedení',                                    category: 'Dámské oblečení', price: 6990, cost_price: 3145, variant: 'S/M/L',   min_stock: 2,  reorder_point: 5,  reorder_quantity: 10, current_stock: 1,   supplier_index: 2, sales_rate: 'low' },
  { name: 'Furiosa Body Flame',                sku: 'FUR-DO-008', description: 'Přiléhavé body s výstřihem do V v černé barvě',                                         category: 'Dámské oblečení', price: 1490, cost_price: 670,  variant: 'XS/S/M/L', min_stock: 8,  reorder_point: 15, reorder_quantity: 40, current_stock: 85,  supplier_index: 0, sales_rate: 'high' },

  // --- Pánské oblečení (7) ---
  { name: 'Furiosa Pánské polo Titan',         sku: 'FUR-PO-001', description: 'Prémiové polo tričko z mercerované bavlny',                                             category: 'Pánské oblečení', price: 1690, cost_price: 760,  variant: 'M/L/XL/XXL', min_stock: 5,  reorder_point: 10, reorder_quantity: 30, current_stock: 45,  supplier_index: 0, sales_rate: 'high' },
  { name: 'Furiosa Slim fit košile Apex',       sku: 'FUR-PO-002', description: 'Slim fit košile s jemným proužkem a skrytými knoflíky',                                  category: 'Pánské oblečení', price: 2290, cost_price: 1030, variant: 'M/L/XL',   min_stock: 5,  reorder_point: 8,  reorder_quantity: 25, current_stock: 22,  supplier_index: 1, sales_rate: 'medium' },
  { name: 'Furiosa Chinos kalhoty Drift',      sku: 'FUR-PO-003', description: 'Moderní chinos kalhoty s elastanem pro maximální komfort',                               category: 'Pánské oblečení', price: 1990, cost_price: 895,  variant: 'M/L/XL/XXL', min_stock: 5,  reorder_point: 10, reorder_quantity: 30, current_stock: 55,  supplier_index: 0, sales_rate: 'high' },
  { name: 'Furiosa Kožená bunda Rebel',        sku: 'FUR-PO-004', description: 'Klasická kožená bunda biker stylu z jehněčí kůže',                                      category: 'Pánské oblečení', price: 8990, cost_price: 4045, variant: 'M/L/XL',   min_stock: 2,  reorder_point: 4,  reorder_quantity: 8,  current_stock: 5,   supplier_index: 3, sales_rate: 'low' },
  { name: 'Furiosa Mikina Stealth',            sku: 'FUR-PO-005', description: 'Minimalistická mikina s kapucí z organické bavlny',                                      category: 'Pánské oblečení', price: 1890, cost_price: 850,  variant: 'M/L/XL/XXL', min_stock: 5,  reorder_point: 12, reorder_quantity: 35, current_stock: 0,   supplier_index: 0, sales_rate: 'medium' },
  { name: 'Furiosa Vlněný kabát Commander',    sku: 'FUR-PO-006', description: 'Dvouřadý vlněný kabát v antracitové barvě',                                              category: 'Pánské oblečení', price: 7490, cost_price: 3370, variant: 'M/L/XL',   min_stock: 2,  reorder_point: 4,  reorder_quantity: 8,  current_stock: 8,   supplier_index: 2, sales_rate: 'low' },
  { name: 'Furiosa Tričko Essential',          sku: 'FUR-PO-007', description: 'Základní tričko z prémiové bavlny Supima, sada 2ks',                                     category: 'Pánské oblečení', price: 990,  cost_price: 445,  variant: 'M/L/XL/XXL', min_stock: 10, reorder_point: 20, reorder_quantity: 60, current_stock: 92,  supplier_index: 0, sales_rate: 'high' },

  // --- Doplňky (5) ---
  { name: 'Furiosa Hedvábný šátek Phoenix',    sku: 'FUR-DP-001', description: 'Ručně tištěný hedvábný šátek s motivem fénixe',                                          category: 'Doplňky',         price: 1490, cost_price: 670,  variant: 'uni',        min_stock: 5,  reorder_point: 10, reorder_quantity: 25, current_stock: 30,  supplier_index: 1, sales_rate: 'medium' },
  { name: 'Furiosa Kožený pásek Viper',        sku: 'FUR-DP-002', description: 'Ručně šitý kožený pásek s hadím vzorem',                                                 category: 'Doplňky',         price: 1290, cost_price: 580,  variant: 'S/M/L',      min_stock: 5,  reorder_point: 8,  reorder_quantity: 20, current_stock: 15,  supplier_index: 3, sales_rate: 'medium' },
  { name: 'Furiosa Sluneční brýle Eclipse',    sku: 'FUR-DP-003', description: 'Designové sluneční brýle s polarizačními skly',                                          category: 'Doplňky',         price: 2490, cost_price: 1120, variant: 'uni',        min_stock: 3,  reorder_point: 6,  reorder_quantity: 15, current_stock: 2,   supplier_index: 2, sales_rate: 'low' },
  { name: 'Furiosa Klobouk Maverick',          sku: 'FUR-DP-004', description: 'Vlněný fedora klobouk s koženým páskem',                                                  category: 'Doplňky',         price: 1690, cost_price: 760,  variant: 'S/M/L',      min_stock: 3,  reorder_point: 6,  reorder_quantity: 15, current_stock: 12,  supplier_index: 0, sales_rate: 'low' },
  { name: 'Furiosa Kašmírová šála Glacier',    sku: 'FUR-DP-005', description: 'Jemná kašmírová šála v ledově modré barvě',                                               category: 'Doplňky',         price: 2190, cost_price: 985,  variant: 'uni',        min_stock: 3,  reorder_point: 8,  reorder_quantity: 20, current_stock: 25,  supplier_index: 1, sales_rate: 'medium' },

  // --- Obuv (4) ---
  { name: 'Furiosa Kožené kozačky Fury',       sku: 'FUR-OB-001', description: 'Vysoké kožené kozačky na podpatku se stříbrnou přezkou',                                  category: 'Obuv',            price: 5490, cost_price: 2470, variant: '36-41',      min_stock: 3,  reorder_point: 6,  reorder_quantity: 12, current_stock: 10,  supplier_index: 3, sales_rate: 'medium' },
  { name: 'Furiosa Sneakers Bolt',             sku: 'FUR-OB-002', description: 'Designové kožené sneakers s logem blesku',                                                category: 'Obuv',            price: 3490, cost_price: 1570, variant: '36-45',      min_stock: 5,  reorder_point: 10, reorder_quantity: 25, current_stock: 38,  supplier_index: 3, sales_rate: 'high' },
  { name: 'Furiosa Loafers Phantom',           sku: 'FUR-OB-003', description: 'Pánské kožené mokasíny v burgundské barvě',                                                category: 'Obuv',            price: 3990, cost_price: 1795, variant: '40-46',      min_stock: 3,  reorder_point: 5,  reorder_quantity: 10, current_stock: 6,   supplier_index: 3, sales_rate: 'low' },
  { name: 'Furiosa Sandály Sahara',            sku: 'FUR-OB-004', description: 'Letní kožené sandály s řemínky a zlatými detaily',                                         category: 'Obuv',            price: 2490, cost_price: 1120, variant: '36-41',      min_stock: 3,  reorder_point: 8,  reorder_quantity: 20, current_stock: 0,   supplier_index: 3, sales_rate: 'medium' },

  // --- Tašky & Batohy (4) ---
  { name: 'Furiosa Kabelka Ember',             sku: 'FUR-TB-001', description: 'Středně velká kabelka z italské kůže s řetízkovým popruhem',                               category: 'Tašky & Batohy',  price: 4490, cost_price: 2020, variant: 'uni',        min_stock: 3,  reorder_point: 6,  reorder_quantity: 12, current_stock: 14,  supplier_index: 3, sales_rate: 'medium' },
  { name: 'Furiosa Batoh Urban Nomad',         sku: 'FUR-TB-002', description: 'Kožený městský batoh s polstrovanou přihrádkou na notebook',                                category: 'Tašky & Batohy',  price: 3990, cost_price: 1795, variant: 'uni',        min_stock: 3,  reorder_point: 5,  reorder_quantity: 10, current_stock: 20,  supplier_index: 3, sales_rate: 'medium' },
  { name: 'Furiosa Clutch Spark',              sku: 'FUR-TB-003', description: 'Elegantní psaníčko s krystalovou sponou pro slavnostní příležitosti',                       category: 'Tašky & Batohy',  price: 2290, cost_price: 1030, variant: 'uni',        min_stock: 3,  reorder_point: 5,  reorder_quantity: 10, current_stock: 4,   supplier_index: 4, sales_rate: 'low' },
  { name: 'Furiosa Shopper Velocity',          sku: 'FUR-TB-004', description: 'Prostorná nákupní taška z recyklované kůže s monogramem',                                  category: 'Tašky & Batohy',  price: 2990, cost_price: 1345, variant: 'uni',        min_stock: 3,  reorder_point: 6,  reorder_quantity: 15, current_stock: 32,  supplier_index: 3, sales_rate: 'medium' },

  // --- Šperky (5) ---
  { name: 'Furiosa Náhrdelník Serpent',        sku: 'FUR-SP-001', description: 'Pozlacený náhrdelník ve tvaru hada s CZ kameny',                                           category: 'Šperky',          price: 1990, cost_price: 895,  variant: 'uni',        min_stock: 5,  reorder_point: 10, reorder_quantity: 25, current_stock: 40,  supplier_index: 4, sales_rate: 'high' },
  { name: 'Furiosa Náušnice Starfall',         sku: 'FUR-SP-002', description: 'Visací náušnice s motivem padajících hvězd',                                                category: 'Šperky',          price: 1290, cost_price: 580,  variant: 'uni',        min_stock: 5,  reorder_point: 10, reorder_quantity: 30, current_stock: 55,  supplier_index: 4, sales_rate: 'high' },
  { name: 'Furiosa Prsten Orbit',              sku: 'FUR-SP-003', description: 'Stříbrný prsten s otáčivým středovým kamenem',                                              category: 'Šperky',          price: 1590, cost_price: 715,  variant: 'S/M/L',      min_stock: 5,  reorder_point: 8,  reorder_quantity: 20, current_stock: 24,  supplier_index: 4, sales_rate: 'medium' },
  { name: 'Furiosa Náramek Chain Link',        sku: 'FUR-SP-004', description: 'Masivní řetízkový náramek s karabinkovým zapínáním',                                        category: 'Šperky',          price: 1790, cost_price: 805,  variant: 'uni',        min_stock: 3,  reorder_point: 6,  reorder_quantity: 15, current_stock: 2,   supplier_index: 4, sales_rate: 'low' },
  { name: 'Furiosa Brož Crown',               sku: 'FUR-SP-005', description: 'Brož ve tvaru koruny s drobnými zirkony',                                                   category: 'Šperky',          price: 990,  cost_price: 445,  variant: 'uni',        min_stock: 5,  reorder_point: 10, reorder_quantity: 30, current_stock: 70,  supplier_index: 4, sales_rate: 'medium' },
];

const ORDER_STATUSES = ['nová', 'potvrzená', 'zpracovává se', 'odeslaná', 'dokončená', 'stornovaná'] as const;

// ---------------------------------------------------------------------------
// Main seed function
// ---------------------------------------------------------------------------

async function seed() {
  console.log('========================================');
  console.log(' Furiosa ERP - Database Seed Script');
  console.log('========================================');

  const db = getDb();

  // Clear all tables in foreign-key-safe order
  console.log('\n[1/10] Clearing existing data...');
  db.exec(`
    DELETE FROM audit_log;
    DELETE FROM sales_history;
    DELETE FROM stock_movements;
    DELETE FROM invoices;
    DELETE FROM order_items;
    DELETE FROM orders;
    DELETE FROM products;
    DELETE FROM contacts;
    DELETE FROM users;
    DELETE FROM workflow_configs;
    DELETE FROM settings;
    DELETE FROM workflow_runs;
    DELETE FROM ai_notifications;
  `);
  console.log('       All tables cleared.');

  // -----------------------------------------------------------------------
  // Wrap everything in a transaction for performance
  // -----------------------------------------------------------------------
  const seedAll = db.transaction(() => {

    // --- USERS ---
    console.log('\n[2/10] Seeding users...');
    const insertUser = db.prepare(
      `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, ?, ?)`
    );
    const userIds: number[] = [];
    for (const u of USERS) {
      const hash = bcrypt.hashSync(u.password, 10);
      const info = insertUser.run(u.username, u.email, hash, u.role, u.full_name);
      userIds.push(info.lastInsertRowid as number);
      console.log(`       + User "${u.username}" (${u.role})`);
    }

    // --- SUPPLIERS ---
    console.log('\n[3/10] Seeding suppliers...');
    const insertContact = db.prepare(
      `INSERT INTO contacts (type, company_name, contact_person, email, phone, address, city, zip, ico, dic, delivery_days, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const supplierIds: number[] = [];
    for (const s of SUPPLIERS) {
      const info = insertContact.run('dodavatel', s.company_name, s.contact_person, s.email, s.phone, s.address, s.city, s.zip, s.ico, s.dic, s.delivery_days, s.notes);
      supplierIds.push(info.lastInsertRowid as number);
      console.log(`       + Supplier "${s.company_name}" (delivery: ${s.delivery_days} days)`);
    }

    // --- CUSTOMERS ---
    console.log('\n[4/10] Seeding customers...');
    const customerIds: number[] = [];
    for (const c of CUSTOMERS) {
      const info = insertContact.run('zákazník', c.company_name, c.contact_person, c.email, c.phone, c.address, c.city, c.zip, c.ico, c.dic, 7, c.notes);
      customerIds.push(info.lastInsertRowid as number);
      console.log(`       + Customer "${c.company_name}"`);
    }

    // --- PRODUCTS ---
    console.log('\n[5/10] Seeding products...');
    const insertProduct = db.prepare(
      `INSERT INTO products (name, sku, description, category, price, cost_price, image_url, variant, min_stock, reorder_point, reorder_quantity, current_stock, supplier_id, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    const productIds: number[] = [];
    const productMap: Map<number, ProductDef> = new Map();
    for (const p of PRODUCTS) {
      const encodedName = encodeURIComponent(p.name.replace('Furiosa ', ''));
      const imageUrl = `https://placehold.co/400x500/1a1a2e/e94560?text=${encodedName}`;
      const supplierId = supplierIds[p.supplier_index];
      const info = insertProduct.run(p.name, p.sku, p.description, p.category, p.price, p.cost_price, imageUrl, p.variant, p.min_stock, p.reorder_point, p.reorder_quantity, p.current_stock, supplierId);
      const pid = info.lastInsertRowid as number;
      productIds.push(pid);
      productMap.set(pid, p);
      console.log(`       + [${p.sku}] ${p.name} (stock: ${p.current_stock})`);
    }
    console.log(`       Total: ${PRODUCTS.length} products`);

    // --- SALES HISTORY ---
    console.log('\n[6/10] Generating sales history...');
    const insertSale = db.prepare(
      `INSERT INTO sales_history (product_id, quantity, sale_date, revenue) VALUES (?, ?, ?, ?)`
    );
    const days = dateRange(HISTORY_START, TODAY);
    let totalSalesRecords = 0;
    const productTotalSold: Map<number, number> = new Map(); // track total sold per product

    for (const pid of productIds) {
      const p = productMap.get(pid)!;
      let totalSold = 0;
      for (const day of days) {
        const month = parseInt(day.slice(5, 7));
        // Seasonal multiplier: Jan=0.6, Feb=0.8, Mar=1.1, Apr=1.2
        let seasonal = 1.0;
        if (month === 1) seasonal = 0.6;
        else if (month === 2) seasonal = 0.8;
        else if (month === 3) seasonal = 1.1;
        else if (month === 4) seasonal = 1.2;

        // Base rate by product popularity
        let baseMax: number;
        if (p.sales_rate === 'high') baseMax = 5;
        else if (p.sales_rate === 'medium') baseMax = 3;
        else baseMax = 1;

        const adjustedMax = Math.round(baseMax * seasonal);
        // ~40% chance of 0 sales on any given day for variety
        const qty = Math.random() < 0.4 ? 0 : randomInt(0, adjustedMax);
        if (qty > 0) {
          const revenue = qty * p.price;
          insertSale.run(pid, qty, day, revenue);
          totalSold += qty;
          totalSalesRecords++;
        }
      }
      productTotalSold.set(pid, totalSold);
    }
    console.log(`       Generated ${totalSalesRecords} sales records across ${days.length} days`);

    // --- STOCK MOVEMENTS ---
    console.log('\n[7/10] Generating stock movements...');
    const insertMovement = db.prepare(
      `INSERT INTO stock_movements (product_id, type, quantity, previous_stock, new_stock, reference, notes, user_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    let movementCount = 0;

    for (const pid of productIds) {
      const p = productMap.get(pid)!;
      const totalSold = productTotalSold.get(pid) || 0;

      // Calculate initial stock: current_stock + totalSold = what we must have had available
      // We simulate: initial receipt, then periodic receipts and daily issues
      const initialStock = p.current_stock + totalSold;

      // Initial receipt at start of period
      insertMovement.run(pid, 'příjem', initialStock, 0, initialStock, 'INIT', 'Počáteční naskladnění', userIds[1], HISTORY_START + ' 08:00:00');
      movementCount++;

      // Generate some intermediate restocking events (1-3 per product)
      const restockCount = randomInt(1, 3);
      let runningStock = initialStock;
      const restockDates: string[] = [];
      for (let i = 0; i < restockCount; i++) {
        const dayIndex = randomInt(15, days.length - 10);
        restockDates.push(days[dayIndex]);
      }
      restockDates.sort();

      for (const rd of restockDates) {
        const qty = p.reorder_quantity;
        const prev = Math.max(runningStock - randomInt(10, 30), 0);
        insertMovement.run(pid, 'příjem', qty, prev, prev + qty, `PO-${p.sku}-${rd}`, 'Doplnění skladu', userIds[1], rd + ' 10:00:00');
        runningStock = prev + qty;
        movementCount++;
      }

      // A few issue records (summarized monthly)
      for (let m = 1; m <= 3; m++) {
        const monthStr = m.toString().padStart(2, '0');
        const soldInMonth = Math.round(totalSold / 3);
        if (soldInMonth > 0) {
          const prev = runningStock;
          runningStock = Math.max(prev - soldInMonth, 0);
          insertMovement.run(pid, 'výdej', soldInMonth, prev, runningStock, `SALES-2026-${monthStr}`, `Souhrn prodejů ${monthStr}/2026`, userIds[0], `2026-${monthStr}-28 18:00:00`);
          movementCount++;
        }
      }
    }
    console.log(`       Generated ${movementCount} stock movements`);

    // --- ORDERS ---
    console.log('\n[8/10] Generating orders...');
    const insertOrder = db.prepare(
      `INSERT INTO orders (order_number, customer_id, status, total_amount, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertOrderItem = db.prepare(
      `INSERT INTO order_items (order_id, product_id, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)`
    );
    const insertInvoice = db.prepare(
      `INSERT INTO invoices (invoice_number, order_id, customer_id, issue_date, due_date, status, subtotal, tax_rate, tax_amount, total_amount, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const orderCount = 55;
    let invoiceSeq = 0;
    const createdOrders: { id: number; customerId: number; status: string; total: number; createdAt: string }[] = [];

    for (let i = 1; i <= orderCount; i++) {
      const orderNum = `OBJ-2026-${i.toString().padStart(4, '0')}`;
      const customerId = pickRandom(customerIds);

      // Spread orders over last 3 months
      const dayOffset = randomInt(0, 89);
      const orderDate = new Date('2026-01-09');
      orderDate.setDate(orderDate.getDate() + dayOffset);
      const createdAt = isoDateTime(orderDate);

      // Status distribution: older orders more likely completed
      let status: string;
      if (dayOffset < 30) {
        status = pickRandom(['dokončená', 'dokončená', 'dokončená', 'odeslaná', 'stornovaná']);
      } else if (dayOffset < 60) {
        status = pickRandom(['dokončená', 'dokončená', 'odeslaná', 'odeslaná', 'zpracovává se', 'stornovaná']);
      } else {
        status = pickRandom(['nová', 'nová', 'potvrzená', 'potvrzená', 'zpracovává se', 'odeslaná']);
      }

      // Generate 1-4 items per order
      const itemCount = randomInt(1, 4);
      const usedProducts = new Set<number>();
      let orderTotal = 0;
      const items: { productId: number; qty: number; unitPrice: number; totalPrice: number }[] = [];

      for (let j = 0; j < itemCount; j++) {
        let productId: number;
        do {
          productId = pickRandom(productIds);
        } while (usedProducts.has(productId));
        usedProducts.add(productId);

        const product = productMap.get(productId)!;
        const qty = randomInt(1, 5);
        const unitPrice = product.price;
        const totalPrice = qty * unitPrice;
        orderTotal += totalPrice;
        items.push({ productId, qty, unitPrice, totalPrice });
      }

      const updatedDate = new Date(orderDate);
      updatedDate.setDate(updatedDate.getDate() + randomInt(0, 3));
      const updatedAt = isoDateTime(updatedDate);

      const notes = Math.random() < 0.3 ? pickRandom([
        'Expresní doručení',
        'Zákazník žádá dárkové balení',
        'Fakturovat na firmu',
        'Doručit na pobočku',
        'Platba předem',
        'Kontaktovat před doručením',
      ]) : null;

      const orderInfo = insertOrder.run(orderNum, customerId, status, orderTotal, notes, createdAt, updatedAt);
      const orderId = orderInfo.lastInsertRowid as number;
      createdOrders.push({ id: orderId, customerId, status, total: orderTotal, createdAt });

      for (const item of items) {
        insertOrderItem.run(orderId, item.productId, item.qty, item.unitPrice, item.totalPrice);
      }
    }
    console.log(`       Generated ${orderCount} orders with items`);

    // --- INVOICES ---
    console.log('\n[9/10] Generating invoices...');
    const invoiceableStatuses = ['odeslaná', 'dokončená'];
    for (const order of createdOrders) {
      if (invoiceableStatuses.includes(order.status)) {
        invoiceSeq++;
        const invNum = `FAK-2026-${invoiceSeq.toString().padStart(4, '0')}`;
        const issueDate = order.createdAt.slice(0, 10);
        const due = new Date(issueDate);
        due.setDate(due.getDate() + 14);
        const dueDate = isoDate(due);

        const subtotal = order.total;
        const taxRate = 21;
        const taxAmount = parseFloat((subtotal * taxRate / 100).toFixed(2));
        const totalAmount = parseFloat((subtotal + taxAmount).toFixed(2));

        const invStatus = order.status === 'dokončená' ? 'uhrazená' : 'vystavená';

        insertInvoice.run(invNum, order.id, order.customerId, issueDate, dueDate, invStatus, subtotal, taxRate, taxAmount, totalAmount, null);
      }
    }
    console.log(`       Generated ${invoiceSeq} invoices`);

    // --- WORKFLOW CONFIGS ---
    console.log('\n[10/10] Seeding workflow configs, settings, audit log...');
    const insertWorkflow = db.prepare(
      `INSERT INTO workflow_configs (name, enabled, cron_expression, last_run, next_run, config) VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertWorkflow.run('stock_analysis', 1, '0 * * * *', '2026-04-09 07:00:00', '2026-04-09 08:00:00', JSON.stringify({ check_all_products: true, alert_threshold: 'reorder_point' }));
    insertWorkflow.run('auto_reorder', 1, '0 */4 * * *', '2026-04-09 04:00:00', '2026-04-09 08:00:00', JSON.stringify({ mode: 'semi-auto', require_approval: true, max_order_value: 50000 }));
    insertWorkflow.run('daily_report', 1, '0 6 * * *', '2026-04-09 06:00:00', '2026-04-10 06:00:00', JSON.stringify({ recipients: ['admin@furiosa.cz'], include_charts: true, format: 'pdf' }));
    console.log('       + 3 workflow configs');

    // --- SETTINGS ---
    const insertSetting = db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`);
    const settings: [string, string][] = [
      ['ordering_mode', 'semi-auto'],
      ['stock_check_interval', '60'],
      ['default_tax_rate', '21'],
      ['company_name', 'Furiosa Fashion s.r.o.'],
      ['company_ico', '99887766'],
      ['company_dic', 'CZ99887766'],
      ['company_address', 'Revoluční 30, 110 00 Praha 1'],
      ['company_email', 'info@furiosa.cz'],
      ['company_phone', '+420 800 FURIOSA'],
      ['company_bank_account', '123456789/0100'],
      ['invoice_prefix', 'FAK'],
      ['order_prefix', 'OBJ'],
      ['currency', 'CZK'],
      ['low_stock_alert_enabled', 'true'],
      ['auto_reorder_enabled', 'true'],
    ];
    for (const [k, v] of settings) {
      insertSetting.run(k, v);
    }
    console.log(`       + ${settings.length} settings`);

    // --- AUDIT LOG ---
    const insertAudit = db.prepare(
      `INSERT INTO audit_log (action, entity_type, entity_id, user_id, details, ai_generated, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const auditEntries: [string, string, number | null, number | null, string, number, string][] = [
      ['CREATE', 'user', userIds[0], userIds[0], 'Vytvořen administrátorský účet', 0, '2026-01-09 08:00:00'],
      ['CREATE', 'user', userIds[1], userIds[0], 'Vytvořen účet skladníka', 0, '2026-01-09 08:01:00'],
      ['CREATE', 'user', userIds[2], userIds[0], 'Vytvořen účet nákupčího', 0, '2026-01-09 08:02:00'],
      ['IMPORT', 'product', null, userIds[0], 'Hromadný import 33 produktů z CSV', 0, '2026-01-09 09:00:00'],
      ['IMPORT', 'contact', null, userIds[0], 'Import dodavatelů a zákazníků', 0, '2026-01-09 09:05:00'],
      ['UPDATE', 'settings', null, userIds[0], 'Nastavení režimu objednávání na semi-auto', 0, '2026-01-10 10:00:00'],
      ['STOCK_ALERT', 'product', productIds[4], null, 'AI detekce: Nízký stav skladu - Furiosa Džínová bunda Storm (3 ks)', 1, '2026-03-15 14:00:00'],
      ['STOCK_ALERT', 'product', productIds[12], null, 'AI detekce: Kritický stav skladu - Furiosa Mikina Stealth (0 ks)', 1, '2026-03-20 08:00:00'],
      ['REORDER', 'product', productIds[12], null, 'AI automatická objednávka: 35 ks Furiosa Mikina Stealth u TextilPro s.r.o.', 1, '2026-03-20 08:05:00'],
      ['STOCK_ALERT', 'product', productIds[6], null, 'AI detekce: Kritický stav - Furiosa Oversized kabát Inferno (1 ks)', 1, '2026-04-01 07:00:00'],
      ['WORKFLOW_RUN', 'workflow', 1, null, 'Workflow stock_analysis dokončen: 5 produktů pod bodem objednání', 1, '2026-04-09 07:00:00'],
      ['LOGIN', 'user', userIds[0], userIds[0], 'Přihlášení uživatele admin', 0, '2026-04-09 07:30:00'],
      ['REPORT', 'system', null, null, 'Denní report vygenerován a odeslán', 1, '2026-04-09 06:00:00'],
    ];
    for (const entry of auditEntries) {
      insertAudit.run(...entry);
    }
    console.log(`       + ${auditEntries.length} audit log entries`);
  });

  // Execute the transaction
  seedAll();

  // Summary
  console.log('\n========================================');
  console.log(' Seed completed successfully!');
  console.log('========================================');
  console.log(` Users:           ${USERS.length}`);
  console.log(` Suppliers:       ${SUPPLIERS.length}`);
  console.log(` Customers:       ${CUSTOMERS.length}`);
  console.log(` Products:        ${PRODUCTS.length}`);
  console.log(` Orders:          55`);
  console.log(` Sales period:    ${HISTORY_START} to ${TODAY}`);
  console.log(` Workflow configs: 3`);
  console.log(` Settings:        15`);
  console.log('========================================\n');

  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
