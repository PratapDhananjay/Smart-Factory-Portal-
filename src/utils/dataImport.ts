import { MonthName, MONTHS, ProductionRecord } from '../types';

export const EXPECTED_COLUMNS = [
  { key: 'orderId', label: 'Order ID', aliases: ['order id', 'orderid', 'order_id', 'order #', 'id'] },
  { key: 'product', label: 'Product', aliases: ['product', 'product name', 'item'] },
  { key: 'category', label: 'Category', aliases: ['category', 'product category', 'cat'] },
  { key: 'plant', label: 'Manufacturing Plant', aliases: ['manufacturing plant', 'plant', 'factory', 'site'] },
  { key: 'productionDate', label: 'Production Date', aliases: ['production date', 'date', 'mfg date'] },
  { key: 'quantityProduced', label: 'Quantity Produced', aliases: ['quantity produced', 'quantity', 'qty', 'units'] },
  { key: 'defects', label: 'Defects', aliases: ['defects', 'defect count', 'rejects'] },
  { key: 'downtimeHours', label: 'Downtime (Hours)', aliases: ['downtime (hours)', 'downtime', 'downtime hours', 'downtime (hrs)'] },
  { key: 'productionCost', label: 'Production Cost ($)', aliases: ['production cost ($)', 'production cost', 'cost'] },
  { key: 'salesRevenue', label: 'Sales Revenue ($)', aliases: ['sales revenue ($)', 'sales revenue', 'revenue', 'sales'] },
  { key: 'efficiency', label: 'Efficiency (%)', aliases: ['efficiency (%)', 'efficiency', 'eff (%)', 'efficiency %'] },
  { key: 'supervisor', label: 'Supervisor', aliases: ['supervisor', 'manager', 'lead'] },
] as const;

export type ImportFieldKey = (typeof EXPECTED_COLUMNS)[number]['key'];
export type ColumnMapping = Partial<Record<ImportFieldKey, string>>;

