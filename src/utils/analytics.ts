import { CurrencyCode, DashboardFilters, DashboardKpis, MonthName, MONTHS, ProductionRecord } from '../types';

export function filterRecords(records: ProductionRecord[], filters: DashboardFilters): ProductionRecord[] {
  return records.filter((r) => {
    if (filters.plants.length > 0 && !filters.plants.includes(r.plant)) return false;
    if (filters.years.length > 0 && !filters.years.includes(r.year)) return false;
    if (filters.months.length > 0 && !filters.months.includes(r.month)) return false;
    if (filters.categories.length > 0 && !filters.categories.includes(r.category)) return false;
    if (filters.products.length > 0 && !filters.products.includes(r.product)) return false;
    if (filters.supervisors.length > 0 && !filters.supervisors.includes(r.supervisor)) return false;
    return true;
  });
}

export function extractFilterOptions(records: ProductionRecord[]) {
  const plants = Array.from(new Set(records.map((r) => r.plant))).sort();
  const years = Array.from(new Set(records.map((r) => r.year))).sort((a, b) => a - b);
  const monthsPresent = new Set(records.map((r) => r.month));
  const months = MONTHS.filter((m) => monthsPresent.has(m));
  const categories = Array.from(new Set(records.map((r) => r.category))).sort();
  const products = Array.from(new Set(records.map((r) => r.product))).sort();
  const supervisors = Array.from(new Set(records.map((r) => r.supervisor))).sort();
  return {
    plants,
    years,
    months: months.length > 0 ? months : MONTHS,
    categories,
    products,
    supervisors,
  };
}

export function computeKpis(records: ProductionRecord[]): DashboardKpis {
  if (records.length === 0) {
    return {
      quantityProduced: 0,
      defects: 0,
      productionCost: 0,
      salesRevenue: 0,
      efficiency: 0,
      downtimeHours: 0,
      recordCount: 0,
      defectRatePct: 0,
      grossMargin: 0,
    };
  }

  let quantityProduced = 0;
  let defects = 0;
  let productionCost = 0;
  let salesRevenue = 0;
  let efficiencySum = 0;
  let downtimeHours = 0;

  for (const r of records) {
    quantityProduced += r.quantityProduced;
    defects += r.defects;
    productionCost += r.productionCost;
    salesRevenue += r.salesRevenue;
    efficiencySum += r.efficiency;
    downtimeHours += r.downtimeHours;
  }

  const efficiency = efficiencySum / records.length;
  const defectRatePct = quantityProduced > 0 ? (defects / quantityProduced) * 100 : 0;

  return {
    quantityProduced,
    defects,
    productionCost,
    salesRevenue,
    efficiency,
    downtimeHours,
    recordCount: records.length,
    defectRatePct,
    grossMargin: salesRevenue - productionCost,
  };
}

export function groupByPlant(records: ProductionRecord[]) {
  const map = new Map<string, { plant: string; quantity: number; defects: number; revenue: number; cost: number; downtime: number; effSum: number; count: number }>();
  for (const r of records) {
    const cur = map.get(r.plant) ?? { plant: r.plant, quantity: 0, defects: 0, revenue: 0, cost: 0, downtime: 0, effSum: 0, count: 0 };
    cur.quantity += r.quantityProduced;
    cur.defects += r.defects;
    cur.revenue += r.salesRevenue;
    cur.cost += r.productionCost;
    cur.downtime += r.downtimeHours;
    cur.effSum += r.efficiency;
    cur.count += 1;
    map.set(r.plant, cur);
  }
  const rows = Array.from(map.values()).sort((a, b) => a.plant.localeCompare(b.plant));
  const totalQty = rows.reduce((s, x) => s + x.quantity, 0);
  const totalRev = rows.reduce((s, x) => s + x.revenue, 0);
  const totalDt = rows.reduce((s, x) => s + x.downtime, 0);
  return rows.map((x) => ({
    ...x,
    efficiency: x.count > 0 ? Number((x.effSum / x.count).toFixed(2)) : 0,
    downtime: Number(x.downtime.toFixed(2)),
    quantityPct: totalQty > 0 ? Math.round((x.quantity / totalQty) * 100) : 0,
    revenuePct: totalRev > 0 ? Math.round((x.revenue / totalRev) * 100) : 0,
    downtimePct: totalDt > 0 ? Math.round((x.downtime / totalDt) * 100) : 0,
  }));
}

export function groupByProduct(records: ProductionRecord[]) {
  const map = new Map<string, { product: string; quantity: number; cost: number; revenue: number; defects: number }>();
  for (const r of records) {
    const cur = map.get(r.product) ?? { product: r.product, quantity: 0, cost: 0, revenue: 0, defects: 0 };
    cur.quantity += r.quantityProduced;
    cur.cost += r.productionCost;
    cur.revenue += r.salesRevenue;
    cur.defects += r.defects;
    map.set(r.product, cur);
  }
  return Array.from(map.values()).sort((a, b) => a.product.localeCompare(b.product));
}

