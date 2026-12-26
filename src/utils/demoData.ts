import { Company, CompanyMember, ImportBatch, MonthName, MONTHS, PlantLocation, ProductionRecord, TeamInvite } from '../types';

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export const DEMO_COMPANY_ID = 'demo-precision-mfg';
export const DEMO_ALT_COMPANY_ID = 'demo-apex-robotics';

export const DEMO_PLANTS_BASE = [
  {
    id: 'plant-a',
    name: 'Plant A',
    code: 'PLT-A',
    address: '1420 Industrial Pkwy, Detroit, MI 48216',
    city: 'Detroit',
    country: 'USA',
    lat: 42.3314,
    lng: -83.0458,
    managerName: 'Kelsey Nguyen',
  },
  {
    id: 'plant-b',
    name: 'Plant B',
    code: 'PLT-B',
    address: '890 Harbor Blvd, Chicago, IL 60617',
    city: 'Chicago',
    country: 'USA',
    lat: 41.734,
    lng: -87.5523,
    managerName: 'Nicholas Clark',
  },
  {
    id: 'plant-c',
    name: 'Plant C',
    code: 'PLT-C',
    address: '305 Commerce Dr, Austin, TX 78744',
    city: 'Austin',
    country: 'USA',
    lat: 30.1945,
    lng: -97.7379,
    managerName: 'Richard Harris',
  },
  {
    id: 'plant-d',
    name: 'Plant D',
    code: 'PLT-D',
    address: '2150 Foundry Way, Charlotte, NC 28208',
    city: 'Charlotte',
    country: 'USA',
    lat: 35.2271,
    lng: -80.8431,
    managerName: 'Suzanne May PhD',
  },
];

export const DEMO_CATEGORIES = ['Automotive', 'Consumer Goods', 'Electronics', 'Machinery'];
export const DEMO_PRODUCTS = ['Component Z', 'Gadget X', 'Gadget Y', 'Widget A', 'Widget B'];
export const DEMO_SUPERVISORS = ['Kelsey Nguyen', 'Nicholas Clark', 'Richard Harris', 'Suzanne May PhD'];

// Reference-inspired monthly weights matching the attached screenshots
const MONTH_QTY_WEIGHTS = [1.2, 0.68, 0.94, 1.05, 0.96, 1.08, 0.91, 1.22, 0.97, 1.06, 0.94, 1.02];
const PLANT_WEIGHTS: Record<string, number> = {
  'Plant A': 0.246,
  'Plant B': 0.212,
  'Plant C': 0.28,
  'Plant D': 0.262,
};
const PRODUCT_WEIGHTS: Record<string, number> = {
  'Component Z': 0.185,
  'Gadget X': 0.201,
  'Gadget Y': 0.197,
  'Widget A': 0.214,
  'Widget B': 0.203,
};
const CATEGORY_DEFECT_WEIGHTS: Record<string, number> = {
  Automotive: 0.205,
  'Consumer Goods': 0.236,
  Electronics: 0.227,
  Machinery: 0.332,
};
const CATEGORY_EFF_BIAS: Record<string, number> = {
  Automotive: 0.5,
  'Consumer Goods': 1.2,
  Electronics: -0.4,
  Machinery: -0.95,
};
const CATEGORY_REV_WEIGHT: Record<string, number> = {
  Automotive: 0.235,
  'Consumer Goods': 0.235,
  Electronics: 0.223,
  Machinery: 0.307,
};
const MONTH_EFF_BIAS = [1.1, -2.7, -2.1, 0.5, 0.8, 0.0, 2.9, -0.1, -0.8, -0.7, 0.9, -0.9];

const TARGET_TOTAL_QTY = 288514;
const TARGET_TOTAL_DEFECTS = 12642;
const TARGET_TOTAL_COST = 13900000;
const TARGET_TOTAL_REVENUE = 27400000;
const TARGET_AVG_EFFICIENCY = 84.27;
const TARGET_TOTAL_DOWNTIME = 2421.39;

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function weightedPick(rng: () => number, entries: Array<[string, number]>): string {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * total;
  for (const [key, weight] of entries) {
    r -= weight;
    if (r <= 0) return key;
  }
  return entries[entries.length - 1][0];
}