export function autoMapColumns(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const normalized = headers.map((h) => ({ raw: h, norm: h.trim().toLowerCase() }));

  for (const col of EXPECTED_COLUMNS) {
    const match = normalized.find((h) =>
      col.aliases.some((alias) => h.norm === alias || h.norm.includes(alias))
    );
    if (match) {
      mapping[col.key] = match.raw;
    }
  }
  return mapping;
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

export function parseProductionDate(value: unknown): { iso: string; month: MonthName; year: number } | null {
  if (value === null || value === undefined || value === '') return null;

  // Handle Excel serial dates
  if (typeof value === 'number' && Number.isFinite(value) && value > 25000 && value < 80000) {
    const utcDays = Math.floor(value - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = dt.getUTCMonth();
      const d = dt.getUTCDate();
      return {
        iso: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        month: MONTHS[m],
        year: y,
      };
    }
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = value.getMonth();
    const d = value.getDate();
    return {
      iso: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      month: MONTHS[m],
      year: y,
    };
  }

  const str = String(value).trim();

  // YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    if (y >= 2000 && y <= 2100 && m >= 0 && m <= 11 && d >= 1 && d <= 31) {
      return {
        iso: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        month: MONTHS[m],
        year: y,
      };
    }
  }

  // DD-Mon-YY or DD-Mon-YYYY (matches Excel screenshot e.g. 2-Aug-24)
  const monMatch = /^(\d{1,2})[-\s/]([A-Za-z]+)[-\s/](\d{2,4})$/.exec(str);
  if (monMatch) {
    const d = Number(monMatch[1]);
    const mIdx = MONTH_NAME_MAP[monMatch[2].toLowerCase()];
    let y = Number(monMatch[3]);
    if (y < 100) y += 2000;
    if (mIdx !== undefined && y >= 2000 && y <= 2100 && d >= 1 && d <= 31) {
      return {
        iso: `${y}-${String(mIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        month: MONTHS[mIdx],
        year: y,
      };
    }
  }

  // Fallback native parse
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = parsed.getMonth();
    const d = parsed.getDate();
    if (y >= 2000 && y <= 2100) {
      return {
        iso: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        month: MONTHS[m],
        year: y,
      };
    }
  }

  return null;
}

function parseNumeric(val: unknown): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (val === null || val === undefined) return null;
  const cleaned = String(val).replace(/[$,%\s,]/g, '');
  if (cleaned === '') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export interface ValidatedImportRow {
  rowNumber: number;
  status: 'valid' | 'duplicate' | 'invalid';
  errors: string[];
  record?: Omit<ProductionRecord, 'id' | 'companyId' | 'createdBy' | 'createdAt' | 'updatedAt'>;
  rawOrderId: string;
}

export function validateImportRows(
  rawRows: Array<Record<string, unknown>>,
  mapping: ColumnMapping,
  existingOrderIds: Set<string>,
  batchId: string
): ValidatedImportRow[] {
  const seenOrderIds = new Set<string>();
  const results: ValidatedImportRow[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // Excel row index (1-based header + 1)
    const errors: string[] = [];

    const getVal = (key: ImportFieldKey) => {
      const col = mapping[key];
      return col ? raw[col] : undefined;
    };

    const orderId = String(getVal('orderId') ?? '').trim();
    const product = String(getVal('product') ?? '').trim();
    const category = String(getVal('category') ?? '').trim();
    const plant = String(getVal('plant') ?? '').trim();
    const supervisor = String(getVal('supervisor') ?? '').trim();
    const dateParsed = parseProductionDate(getVal('productionDate'));

    const quantityProduced = parseNumeric(getVal('quantityProduced'));
    const defects = parseNumeric(getVal('defects'));
    const downtimeHours = parseNumeric(getVal('downtimeHours'));
    const productionCost = parseNumeric(getVal('productionCost'));
    const salesRevenue = parseNumeric(getVal('salesRevenue'));
    const efficiency = parseNumeric(getVal('efficiency'));

    if (!orderId) errors.push('Missing Order ID');
    if (!product) errors.push('Missing Product');
    if (!category) errors.push('Missing Category');
    if (!plant) errors.push('Missing Manufacturing Plant');
    if (!supervisor) errors.push('Missing Supervisor');
    if (!dateParsed) errors.push('Invalid Production Date');

    if (quantityProduced === null || quantityProduced < 0) errors.push('Quantity Produced must be >= 0');
    if (defects === null || defects < 0) errors.push('Defects must be >= 0');
    if (downtimeHours === null || downtimeHours < 0) errors.push('Downtime (Hours) must be >= 0');
    if (productionCost === null || productionCost < 0) errors.push('Production Cost must be >= 0');
    if (salesRevenue === null || salesRevenue < 0) errors.push('Sales Revenue must be >= 0');
    if (efficiency === null || efficiency < 0 || efficiency > 100) errors.push('Efficiency (%) must be 0–100');

    if (errors.length > 0) {
      results.push({ rowNumber, status: 'invalid', errors, rawOrderId: orderId || '—' });
      return;
    }

    const normOrderId = orderId.toLowerCase();
    if (existingOrderIds.has(normOrderId) || seenOrderIds.has(normOrderId)) {
      results.push({
        rowNumber,
        status: 'duplicate',
        errors: [`Duplicate Order ID (${orderId})`],
        rawOrderId: orderId,
      });
      return;
    }

    seenOrderIds.add(normOrderId);
    results.push({
      rowNumber,
      status: 'valid',
      errors: [],
      rawOrderId: orderId,
      record: {
        orderId,
        product,
        category,
        plant,
        productionDate: dateParsed!.iso,
        month: dateParsed!.month,
        year: dateParsed!.year,
        quantityProduced: quantityProduced!,
        defects: defects!,
        downtimeHours: Number(downtimeHours!.toFixed(2)),
        productionCost: Number(productionCost!.toFixed(2)),
        salesRevenue: Number(salesRevenue!.toFixed(2)),
        efficiency: Number(efficiency!.toFixed(2)),
        supervisor,
        isDemo: false,
        importBatchId: batchId,
      },
    });
  });

  return results;
}
