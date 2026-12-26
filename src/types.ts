export type UserRole = 'super_admin' | 'company_admin' | 'manager' | 'viewer';

export type CompanyRole = 'company_admin' | 'manager' | 'viewer';

export type MonthName =
  | 'Jan'
  | 'Feb'
  | 'Mar'
  | 'Apr'
  | 'May'
  | 'Jun'
  | 'Jul'
  | 'Aug'
  | 'Sep'
  | 'Oct'
  | 'Nov'
  | 'Dec';

export const MONTHS: MonthName[] = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY' | 'CAD' | 'AUD';

export type AppPage =
  | 'overview'
  | 'production'
  | 'quality'
  | 'cost_revenue'
  | 'efficiency'
  | 'map'
  | 'data'
  | 'team'
  | 'settings'
  | 'super_admin';

export interface Company {
  id: string;
  name: string;
  dashboardTitle?: string;
  logoUrl?: string;
  address?: string;
  contactEmail?: string;
  contactPhone?: string;
  currency: CurrencyCode;
  timeZone: string;
  status: 'active' | 'suspended';
  plan: 'starter' | 'growth' | 'enterprise';
  ownerId: string;
  usesDemoData?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyMember {
  uid: string;
  email: string;
  displayName: string;
  role: CompanyRole;
  authorizedPlantIds: string[]; // empty = all plants
  canUploadData: boolean;
  canExportReports: boolean;
  status: 'active' | 'suspended';
  joinedAt: string;
  updatedAt: string;
}

export interface PlantLocation {
  id: string;
  companyId: string;
  name: string;
  code?: string;
  address?: string;
  city?: string;
  country?: string;
  lat: number;
  lng: number;
  managerName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductionRecord {
  id: string;
  companyId: string;
  orderId: string;
  product: string;
  category: string;
  plant: string;
  productionDate: string; // YYYY-MM-DD
  month: MonthName;
  year: number;
  quantityProduced: number;
  defects: number;
  downtimeHours: number;
  productionCost: number;
  salesRevenue: number;
  efficiency: number; // 0..100
  supervisor: string;
  isDemo: boolean;
  importBatchId?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ImportBatch {
  id: string;
  companyId: string;
  fileName: string;
  recordCount: number;
  duplicatesSkipped: number;
  invalidRows: number;
  status: 'completed' | 'partial';
  importedBy: string;
  importedByEmail: string;
  createdAt: string;
}

export interface TeamInvite {
  id: string;
  companyId: string;
  email: string;
  role: CompanyRole;
  authorizedPlantIds: string[];
  canUploadData: boolean;
  canExportReports: boolean;
  invitedBy: string;
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  defaultCompanyId?: string;
  companyIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSettings {
  allowNewRegistrations: boolean;
  defaultPlan: 'starter' | 'growth' | 'enterprise';
  supportEmail: string;
  maintenanceNotice?: string;
  updatedAt: string;
}

export interface DashboardFilters {
  plants: string[];
  years: number[];
  months: MonthName[];
  categories: string[];
  products: string[];
  supervisors: string[];
}

export const EMPTY_FILTERS: DashboardFilters = {
  plants: [],
  years: [],
  months: [],
  categories: [],
  products: [],
  supervisors: [],
};

export interface DashboardKpis {
  quantityProduced: number;
  defects: number;
  productionCost: number;
  salesRevenue: number;
  efficiency: number;
  downtimeHours: number;
  recordCount: number;
  defectRatePct: number;
  grossMargin: number;
}