export function generateDemoProductionRecords(
  companyId: string = DEMO_COMPANY_ID,
  createdBy: string = 'system-demo',
  seed: number = 20250101
): ProductionRecord[] {
  const rng = createRng(seed);
  const nowIso = '2025-12-15T10:00:00.000Z';
  const count = 500;

  const plantNames = DEMO_PLANTS_BASE.map((p) => p.name);
  const raw: Array<{
    orderId: string;
    product: string;
    category: string;
    plant: string;
    productionDate: string;
    month: MonthName;
    monthIdx: number;
    year: number;
    rawQty: number;
    rawDefects: number;
    rawDowntime: number;
    rawCost: number;
    rawRevenue: number;
    rawEff: number;
    supervisor: string;
  }> = [];

  // Build balanced buckets across 2024 & 2025 and all 12 months
  for (let i = 0; i < count; i++) {
    const year = i % 5 === 0 ? 2025 : 2024;
    const monthIdx = Math.floor((i * 12) / count) % 12;
    const month = MONTHS[monthIdx];
    const maxDay = monthIdx === 1 ? 28 : [3, 5, 8, 10].includes(monthIdx) ? 30 : 31;
    const day = 1 + Math.floor(rng() * maxDay);
    const productionDate = `${year}-${pad2(monthIdx + 1)}-${pad2(day)}`;

    const plant = weightedPick(rng, Object.entries(PLANT_WEIGHTS));
    const product = weightedPick(rng, Object.entries(PRODUCT_WEIGHTS));
    const category =
      i < 4
        ? DEMO_CATEGORIES[i]
        : weightedPick(rng, Object.entries(CATEGORY_REV_WEIGHT));
    const supervisor = DEMO_SUPERVISORS[Math.floor(rng() * DEMO_SUPERVISORS.length)];

    const monthFactor = MONTH_QTY_WEIGHTS[monthIdx];
    const rawQty = (320 + rng() * 520) * monthFactor * (0.85 + PLANT_WEIGHTS[plant] * 0.6);

    // Uniform-ish defect distribution across 0-49 matching reference histogram
    const defectBucket = Math.floor((i % 5) * 10 + rng() * 10);
    const rawDefects = Math.max(
      1,
      defectBucket * (0.65 + CATEGORY_DEFECT_WEIGHTS[category] * 1.45) * (0.85 + rng() * 0.3)
    );

    const catRevBoost = CATEGORY_REV_WEIGHT[category] / 0.25;
    const rawRevenue = rawQty * (75 + rng() * 38) * catRevBoost * (monthFactor * 0.4 + 0.6);
    const costRatio = 0.45 + rng() * 0.12 + (category === 'Electronics' ? 0.04 : 0);
    const rawCost = rawRevenue * costRatio;

    const effBase =
      TARGET_AVG_EFFICIENCY +
      (CATEGORY_EFF_BIAS[category] ?? 0) +
      MONTH_EFF_BIAS[monthIdx] +
      (rng() - 0.5) * 11;
    const rawEff = Math.max(70.2, Math.min(98.9, effBase));

    const plantDtBias = plant === 'Plant A' ? 1.12 : plant === 'Plant B' ? 0.96 : plant === 'Plant C' ? 0.9 : 1.01;
    const catDtBias = category === 'Machinery' ? 1.25 : category === 'Consumer Goods' ? 0.88 : 1.0;
    const rawDowntime = (0.4 + rng() * 8.4) * plantDtBias * catDtBias * (0.65 + monthFactor * 0.35);

    raw.push({
      orderId: `ORD-${year}-${String(1001 + i).padStart(4, '0')}`,
      product,
      category,
      plant: plantNames.includes(plant) ? plant : 'Plant A',
      productionDate,
      month,
      monthIdx,
      year,
      rawQty,
      rawDefects,
      rawDowntime,
      rawCost,
      rawRevenue,
      rawEff,
      supervisor,
    });
  }

  // Normalize totals so overview matches reference KPIs closely
  const sumQty = raw.reduce((s, r) => s + r.rawQty, 0);
  const sumDef = raw.reduce((s, r) => s + r.rawDefects, 0);
  const sumCost = raw.reduce((s, r) => s + r.rawCost, 0);
  const sumRev = raw.reduce((s, r) => s + r.rawRevenue, 0);
  const sumDt = raw.reduce((s, r) => s + r.rawDowntime, 0);
  const avgEff = raw.reduce((s, r) => s + r.rawEff, 0) / raw.length;

  const qtyScale = TARGET_TOTAL_QTY / sumQty;
  const defScale = TARGET_TOTAL_DEFECTS / sumDef;
  const costScale = TARGET_TOTAL_COST / sumCost;
  const revScale = TARGET_TOTAL_REVENUE / sumRev;
  const dtScale = TARGET_TOTAL_DOWNTIME / sumDt;
  const effShift = TARGET_AVG_EFFICIENCY - avgEff;

  const records: ProductionRecord[] = raw.map((r, idx) => ({
    id: `${companyId}-rec-${String(idx + 1).padStart(4, '0')}`,
    companyId,
    orderId: r.orderId,
    product: r.product,
    category: r.category,
    plant: r.plant,
    productionDate: r.productionDate,
    month: r.month,
    year: r.year,
    quantityProduced: Math.max(50, Math.round(r.rawQty * qtyScale)),
    defects: Math.max(0, Math.min(49, Math.round(r.rawDefects * defScale))),
    downtimeHours: Number(Math.max(0.08, r.rawDowntime * dtScale).toFixed(2)),
    productionCost: Number((r.rawCost * costScale).toFixed(2)),
    salesRevenue: Number((r.rawRevenue * revScale).toFixed(2)),
    efficiency: Number(Math.max(68, Math.min(99.5, r.rawEff + effShift)).toFixed(2)),
    supervisor: r.supervisor,
    isDemo: true,
    createdBy,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  // Exact integer delta adjustment on final record so sums hit reference totals cleanly
  const qtyDiff = TARGET_TOTAL_QTY - records.reduce((s, r) => s + r.quantityProduced, 0);
  records[records.length - 1].quantityProduced = Math.max(
    1,
    records[records.length - 1].quantityProduced + qtyDiff
  );
  const defDiff = TARGET_TOTAL_DEFECTS - records.reduce((s, r) => s + r.defects, 0);
  if (records[records.length - 1].defects + defDiff >= 0) {
    records[records.length - 1].defects += defDiff;
  }

  return records;
}

export function buildDemoCompanyBundle(): {
  companies: Company[];
  membersByCompany: Record<string, CompanyMember[]>;
  plantsByCompany: Record<string, PlantLocation[]>;
  recordsByCompany: Record<string, ProductionRecord[]>;
  importsByCompany: Record<string, ImportBatch[]>;
  invitesByCompany: Record<string, TeamInvite[]>;
} {
  const now = new Date().toISOString();

  const companies: Company[] = [
    {
      id: DEMO_COMPANY_ID,
      name: 'Precision Industrial Group',
      dashboardTitle: 'Manufacturing Factory Dashboard',
      address: '1420 Industrial Pkwy, Detroit, MI 48216',
      contactEmail: 'ops@precisionindustrial.example',
      contactPhone: '+1 (313) 555-0192',
      currency: 'USD',
      timeZone: 'America/Detroit',
      status: 'active',
      plan: 'enterprise',
      ownerId: 'demo-admin',
      usesDemoData: true,
      createdAt: '2024-01-05T08:00:00.000Z',
      updatedAt: now,
    },
    {
      id: DEMO_ALT_COMPANY_ID,
      name: 'Apex Robotics Manufacturing',
      dashboardTitle: 'Apex Robotics Factory Dashboard',
      address: '450 Automation Way, San Jose, CA 95134',
      contactEmail: 'admin@apexrobotics.example',
      contactPhone: '+1 (408) 555-0148',
      currency: 'USD',
      timeZone: 'America/Los_Angeles',
      status: 'active',
      plan: 'growth',
      ownerId: 'apex-owner',
      usesDemoData: true,
      createdAt: '2024-06-12T10:30:00.000Z',
      updatedAt: now,
    },
  ];

  const demoPlants: PlantLocation[] = DEMO_PLANTS_BASE.map((p) => ({
    ...p,
    companyId: DEMO_COMPANY_ID,
    createdAt: '2024-01-05T08:00:00.000Z',
    updatedAt: now,
  }));

  const altPlants: PlantLocation[] = [
    {
      id: 'apex-plant-1',
      companyId: DEMO_ALT_COMPANY_ID,
      name: 'Plant North',
      code: 'APX-N',
      address: '450 Automation Way, San Jose, CA 95134',
      city: 'San Jose',
      country: 'USA',
      lat: 37.4106,
      lng: -121.9597,
      managerName: 'Elena Vance',
      createdAt: '2024-06-12T10:30:00.000Z',
      updatedAt: now,
    },
    {
      id: 'apex-plant-2',
      companyId: DEMO_ALT_COMPANY_ID,
      name: 'Plant South',
      code: 'APX-S',
      address: '1220 Tech Ridge, Phoenix, AZ 85004',
      city: 'Phoenix',
      country: 'USA',
      lat: 33.4484,
      lng: -112.074,
      managerName: 'Marcus Sterling',
      createdAt: '2024-06-12T10:30:00.000Z',
      updatedAt: now,
    },
  ];

  const mainRecords = generateDemoProductionRecords(DEMO_COMPANY_ID, 'demo-admin', 20250101);
  const altRecords = generateDemoProductionRecords(DEMO_ALT_COMPANY_ID, 'apex-owner', 99887766)
    .slice(0, 120)
    .map((r, i) => ({
      ...r,
      id: `${DEMO_ALT_COMPANY_ID}-rec-${i + 1}`,
      orderId: `APX-${r.year}-${100 + i}`,
      plant: i % 2 === 0 ? 'Plant North' : 'Plant South',
      quantityProduced: Math.round(r.quantityProduced * 0.48),
      salesRevenue: Number((r.salesRevenue * 0.62).toFixed(2)),
      productionCost: Number((r.productionCost * 0.58).toFixed(2)),
      supervisor: i % 2 === 0 ? 'Elena Vance' : 'Marcus Sterling',
    }));

  return {
    companies,
    membersByCompany: {
      [DEMO_COMPANY_ID]: [
        {
          uid: 'demo-admin',
          email: 'admin@precisionindustrial.example',
          displayName: 'Sarah Jenkins (Demo Admin)',
          role: 'company_admin',
          authorizedPlantIds: [],
          canUploadData: true,
          canExportReports: true,
          status: 'active',
          joinedAt: '2024-01-05T08:00:00.000Z',
          updatedAt: now,
        },
        {
          uid: 'demo-manager',
          email: 'manager@precisionindustrial.example',
          displayName: 'David Park',
          role: 'manager',
          authorizedPlantIds: ['plant-a', 'plant-b'],
          canUploadData: true,
          canExportReports: true,
          status: 'active',
          joinedAt: '2024-02-14T09:00:00.000Z',
          updatedAt: now,
        },
        {
          uid: 'demo-viewer',
          email: 'viewer@precisionindustrial.example',
          displayName: 'Priya Sharma',
          role: 'viewer',
          authorizedPlantIds: [],
          canUploadData: false,
          canExportReports: true,
          status: 'active',
          joinedAt: '2024-04-02T11:15:00.000Z',
          updatedAt: now,
        },
      ],
      [DEMO_ALT_COMPANY_ID]: [
        {
          uid: 'apex-owner',
          email: 'admin@apexrobotics.example',
          displayName: 'Jordan Lee',
          role: 'company_admin',
          authorizedPlantIds: [],
          canUploadData: true,
          canExportReports: true,
          status: 'active',
          joinedAt: '2024-06-12T10:30:00.000Z',
          updatedAt: now,
        },
      ],
    },
    plantsByCompany: {
      [DEMO_COMPANY_ID]: demoPlants,
      [DEMO_ALT_COMPANY_ID]: altPlants,
    },
    recordsByCompany: {
      [DEMO_COMPANY_ID]: mainRecords,
      [DEMO_ALT_COMPANY_ID]: altRecords,
    },
    importsByCompany: {
      [DEMO_COMPANY_ID]: [
        {
          id: 'demo-batch-1',
          companyId: DEMO_COMPANY_ID,
          fileName: 'Sample_Manufacturing_Data_2024_2025.xlsx',
          recordCount: mainRecords.length,
          duplicatesSkipped: 0,
          invalidRows: 0,
          status: 'completed',
          importedBy: 'demo-admin',
          importedByEmail: 'admin@precisionindustrial.example',
          createdAt: '2025-12-15T10:00:00.000Z',
        },
      ],
      [DEMO_ALT_COMPANY_ID]: [],
    },
    invitesByCompany: {
      [DEMO_COMPANY_ID]: [
        {
          id: 'demo-invite-1',
          companyId: DEMO_COMPANY_ID,
          email: 'kelsey.nguyen@precisionindustrial.example',
          role: 'manager',
          authorizedPlantIds: ['plant-a'],
          canUploadData: false,
          canExportReports: true,
          invitedBy: 'demo-admin',
          status: 'pending',
          createdAt: '2025-12-01T14:20:00.000Z',
        },
      ],
      [DEMO_ALT_COMPANY_ID]: [],
    },
  };
}
