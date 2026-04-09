export const ORDER_STATUSES = ['nová', 'potvrzená', 'expedovaná', 'doručená', 'zrušená'] as const;
export const INVOICE_STATUSES = ['vystavená', 'zaplacená', 'po splatnosti', 'stornovaná'] as const;
export const STOCK_MOVEMENT_TYPES = ['příjem', 'výdej', 'inventura', 'korekce'] as const;
export const USER_ROLES = ['admin', 'skladnik', 'nakupci'] as const;
export const CONTACT_TYPES = ['zákazník', 'dodavatel'] as const;

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrátor',
  skladnik: 'Skladník',
  nakupci: 'Nákupčí',
};

export const CATEGORIES = [
  'Dámské oblečení',
  'Pánské oblečení',
  'Doplňky',
  'Obuv',
  'Tašky & Batohy',
  'Šperky',
] as const;

export const DEFAULT_TAX_RATE = 21;
