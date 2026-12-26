import test from 'node:test';
import assert from 'node:assert/strict';
import { computeKpis, filterRecords, groupByPlant } from './analytics';
import { generateDemoProductionRecords, DEMO_COMPANY_ID } from './demoData';
import { autoMapColumns, parseProductionDate, validateImportRows } from './dataImport';
import { EMPTY_FILTERS } from '../types';

test('demo data matches reference overview totals accurately', () => {
  const records = generateDemoProductionRecords(DEMO_COMPANY_ID, 'tester', 20250101);
  assert.equal(records.length, 500);
  const kpis = computeKpis(records);
  assert.equal(kpis.quantityProduced, 288514);
  assert.equal(kpis.defects, 12642);
  assert.ok(kpis.productionCost > 13_800_000 && kpis.productionCost < 14_000_000);
  assert.ok(kpis.salesRevenue > 27_300_000 && kpis.salesRevenue < 27_500_000);
  assert.ok(Math.abs(kpis.efficiency - 84.27) < 0.25, `Efficiency was ${kpis.efficiency}`);
});

test('computeKpis handles empty datasets safely without NaN', () => {
  const kpis = computeKpis([]);
  assert.equal(kpis.quantityProduced, 0);
  assert.equal(kpis.defects, 0);
  assert.equal(kpis.efficiency, 0);
  assert.equal(kpis.defectRatePct, 0);
});

test('multi-select filters combine accurately across dimensions', () => {
  const records = generateDemoProductionRecords(DEMO_COMPANY_ID, 'tester', 20250101);
  const filtered = filterRecords(records, {
    ...EMPTY_FILTERS,
    plants: ['Plant A', 'Plant B'],
    years: [2025],
    categories: ['Machinery'],
  });
  assert.ok(filtered.length > 0 && filtered.length < records.length);
  for (const r of filtered) {
    assert.ok(['Plant A', 'Plant B'].includes(r.plant));
    assert.equal(r.year, 2025);
    assert.equal(r.category, 'Machinery');
  }
  const byPlant = groupByPlant(filtered);
  assert.ok(byPlant.every((p) => p.plant === 'Plant A' || p.plant === 'Plant B'));
});

test('parseProductionDate supports ISO and Excel DD-Mon-YY dates', () => {
  const iso = parseProductionDate('2025-08-21');
  assert.deepEqual(iso, { iso: '2025-08-21', month: 'Aug', year: 2025 });

  const short = parseProductionDate('2-Aug-24');
  assert.deepEqual(short, { iso: '2024-08-02', month: 'Aug', year: 2024 });

  assert.equal(parseProductionDate('not-a-date'), null);
});

test('validateImportRows catches negatives, invalid efficiency, and duplicate Order IDs', () => {
  const headers = [
    'Order ID', 'Product', 'Category', 'Manufacturing Plant', 'Production Date',
    'Quantity Produced', 'Defects', 'Downtime (Hours)', 'Production Cost ($)',
    'Sales Revenue ($)', 'Efficiency (%)', 'Supervisor',
  ];
  const mapping = autoMapColumns(headers);
  const existing = new Set(['ord-existing']);

  const rows = [
    {
      'Order ID': 'ORD-NEW-1',
      Product: 'Widget A',
      Category: 'Machinery',
      'Manufacturing Plant': 'Plant A',
      'Production Date': '2025-03-10',
      'Quantity Produced': 400,
      Defects: 5,
      'Downtime (Hours)': 1.5,
      'Production Cost ($)': 12000,
      'Sales Revenue ($)': 24000,
      'Efficiency (%)': 88.2,
      Supervisor: 'Kelsey Nguyen',
    },
    {
      'Order ID': 'ORD-EXISTING',
      Product: 'Widget A',
      Category: 'Machinery',
      'Manufacturing Plant': 'Plant A',
      'Production Date': '2025-03-11',
      'Quantity Produced': 400,
      Defects: 5,
      'Downtime (Hours)': 1.5,
      'Production Cost ($)': 12000,
      'Sales Revenue ($)': 24000,
      'Efficiency (%)': 88.2,
      Supervisor: 'Kelsey Nguyen',
    },
    {
      'Order ID': 'ORD-BAD-1',
      Product: 'Widget B',
      Category: 'Electronics',
      'Manufacturing Plant': 'Plant B',
      'Production Date': '2025-03-12',
      'Quantity Produced': -10,
      Defects: 5,
      'Downtime (Hours)': 1.5,
      'Production Cost ($)': 12000,
      'Sales Revenue ($)': 24000,
      'Efficiency (%)': 125,
      Supervisor: 'Nicholas Clark',
    },
  ];

  const validated = validateImportRows(rows, mapping, existing, 'batch-1');
  assert.equal(validated[0].status, 'valid');
  assert.equal(validated[0].record?.month, 'Mar');
  assert.equal(validated[1].status, 'duplicate');
  assert.equal(validated[2].status, 'invalid');
  assert.ok(validated[2].errors.some((e) => e.includes('Quantity')));
  assert.ok(validated[2].errors.some((e) => e.includes('Efficiency')));
});
