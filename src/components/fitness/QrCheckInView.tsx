import React, { useState, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { Member } from '../../types';
import { ClientQrGenerator } from './ClientQrGenerator';
import { ClockConfirmationModal } from './ClockConfirmationModal';
import { LiveQrCameraScanner } from './LiveQrCameraScanner';
import { UserAvatar } from '../common/UserAvatar';
import {
  QrCode,
  ArrowLeft,
  XCircle,
  Flame,
  Compass,
  Sun,
  Moon,
  ChevronRight,
  LogIn,
  KeyRound
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface QrCheckInViewProps {
  onBack?: () => void;
}

export const QrCheckInView: React.FC<QrCheckInViewProps> = ({ onBack }) => {
  const {
    currentUser,
    isAuthenticated,
    users,
    members,
    attendance,
    staffClockHistory,
    checkInMember,
    checkOutMember,
    toggleStaffClock,
    clockInOutByPinOrQr,
    setActiveView,
    setIsStaffQrModalOpen,
    isDarkMode,
    toggleDarkMode
  } = useApp();

  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    currentUser.memberId
      ? (members.find(m => m.memberNumber === currentUser.memberId)?.id || members[0]?.id)
      : members[0]?.id
  );

  const [activeTab, setActiveTab] = useState<'station' | 'digital-pass'>('station');
  const [directoryTab, setDirectoryTab] = useState<'clients' | 'staff'>('clients');
  const [inputCode, setInputCode] = useState('');
  const [errorBanner, setErrorBanner] = useState<{ title: string; message: string } | null>(null);
  const [clockPopup, setClockPopup] = useState<{
    action: 'clock-in' | 'clock-out';
    entityType: 'client' | 'staff';
    name: string;
    code?: string;
    message: string;
    lowCycleDaysRemaining?: number;
    lateMinutes?: number;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const selectedMember = members.find(m => m.id === selectedMemberId) || members[0];
  const isCheckedIn = selectedMember?.isCurrentlyCheckedIn;
  const staffUsers = users.filter(u => u.role !== 'member');

  // After congratulations popup finishes, return directly to the Front QR Code page waiting for next client/staff
  const handlePopupComplete = useCallback(() => {
    setClockPopup(null);
    setInputCode('');
    setActiveView('onboarding');
  }, [setActiveView]);

  const handleGoToLogin = useCallback(() => {
    setClockPopup(null);
    setActiveView('login');
  }, [setActiveView]);

  const handlePunchMember = (memberToPunch: Member) => {
    setIsProcessing(true);
    setErrorBanner(null);
    setTimeout(() => {
      setIsProcessing(false);
      if (memberToPunch.isCurrentlyCheckedIn) {
        const res = checkOutMember(memberToPunch.id);
        setClockPopup({
          action: 'clock-out',
          entityType: 'client',
          name: memberToPunch.fullName,
          code: memberToPunch.memberNumber,
          message: res.message || `${memberToPunch.fullName} has clocked out. Session duration recorded.`
        });
      } else {
        const res = checkInMember(memberToPunch.id);
        if (res.success) {
          try {
            confetti({
              particleCount: 70,
              spread: 60,
              origin: { y: 0.65 },
              colors: ['#8CE024', '#086938', '#3B82F6']
            });
          } catch {}
          setClockPopup({
            action: 'clock-in',
            entityType: 'client',
            name: memberToPunch.fullName,
            code: memberToPunch.memberNumber,
            message: res.message || `${memberToPunch.fullName} turnstile gate unlocked.`,
            lowCycleDaysRemaining: res.lowCycleDaysRemaining
          });
        } else {
          setErrorBanner({ title: 'Unable to Clock In', message: res.message });
          setTimeout(() => setErrorBanner(null), 5000);
        }
      }
    }, 200);
  };

  const handlePunchStaff = (userId: string) => {
    setIsProcessing(true);
    setErrorBanner(null);
    setTimeout(() => {
      setIsProcessing(false);
      const res = toggleStaffClock(userId, 'QR');
      if (res.success) {
        setClockPopup({
          action: res.action || 'clock-in',
          entityType: 'staff',
          name: res.name || 'Staff Member',
          code: res.code,
          message: res.message,
          lateMinutes: res.lateMinutes
        });
      } else {
        setErrorBanner({ title: 'Staff Clock Failed', message: res.message });
        setTimeout(() => setErrorBanner(null), 5000);
      }
    }, 200);
  };

  const processScannedOrEnteredCode = useCallback(
    (rawCode: string) => {
      const query = rawCode.trim();
      if (!query) return;

      setErrorBanner(null);
      const result = clockInOutByPinOrQr(query);
      if (result.success) {
        setInputCode('');
        if (result.action === 'clock-in') {
          try {
            confetti({
              particleCount: 70,
              spread: 60,
              origin: { y: 0.65 },
              colors: ['#8CE024', '#086938', '#3B82F6']
            });
          } catch {}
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
        setErrorBanner({
          title: 'ID / PIN / QR Not Matched',
          message: result.message
        });
        setTimeout(() => setErrorBanner(null), 5000);
      }
    },
    [clockInOutByPinOrQr]
  );

  // Handle manual Client/Staff ID, 4-digit PIN, or QR token
  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    processScannedOrEnteredCode(inputCode);
  };

  const handleBackNavigation = () => {
    if (!isAuthenticated) {
      setActiveView('onboarding');
      return;
    }
    if (onBack) {
      onBack();
    } else {
      setActiveView('onboarding');
    }
  };

  return (
    <div className={`min-h-full ${isDarkMode ? 'text-slate-100' : 'text-slate-900'} space-y-5 pb-16`}>
      {/* STICKY ALWAYS-VISIBLE TOP NAVIGATION & BACK BAR */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-3.5 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleBackNavigation}
            className="flex items-center gap-2 rounded-xl bg-[#086938] hover:bg-[#06502a] text-white px-4 py-2 text-xs font-black transition-all shadow-md active:scale-95 ring-2 ring-[#82C326]/40 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 text-[#82C326]" />
            <span>{isAuthenticated ? '← Back' : '← Back to QR Page'}</span>
          </button>

          <button
            onClick={() => setActiveView('onboarding')}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:border-emerald-300 transition-all cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5 text-[#086938] dark:text-[#82C326]" />
            <span>QR Gate</span>
          </button>

          {isAuthenticated && currentUser.role !== 'member' && (
            <button
              onClick={() => setIsStaffQrModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 text-xs font-bold text-[#086938] dark:text-[#82C326] transition-all cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>My Staff QR Pass</span>
            </button>
          )}

          <button
            onClick={() => setActiveView('login')}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-2 text-xs font-bold text-[#086938] dark:text-[#82C326] hover:bg-emerald-100 transition-all cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Login to Portal</span>
          </button>
        </div>

        {/* Center Status */}
        <div className="flex items-center gap-2 rounded-full border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 text-xs font-bold text-[#086938] dark:text-[#82C326]">
          <span className="h-2 w-2 rounded-full bg-[#82C326] animate-pulse" />
          <span>Clients & Staff QR/PIN Gate Active</span>
        </div>

        {/* Right Tabs & Theme */}
        <div className="flex items-center gap-2">
          {isAuthenticated && (
            <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
              <button
                onClick={() => setActiveTab('station')}
                className={`rounded-lg px-3 py-1.5 transition-all cursor-pointer ${
                  activeTab === 'station'
                    ? 'bg-white dark:bg-slate-900 text-[#086938] dark:text-[#82C326] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Scanner Station
              </button>
              <button
                onClick={() => setActiveTab('digital-pass')}
                className={`rounded-lg px-3 py-1.5 transition-all cursor-pointer ${
                  activeTab === 'digital-pass'
                    ? 'bg-white dark:bg-slate-900 text-[#086938] dark:text-[#82C326] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Client QR Pass
              </button>
            </div>
          )}

          <button
            onClick={toggleDarkMode}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-700 dark:text-slate-300 hover:border-[#82C326] transition-all cursor-pointer"
            title="Toggle Dark / Light Theme"
          >
            {isDarkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {errorBanner && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-4 text-rose-800 dark:text-rose-200 shadow-md flex items-center gap-3">
          <div className="rounded-xl bg-rose-200 text-rose-800 p-2">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold">{errorBanner.title}</p>
            <p className="text-xs opacity-90 mt-0.5">{errorBanner.message}</p>
          </div>
        </div>
      )}

      {/* Main Tab Content */}
      {activeTab === 'digital-pass' && isAuthenticated ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Client Digital Pass & Cryptographic Key
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Encrypted QR code & 4-digit PIN for authorized front desk scanning.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('station')}
              className="text-xs font-bold text-[#086938] dark:text-[#82C326] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Go to Scan Terminal</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <ClientQrGenerator initialMemberId={selectedMember?.id} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Viewfinder + Unified Client/Staff PIN/QR Form */}
          <div className="lg:col-span-7 space-y-4">
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-6 text-white shadow-xl">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-4">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#82C326] opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#82C326]" />
                  </span>
                  <span className="font-bold text-white font-mono uppercase tracking-wider">
                    Optical Scanner • Clients & Staff Gate
                  </span>
                </div>
                <span className="font-mono text-emerald-400 text-[11px] bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/40">
                  Ready: 60 FPS
                </span>
              </div>

              <div className="my-3">
                <LiveQrCameraScanner
                  onScan={processScannedOrEnteredCode}
                  disabled={!isAuthenticated || isProcessing}
                />
              </div>

              {/* Direct One-Tap Gate Punch for Selected Client */}
              {selectedMember ? (
                <div className="mt-4 rounded-2xl bg-white/5 border border-white/10 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        src={selectedMember.profilePhoto}
                        name={selectedMember.fullName}
                        className="h-11 w-11 rounded-full ring-2 ring-[#82C326]"
                        textClassName="text-sm"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-extrabold text-white">
                            {selectedMember.fullName}
                          </h4>
                          {selectedMember.pin && (
                            <span className="rounded bg-[#82C326] px-1.5 py-0.2 text-[9px] font-black text-[#086938] font-mono">
                              PIN: {selectedMember.pin}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">
                          {selectedMember.memberNumber} • Status:{' '}
                          <strong className={isCheckedIn ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                            {isCheckedIn ? 'Currently Inside' : 'Checked Out'}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handlePunchMember(selectedMember)}
                      disabled={isProcessing}
                      className={`flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-black text-white shadow-lg transition-all active:scale-95 cursor-pointer ${
                        isCheckedIn
                          ? 'bg-rose-600 hover:bg-rose-700'
                          : 'bg-[#086938] hover:bg-[#064e29] ring-1 ring-[#82C326]'
                      }`}
                    >
                      <Flame className="h-4 w-4 text-[#82C326]" />
                      <span>{isCheckedIn ? 'Scan Clock-Out' : 'Scan Clock-In'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl bg-white/5 border border-white/10 p-4 text-center text-xs text-slate-300">
                  No clients onboarded yet. Staff can clock in/out using their Staff Code or PIN below, or select a Staff Badge on the right.
                </div>
              )}
            </div>

            {/* Unified Client & Staff PIN / ID / QR Token Input */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <form onSubmit={handleCodeSubmit} className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Client / Staff Code, 4-Digit PIN, or Encrypted QR Token
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={inputCode}
                      onChange={e => setInputCode(e.target.value)}
                      placeholder="Enter Client/Staff ID, 4-digit PIN, or paste encrypted QR token..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2.5 pl-10 pr-4 text-xs font-bold text-slate-900 dark:text-white focus:border-[#086938] focus:outline-none focus:ring-2 focus:ring-[#82C326]/30"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#086938] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#064e29] transition-all shadow-xs cursor-pointer"
                  >
                    Clock In / Out
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Right Column: Switch between Clients & Staff Quick Clock + Logs */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-[11px] font-bold">
                  <button
                    onClick={() => setDirectoryTab('clients')}
                    className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                      directoryTab === 'clients'
                        ? 'bg-white dark:bg-slate-900 text-[#086938] dark:text-[#82C326] shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    Clients ({members.length})
                  </button>
                  <button
                    onClick={() => setDirectoryTab('staff')}
                    className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                      directoryTab === 'staff'
                        ? 'bg-white dark:bg-slate-900 text-[#086938] dark:text-[#82C326] shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    Staff Badges ({staffUsers.length})
                  </button>
                </div>

                <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded-full">
                  Tap to Clock
                </span>
              </div>

              {directoryTab === 'clients' ? (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {members.slice(0, 8).map(m => {
                    const isCur = m.id === selectedMemberId;
                    return (
                      <div
                        key={m.id}
                        onClick={() => setSelectedMemberId(m.id)}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border p-2.5 transition-all ${
                          isCur
                            ? 'border-[#086938] dark:border-[#82C326] bg-emerald-50/60 dark:bg-emerald-950/40'
                            : 'border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            src={m.profilePhoto}
                            name={m.fullName}
                            className="h-8 w-8 rounded-full"
                            textClassName="text-[11px]"
                          />
                          <div>
                            <p className="text-xs font-extrabold text-slate-900 dark:text-white">{m.fullName}</p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                              {m.memberNumber}{m.pin ? ` • PIN ${m.pin}` : ''}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                            m.isCurrentlyCheckedIn
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                              : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {m.isCurrentlyCheckedIn ? 'Inside' : 'Out'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {staffUsers.map(u => (
                    <div
                      key={u.id}
                      onClick={() => handlePunchStaff(u.id)}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-2.5 hover:border-[#82C326] transition-all"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{u.name}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {u.staffCode || 'Staff'}{u.pin ? ` • PIN ${u.pin}` : ''} • {u.role.replace('_', ' ')}
                        </p>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[9px] font-black uppercase shrink-0 ${
                          u.isCurrentlyClockedIn
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {u.isCurrentlyClockedIn ? 'Clocked In' : 'Clock In →'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Attendance & Staff Clock Feed */}
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {directoryTab === 'staff' ? 'Recent Staff Clock Logs' : 'Recent Client Check-Ins'}
                </h4>
                <span className="text-xs font-bold text-[#086938] dark:text-[#82C326]">
                  Live Sync
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto pr-1">
                {directoryTab === 'staff'
                  ? staffClockHistory.slice(0, 6).map(rec => (
                      <div key={rec.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-slate-800 dark:text-slate-200">{rec.userName}</p>
                          <p className="text-[10px] text-slate-500 font-mono">
                            {rec.staffCode} • {rec.method}
                          </p>
                        </div>
                        <div className="text-right font-mono text-[11px]">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">{rec.clockInTime}</span>
                          {rec.clockOutTime && (
                            <p className="text-[10px] text-slate-400">Out: {rec.clockOutTime}</p>
                          )}
                        </div>
                      </div>
                    ))
                  : attendance.slice(0, 6).map(record => (
                      <div key={record.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-slate-800 dark:text-slate-200">{record.memberName}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {record.memberNumber} • {record.workoutType || 'Workout Session'}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-mono font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                            {record.checkInTime}
                          </span>
                          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                            {record.checkOutTime ? `Out: ${record.checkOutTime}` : 'Inside'}
                          </p>
                        </div>
                      </div>
                    ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Always-Visible Floating Back Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={handleBackNavigation}
          className="flex items-center gap-2 rounded-2xl bg-[#086938] hover:bg-[#06502a] text-white px-4 py-2.5 text-xs font-black shadow-xl shadow-emerald-950/40 border border-[#82C326]/60 active:scale-95 transition-all cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 text-[#82C326]" />
          <span>{isAuthenticated ? '← Back' : '← Back to QR Page'}</span>
        </button>
      </div>

      {/* Celebratory Clock-In / Clock-Out Confirmation Pop-Up that returns to QR Code Front Page */}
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
        onDone={handlePopupComplete}
        onGoToLogin={handleGoToLogin}
      />
    </div>
  );
};
