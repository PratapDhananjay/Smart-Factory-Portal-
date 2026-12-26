import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AppPage,
  Company,
  CompanyMember,
  CompanyRole,
  DashboardFilters,
  EMPTY_FILTERS,
  ImportBatch,
  MONTHS,
  PlantLocation,
  PlatformSettings,
  ProductionRecord,
  TeamInvite,
  UserRole,
} from '../types';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  SUPER_ADMIN_EMAIL,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  buildDemoCompanyBundle,
  DEMO_COMPANY_ID,
  DEMO_PLANTS_BASE,
  generateDemoProductionRecords,
} from '../utils/demoData';
import { extractFilterOptions, filterRecords, computeKpis } from '../utils/analytics';

const DEMO_STORAGE_KEY = 'factorypulse_demo_workspace_v1';

interface DemoStore {
  companies: Company[];
  membersByCompany: Record<string, CompanyMember[]>;
  plantsByCompany: Record<string, PlantLocation[]>;
  recordsByCompany: Record<string, ProductionRecord[]>;
  importsByCompany: Record<string, ImportBatch[]>;
  invitesByCompany: Record<string, TeamInvite[]>;
  platformSettings: PlatformSettings;
}

function loadDemoStore(): DemoStore {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStore;
      if (parsed?.companies?.length > 0 && parsed.recordsByCompany) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt localStorage
  }
  const bundle = buildDemoCompanyBundle();
  return {
    ...bundle,
    platformSettings: {
      allowNewRegistrations: true,
      defaultPlan: 'starter',
      supportEmail: 'support@factorypulse.example',
      maintenanceNotice: '',
      updatedAt: new Date().toISOString(),
    },
  };
}

function saveDemoStore(store: DemoStore) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota
  }
}

function makeSlugId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface SessionUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  isDemoMode: boolean;
  isSuperAdmin: boolean;
}

interface RegisterCompanyPayload {
  companyName: string;
  fullName: string;
  email: string;
  password: string;
  includeSampleData: boolean;
}

interface AppContextValue {
  authReady: boolean;
  loadingData: boolean;
  sessionUser: SessionUser | null;
  activeCompany: Company | null;
  companies: Company[];
  currentMember: CompanyMember | null;
  effectiveRole: UserRole;
  plants: PlantLocation[];
  allCompanyRecords: ProductionRecord[];
  authorizedRecords: ProductionRecord[];
  filteredRecords: ProductionRecord[];
  filterOptions: ReturnType<typeof extractFilterOptions>;
  filters: DashboardFilters;
  kpis: ReturnType<typeof computeKpis>;
  members: CompanyMember[];
  invites: TeamInvite[];
  imports: ImportBatch[];
  platformSettings: PlatformSettings;
  activePage: AppPage;
  setActivePage: (page: AppPage) => void;
  setFilters: React.Dispatch<React.SetStateAction<DashboardFilters>>;
  toggleFilterValue: <K extends keyof DashboardFilters>(
    key: K,
    value: DashboardFilters[K][number]
  ) => void;
  clearFilterKey: (key: keyof DashboardFilters) => void;
  resetAllFilters: () => void;
  jumpToPlantDashboard: (plantName: string) => void;
  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
  clearToast: () => void;
  // Auth actions
  enterDemoMode: (role?: UserRole) => void;
  switchDemoRole: (role: UserRole) => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerCompanyWithEmail: (payload: RegisterCompanyPayload) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
  // Multi-tenant & company actions
  switchCompany: (companyId: string) => Promise<void>;
  createCompanyForCurrentUser: (name: string, includeSampleData: boolean) => Promise<void>;
  updateCompanyProfile: (patch: Partial<Company>) => Promise<void>;
  updateCompanyStatus: (companyId: string, status: 'active' | 'suspended', plan?: Company['plan']) => Promise<void>;
  updatePlatformSettings: (patch: Partial<PlatformSettings>) => Promise<void>;
  // Plants
  upsertPlant: (plant: Omit<PlantLocation, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deletePlant: (plantId: string) => Promise<void>;
  // Production data
  importProductionRecords: (
    records: Array<Omit<ProductionRecord, 'id' | 'companyId' | 'createdBy' | 'createdAt' | 'updatedAt'>>,
    meta: { fileName: string; duplicatesSkipped: number; invalidRows: number; replaceExisting?: boolean }
  ) => Promise<void>;
  saveProductionRecord: (
    record: Omit<ProductionRecord, 'id' | 'companyId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  deleteProductionRecord: (recordId: string) => Promise<void>;
  replaceDemoDataWithEmpty: () => Promise<void>;
  loadSampleDataIntoCompany: () => Promise<void>;
  // Team & roles
  inviteTeamMember: (payload: {
    email: string;
    role: CompanyRole;
    authorizedPlantIds: string[];
    canUploadData: boolean;
    canExportReports: boolean;
  }) => Promise<void>;
  updateMember: (uid: string, patch: Partial<CompanyMember>) => Promise<void>;
  removeMember: (uid: string) => Promise<void>;
  revokeInvite: (inviteId: string) => Promise<void>;
  // Permissions helpers
  canEditCompany: boolean;
  canManageTeam: boolean;
  canUploadData: boolean;
  canDeleteData: boolean;
  canExportReports: boolean;
  needsCompanySetup: boolean;
  mapsQuotaExceeded: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [activePage, setActivePage] = useState<AppPage>('overview');
  const [filters, setFilters] = useState<DashboardFilters>(EMPTY_FILTERS);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [demoStore, setDemoStore] = useState<DemoStore>(() => loadDemoStore());
  const [demoRole, setDemoRole] = useState<UserRole>('company_admin');
  const [activeCompanyId, setActiveCompanyId] = useState<string>('');

  // Live Firestore state (when not in demo mode)
  const [liveCompanies, setLiveCompanies] = useState<Company[]>([]);
  const [liveMembers, setLiveMembers] = useState<CompanyMember[]>([]);
  const [liveInvites, setLiveInvites] = useState<TeamInvite[]>([]);
  const [livePlants, setLivePlants] = useState<PlantLocation[]>([]);
  const [liveRecords, setLiveRecords] = useState<ProductionRecord[]>([]);
  const [liveImports, setLiveImports] = useState<ImportBatch[]>([]);
  const [livePlatformSettings, setLivePlatformSettings] = useState<PlatformSettings>({
    allowNewRegistrations: true,
    defaultPlan: 'starter',
    supportEmail: 'support@factorypulse.example',
    updatedAt: new Date().toISOString(),
  });

  const showToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Listen for Google Maps demo key quota events
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Persist demo store
  useEffect(() => {
    saveDemoStore(demoStore);
  }, [demoStore]);

  // Test Firestore connectivity once on boot
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
  }, []);

