import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Factory,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

type AuthTab = 'login' | 'register' | 'forgot';

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Please try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters long.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Google Sign-In or enter the Demo Workspace below.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before completing authentication.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

export function AuthScreen() {
  const {
    loginWithEmail,
    registerCompanyWithEmail,
    loginWithGoogle,
    sendPasswordReset,
    enterDemoMode,
  } = useApp();

  const [tab, setTab] = useState<AuthTab>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [includeSampleData, setIncludeSampleData] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      if (tab === 'login') {
        await loginWithEmail(email, password);
      } else if (tab === 'register') {
        if (!companyName.trim() || !fullName.trim()) {
          setError('Please enter both your company name and your full name.');
          setBusy(false);
          return;
        }
        await registerCompanyWithEmail({
          companyName,
          fullName,
          email,
          password,
          includeSampleData,
        });
      } else {
        await sendPasswordReset(email);
        setSuccessMsg('Password reset link sent. Check your inbox.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#cfe9f5] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl rounded-2xl overflow-hidden border border-[#25b3e3] bg-white shadow-xl grid grid-cols-1 lg:grid-cols-12">
        {/* Left brand panel matching dark teal dashboard aesthetic */}
        <div className="lg:col-span-5 dashboard-header-gradient text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm shrink-0">
                <Factory className="w-6 h-6 text-[#02648f]" />
              </div>
              <div>
                <div className="text-xl font-extrabold tracking-tight">FactoryPulse</div>
                <div className="text-xs text-cyan-100/90">Multi-Tenant Manufacturing Analytics</div>
              </div>
            </div>

            <h1 className="text-2xl md:text-3xl font-bold leading-tight mb-4" style={{ textWrap: 'balance' }}>
              Production, quality, cost, and efficiency in one workspace.
            </h1>
            <p className="text-sm text-cyan-50/85 leading-relaxed mb-6">
              Register your organization to track plants, import Excel or CSV production logs, analyze defects and downtime, and share dashboards securely with your team.
            </p>

            <ul className="space-y-3 text-sm text-cyan-50/90">
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#8ce0ff] shrink-0" />
                <span>Isolated company workspaces with role permissions</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#a4ec8c] shrink-0" />
                <span>Five Excel-style analytics views with live slicers</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#ffd24d] shrink-0" />
                <span>Interactive plant map &amp; Excel/CSV/PDF reporting</span>
              </li>
            </ul>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15">
            <p className="text-xs text-cyan-100/80 mb-3">
              Want to explore immediately with sample data?
            </p>
            <button
              type="button"
              onClick={() => enterDemoMode('company_admin')}
              className="w-full py-2.5 px-4 rounded-lg bg-[#cdeaf6] text-[#083047] font-bold text-sm hover:bg-white transition-colors cursor-pointer"
            >
              Launch Demo Workspace (Sample Data)
            </button>
          </div>
        </div>

        {/* Right authentication form panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-white">
          <div className="flex items-center gap-1 p-1 bg-[#e5f3f9] rounded-lg mb-6 w-fit">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
                setSuccessMsg('');
              }}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'login' ? 'bg-white text-[#045b82] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
                setSuccessMsg('');
              }}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'register' ? 'bg-white text-[#045b82] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register Company
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('forgot');
                setError('');
                setSuccessMsg('');
              }}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'forgot' ? 'bg-white text-[#045b82] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Forgot Password
            </button>
          </div>

          <h2 className="text-xl font-bold text-[#0e2a3b] mb-1">
            {tab === 'login'
              ? 'Sign in to your factory dashboard'
              : tab === 'register'
                ? 'Create your company workspace'
                : 'Reset your password'}
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            {tab === 'login'
              ? 'Access your company plants, production logs, and analytics.'
              : tab === 'register'
                ? 'Each company receives its own private, isolated database workspace.'
                : 'We will send a secure password reset link to your email address.'}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="auth-company" className="block text-xs font-semibold text-slate-700 mb-1">
                    Company Name
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      id="auth-company"
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme Manufacturing Ltd."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0678a3] focus:ring-2 focus:ring-[#0678a3]/20"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-semibold text-slate-700 mb-1">
                    Your Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Morgan"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0678a3] focus:ring-2 focus:ring-[#0678a3]/20"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Work Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0678a3] focus:ring-2 focus:ring-[#0678a3]/20"
                />
              </div>
            </div>

            {tab !== 'forgot' && (
              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password (min. 6 characters)"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0678a3] focus:ring-2 focus:ring-[#0678a3]/20"
                  />
                </div>
              </div>
            )}

            {tab === 'register' && (
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSampleData}
                  onChange={(e) => setIncludeSampleData(e.target.checked)}
                  className="rounded border-slate-300 text-[#045b82] focus:ring-[#045b82]"
                />
                <span>Preload sample 2024–2025 manufacturing data (replaceable anytime)</span>
              </label>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-bold text-white bg-[#045b82] hover:bg-[#0678a3] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              {busy
                ? 'Please wait...'
                : tab === 'login'
                  ? 'Sign In'
                  : tab === 'register'
                    ? 'Create Company Account'
                    : 'Send Reset Link'}
            </button>
          </form>

          {tab !== 'forgot' && (
            <>
              <div className="flex items-center gap-3 my-5">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-400">or continue with</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={handleGoogle}
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                Sign in with Google
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
