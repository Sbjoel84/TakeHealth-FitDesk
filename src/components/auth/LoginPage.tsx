import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { TakeHealthLogo } from '../common/TakeHealthLogo';
import {
  Lock,
  ArrowRight,
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
  Sun,
  Moon,
  Users,
  UserCheck,
  Building2,
  AlertCircle
} from 'lucide-react';

interface LoginPageProps {
  onBackToOnboarding: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onBackToOnboarding }) => {
  const { signInWithGoogle, authLoading, authError, isDarkMode, toggleDarkMode } = useApp();
  const [signingIn, setSigningIn] = useState(false);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    await signInWithGoogle();
    setSigningIn(false);
  };

  return (
    <div
      className={`min-h-screen w-full ${
        isDarkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
      } flex flex-col transition-colors duration-200 selection:bg-[#82C326]/30`}
    >
      {/* Top Header */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-3 sm:px-8">
        <div className="flex w-full items-center justify-between">
          <button
            onClick={onBackToOnboarding}
            className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#086938] dark:hover:text-[#82C326] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to QR Gate</span>
          </button>

          <TakeHealthLogo variant={isDarkMode ? 'light' : 'dark'} size="sm" showSlogan={false} />

          <button
            onClick={toggleDarkMode}
            className="flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#82C326] transition-all shadow-xs cursor-pointer"
            title="Toggle Dark / Light Mode"
          >
            {isDarkMode ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-slate-600" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Split Canvas */}
      <div className="flex-1 w-full grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand Showcase */}
        <div className="lg:col-span-5 xl:col-span-6 bg-gradient-to-br from-[#0B2A20] via-[#0E3D2E] to-[#086938] p-6 sm:p-10 lg:p-14 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#82C326]/10 blur-3xl" />
          <div className="pointer-events-none absolute -left-24 -bottom-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />

          <div className="relative space-y-5">
            <TakeHealthLogo variant="light" size="md" showSlogan={true} />

            <div className="pt-2">
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                Sign In to TakeHealth FitDesk
              </h1>
              <p className="text-sm text-emerald-100/85 mt-2 max-w-xl leading-relaxed">
                Your verified Google account automatically maps to your real-time role, client profile, assigned pages, and synchronized AFit body composition records.
              </p>
            </div>
          </div>

          <div className="relative my-6 space-y-3">
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/50 p-4 backdrop-blur-xs flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#82C326]/20 text-[#82C326]">
                <Building2 className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">Clinic Administration & Operations</p>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Register staff and coaches with their real email addresses in Settings & Access Control.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/50 p-4 backdrop-blur-xs flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#82C326]/20 text-[#82C326]">
                <UserCheck className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">Coaches & Front Desk</p>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Enroll clients with the 12-section TakeHealth Assessment Form, assign workouts, and track live QR/PIN attendance.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/50 p-4 backdrop-blur-xs flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#82C326]/20 text-[#82C326]">
                <Users className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">Client Wellness Portal</p>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Clients sign in with their registered Google email to access their QR pass, workouts, attendance history, and AFit scale sync.
                </p>
              </div>
            </div>
          </div>

          <div className="relative flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-200/80 border-t border-emerald-700/50 pt-4">
            <span className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-4 w-4 text-[#82C326]" />
              <span>Real-Time Cloud Firestore • Verified Identity</span>
            </span>
          </div>
        </div>

        {/* Right Authentication Panel */}
        <div className="lg:col-span-7 xl:col-span-6 bg-white dark:bg-slate-900 p-6 sm:p-10 lg:p-14 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto space-y-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326] border border-emerald-200 dark:border-emerald-800">
                <Lock className="h-3 w-3" />
                <span>Secure Cloud Sign In</span>
              </span>
              <h2 className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                Continue with Google
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                Sign in with your Google account to enter your TakeHealth workspace. Your role and permissions are verified automatically against the cloud directory.
              </p>
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/60 p-3.5 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-start gap-2.5 overflow-hidden">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="min-w-0 break-all">{authError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={signingIn || authLoading}
              onClick={handleGoogleSignIn}
              className="w-full rounded-2xl bg-[#086938] hover:bg-[#064e29] disabled:opacity-60 py-4 px-5 text-sm font-extrabold text-white shadow-lg shadow-emerald-900/20 focus:outline-none focus:ring-2 focus:ring-[#82C326] transition-all flex items-center justify-center gap-3 cursor-pointer"
            >
              {signingIn || authLoading ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Verifying Account...</span>
                </>
              ) : (
                <>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#086938] font-black text-xs">
                    G
                  </span>
                  <span>Sign in with Google</span>
                  <ArrowRight className="h-4 w-4 text-[#82C326]" />
                </>
              )}
            </button>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-[#82C326] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">Staff & Coaches:</strong> Use the same Google email registered for you by the Super Admin.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-[#82C326] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">Clients:</strong> Use the email entered during your TakeHealth onboarding to view your live fitness profile.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Strip */}
      <footer className="w-full border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 sm:px-8 text-center text-xs text-slate-500 dark:text-slate-400">
        TakeHealth Global Ltd • B02-B09 Premium Plaza, Plot 759, Akpabuyo Street, Off Bwari Expressway, FCT Nigeria
      </footer>
    </div>
  );
};
