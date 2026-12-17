import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { verifyAndDecryptToken } from '../../utils/qrSecurity';
import { getLocalDateStr } from '../../utils/attendanceUtils';
import { UserAvatar } from '../common/UserAvatar';
import {
  QrCode,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Search,
  Check,
  Flame,
  Award,
  Calendar,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
  Zap,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface CheckInOutStationProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CheckInOutStation: React.FC<CheckInOutStationProps> = ({ isOpen, onClose }) => {
  const {
    members,
    attendance,
    checkInMember,
    checkOutMember
  } = useApp();

  const [selectedMemberNumber, setSelectedMemberNumber] = useState(members[0]?.memberNumber || '');
  const [encryptedScanInput, setEncryptedScanInput] = useState('');
  const [showEncryptedInput, setShowEncryptedInput] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  if (!isOpen) return null;

  const currentMember = members.find(
    m => m.memberNumber === selectedMemberNumber || m.id === selectedMemberNumber
  ) || members[0];

  if (!currentMember) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3 shadow-2xl">
          <QrCode className="h-10 w-10 text-[#086938] mx-auto" />
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            No Registered Clients Yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Register a client via Coach Hub or Quick Action first before scanning check-ins.
          </p>
          <button
            onClick={onClose}
            className="rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            Close Station
          </button>
        </div>
      </div>
    );
  }

  const handleProcessEncryptedScan = (rawScanText: string) => {
    let token = rawScanText.trim();
    if (!token) return;

    // Extract token if user pasted full URL
    if (token.includes('token=')) {
      const match = token.match(/token=([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        token = match[1];
      }
    }

    const verification = verifyAndDecryptToken(token);
    if (!verification.valid || !verification.payload) {
      setFeedback({
        type: 'error',
        message: `Decryption Error: ${verification.error || 'Invalid or expired security token'}`
      });
      return;
    }

    const matchedMember = members.find(
      m => m.id === verification.payload?.memberId || m.memberNumber === verification.payload?.memberNumber
    );

    if (!matchedMember) {
      setFeedback({
        type: 'error',
        message: `Token member ID "${verification.payload.memberNumber}" not found in database.`
      });
      return;
    }

    setSelectedMemberNumber(matchedMember.memberNumber);

    // Punch in or out
    if (matchedMember.isCurrentlyCheckedIn) {
      const res = checkOutMember(matchedMember.id);
      setFeedback({
        type: 'success',
        message: `Verified & Decrypted: Checked OUT ${matchedMember.fullName} (${matchedMember.memberNumber}).`
      });
    } else {
      const res = checkInMember(matchedMember.id);
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#8CE024', '#15803D', '#3B82F6']
        });
      } catch {}
      setFeedback({
        type: 'success',
        message: `Verified & Decrypted: Checked IN ${matchedMember.fullName} (${matchedMember.memberNumber}) to Gym Floor.`
      });
    }
    setEncryptedScanInput('');
  };

  const handleCheckIn = () => {
    if (!currentMember) return;
    const res = checkInMember(currentMember.id);
    if (res.success) {
      setFeedback({ type: 'success', message: res.message });
    } else {
      setFeedback({ type: 'error', message: res.message });
    }
  };

  const handleCheckOut = () => {
    if (!currentMember) return;
    const res = checkOutMember(currentMember.id);
    if (res.success) {
      setFeedback({ type: 'success', message: res.message });
    } else {
      setFeedback({ type: 'error', message: res.message });
    }
  };

  const isCheckedIn = currentMember?.isCurrentlyCheckedIn;
  const todayStr = getLocalDateStr();
  const todayVisitsCount = attendance.filter(
    a =>
      a.date === todayStr &&
      (a.memberId === currentMember.id || a.memberNumber === currentMember.memberNumber)
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4 backdrop-blur-xs">
      <div className="relative w-full h-full overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col justify-between">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-800/95 px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#15803D] p-2 text-white">
              <QrCode className="h-5 w-5 text-[#8CE024]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Front Desk Check In / Check Out Station
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Instant QR identification, subscription validation & duration calculation
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Member Quick Selector & Encrypted Scanner Bar */}
        <div className="border-b border-slate-100 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/20 px-6 py-3 space-y-2">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto flex-1">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">Select Member:</span>
              <select
                value={currentMember?.memberNumber}
                onChange={e => {
                  setSelectedMemberNumber(e.target.value);
                  setFeedback(null);
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:border-[#15803D] focus:outline-none"
              >
                {members.map(m => (
                  <option key={m.id} value={m.memberNumber}>
                    {m.fullName} ({m.memberNumber}) — {m.currentPlanName} [{m.isCurrentlyCheckedIn ? 'Currently Inside' : 'Away'}]
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setShowEncryptedInput(prev => !prev)}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-[#15803D] dark:text-[#82C326] hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors shrink-0"
            >
              <Zap className="h-3.5 w-3.5 text-[#8CE024]" />
              <span>{showEncryptedInput ? 'Hide Decryption Bar' : 'Scan / Paste Encrypted QR'}</span>
            </button>
          </div>

          {/* Expandable Encrypted Scanner Bar */}
          {showEncryptedInput && (
            <div className="flex items-center gap-2 pt-1 animate-fadeIn">
              <input
                type="text"
                value={encryptedScanInput}
                onChange={e => setEncryptedScanInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    handleProcessEncryptedScan(encryptedScanInput);
                  }
                }}
                placeholder="Paste encrypted check-in URL or scan hardware barcode..."
                className="flex-1 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#8CE024]/40"
              />
              <button
                onClick={() => handleProcessEncryptedScan(encryptedScanInput)}
                className="rounded-xl bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#166534] transition-all shrink-0"
              >
                Verify & Punch
              </button>
            </div>
          )}
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`mx-6 mt-4 flex items-center gap-2 rounded-xl p-3 text-xs font-bold ${
              feedback.type === 'success'
                ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                : 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Main Station Card matching Prototype Layout */}
        <div className="p-6 space-y-6">
          {/* Member Identity Banner */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4">
            <div className="flex items-center gap-4">
              <UserAvatar
                src={currentMember?.profilePhoto}
                name={currentMember?.fullName || 'Member'}
                className="h-16 w-16 rounded-full ring-3 ring-[#15803D]"
                textClassName="text-lg"
              />
              <div>
                <h4 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {currentMember?.fullName}
                </h4>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2.5 py-0.5 text-xs font-bold text-[#15803D] dark:text-[#82C326]">
                    {currentMember?.currentPlanName}
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {currentMember?.memberNumber}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Trainer: {currentMember?.trainerName || 'Self-Guided'} • Goal: {currentMember?.fitnessGoal}
                </p>
              </div>
            </div>

            {/* QR preview */}
            <div className="flex flex-col items-center bg-white dark:bg-slate-800 p-2 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <QrCode className="h-12 w-12 text-[#0B2A20] dark:text-[#8CE024]" />
              <span className="text-[9px] font-mono text-slate-400 mt-0.5">MEMBER QR</span>
            </div>
          </div>

          {/* Time Displays */}
          <div className="grid grid-cols-2 gap-4">
            {/* Check In Time Box */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 p-4 text-center shadow-xs">
              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                Check In Time
              </span>
              <p className="mt-1 text-xl sm:text-2xl font-black font-mono text-slate-800 dark:text-slate-100">
                {isCheckedIn ? currentMember.lastCheckInTime : '--:--:--'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isCheckedIn ? new Date().toLocaleDateString() : 'No active session'}
              </p>
            </div>

            {/* Check Out Time Box */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 p-4 text-center shadow-xs">
              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                Check Out Time
              </span>
              <p className="mt-1 text-xl sm:text-2xl font-black font-mono text-slate-800 dark:text-slate-100">
                {currentMember.lastCheckOutTime || '--:--:--'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {currentMember.lastCheckOutTime ? 'Session logged' : 'In Progress / Pending'}
              </p>
            </div>
          </div>

          {/* Big Action Buttons */}
          <div className="grid grid-cols-2 gap-4 pt-1">
            <button
              onClick={handleCheckIn}
              disabled={isCheckedIn}
              className={`flex items-center justify-center gap-2 rounded-xl py-3.5 px-4 text-sm font-extrabold shadow-md transition-all ${
                isCheckedIn
                  ? 'cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-400 shadow-none'
                  : 'bg-[#15803D] hover:bg-[#166534] text-white shadow-emerald-700/20 active:scale-95'
              }`}
            >
              <CheckCircle2 className="h-5 w-5 text-[#8CE024]" />
              <span>Check In</span>
            </button>

            <button
              onClick={handleCheckOut}
              disabled={!isCheckedIn}
              className={`flex items-center justify-center gap-2 rounded-xl py-3.5 px-4 text-sm font-extrabold shadow-md transition-all ${
                !isCheckedIn
                  ? 'cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-400 shadow-none'
                  : 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-700/20 active:scale-95'
              }`}
            >
              <XCircle className="h-5 w-5" />
              <span>Check Out</span>
            </button>
          </div>

          {/* Summary Row */}
          <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-center text-xs">
            <div>
              <span className="text-slate-400 font-medium">Today's Visits:</span>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{todayVisitsCount}</p>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Workout Streak:</span>
              <p className="text-sm font-bold text-orange-600 dark:text-orange-400">🔥 {currentMember.workoutStreak} Days</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 px-6 py-3 text-xs text-slate-500 dark:text-slate-400">
          <span>Membership Status: <strong className="text-slate-700 dark:text-slate-200">{currentMember?.status}</strong> ({currentMember?.daysRemaining} days left)</span>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-200 dark:bg-slate-700 px-4 py-1.5 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
