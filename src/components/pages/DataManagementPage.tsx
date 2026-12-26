import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  autoMapColumns,
  ColumnMapping,
  EXPECTED_COLUMNS,
  ImportFieldKey,
  parseProductionDate,
  validateImportRows,
} from '../../utils/dataImport';
import { downloadExcelTemplate, exportRecordsToCsv, exportRecordsToExcel } from '../../utils/exports';
import { formatFullCurrency, formatNumber } from '../../utils/analytics';
import { ProductionRecord } from '../../types';

type SubTab = 'records' | 'import' | 'history';

export function DataManagementPage() {
  const {
    authorizedRecords,
    allCompanyRecords,
    activeCompany,
    imports,
    canUploadData,
    canDeleteData,
    canExportReports,
    importProductionRecords,
    saveProductionRecord,
    deleteProductionRecord,
    replaceDemoDataWithEmpty,
    loadSampleDataIntoCompany,
    showToast,
  } = useApp();

  const currency = activeCompany?.currency || 'USD';
  const [subTab, setSubTab] = useState<SubTab>('records');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 25;

  // Record edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<ProductionRecord | null>(null);
  const [formState, setFormState] = useState({
    orderId: '',
    product: '',
    category: '',
    plant: '',
    productionDate: '2025-01-15',
    quantityProduced: '500',
    defects: '10',
    downtimeHours: '2.5',
    productionCost: '22000',
    salesRevenue: '45000',
    efficiency: '86.5',
    supervisor: '',
  });

  // Import wizard state
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Array<Record<string, unknown>>>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [importing, setImporting] = useState(false);

  const filteredTable = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return authorizedRecords;
    return authorizedRecords.filter(
      (r) =>
        r.orderId.toLowerCase().includes(q) ||
        r.product.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.plant.toLowerCase().includes(q) ||
        r.supervisor.toLowerCase().includes(q) ||
        r.productionDate.includes(q)
    );
  }, [authorizedRecords, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredTable.length / pageSize));
  const pagedRows = filteredTable.slice(page * pageSize, (page + 1) * pageSize);

  const existingOrderIds = useMemo(
    () => new Set(allCompanyRecords.map((r) => r.orderId.trim().toLowerCase())),
    [allCompanyRecords]
  );

  const validatedPreview = useMemo(() => {
    if (rawRows.length === 0) return [];
    const activeIds = replaceExisting ? new Set<string>() : existingOrderIds;
    return validateImportRows(rawRows, mapping, activeIds, 'preview');
  }, [existingOrderIds, mapping, rawRows, replaceExisting]);

  const validCount = validatedPreview.filter((r) => r.status === 'valid').length;
  const dupCount = validatedPreview.filter((r) => r.status === 'duplicate').length;
  const invalidCount = validatedPreview.filter((r) => r.status === 'invalid').length;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array', cellDates: false });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) {
        showToast('error', 'No worksheet found inside uploaded file.');
        return;
      }
      const ws = wb.Sheets[sheetName];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
      if (json.length === 0) {
        showToast('error', 'The uploaded sheet contains no data rows.');
        return;
      }
      const cols = Object.keys(json[0]);
      setFileName(file.name);
      setHeaders(cols);
      setRawRows(json);
      setMapping(autoMapColumns(cols));
      showToast('info', `Loaded ${json.length} rows from ${file.name}. Review column mapping below.`);
    } catch {
      showToast('error', 'Could not read file. Upload a valid .xlsx or .csv file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    const toImport = validatedPreview
      .filter((r) => r.status === 'valid' && r.record)
      .map((r) => r.record!);
    if (toImport.length === 0) {
      showToast('error', 'There are no valid rows to import.');
      return;
    }
    setImporting(true);
    try {
      await importProductionRecords(toImport, {
        fileName,
        duplicatesSkipped: dupCount,
        invalidRows: invalidCount,
        replaceExisting,
      });
      setRawRows([]);
      setHeaders([]);
      setFileName('');
      setReplaceExisting(false);
      setSubTab('records');
    } finally {
      setImporting(false);
    }
  };

  const openAddRecord = () => {
    setEditing(null);
    setFormState({
      orderId: `ORD-2025-${Math.floor(5000 + Math.random() * 4999)}`,
      product: 'Widget A',
      category: 'Machinery',
      plant: 'Plant A',
      productionDate: '2025-05-12',
      quantityProduced: '550',
      defects: '11',
      downtimeHours: '2.1',
      productionCost: '24500',
      salesRevenue: '52000',
      efficiency: '86.4',
      supervisor: 'Kelsey Nguyen',
    });
    setEditOpen(true);
  };

  const openEditRecord = (r: ProductionRecord) => {
    setEditing(r);
    setFormState({
      orderId: r.orderId,
      product: r.product,
      category: r.category,
      plant: r.plant,
      productionDate: r.productionDate,
      quantityProduced: String(r.quantityProduced),
      defects: String(r.defects),
      downtimeHours: String(r.downtimeHours),
      productionCost: String(r.productionCost),
      salesRevenue: String(r.salesRevenue),
      efficiency: String(r.efficiency),
      supervisor: r.supervisor,
    });
    setEditOpen(true);
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDate = parseProductionDate(formState.productionDate);
    if (!parsedDate) {
      showToast('error', 'Enter a valid Production Date (YYYY-MM-DD).');
      return;
    }
    const qty = Number(formState.quantityProduced);
    const def = Number(formState.defects);
    const dt = Number(formState.downtimeHours);
    const cost = Number(formState.productionCost);
    const rev = Number(formState.salesRevenue);
    const eff = Number(formState.efficiency);
    if ([qty, def, dt, cost, rev, eff].some((n) => !Number.isFinite(n) || n < 0) || eff > 100) {
      showToast('error', 'Numeric values must be non-negative and Efficiency must be 0–100%.');
      return;
    }
    await saveProductionRecord(
      {
        orderId: formState.orderId.trim(),
        product: formState.product.trim(),
        category: formState.category.trim(),
        plant: formState.plant.trim(),
        productionDate: parsedDate.iso,
        month: parsedDate.month,
        year: parsedDate.year,
        quantityProduced: qty,
        defects: def,
        downtimeHours: dt,
        productionCost: cost,
        salesRevenue: rev,
        efficiency: eff,
        supervisor: formState.supervisor.trim(),
        isDemo: false,
      },
      editing?.id
    );
    setEditOpen(false);
  };

  return (
    <div className="bg-white border border-[#25b3e3] rounded-[4px] p-4 flex flex-col gap-3 min-h-[560px]">
      {/* Sample Data Banner */}
      {activeCompany?.usesDemoData && (
        <div className="bg-amber-50 border border-amber-300 rounded-md px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            <strong>Sample Data Active:</strong> This workspace currently contains demonstration 2024–2025 manufacturing records. Upload your own Excel/CSV file or clear sample data anytime.
          </span>
          {canDeleteData && (
            <button
              type="button"
              onClick={replaceDemoDataWithEmpty}
              className="px-2.5 py-1 rounded bg-white border border-amber-400 hover:bg-amber-100 text-amber-900 font-semibold cursor-pointer"
            >
              Clear Sample Data
            </button>
          )}
        </div>
      )}

      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1 p-1 bg-[#e5f3f9] rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('records')}
            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'records' ? 'bg-white text-[#045b82] shadow-sm' : 'text-slate-600'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Records ({authorizedRecords.length})
          </button>
          {canUploadData && (
            <button
              type="button"
              onClick={() => setSubTab('import')}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                subTab === 'import' ? 'bg-white text-[#045b82] shadow-sm' : 'text-slate-600'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Import Excel / CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'history' ? 'bg-white text-[#045b82] shadow-sm' : 'text-slate-600'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Import History ({imports.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadExcelTemplate}
            className="px-3 py-1.5 rounded border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Template (.xlsx)
          </button>
          {canExportReports && activeCompany && (
            <>
              <button
                type="button"
                onClick={() => exportRecordsToExcel(filteredTable, activeCompany.name)}
                className="px-3 py-1.5 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => exportRecordsToCsv(filteredTable, activeCompany.name)}
                className="px-3 py-1.5 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-[#045b82] inline-flex items-center gap-1.5 cursor-pointer"
              >
                Export CSV
              </button>
            </>
          )}
          {canUploadData && (
            <button
              type="button"
              onClick={openAddRecord}
              className="px-3 py-1.5 rounded bg-[#045b82] hover:bg-[#0678a3] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Record
            </button>
          )}
        </div>
      </div>

      {/* SubTab 1: Spreadsheet-style Data Table */}
      {subTab === 'records' && (
        <div className="flex flex-col flex-1 gap-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(0);
                }}
                placeholder="Search order ID, product, plant, supervisor..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
              />
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              Showing {filteredTable.length === 0 ? 0 : page * pageSize + 1}–
              {Math.min((page + 1) * pageSize, filteredTable.length)} of {filteredTable.length} records
            </div>
          </div>

          <div className="overflow-x-auto border border-orange-200 rounded flex-1">
            <table className="w-full text-[11px] border-collapse tabular-nums">
              <thead>
                <tr className="bg-[#c55a11] text-white">
                  <th className="px-1.5 py-2 text-left font-bold whitespace-nowrap">Order ID</th>
                  <th className="px-1.5 py-2 text-left font-bold whitespace-nowrap">Product</th>
                  <th className="px-1.5 py-2 text-left font-bold whitespace-nowrap">Category</th>
                  <th className="px-1.5 py-2 text-left font-bold whitespace-nowrap">Plant</th>
                  <th className="px-1.5 py-2 text-left font-bold whitespace-nowrap">Date</th>
                  <th className="px-1.5 py-2 text-right font-bold whitespace-nowrap">Quantity</th>
                  <th className="px-1.5 py-2 text-right font-bold whitespace-nowrap">Defects</th>
                  <th className="px-1.5 py-2 text-right font-bold whitespace-nowrap">Downtime</th>
                  <th className="px-1.5 py-2 text-right font-bold whitespace-nowrap">Cost</th>
                  <th className="px-1.5 py-2 text-right font-bold whitespace-nowrap">Revenue</th>
                  <th className="px-1.5 py-2 text-right font-bold whitespace-nowrap">Eff. (%)</th>
                  <th className="px-1.5 py-2 text-left font-bold whitespace-nowrap">Supervisor</th>
                  <th className="px-1.5 py-2 text-center font-bold whitespace-nowrap bg-[#377e22]">Month</th>
                  <th className="px-1.5 py-2 text-center font-bold whitespace-nowrap bg-[#377e22]">Year</th>
                  {(canUploadData || canDeleteData) && (
                    <th className="px-1.5 py-2 text-center font-bold whitespace-nowrap bg-[#045b82]">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((r, i) => (
                  <tr
                    key={r.id}
                    className={`${i % 2 === 0 ? 'bg-white' : 'bg-[#fdf2e9]'} border-b border-orange-100 hover:bg-sky-50`}
                  >
                    <td className="px-1.5 py-1.5 font-mono text-[10.5px] font-medium whitespace-nowrap">{r.orderId}</td>
                    <td className="px-1.5 py-1.5 whitespace-nowrap">{r.product}</td>
                    <td className="px-1.5 py-1.5 whitespace-nowrap">{r.category}</td>
                    <td className="px-1.5 py-1.5 whitespace-nowrap">{r.plant}</td>
                    <td className="px-1.5 py-1.5 whitespace-nowrap">{r.productionDate}</td>
                    <td className="px-1.5 py-1.5 text-right">{formatNumber(r.quantityProduced)}</td>
                    <td className="px-1.5 py-1.5 text-right">{formatNumber(r.defects)}</td>
                    <td className="px-1.5 py-1.5 text-right">{r.downtimeHours.toFixed(2)}</td>
                    <td className="px-1.5 py-1.5 text-right">{formatFullCurrency(r.productionCost, currency)}</td>
                    <td className="px-1.5 py-1.5 text-right font-semibold text-emerald-800">{formatFullCurrency(r.salesRevenue, currency)}</td>
                    <td className="px-1.5 py-1.5 text-right">{r.efficiency.toFixed(2)}</td>
                    <td className="px-1.5 py-1.5 whitespace-nowrap">{r.supervisor}</td>
                    <td className="px-1.5 py-1.5 text-center">{r.month}</td>
                    <td className="px-1.5 py-1.5 text-center">{r.year}</td>
                    {(canUploadData || canDeleteData) && (
                      <td className="px-1.5 py-1.5 text-center whitespace-nowrap">
                        {canUploadData && (
                          <button
                            type="button"
                            onClick={() => openEditRecord(r)}
                            aria-label={`Edit ${r.orderId}`}
                            className="p-1 text-slate-500 hover:text-[#045b82] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDeleteData && (
                          <button
                            type="button"
                            onClick={() => deleteProductionRecord(r.id)}
                            aria-label={`Delete ${r.orderId}`}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {pagedRows.length === 0 && (
                  <tr>
                    <td colSpan={15} className="text-center py-12 text-slate-400">
                      <div className="mb-3">No production records found.</div>
                      {canUploadData && (
                        <button
                          type="button"
                          onClick={loadSampleDataIntoCompany}
                          className="px-3 py-1.5 rounded bg-[#045b82] text-white text-xs font-semibold cursor-pointer"
                        >
                          Load Sample 2024–2025 Data
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 pt-1 text-xs">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <span className="tabular-nums text-slate-600">
                Page {page + 1} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* SubTab 2: Excel & CSV Import Wizard */}
      {subTab === 'import' && (
        <div className="space-y-4">
          <div className="border-2 border-dashed border-[#25b3e3] rounded-lg bg-[#f4fbfe] p-6 text-center">
            <Upload className="w-8 h-8 text-[#045b82] mx-auto mb-2" />
            <div className="text-sm font-bold text-[#0e2a3b] mb-1">
              Upload Excel (.xlsx, .xls) or CSV (.csv)
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Month and Year are derived automatically from Production Date. Duplicates are detected by Order ID.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-4 py-2 rounded bg-[#045b82] hover:bg-[#0678a3] text-white text-xs font-bold cursor-pointer"
              >
                Choose File
              </button>
              <button
                type="button"
                onClick={downloadExcelTemplate}
                className="px-4 py-2 rounded bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Download Excel Template
              </button>
            </div>
            {fileName && (
              <div className="mt-3 text-xs font-semibold text-[#045b82]">
                Loaded: {fileName} ({rawRows.length} rows)
              </div>
            )}
          </div>

          {headers.length > 0 && (
            <>
              <div>
                <h3 className="text-xs font-bold text-[#0e2a3b] mb-2">Column Mapping</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded border border-slate-200">
                  {EXPECTED_COLUMNS.map((col) => (
                    <div key={col.key}>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {col.label}
                      </label>
                      <select
                        value={mapping[col.key as ImportFieldKey] || ''}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [col.key]: e.target.value || undefined,
                          }))
                        }
                        className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
                      >
                        <option value="">-- Select column --</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f0f9fd] border border-sky-200 rounded p-3">
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
                  <span className="text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> {validCount} Valid
                  </span>
                  <span className="text-amber-700 inline-flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" /> {dupCount} Duplicates
                  </span>
                  <span className="text-rose-700 inline-flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" /> {invalidCount} Invalid
                  </span>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  {canDeleteData && (
                    <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={replaceExisting}
                        onChange={(e) => setReplaceExisting(e.target.checked)}
                      />
                      Replace existing company records
                    </label>
                  )}
                  <button
                    type="button"
                    disabled={importing || validCount === 0}
                    onClick={handleConfirmImport}
                    className="px-4 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {importing ? 'Importing...' : `Confirm Import (${validCount} rows)`}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded max-h-[260px] overflow-y-auto">
                <table className="w-full text-xs border-collapse tabular-nums">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="px-2 py-1.5 text-left">Row</th>
                      <th className="px-2 py-1.5 text-left">Status</th>
                      <th className="px-2 py-1.5 text-left">Order ID</th>
                      <th className="px-2 py-1.5 text-left">Details / Derived Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validatedPreview.slice(0, 100).map((row) => (
                      <tr key={row.rowNumber} className="border-t border-slate-100">
                        <td className="px-2 py-1 text-slate-500">#{row.rowNumber}</td>
                        <td className="px-2 py-1 font-semibold">
                          {row.status === 'valid' && <span className="text-emerald-700">Valid</span>}
                          {row.status === 'duplicate' && <span className="text-amber-700">Duplicate</span>}
                          {row.status === 'invalid' && <span className="text-rose-700">Invalid</span>}
                        </td>
                        <td className="px-2 py-1 font-mono text-[11px]">{row.rawOrderId}</td>
                        <td className="px-2 py-1 text-slate-600">
                          {row.status === 'valid' && row.record
                            ? `${row.record.plant} · ${row.record.product} · ${row.record.productionDate} (${row.record.month} ${row.record.year})`
                            : row.errors.join('; ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* SubTab 3: Import History */}
      {subTab === 'history' && (
        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-xs border-collapse tabular-nums">
            <thead className="bg-[#045b82] text-white">
              <tr>
                <th className="px-3 py-2 text-left">File Name</th>
                <th className="px-3 py-2 text-right">Imported Rows</th>
                <th className="px-3 py-2 text-right">Duplicates Skipped</th>
                <th className="px-3 py-2 text-right">Invalid Rows</th>
                <th className="px-3 py-2 text-left">Status</th>
                <th className="px-3 py-2 text-left">Imported By</th>
                <th className="px-3 py-2 text-left">Date</th>
              </tr>
            </thead>
            <tbody>
              {imports.map((b) => (
                <tr key={b.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium">{b.fileName}</td>
                  <td className="px-3 py-2 text-right font-bold text-emerald-700">{b.recordCount}</td>
                  <td className="px-3 py-2 text-right">{b.duplicatesSkipped}</td>
                  <td className="px-3 py-2 text-right">{b.invalidRows}</td>
                  <td className="px-3 py-2 font-semibold capitalize">{b.status}</td>
                  <td className="px-3 py-2 text-slate-600">{b.importedByEmail}</td>
                  <td className="px-3 py-2 text-slate-500">{new Date(b.createdAt).toLocaleString()}</td>
                </tr>
              ))}
              {imports.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-400">
                    No import history yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Record Modal */}
      {editOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-[#25b3e3] w-full max-w-2xl shadow-xl overflow-hidden">
            <div className="dashboard-header-gradient text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-bold">{editing ? 'Edit Production Record' : 'Add Production Record'}</h3>
              <button type="button" onClick={() => setEditOpen(false)} aria-label="Close modal" className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRecord} className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { key: 'orderId', label: 'Order ID', type: 'text' },
                { key: 'product', label: 'Product', type: 'text' },
                { key: 'category', label: 'Category', type: 'text' },
                { key: 'plant', label: 'Manufacturing Plant', type: 'text' },
                { key: 'productionDate', label: 'Production Date', type: 'date' },
                { key: 'supervisor', label: 'Supervisor', type: 'text' },
                { key: 'quantityProduced', label: 'Quantity Produced', type: 'number' },
                { key: 'defects', label: 'Defects', type: 'number' },
                { key: 'downtimeHours', label: 'Downtime (Hours)', type: 'number' },
                { key: 'productionCost', label: 'Production Cost', type: 'number' },
                { key: 'salesRevenue', label: 'Sales Revenue', type: 'number' },
                { key: 'efficiency', label: 'Efficiency (%)', type: 'number' },
              ].map((f) => (
                <div key={f.key}>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">{f.label}</label>
                  <input
                    required
                    type={f.type}
                    step={f.type === 'number' ? 'any' : undefined}
                    min={f.type === 'number' ? 0 : undefined}
                    max={f.key === 'efficiency' ? 100 : undefined}
                    value={formState[f.key as keyof typeof formState]}
                    onChange={(e) => setFormState((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
                  />
                </div>
              ))}
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2 pt-3 border-t border-slate-100 mt-1">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="px-4 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-[#045b82] hover:bg-[#0678a3] text-white text-xs font-semibold cursor-pointer"
                >
                  {editing ? 'Update Record' : 'Create Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
