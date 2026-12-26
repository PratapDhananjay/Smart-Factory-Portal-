import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppPage, Company, DashboardFilters, DashboardKpis, ProductionRecord } from '../types';
import { formatCompactCurrency, formatNumber, groupByCategory, groupByPlant, groupByProduct } from './analytics';

const EXPORT_HEADERS = [
  'Order ID',
  'Product',
  'Category',
  'Manufacturing Plant',
  'Production Date',
  'Quantity Produced',
  'Defects',
  'Downtime (Hours)',
  'Production Cost ($)',
  'Sales Revenue ($)',
  'Efficiency (%)',
  'Supervisor',
  'Month',
  'Year',
];

function recordsToSheetRows(records: ProductionRecord[]) {
  return records.map((r) => ({
    'Order ID': r.orderId,
    Product: r.product,
    Category: r.category,
    'Manufacturing Plant': r.plant,
    'Production Date': r.productionDate,
    'Quantity Produced': r.quantityProduced,
    Defects: r.defects,
    'Downtime (Hours)': r.downtimeHours,
    'Production Cost ($)': r.productionCost,
    'Sales Revenue ($)': r.salesRevenue,
    'Efficiency (%)': r.efficiency,
    Supervisor: r.supervisor,
    Month: r.month,
    Year: r.year,
  }));
}

