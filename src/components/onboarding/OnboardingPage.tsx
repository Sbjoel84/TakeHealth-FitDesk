import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { TakeHealthLogo } from '../common/TakeHealthLogo';
import { ClockConfirmationModal } from '../fitness/ClockConfirmationModal';
import { LiveQrCameraScanner } from '../fitness/LiveQrCameraScanner';
import { generateQrSvgString } from '../../utils/qrSecurity';
import {
  QrCode,
  LogIn,
  Sun,
  Moon,
  XCircle,
  Clock,
  Fingerprint,
  ScanLine,
  ArrowRight,
  KeyRound,
  ShieldCheck,
  LayoutDashboard
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface OnboardingPageProps {
  onGoToLogin?: () => void;
  onEnterApp?: () => void;
}

export const OnboardingPage: React.FC<OnboardingPageProps> = ({
  onGoToLogin,
  onEnterApp
}) => {
  const {
    isAuthenticated,
    currentUser,
    clockInOutByPinOrQr,
    setActiveView,
    isDarkMode,
    toggleDarkMode
  } = useApp();

  const [kioskInput, setKioskInput] = useState('');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [kioskCode, setKioskCode] = useState('TH-GATE-1:FITDESK-CHECKIN');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);
  const [showLiveCamera, setShowLiveCamera] = useState(false);
  const [clockPopup, setClockPopup] = useState<{
    action: 'clock-in' | 'clock-out';
    entityType: 'client' | 'staff';
    name: string;
    code?: string;
    message: string;
    lowCycleDaysRemaining?: number;
    lateMinutes?: number;
  } | null>(null);

  useEffect(() => {
    const refreshQr = () => {
      const stamp = Math.floor(Date.now() / 60000);
      const val = `https://www.takehealthglobal.com/gate-checkin?station=GATE1&ts=${stamp}`;
      setKioskCode(val);
      generateQrSvgString(val, { darkColor: '#086938' })
        .then(svg => setQrSvg(svg))
        .catch(() => {});
    };
    refreshQr();
    const timer = setInterval(refreshQr, 60000);
    return () => clearInterval(timer);
  }, []);

  const handleClosePopupAndWaitNext = useCallback(() => {
    setClockPopup(null);
    setKioskInput('');
    setErrorFeedback(null);
  }, []);

  const runPunch = useCallback(
    (codeStr: string) => {
      const trimmed = codeStr.trim();
      if (!trimmed) {
        setActiveView('qr-checkin');
        return;
      }

      setIsProcessing(true);
      setErrorFeedback(null);
      setTimeout(() => {
        const result = clockInOutByPinOrQr(trimmed);
        setIsProcessing(false);
        if (result.success) {
          setKioskInput('');
          if (result.action === 'clock-in') {
            try {
              confetti({
                particleCount: 65,
                spread: 60,
                origin: { y: 0.65 },
                colors: ['#82C326', '#086938', '#3B82F6']
              });
            } catch {
              // ignore
            }
          }
          setClockPopup({
            action: result.action || 'clock-in',
            entityType: result.entityType || 'client',
            name: result.name || 'TakeHealth Member',
            code: result.code,
            message: result.message,
            lowCycleDaysRemaining: result.lowCycleDaysRemaining,
            lateMinutes: result.lateMinutes
          });
        } else {
          setErrorFeedback(result.message);
          setTimeout(() => setErrorFeedback(null), 5000);
        }
      }, 150);
    },
    [clockInOutByPinOrQr, setActiveView]
  );

  const handleClockInOut = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    runPunch(kioskInput);
  };

  const handleLoginClick = () => {
    setClockPopup(null);
    if (isAuthenticated && onEnterApp) {
      onEnterApp();
    } else if (onGoToLogin) {
      onGoToLogin();
    } else {
      setActiveView('login');
    }
  };

  return (
    <div
      className={`min-h-screen w-full ${
        isDarkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
      } flex flex-col justify-between transition-colors duration-200 selection:bg-[#82C326]/30`}
    >
      {/* Minimal Top Bar */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-3.5 sm:px-8">
        <div className="flex w-full items-center justify-between">
          <TakeHealthLogo variant={isDarkMode ? 'light' : 'dark'} size="sm" showSlogan={true} />

          <div className="flex items-center gap-3">
            <button
              onClick={toggleDarkMode}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#82C326] transition-all shadow-xs cursor-pointer"
              title="Toggle Dark / Light Theme"
            >
              {isDarkMode ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-slate-600" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>

            <button
              onClick={handleLoginClick}
              className="flex items-center gap-2 rounded-xl bg-[#086938] hover:bg-[#064e29] px-5 py-2 text-xs sm:text-sm font-black text-white shadow-md shadow-emerald-900/20 transition-all cursor-pointer active:scale-95"
            >
              {isAuthenticated ? (
                <>
                  <LayoutDashboard className="h-4 w-4 text-[#82C326]" />
                  <span>Open Workspace</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4 text-[#82C326]" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered QR + Clock In + Login Terminal */}
      <main className="flex-1 w-full flex items-center justify-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Live QR Code Pass Terminal */}
          <div className="lg:col-span-6 rounded-3xl border border-emerald-200 dark:border-emerald-800/80 bg-gradient-to-br from-[#0B2A20] via-[#0E3D2E] to-[#086938] p-6 sm:p-10 text-white shadow-2xl flex flex-col items-center justify-between text-center">
            <div className="w-full flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/70 border border-emerald-500/40 px-3 py-1 font-bold text-[#82C326]">
                <span className="h-2 w-2 rounded-full bg-[#82C326] animate-pulse" />
                {isAuthenticated ? 'Ready for Next Client or Staff' : 'Staff Sign-In Required for Kiosk'}
              </span>
              <span className="font-mono text-[11px] text-emerald-200/80">
                Clients & Staff
              </span>
            </div>

            {showLiveCamera ? (
              <div className="my-5 w-full">
                <LiveQrCameraScanner
                  onScan={runPunch}
                  disabled={!isAuthenticated || isProcessing}
                  compact={true}
                />
              </div>
            ) : (
              <div className="my-6 flex flex-col items-center">
                <div
                  onClick={() => setShowLiveCamera(true)}
                  title="Click to activate Live Camera QR Scanner"
                  className="relative rounded-3xl bg-white p-5 shadow-2xl ring-4 ring-[#82C326]/60 cursor-pointer hover:scale-[1.02] transition-transform"
                >
                  {qrSvg ? (
                    <div
                      className="h-52 w-52 sm:h-60 sm:w-60 [&>svg]:h-full [&>svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
                  ) : (
                    <div className="h-52 w-52 sm:h-60 sm:w-60 flex items-center justify-center">
                      <QrCode className="h-28 w-28 text-[#086938]" />
                    </div>
                  )}
                </div>
                <p className="mt-4 text-sm sm:text-base font-black text-white">
                  Scan QR Code to Clock In / Out
                </p>
                <p className="mt-1 text-xs text-emerald-100/80 max-w-sm">
                  Works for both Client Membership QR Passes and Staff Attendance QR Badges. Automatically resets for the next person.
                </p>
                <span className="mt-2 font-mono text-[10px] text-emerald-300/80 bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-700/40">
                  {kioskCode.slice(0, 46)}...
                </span>
              </div>
            )}

            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowLiveCamera(prev => !prev)}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#82C326] hover:bg-[#91d42f] px-4 py-2.5 text-xs font-black text-[#082418] transition-all cursor-pointer"
              >
                <ScanLine className="h-4 w-4" />
                <span>{showLiveCamera ? 'Show Gate QR Code' : 'Live Camera QR Scan'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('qr-checkin')}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-bold text-white transition-all cursor-pointer"
              >
                <QrCode className="h-4 w-4 text-[#82C326]" />
                <span>Full Scanner Station</span>
              </button>
            </div>
          </div>

          {/* Right: Clock In/Out Button + Login Button */}
          <div className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-xl flex flex-col justify-between space-y-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
                <Clock className="h-3.5 w-3.5" />
                <span>TakeHealth FitDesk Gate</span>
              </span>
              <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                Clock In & Portal Login
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Scan your QR or enter your registered 4-digit PIN / Member ID / Staff Code to clock in or out.
              </p>
            </div>

            {/* Clock In Form */}
            <form onSubmit={handleClockInOut} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Client / Staff ID or 4-Digit PIN
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={kioskInput}
                    onChange={e => setKioskInput(e.target.value)}
                    placeholder="Enter your registered PIN, Member ID, or Staff Code..."
                    className="w-full rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-3.5 pl-10 pr-4 text-sm font-bold text-slate-900 dark:text-white placeholder-slate-400 focus:border-[#086938] dark:focus:border-[#82C326] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Leave blank and click Clock In / Out to launch the live QR scan camera.
                </p>
              </div>

              {errorFeedback && (
                <div className="rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/60 p-3.5 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
                  <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black">Unable to Complete Punch</p>
                    <p className="mt-0.5 opacity-90">{errorFeedback}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[#82C326] hover:bg-[#91d42f] px-5 py-4 text-sm font-black text-[#086938] shadow-lg shadow-lime-500/20 transition-all cursor-pointer active:scale-95"
                >
                  {isProcessing ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#086938] border-t-transparent" />
                  ) : (
                    <Fingerprint className="h-5 w-5" />
                  )}
                  <span>Clock In / Out</span>
                </button>

                <button
                  type="button"
                  onClick={handleLoginClick}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[#086938] hover:bg-[#064e29] px-5 py-4 text-sm font-black text-white shadow-lg shadow-emerald-900/20 transition-all cursor-pointer active:scale-95"
                >
                  <LogIn className="h-5 w-5 text-[#82C326]" />
                  <span>{isAuthenticated ? 'Open Portal' : 'Sign In'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>

            {/* Real-Time Kiosk Auth Status Note */}
            <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#086938] dark:text-[#82C326] shrink-0" />
              {isAuthenticated ? (
                <span>
                  Connected as <strong className="text-slate-800 dark:text-slate-200">{currentUser.name}</strong> ({currentUser.role.replace('_', ' ')}). All clock punches sync live to the cloud.
                </span>
              ) : (
                <span>
                  To activate this attendance terminal for your clinic, sign in with a registered staff or admin Google account.
                </span>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="w-full border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 sm:px-8 text-center text-xs text-slate-500 dark:text-slate-400">
        TakeHealth FitDesk • <em>Move Better. Feel Better. Live Fully.</em>
      </footer>

      {/* Celebratory Clock-In / Clock-Out Confirmation Pop-Up */}
      <ClockConfirmationModal
        isOpen={!!clockPopup}
        action={clockPopup?.action || 'clock-in'}
        entityType={clockPopup?.entityType || 'client'}
        name={clockPopup?.name || ''}
        code={clockPopup?.code}
        message={clockPopup?.message}
        lowCycleDaysRemaining={clockPopup?.lowCycleDaysRemaining}
        lateMinutes={clockPopup?.lateMinutes}
        countdownSeconds={4}
        onDone={handleClosePopupAndWaitNext}
        onGoToLogin={handleLoginClick}
      />
    </div>
  );
};