export function groupByCategory(records: ProductionRecord[]) {
  const map = new Map<string, { category: string; defects: number; revenue: number; cost: number; downtime: number; effSum: number; count: number; quantity: number }>();
  for (const r of records) {
    const cur = map.get(r.category) ?? { category: r.category, defects: 0, revenue: 0, cost: 0, downtime: 0, effSum: 0, count: 0, quantity: 0 };
    cur.defects += r.defects;
    cur.revenue += r.salesRevenue;
    cur.cost += r.productionCost;
    cur.downtime += r.downtimeHours;
    cur.effSum += r.efficiency;
    cur.count += 1;
    cur.quantity += r.quantityProduced;
    map.set(r.category, cur);
  }
  const rows = Array.from(map.values()).sort((a, b) => a.category.localeCompare(b.category));
  const totalDefects = rows.reduce((s, x) => s + x.defects, 0);
  return rows.map((x) => ({
    ...x,
    efficiency: x.count > 0 ? Number((x.effSum / x.count).toFixed(2)) : 0,
    downtime: Number(x.downtime.toFixed(2)),
    defectsPct: totalDefects > 0 ? Math.round((x.defects / totalDefects) * 100) : 0,
  }));
}

export function groupByMonth(records: ProductionRecord[], categories: string[]) {
  const buckets = MONTHS.map((month) => {
    const row: Record<string, string | number> = {
      month,
      quantity: 0,
      defects: 0,
      revenue: 0,
      cost: 0,
      downtime: 0,
      effSum: 0,
      count: 0,
    };
    for (const c of categories) {
      row[c] = 0;
    }
    return row;
  });

  const idxByMonth: Record<MonthName, number> = {
    Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
    Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
  };

  for (const r of records) {
    const b = buckets[idxByMonth[r.month]];
    if (!b) continue;
    b.quantity = Number(b.quantity) + r.quantityProduced;
    b.defects = Number(b.defects) + r.defects;
    b.revenue = Number(b.revenue) + r.salesRevenue;
    b.cost = Number(b.cost) + r.productionCost;
    b.downtime = Number(b.downtime) + r.downtimeHours;
    b.effSum = Number(b.effSum) + r.efficiency;
    b.count = Number(b.count) + 1;
    b[r.category] = Number(b[r.category] ?? 0) + r.salesRevenue;
  }

  return buckets.map((b) => {
    const count = Number(b.count);
    const totalRev = Number(b.revenue);
    const pctMap: Record<string, number> = {};
    for (const c of categories) {
      const val = Number(b[c] ?? 0);
      pctMap[`${c}__pct`] = totalRev > 0 ? Number(((val / totalRev) * 100).toFixed(1)) : 0;
    }
    return {
      ...b,
      ...pctMap,
      downtime: Number(Number(b.downtime).toFixed(1)),
      efficiency: count > 0 ? Number((Number(b.effSum) / count).toFixed(1)) : 0,
    };
  });
}

export function computeDefectHistogram(records: ProductionRecord[]) {
  const bins = [
    { range: '0-9', min: 0, max: 9, count: 0 },
    { range: '10-19', min: 10, max: 19, count: 0 },
    { range: '20-29', min: 20, max: 29, count: 0 },
    { range: '30-39', min: 30, max: 39, count: 0 },
    { range: '40-49', min: 40, max: Infinity, count: 0 },
  ];
  for (const r of records) {
    const bin = bins.find((b) => r.defects >= b.min && r.defects <= b.max);
    if (bin) bin.count += 1;
  }
  return bins;
}

export function computeDefectsByProductAndPlant(records: ProductionRecord[], plants: string[]) {
  const map = new Map<string, Record<string, string | number>>();
  for (const r of records) {
    let row = map.get(r.product);
    if (!row) {
      row = { product: r.product, total: 0 };
      for (const p of plants) row[p] = 0;
      map.set(r.product, row);
    }
    row[r.plant] = Number(row[r.plant] ?? 0) + r.defects;
    row.total = Number(row.total) + r.defects;
  }
  return Array.from(map.values())
    .sort((a, b) => String(a.product).localeCompare(String(b.product)))
    .map((row) => {
      const total = Number(row.total);
      const out: Record<string, string | number> = { product: row.product, total };
      for (const p of plants) {
        const val = Number(row[p] ?? 0);
        out[p] = val;
        out[`${p}__pct`] = total > 0 ? Number(((val / total) * 100).toFixed(2)) : 0;
      }
      return out;
    });
}

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  JPY: '¥',
  CAD: 'CA$',
  AUD: 'A$',
};

export function currencySymbol(currency: CurrencyCode = 'USD'): string {
  return CURRENCY_SYMBOLS[currency] ?? '$';
}

export function formatCompactCurrency(value: number, currency: CurrencyCode = 'USD'): string {
  const sym = currencySymbol(currency);
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${sym}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${sym}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${sym}${abs.toFixed(0)}`;
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatFullCurrency(value: number, currency: CurrencyCode = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export function countActiveFilters(filters: DashboardFilters): number {
  return (
    filters.plants.length +
    filters.years.length +
    filters.months.length +
    filters.categories.length +
    filters.products.length +
    filters.supervisors.length
  );
}