export function downloadExcelTemplate() {
  const sampleRows = [
    {
      'Order ID': 'ORD-2025-9001',
      Product: 'Widget A',
      Category: 'Machinery',
      'Manufacturing Plant': 'Plant A',
      'Production Date': '2025-03-15',
      'Quantity Produced': 650,
      Defects: 14,
      'Downtime (Hours)': 3.25,
      'Production Cost ($)': 28500.5,
      'Sales Revenue ($)': 59200.0,
      'Efficiency (%)': 87.4,
      Supervisor: 'Kelsey Nguyen',
    },
    {
      'Order ID': 'ORD-2025-9002',
      Product: 'Gadget Y',
      Category: 'Consumer Goods',
      'Manufacturing Plant': 'Plant B',
      'Production Date': '2025-03-22',
      'Quantity Produced': 480,
      Defects: 9,
      'Downtime (Hours)': 1.8,
      'Production Cost ($)': 19400.0,
      'Sales Revenue ($)': 42150.75,
      'Efficiency (%)': 91.2,
      Supervisor: 'Nicholas Clark',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = EXPORT_HEADERS.slice(0, 12).map((h) => ({ wch: Math.max(h.length + 4, 16) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Production Data Template');
  XLSX.writeFile(wb, 'Manufacturing_Import_Template.xlsx');
}

export function exportRecordsToExcel(records: ProductionRecord[], companyName: string) {
  const rows = recordsToSheetRows(records);
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = EXPORT_HEADERS.map((h) => ({ wch: Math.max(h.length + 4, 15) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Filtered Data');
  const safeName = companyName.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `${safeName}_Production_Data.xlsx`);
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecordsToCsv(records: ProductionRecord[], companyName: string) {
  const rows = recordsToSheetRows(records);
  const headerLine = EXPORT_HEADERS.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) =>
    EXPORT_HEADERS.map((h) => escapeCsvCell((row as Record<string, unknown>)[h])).join(',')
  );
  const csv = [headerLine, ...bodyLines].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = companyName.replace(/[^a-zA-Z0-9_-]/g, '_');
  a.href = url;
  a.download = `${safeName}_Production_Data.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const PAGE_LABELS: Record<AppPage, string> = {
  overview: 'Overview Dashboard',
  production: 'Production Analysis',
  quality: 'Quality Analysis',
  cost_revenue: 'Cost and Revenue Analysis',
  efficiency: 'Efficiency and Downtime Analysis',
  map: 'Plant Locations',
  data: 'Data Management',
  team: 'Team & Roles',
  settings: 'Company Settings',
  super_admin: 'Platform Administration',
};

export function exportDashboardToPdf(params: {
  company: Company;
  page: AppPage;
  kpis: DashboardKpis;
  records: ProductionRecord[];
  filters: DashboardFilters;
}) {
  const { company, page, kpis, records, filters } = params;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band matching dark teal branding
  doc.setFillColor(1, 88, 127);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(`${company.name} — ${PAGE_LABELS[page]}`, 32, 34);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const filterSummary = [
    filters.plants.length ? `Plants: ${filters.plants.join(', ')}` : 'Plants: All',
    filters.years.length ? `Years: ${filters.years.join(', ')}` : 'Years: All',
    filters.months.length ? `Months: ${filters.months.join(', ')}` : 'Months: All',
    filters.categories.length ? `Categories: ${filters.categories.join(', ')}` : 'Categories: All',
    filters.products.length ? `Products: ${filters.products.join(', ')}` : 'Products: All',
    filters.supervisors.length ? `Supervisors: ${filters.supervisors.join(', ')}` : 'Supervisors: All',
  ].join('  |  ');
  doc.text(`Generated ${new Date().toLocaleString()}  •  ${records.length} orders`, 32, 52);

  // Filter summary line
  doc.setTextColor(30, 58, 76);
  doc.setFontSize(9);
  doc.text(filterSummary, 32, 88, { maxWidth: pageWidth - 64 });

  // KPI cards row
  const kpiCards = [
    { label: 'Quantity Produced', val: formatNumber(kpis.quantityProduced) },
    { label: 'Defects', val: formatNumber(kpis.defects) },
    { label: `Production Cost (${company.currency})`, val: formatCompactCurrency(kpis.productionCost, company.currency) },
    { label: `Sales Revenue (${company.currency})`, val: formatCompactCurrency(kpis.salesRevenue, company.currency) },
    { label: 'Efficiency (%)', val: `${kpis.efficiency.toFixed(2)}%` },
    { label: 'Downtime (Hrs)', val: kpis.downtimeHours.toFixed(1) },
  ];

  const cardW = (pageWidth - 64 - 50) / 6;
  kpiCards.forEach((c, i) => {
    const x = 32 + i * (cardW + 10);
    doc.setDrawColor(37, 179, 227);
    doc.setFillColor(244, 250, 253);
    doc.roundedRect(x, 106, cardW, 56, 4, 4, 'FD');
    doc.setTextColor(2, 115, 181);
    doc.setFontSize(15);
    doc.setFont('helvetica', 'bold');
    doc.text(c.val, x + cardW / 2, 132, { align: 'center' });
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(c.label, x + cardW / 2, 150, { align: 'center' });
  });

  // Plant breakdown table
  const plantRows = groupByPlant(records).map((p) => [
    p.plant,
    formatNumber(p.quantity),
    `${p.quantityPct}%`,
    formatNumber(p.defects),
    formatCompactCurrency(p.cost, company.currency),
    formatCompactCurrency(p.revenue, company.currency),
    `${p.efficiency.toFixed(2)}%`,
    p.downtime.toFixed(2),
  ]);

  autoTable(doc, {
    startY: 182,
    head: [['Plant', 'Qty Produced', 'Share', 'Defects', 'Cost', 'Revenue', 'Efficiency', 'Downtime (hrs)']],
    body: plantRows,
    headStyles: { fillColor: [4, 91, 130] },
    styles: { fontSize: 8.5, cellPadding: 5 },
    margin: { left: 32, right: 32 },
  });

  const afterPlantY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 300;

  // Category & Product summary tables side by side or stacked cleanly
  const catRows = groupByCategory(records).map((c) => [
    c.category,
    formatNumber(c.quantity),
    formatNumber(c.defects),
    formatCompactCurrency(c.cost, company.currency),
    formatCompactCurrency(c.revenue, company.currency),
    `${c.efficiency.toFixed(2)}%`,
    c.downtime.toFixed(2),
  ]);

  autoTable(doc, {
    startY: afterPlantY + 18,
    head: [['Category', 'Qty Produced', 'Defects', 'Cost', 'Revenue', 'Efficiency', 'Downtime (hrs)']],
    body: catRows,
    headStyles: { fillColor: [2, 132, 199] },
    styles: { fontSize: 8.5, cellPadding: 5 },
    margin: { left: 32, right: 32 },
  });

  const afterCatY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 420;
  const prodRows = groupByProduct(records).map((p) => [
    p.product,
    formatNumber(p.quantity),
    formatNumber(p.defects),
    formatCompactCurrency(p.cost, company.currency),
    formatCompactCurrency(p.revenue, company.currency),
  ]);

  autoTable(doc, {
    startY: afterCatY + 18,
    head: [['Product', 'Qty Produced', 'Defects', 'Cost', 'Revenue']],
    body: prodRows,
    headStyles: { fillColor: [0, 153, 153] },
    styles: { fontSize: 8.5, cellPadding: 5 },
    margin: { left: 32, right: 32 },
  });

  const safeName = company.name.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${safeName}_${page}_Report.pdf`);
}