  const enterDemoMode = useCallback((role: UserRole = 'company_admin') => {
    setDemoRole(role);
    const store = loadDemoStore();
    setDemoStore(store);
    setActiveCompanyId(store.companies[0]?.id || DEMO_COMPANY_ID);
    setFilters(EMPTY_FILTERS);
    setActivePage('overview');
    setSessionUser({
      uid: 'demo-admin',
      email: 'admin@precisionindustrial.example',
      displayName:
        role === 'super_admin'
          ? 'Platform Admin (Demo)'
          : role === 'manager'
            ? 'David Park (Manager)'
            : role === 'viewer'
              ? 'Priya Sharma (Viewer)'
              : 'Sarah Jenkins (Demo Admin)',
      emailVerified: true,
      isDemoMode: true,
      isSuperAdmin: role === 'super_admin',
    });
  }, []);

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      if (!sessionUser?.isDemoMode) return;
      setDemoRole(role);
      setSessionUser((prev) =>
        prev
          ? {
              ...prev,
              isSuperAdmin: role === 'super_admin',
              displayName:
                role === 'super_admin'
                  ? 'Platform Admin (Demo)'
                  : role === 'manager'
                    ? 'David Park (Manager)'
                    : role === 'viewer'
                      ? 'Priya Sharma (Viewer)'
                      : 'Sarah Jenkins (Demo Admin)',
            }
          : null
      );
      if (role !== 'super_admin' && activePage === 'super_admin') {
        setActivePage('overview');
      }
      setFilters(EMPTY_FILTERS);
      showToast('info', `Switched preview role to ${role.replace('_', ' ')}.`);
    },
    [activePage, sessionUser?.isDemoMode, showToast]
  );

  // Load a live company's data from Firestore
  const loadCompanyBundleFromFirestore = useCallback(async (companyId: string) => {
    setLoadingData(true);
    try {
      const [plantsSnap, recordsSnap, membersSnap, invitesSnap, importsSnap] = await Promise.all([
        getDocs(query(collection(db, 'companies', companyId, 'plants'), where('companyId', '==', companyId), limit(100))),
        getDocs(query(collection(db, 'companies', companyId, 'productionRecords'), where('companyId', '==', companyId), limit(1000))),
        getDocs(query(collection(db, 'companies', companyId, 'members'), limit(100))),
        getDocs(query(collection(db, 'companies', companyId, 'invites'), where('companyId', '==', companyId), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'companies', companyId, 'imports'), where('companyId', '==', companyId), limit(50))),
      ]);

      setLivePlants(plantsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlantLocation, 'id'>) })));
      setLiveRecords(recordsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductionRecord, 'id'>) })));
      setLiveMembers(membersSnap.docs.map((d) => d.data() as CompanyMember));
      setLiveInvites(
        invitesSnap
          ? invitesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamInvite, 'id'>) }))
          : []
      );
      setLiveImports(
        importsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ImportBatch, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `companies/${companyId}`);
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Load authenticated user's profile and companies
  const hydrateAuthenticatedUser = useCallback(
    async (user: User) => {
      setLoadingData(true);
      try {
        const isSuper = Boolean(
          user.emailVerified && user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
        );
        const userRef = doc(db, 'users', user.uid);
        let userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          const now = new Date().toISOString();
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email || 'user@example.com',
            displayName: user.displayName || user.email?.split('@')[0] || 'User',
            companyIds: [],
            createdAt: now,
            updatedAt: now,
          });
          userSnap = await getDoc(userRef);
        }

        const profile = userSnap.data() as {
          companyIds?: string[];
          defaultCompanyId?: string;
          displayName?: string;
        };

        let fetchedCompanies: Company[] = [];
        if (isSuper) {
          const allSnap = await getDocs(query(collection(db, 'companies'), limit(100)));
          fetchedCompanies = allSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Company, 'id'>) }));
        } else {
          const ids = Array.isArray(profile?.companyIds) ? profile.companyIds.slice(0, 20) : [];
          if (ids.length > 0) {
            const companyDocs = await Promise.all(ids.map((id) => getDoc(doc(db, 'companies', id)).catch(() => null)));
            fetchedCompanies = companyDocs
              .filter((s): s is NonNullable<typeof s> => Boolean(s && s.exists()))
              .map((s) => ({ id: s.id, ...(s.data() as Omit<Company, 'id'>) }));
          }
          // Also check owned companies in case profile pointer was out of sync
          if (fetchedCompanies.length === 0) {
            const ownedSnap = await getDocs(
              query(collection(db, 'companies'), where('ownerId', '==', user.uid), limit(20))
            );
            fetchedCompanies = ownedSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Company, 'id'>) }));
          }
        }

        setLiveCompanies(fetchedCompanies);
        setSessionUser({
          uid: user.uid,
          email: user.email || '',
          displayName: profile?.displayName || user.displayName || user.email?.split('@')[0] || 'User',
          emailVerified: user.emailVerified,
          isDemoMode: false,
          isSuperAdmin: isSuper,
        });

        try {
          const settingsSnap = await getDoc(doc(db, 'platform', 'settings'));
          if (settingsSnap.exists()) {
            setLivePlatformSettings(settingsSnap.data() as PlatformSettings);
          }
        } catch {
          // ignore if not seeded
        }

        const chosenCompanyId =
          fetchedCompanies.find((c) => c.id === profile?.defaultCompanyId)?.id ||
          fetchedCompanies[0]?.id ||
          '';
        setActiveCompanyId(chosenCompanyId);

        if (chosenCompanyId) {
          await loadCompanyBundleFromFirestore(chosenCompanyId);
        } else {
          setLivePlants([]);
          setLiveRecords([]);
          setLiveMembers([]);
          setLiveInvites([]);
          setLiveImports([]);
        }
      } catch (err) {
        console.error('Failed to hydrate user:', err);
        showToast('error', 'Unable to load your workspace data. Please check your connection.');
      } finally {
        setLoadingData(false);
      }
    },
    [loadCompanyBundleFromFirestore, showToast]
  );

  // Firebase auth observer & ?autostart=1 check
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shouldAutostart = params.get('autostart') === '1';

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await hydrateAuthenticatedUser(user);
      } else if (shouldAutostart) {
        enterDemoMode('company_admin');
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, [enterDemoMode, hydrateAuthenticatedUser]);

  const seedCompanyInFirestore = useCallback(
    async (companyId: string, ownerUid: string, ownerEmail: string, includeSampleData: boolean) => {
      const now = new Date().toISOString();

      // Seed plants
      const plantBatch = writeBatch(db);
      for (const p of DEMO_PLANTS_BASE) {
        plantBatch.set(doc(db, 'companies', companyId, 'plants', p.id), {
          companyId,
          name: p.name,
          code: p.code,
          address: p.address,
          city: p.city,
          country: p.country,
          lat: p.lat,
          lng: p.lng,
          managerName: p.managerName,
          createdAt: now,
          updatedAt: now,
        });
      }
      await plantBatch.commit();

      if (includeSampleData) {
        const records = generateDemoProductionRecords(companyId, ownerUid, 20250101);
        const batchId = makeSlugId('seed');
        // Commit in chunks of 250 (Firestore limit is 500 ops/batch)
        for (let i = 0; i < records.length; i += 250) {
          const chunk = records.slice(i, i + 250);
          const wb = writeBatch(db);
          for (const rec of chunk) {
            wb.set(doc(db, 'companies', companyId, 'productionRecords', rec.id), {
              companyId,
              orderId: rec.orderId,
              product: rec.product,
              category: rec.category,
              plant: rec.plant,
              productionDate: rec.productionDate,
              month: rec.month,
              year: rec.year,
              quantityProduced: rec.quantityProduced,
              defects: rec.defects,
              downtimeHours: rec.downtimeHours,
              productionCost: rec.productionCost,
              salesRevenue: rec.salesRevenue,
              efficiency: rec.efficiency,
              supervisor: rec.supervisor,
              isDemo: true,
              importBatchId: batchId,
              createdBy: ownerUid,
              createdAt: now,
              updatedAt: now,
            });
          }
          await wb.commit();
        }
        await setDoc(doc(db, 'companies', companyId, 'imports', batchId), {
          companyId,
          fileName: 'Sample_Manufacturing_Data_2024_2025.xlsx',
          recordCount: records.length,
          duplicatesSkipped: 0,
          invalidRows: 0,
          status: 'completed',
          importedBy: ownerUid,
          importedByEmail: ownerEmail,
          createdAt: now,
        });
      }
    },
    []
  );

  const createCompanyForCurrentUser = useCallback(
    async (name: string, includeSampleData: boolean) => {
      if (!sessionUser || sessionUser.isDemoMode) {
        showToast('error', 'Switch to a signed-in account to register a new live organization.');
        return;
      }
      const trimmed = name.trim();
      if (!trimmed) {
        showToast('error', 'Company name is required.');
        return;
      }

      const companyId = makeSlugId('co');
      const now = new Date().toISOString();

      try {
        setLoadingData(true);
        // Atomic batch creates company + owner membership together (satisfies getAfter() rule!)
        const batch = writeBatch(db);
        batch.set(doc(db, 'companies', companyId), {
          name: trimmed,
          dashboardTitle: 'Manufacturing Factory Dashboard',
          currency: 'USD',
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          status: 'active',
          plan: 'starter',
          ownerId: sessionUser.uid,
          usesDemoData: includeSampleData,
          createdAt: now,
          updatedAt: now,
        });
        batch.set(doc(db, 'companies', companyId, 'members', sessionUser.uid), {
          uid: sessionUser.uid,
          email: sessionUser.email,
          displayName: sessionUser.displayName,
          role: 'company_admin',
          authorizedPlantIds: [],
          canUploadData: true,
          canExportReports: true,
          status: 'active',
          joinedAt: now,
          updatedAt: now,
        });
        await batch.commit();

        // Update user profile company pointer
        const userRef = doc(db, 'users', sessionUser.uid);
        const userSnap = await getDoc(userRef);
        const existingIds = (userSnap.data()?.companyIds as string[] | undefined) ?? [];
        const nextIds = Array.from(new Set([...existingIds, companyId])).slice(0, 20);
        await updateDoc(userRef, {
          defaultCompanyId: companyId,
          companyIds: nextIds,
          updatedAt: now,
        });

        await seedCompanyInFirestore(companyId, sessionUser.uid, sessionUser.email, includeSampleData);
        if (firebaseUser) {
          await hydrateAuthenticatedUser(firebaseUser);
        }
        setActivePage('overview');
        showToast('success', `${trimmed} created successfully.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}`);
      } finally {
        setLoadingData(false);
      }
    },
    [firebaseUser, hydrateAuthenticatedUser, seedCompanyInFirestore, sessionUser, showToast]
  );

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerCompanyWithEmail = useCallback(
    async ({ companyName, fullName, email, password, includeSampleData }: RegisterCompanyPayload) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // non-fatal if rate-limited
      }
      const now = new Date().toISOString();
      const companyId = makeSlugId('co');
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        email: cred.user.email || email.trim(),
        displayName: fullName.trim(),
        defaultCompanyId: companyId,
        companyIds: [companyId],
        createdAt: now,
        updatedAt: now,
      });

      const batch = writeBatch(db);
      batch.set(doc(db, 'companies', companyId), {
        name: companyName.trim(),
        dashboardTitle: 'Manufacturing Factory Dashboard',
        currency: 'USD',
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        status: 'active',
        plan: 'starter',
        ownerId: cred.user.uid,
        usesDemoData: includeSampleData,
        createdAt: now,
        updatedAt: now,
      });
      batch.set(doc(db, 'companies', companyId, 'members', cred.user.uid), {
        uid: cred.user.uid,
        email: cred.user.email || email.trim(),
        displayName: fullName.trim(),
        role: 'company_admin',
        authorizedPlantIds: [],
        canUploadData: true,
        canExportReports: true,
        status: 'active',
        joinedAt: now,
        updatedAt: now,
      });
      await batch.commit();

      await seedCompanyInFirestore(
        companyId,
        cred.user.uid,
        cred.user.email || email.trim(),
        includeSampleData
      );
      await hydrateAuthenticatedUser(cred.user);
      showToast('success', 'Account created! Please check your email to verify your address.');
    },
    [hydrateAuthenticatedUser, seedCompanyInFirestore, showToast]
  );

  const loginWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    showToast('success', 'Verification email sent. Check your inbox.');
  }, [showToast]);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const verified = auth.currentUser.emailVerified;
    setSessionUser((prev) => (prev ? { ...prev, emailVerified: verified } : null));
    if (verified) {
      await hydrateAuthenticatedUser(auth.currentUser);
      showToast('success', 'Email verified successfully.');
    }
    return verified;
  }, [hydrateAuthenticatedUser, showToast]);

  const logout = useCallback(async () => {
    if (sessionUser?.isDemoMode) {
      setSessionUser(null);
      setActiveCompanyId('');
      setFilters(EMPTY_FILTERS);
      setActivePage('overview');
      return;
    }
    await signOut(auth);
    setSessionUser(null);
    setLiveCompanies([]);
    setLiveRecords([]);
    setLivePlants([]);
    setLiveMembers([]);
    setLiveInvites([]);
    setLiveImports([]);
    setActiveCompanyId('');
    setFilters(EMPTY_FILTERS);
    setActivePage('overview');
  }, [sessionUser?.isDemoMode]);

  const companies = sessionUser?.isDemoMode ? demoStore.companies : liveCompanies;
  const activeCompany = useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? companies[0] ?? null,
    [activeCompanyId, companies]
  );

  const plants = useMemo(
    () =>
      !activeCompany
        ? []
        : sessionUser?.isDemoMode
          ? demoStore.plantsByCompany[activeCompany.id] ?? []
          : livePlants,
    [activeCompany, demoStore.plantsByCompany, livePlants, sessionUser?.isDemoMode]
  );

  const allCompanyRecords = useMemo(
    () =>
      !activeCompany
        ? []
        : sessionUser?.isDemoMode
          ? demoStore.recordsByCompany[activeCompany.id] ?? []
          : liveRecords,
    [activeCompany, demoStore.recordsByCompany, liveRecords, sessionUser?.isDemoMode]
  );

  const members = useMemo(
    () =>
      !activeCompany
        ? []
        : sessionUser?.isDemoMode
          ? demoStore.membersByCompany[activeCompany.id] ?? []
          : liveMembers,
    [activeCompany, demoStore.membersByCompany, liveMembers, sessionUser?.isDemoMode]
  );

  const invites = useMemo(
    () =>
      !activeCompany
        ? []
        : sessionUser?.isDemoMode
          ? demoStore.invitesByCompany[activeCompany.id] ?? []
          : liveInvites,
    [activeCompany, demoStore.invitesByCompany, liveInvites, sessionUser?.isDemoMode]
  );

  const imports = useMemo(
    () =>
      !activeCompany
        ? []
        : sessionUser?.isDemoMode
          ? demoStore.importsByCompany[activeCompany.id] ?? []
          : liveImports,
    [activeCompany, demoStore.importsByCompany, liveImports, sessionUser?.isDemoMode]
  );

  const platformSettings = sessionUser?.isDemoMode ? demoStore.platformSettings : livePlatformSettings;

  const currentMember = useMemo(() => {
    if (!sessionUser) return null;
    if (sessionUser.isDemoMode) {
      if (demoRole === 'manager') return members.find((m) => m.role === 'manager') ?? members[0] ?? null;
      if (demoRole === 'viewer') return members.find((m) => m.role === 'viewer') ?? members[0] ?? null;
      return members.find((m) => m.role === 'company_admin') ?? members[0] ?? null;
    }
    return members.find((m) => m.uid === sessionUser.uid) ?? null;
  }, [demoRole, members, sessionUser]);

  const effectiveRole: UserRole = useMemo(() => {
    if (!sessionUser) return 'viewer';
    if (sessionUser.isDemoMode) return demoRole;
    if (sessionUser.isSuperAdmin) return 'super_admin';
    return currentMember?.role ?? 'viewer';
  }, [currentMember?.role, demoRole, sessionUser]);

  // Enforce manager authorized plant scoping inside dashboard queries
  const authorizedRecords = useMemo(() => {
    if (
      effectiveRole === 'manager' &&
      currentMember &&
      currentMember.authorizedPlantIds.length > 0
    ) {
      const allowedNames = new Set(
        plants
          .filter((p) => currentMember.authorizedPlantIds.includes(p.id) || currentMember.authorizedPlantIds.includes(p.name))
          .map((p) => p.name)
      );
      if (allowedNames.size > 0) {
        return allCompanyRecords.filter((r) => allowedNames.has(r.plant));
      }
    }
    return allCompanyRecords;
  }, [allCompanyRecords, currentMember, effectiveRole, plants]);

  const filterOptions = useMemo(() => extractFilterOptions(authorizedRecords), [authorizedRecords]);
  const filteredRecords = useMemo(() => filterRecords(authorizedRecords, filters), [authorizedRecords, filters]);
  const kpis = useMemo(() => computeKpis(filteredRecords), [filteredRecords]);

  const canEditCompany = effectiveRole === 'super_admin' || effectiveRole === 'company_admin';
  const canManageTeam = effectiveRole === 'super_admin' || effectiveRole === 'company_admin';
  const canUploadData =
    effectiveRole === 'super_admin' ||
    effectiveRole === 'company_admin' ||
    (effectiveRole === 'manager' && Boolean(currentMember?.canUploadData));
  const canDeleteData = effectiveRole === 'super_admin' || effectiveRole === 'company_admin';
  const canExportReports =
    effectiveRole === 'super_admin' ||
    effectiveRole === 'company_admin' ||
    (currentMember ? currentMember.canExportReports : true);
  const needsCompanySetup = Boolean(sessionUser && !sessionUser.isDemoMode && companies.length === 0 && !loadingData);

  const toggleFilterValue = useCallback(
    <K extends keyof DashboardFilters>(key: K, value: DashboardFilters[K][number]) => {
      setFilters((prev) => {
        const list = prev[key] as Array<DashboardFilters[K][number]>;
        const exists = list.includes(value);
        const next = exists ? list.filter((v) => v !== value) : [...list, value];
        return { ...prev, [key]: next };
      });
    },
    []
  );

  const clearFilterKey = useCallback((key: keyof DashboardFilters) => {
    setFilters((prev) => ({ ...prev, [key]: [] }));
  }, []);

  const resetAllFilters = useCallback(() => {
    setFilters(EMPTY_FILTERS);
  }, []);

  const jumpToPlantDashboard = useCallback((plantName: string) => {
    setFilters({ ...EMPTY_FILTERS, plants: [plantName] });
    setActivePage('overview');
  }, []);

  const switchCompany = useCallback(
    async (companyId: string) => {
      setActiveCompanyId(companyId);
      setFilters(EMPTY_FILTERS);
      if (!sessionUser?.isDemoMode) {
        await loadCompanyBundleFromFirestore(companyId);
      }
      showToast('info', 'Switched active company workspace.');
    },
    [loadCompanyBundleFromFirestore, sessionUser?.isDemoMode, showToast]
  );

  const updateCompanyProfile = useCallback(
    async (patch: Partial<Company>) => {
      if (!activeCompany || !canEditCompany) return;
      const now = new Date().toISOString();
      if (sessionUser?.isDemoMode) {
        setDemoStore((prev) => ({
          ...prev,
          companies: prev.companies.map((c) =>
            c.id === activeCompany.id ? { ...c, ...patch, updatedAt: now } : c
          ),
        }));
        showToast('success', 'Company profile updated.');
        return;
      }
      const allowedPatch: Record<string, unknown> = { updatedAt: now };
      const keys: Array<keyof Company> = [
        'name', 'dashboardTitle', 'logoUrl', 'address', 'contactEmail',
        'contactPhone', 'currency', 'timeZone', 'usesDemoData',
      ];
      for (const k of keys) {
        if (patch[k] !== undefined) allowedPatch[k] = patch[k];
      }
      try {
        await updateDoc(doc(db, 'companies', activeCompany.id), allowedPatch);
        setLiveCompanies((prev) =>
          prev.map((c) => (c.id === activeCompany.id ? { ...c, ...allowedPatch } as Company : c))
        );
        showToast('success', 'Company profile saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `companies/${activeCompany.id}`);
      }
    },
    [activeCompany, canEditCompany, sessionUser?.isDemoMode, showToast]
  );

  const updateCompanyStatus = useCallback(
    async (companyId: string, status: 'active' | 'suspended', plan?: Company['plan']) => {
      if (effectiveRole !== 'super_admin') return;
      const now = new Date().toISOString();
      if (sessionUser?.isDemoMode) {
        setDemoStore((prev) => ({
          ...prev,
          companies: prev.companies.map((c) =>
            c.id === companyId ? { ...c, status, plan: plan ?? c.plan, updatedAt: now } : c
          ),
        }));
        showToast('success', `Company marked ${status}.`);
        return;
      }
      try {
        const payload: Record<string, unknown> = { status, updatedAt: now };
        if (plan) payload.plan = plan;
        await updateDoc(doc(db, 'companies', companyId), payload);
        setLiveCompanies((prev) =>
          prev.map((c) => (c.id === companyId ? { ...c, status, plan: plan ?? c.plan, updatedAt: now } : c))
        );
        showToast('success', `Company status updated to ${status}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `companies/${companyId}`);
      }
    },
    [effectiveRole, sessionUser?.isDemoMode, showToast]
  );

  const updatePlatformSettings = useCallback(
    async (patch: Partial<PlatformSettings>) => {
      if (effectiveRole !== 'super_admin') return;
      const next: PlatformSettings = { ...platformSettings, ...patch, updatedAt: new Date().toISOString() };
      if (sessionUser?.isDemoMode) {
        setDemoStore((prev) => ({ ...prev, platformSettings: next }));
        showToast('success', 'Platform settings updated.');
        return;
      }
      try {
        await setDoc(doc(db, 'platform', 'settings'), next);
        setLivePlatformSettings(next);
        showToast('success', 'Platform settings saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'platform/settings');
      }
    },
    [effectiveRole, platformSettings, sessionUser?.isDemoMode, showToast]
  );

  const upsertPlant = useCallback(
    async (
      plantData: Omit<PlantLocation, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (!activeCompany || !canEditCompany) return;
      const now = new Date().toISOString();
      const id = existingId || makeSlugId('plant');
      const full: PlantLocation = {
        ...plantData,
        id,
        companyId: activeCompany.id,
        createdAt: existingId
          ? plants.find((p) => p.id === existingId)?.createdAt || now
          : now,
        updatedAt: now,
      };
      if (sessionUser?.isDemoMode) {
        setDemoStore((prev) => {
          const cur = prev.plantsByCompany[activeCompany.id] ?? [];
          const next = existingId ? cur.map((p) => (p.id === id ? full : p)) : [...cur, full];
          return { ...prev, plantsByCompany: { ...prev.plantsByCompany, [activeCompany.id]: next } };
        });
        showToast('success', existingId ? 'Plant updated.' : 'Plant added.');
        return;
      }
      try {
        await setDoc(doc(db, 'companies', activeCompany.id, 'plants', id), {
          companyId: full.companyId,
          name: full.name,
          code: full.code || '',
          address: full.address || '',
          city: full.city || '',
          country: full.country || '',
          lat: full.lat,
          lng: full.lng,
          managerName: full.managerName || '',
          createdAt: full.createdAt,
          updatedAt: full.updatedAt,
        });
        setLivePlants((prev) => (existingId ? prev.map((p) => (p.id === id ? full : p)) : [...prev, full]));
        showToast('success', existingId ? 'Plant updated.' : 'Plant added.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `companies/${activeCompany.id}/plants/${id}`);
      }
    },
    [activeCompany, canEditCompany, plants, sessionUser?.isDemoMode, showToast]
  );

  const deletePlant = useCallback(
    async (plantId: string) => {
      if (!activeCompany || !canEditCompany) return;
      if (sessionUser?.isDemoMode) {
        setDemoStore((prev) => ({
          ...prev,
          plantsByCompany: {
            ...prev.plantsByCompany,
            [activeCompany.id]: (prev.plantsByCompany[activeCompany.id] ?? []).filter((p) => p.id !== plantId),
          },
        }));
        showToast('success', 'Plant removed.');
        return;
      }
      try {
        await deleteDoc(doc(db, 'companies', activeCompany.id, 'plants', plantId));
        setLivePlants((prev) => prev.filter((p) => p.id !== plantId));
        showToast('success', 'Plant removed.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `companies/${activeCompany.id}/plants/${plantId}`);
      }
    },
    [activeCompany, canEditCompany, sessionUser?.isDemoMode, showToast]
  );

  const importProductionRecords = useCallback(
    async (
      newRecords: Array<Omit<ProductionRecord, 'id' | 'companyId' | 'createdBy' | 'createdAt' | 'updatedAt'>>,
      meta: { fileName: string; duplicatesSkipped: number; invalidRows: number; replaceExisting?: boolean }
    ) => {
      if (!activeCompany || !sessionUser || !canUploadData) return;
      const now = new Date().toISOString();
      const batchId = makeSlugId('imp');

      const prepared: ProductionRecord[] = newRecords.map((r, i) => ({
        ...r,
        id: `${batchId}-${i + 1}`,
        companyId: activeCompany.id,
        importBatchId: batchId,
        createdBy: sessionUser.uid,
        createdAt: now,
        updatedAt: now,
      }));

      const logEntry: ImportBatch = {
        id: batchId,
        companyId: activeCompany.id,
        fileName: meta.fileName,
        recordCount: prepared.length,
        duplicatesSkipped: meta.duplicatesSkipped,
        invalidRows: meta.invalidRows,
        status: meta.invalidRows > 0 ? 'partial' : 'completed',
        importedBy: sessionUser.uid,
        importedByEmail: sessionUser.email,
        createdAt: now,
      };

      if (sessionUser.isDemoMode) {
        setDemoStore((prev) => {
          const existing = meta.replaceExisting ? [] : prev.recordsByCompany[activeCompany.id] ?? [];
          return {
            ...prev,
            companies: prev.companies.map((c) =>
              c.id === activeCompany.id ? { ...c, usesDemoData: false, updatedAt: now } : c
            ),
            recordsByCompany: {
              ...prev.recordsByCompany,
              [activeCompany.id]: [...prepared, ...existing],
            },
            importsByCompany: {
              ...prev.importsByCompany,
              [activeCompany.id]: [logEntry, ...(prev.importsByCompany[activeCompany.id] ?? [])],
            },
          };
        });
        showToast('success', `Imported ${prepared.length} records successfully.`);
        return;
      }

      try {
        setLoadingData(true);
        if (meta.replaceExisting) {
          const existingSnap = await getDocs(
            query(collection(db, 'companies', activeCompany.id, 'productionRecords'), where('companyId', '==', activeCompany.id), limit(1000))
          );
          for (let i = 0; i < existingSnap.docs.length; i += 250) {
            const dbDel = writeBatch(db);
            existingSnap.docs.slice(i, i + 250).forEach((d) => dbDel.delete(d.ref));
            await dbDel.commit();
          }
        }
        for (let i = 0; i < prepared.length; i += 250) {
          const wb = writeBatch(db);
          prepared.slice(i, i + 250).forEach((r) => {
            wb.set(doc(db, 'companies', activeCompany.id, 'productionRecords', r.id), {
              companyId: r.companyId,
              orderId: r.orderId,
              product: r.product,
              category: r.category,
              plant: r.plant,
              productionDate: r.productionDate,
              month: r.month,
              year: r.year,
              quantityProduced: r.quantityProduced,
              defects: r.defects,
              downtimeHours: r.downtimeHours,
              productionCost: r.productionCost,
              salesRevenue: r.salesRevenue,
              efficiency: r.efficiency,
              supervisor: r.supervisor,
              isDemo: false,
              importBatchId: batchId,
              createdBy: r.createdBy,
              createdAt: r.createdAt,
              updatedAt: r.updatedAt,
            });
          });
          await wb.commit();
        }
        await setDoc(doc(db, 'companies', activeCompany.id, 'imports', batchId), {
          companyId: logEntry.companyId,
          fileName: logEntry.fileName,
          recordCount: logEntry.recordCount,
          duplicatesSkipped: logEntry.duplicatesSkipped,
          invalidRows: logEntry.invalidRows,
          status: logEntry.status,
          importedBy: logEntry.importedBy,
          importedByEmail: logEntry.importedByEmail,
          createdAt: logEntry.createdAt,
        });
        await updateDoc(doc(db, 'companies', activeCompany.id), { usesDemoData: false, updatedAt: now });
        await loadCompanyBundleFromFirestore(activeCompany.id);
        setLiveCompanies((prev) =>
          prev.map((c) => (c.id === activeCompany.id ? { ...c, usesDemoData: false, updatedAt: now } : c))
        );
        showToast('success', `Imported ${prepared.length} records.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `companies/${activeCompany.id}/productionRecords`);
      } finally {
        setLoadingData(false);
      }
    },
    [activeCompany, canUploadData, loadCompanyBundleFromFirestore, sessionUser, showToast]
  );

  const saveProductionRecord = useCallback(
    async (
      rec: Omit<ProductionRecord, 'id' | 'companyId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (!activeCompany || !sessionUser || !canUploadData) return;
      const now = new Date().toISOString();
      const id = existingId || makeSlugId('rec');
      const existing = existingId ? allCompanyRecords.find((r) => r.id === existingId) : undefined;
      const full: ProductionRecord = {
        ...rec,
        id,
        companyId: activeCompany.id,
        createdBy: existing?.createdBy || sessionUser.uid,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      if (sessionUser.isDemoMode) {
        setDemoStore((prev) => {
          const cur = prev.recordsByCompany[activeCompany.id] ?? [];
          const next = existingId ? cur.map((r) => (r.id === id ? full : r)) : [full, ...cur];
          return { ...prev, recordsByCompany: { ...prev.recordsByCompany, [activeCompany.id]: next } };
        });
        showToast('success', existingId ? 'Record updated.' : 'Record added.');
        return;
      }
      try {
        await setDoc(doc(db, 'companies', activeCompany.id, 'productionRecords', id), {
          companyId: full.companyId,
          orderId: full.orderId,
          product: full.product,
          category: full.category,
          plant: full.plant,
          productionDate: full.productionDate,
          month: full.month,
          year: full.year,
          quantityProduced: full.quantityProduced,
          defects: full.defects,
          downtimeHours: full.downtimeHours,
          productionCost: full.productionCost,
          salesRevenue: full.salesRevenue,
          efficiency: full.efficiency,
          supervisor: full.supervisor,
          isDemo: full.isDemo,
          createdBy: full.createdBy,
          createdAt: full.createdAt,
          updatedAt: full.updatedAt,
        });
        setLiveRecords((prev) => (existingId ? prev.map((r) => (r.id === id ? full : r)) : [full, ...prev]));
        showToast('success', existingId ? 'Record updated.' : 'Record added.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `companies/${activeCompany.id}/productionRecords/${id}`);
      }
    },
    [activeCompany, allCompanyRecords, canUploadData, sessionUser, showToast]
  );

  const deleteProductionRecord = useCallback(
    async (recordId: string) => {
      if (!activeCompany || !canDeleteData) return;
      if (sessionUser?.isDemoMode) {
        setDemoStore((prev) => ({
          ...prev,
          recordsByCompany: {
            ...prev.recordsByCompany,
            [activeCompany.id]: (prev.recordsByCompany[activeCompany.id] ?? []).filter((r) => r.id !== recordId),
          },
        }));
        showToast('success', 'Record deleted.');
        return;
      }
      try {
        await deleteDoc(doc(db, 'companies', activeCompany.id, 'productionRecords', recordId));
        setLiveRecords((prev) => prev.filter((r) => r.id !== recordId));
        showToast('success', 'Record deleted.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `companies/${activeCompany.id}/productionRecords/${recordId}`);
      }
    },
    [activeCompany, canDeleteData, sessionUser?.isDemoMode, showToast]
  );

  const replaceDemoDataWithEmpty = useCallback(async () => {
    if (!activeCompany || !canDeleteData) return;
    const now = new Date().toISOString();
    if (sessionUser?.isDemoMode) {
      setDemoStore((prev) => ({
        ...prev,
        companies: prev.companies.map((c) =>
          c.id === activeCompany.id ? { ...c, usesDemoData: false, updatedAt: now } : c
        ),
        recordsByCompany: { ...prev.recordsByCompany, [activeCompany.id]: [] },
      }));
      setFilters(EMPTY_FILTERS);
      showToast('success', 'Sample records cleared. Ready to upload your own data.');
      return;
    }
    try {
      setLoadingData(true);
      const snap = await getDocs(
        query(collection(db, 'companies', activeCompany.id, 'productionRecords'), where('companyId', '==', activeCompany.id), limit(1000))
      );
      for (let i = 0; i < snap.docs.length; i += 250) {
        const wb = writeBatch(db);
        snap.docs.slice(i, i + 250).forEach((d) => wb.delete(d.ref));
        await wb.commit();
      }
      await updateDoc(doc(db, 'companies', activeCompany.id), { usesDemoData: false, updatedAt: now });
      setLiveRecords([]);
      setFilters(EMPTY_FILTERS);
      setLiveCompanies((prev) =>
        prev.map((c) => (c.id === activeCompany.id ? { ...c, usesDemoData: false, updatedAt: now } : c))
      );
      showToast('success', 'Sample records cleared.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `companies/${activeCompany.id}/productionRecords`);
    } finally {
      setLoadingData(false);
    }
  }, [activeCompany, canDeleteData, sessionUser?.isDemoMode, showToast]);

  const loadSampleDataIntoCompany = useCallback(async () => {
    if (!activeCompany || !sessionUser || !canEditCompany) return;
    const sample = generateDemoProductionRecords(activeCompany.id, sessionUser.uid, 20250101);
    const now = new Date().toISOString();
    if (sessionUser.isDemoMode) {
      setDemoStore((prev) => ({
        ...prev,
        companies: prev.companies.map((c) =>
          c.id === activeCompany.id ? { ...c, usesDemoData: true, updatedAt: now } : c
        ),
        recordsByCompany: { ...prev.recordsByCompany, [activeCompany.id]: sample },
      }));
      setFilters(EMPTY_FILTERS);
      showToast('success', `Loaded ${sample.length} sample manufacturing records.`);
      return;
    }
    try {
      setLoadingData(true);
      await seedCompanyInFirestore(activeCompany.id, sessionUser.uid, sessionUser.email, true);
      await updateDoc(doc(db, 'companies', activeCompany.id), { usesDemoData: true, updatedAt: now });
      await loadCompanyBundleFromFirestore(activeCompany.id);
      showToast('success', 'Sample data loaded into your company workspace.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `companies/${activeCompany.id}/productionRecords`);
    } finally {
      setLoadingData(false);
    }
  }, [activeCompany, canEditCompany, loadCompanyBundleFromFirestore, seedCompanyInFirestore, sessionUser, showToast]);

  const inviteTeamMember = useCallback(
    async (payload: {
      email: string;
      role: CompanyRole;
      authorizedPlantIds: string[];
      canUploadData: boolean;
      canExportReports: boolean;
    }) => {
      if (!activeCompany || !sessionUser || !canManageTeam) return;
      const now = new Date().toISOString();
      const id = makeSlugId('inv');
      const invite: TeamInvite = {
        id,
        companyId: activeCompany.id,
        email: payload.email.trim().toLowerCase(),
        role: payload.role,
        authorizedPlantIds: payload.authorizedPlantIds,
        canUploadData: payload.canUploadData,
        canExportReports: payload.canExportReports,
        invitedBy: sessionUser.uid,
        status: 'pending',
        createdAt: now,
      };
      if (sessionUser.isDemoMode) {
        setDemoStore((prev) => ({
          ...prev,
          invitesByCompany: {
            ...prev.invitesByCompany,
            [activeCompany.id]: [invite, ...(prev.invitesByCompany[activeCompany.id] ?? [])],
          },
        }));
        showToast('success', `Invitation recorded for ${invite.email}.`);
        return;
      }
      try {
        await setDoc(doc(db, 'companies', activeCompany.id, 'invites', id), {
          companyId: invite.companyId,
          email: invite.email,
          role: invite.role,
          authorizedPlantIds: invite.authorizedPlantIds,
          canUploadData: invite.canUploadData,
          canExportReports: invite.canExportReports,
          invitedBy: invite.invitedBy,
          status: invite.status,
          createdAt: invite.createdAt,
        });
        setLiveInvites((prev) => [invite, ...prev]);
        showToast('success', `Invitation sent to ${invite.email}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `companies/${activeCompany.id}/invites/${id}`);
      }
    },
    [activeCompany, canManageTeam, sessionUser, showToast]
  );

  const updateMember = useCallback(
    async (uid: string, patch: Partial<CompanyMember>) => {
      if (!activeCompany || !canManageTeam) return;
      const now = new Date().toISOString();
      if (sessionUser?.isDemoMode) {
        setDemoStore((prev) => ({
          ...prev,
          membersByCompany: {
            ...prev.membersByCompany,
            [activeCompany.id]: (prev.membersByCompany[activeCompany.id] ?? []).map((m) =>
              m.uid === uid ? { ...m, ...patch, updatedAt: now } : m
            ),
          },
        }));
        showToast('success', 'Team member permissions updated.');
        return;
      }
      try {
        await updateDoc(doc(db, 'companies', activeCompany.id, 'members', uid), {
          ...patch,
          updatedAt: now,
        });
        setLiveMembers((prev) => prev.map((m) => (m.uid === uid ? { ...m, ...patch, updatedAt: now } : m)));
        showToast('success', 'Member permissions saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `companies/${activeCompany.id}/members/${uid}`);
      }
    },
    [activeCompany, canManageTeam, sessionUser?.isDemoMode, showToast]
  );

  const removeMember = useCallback(
    async (uid: string) => {
      if (!activeCompany || !canManageTeam || uid === sessionUser?.uid) return;
      if (sessionUser?.isDemoMode) {
        setDemoStore((prev) => ({
          ...prev,
          membersByCompany: {
            ...prev.membersByCompany,
            [activeCompany.id]: (prev.membersByCompany[activeCompany.id] ?? []).filter((m) => m.uid !== uid),
          },
        }));
        showToast('success', 'Member removed from company.');
        return;
      }
      try {
        await deleteDoc(doc(db, 'companies', activeCompany.id, 'members', uid));
        setLiveMembers((prev) => prev.filter((m) => m.uid !== uid));
        showToast('success', 'Member removed.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `companies/${activeCompany.id}/members/${uid}`);
      }
    },
    [activeCompany, canManageTeam, sessionUser?.isDemoMode, sessionUser?.uid, showToast]
  );

  const revokeInvite = useCallback(
    async (inviteId: string) => {
      if (!activeCompany || !canManageTeam) return;
      if (sessionUser?.isDemoMode) {
        setDemoStore((prev) => ({
          ...prev,
          invitesByCompany: {
            ...prev.invitesByCompany,
            [activeCompany.id]: (prev.invitesByCompany[activeCompany.id] ?? []).map((inv) =>
              inv.id === inviteId ? { ...inv, status: 'revoked' } : inv
            ),
          },
        }));
        showToast('success', 'Invitation revoked.');
        return;
      }
      try {
        await updateDoc(doc(db, 'companies', activeCompany.id, 'invites', inviteId), { status: 'revoked' });
        setLiveInvites((prev) => prev.map((inv) => (inv.id === inviteId ? { ...inv, status: 'revoked' } : inv)));
        showToast('success', 'Invitation revoked.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `companies/${activeCompany.id}/invites/${inviteId}`);
      }
    },
    [activeCompany, canManageTeam, sessionUser?.isDemoMode, showToast]
  );

  const value: AppContextValue = {
    authReady,
    loadingData,
    sessionUser,
    activeCompany,
    companies,
    currentMember,
    effectiveRole,
    plants,
    allCompanyRecords,
    authorizedRecords,
    filteredRecords,
    filterOptions: filterOptions.months.length ? filterOptions : { ...filterOptions, months: MONTHS },
    filters,
    kpis,
    members,
    invites,
    imports,
    platformSettings,
    activePage,
    setActivePage,
    setFilters,
    toggleFilterValue,
    clearFilterKey,
    resetAllFilters,
    jumpToPlantDashboard,
    toast,
    showToast,
    clearToast,
    enterDemoMode,
    switchDemoRole,
    loginWithEmail,
    registerCompanyWithEmail,
    loginWithGoogle,
    sendPasswordReset,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
    switchCompany,
    createCompanyForCurrentUser,
    updateCompanyProfile,
    updateCompanyStatus,
    updatePlatformSettings,
    upsertPlant,
    deletePlant,
    importProductionRecords,
    saveProductionRecord,
    deleteProductionRecord,
    replaceDemoDataWithEmpty,
    loadSampleDataIntoCompany,
    inviteTeamMember,
    updateMember,
    removeMember,
    revokeInvite,
    canEditCompany,
    canManageTeam,
    canUploadData,
    canDeleteData,
    canExportReports,
    needsCompanySetup,
    mapsQuotaExceeded,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
