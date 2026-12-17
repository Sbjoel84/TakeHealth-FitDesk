import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserAvatar } from '../common/UserAvatar';
import { getLocalDateStr } from '../../utils/attendanceUtils';
import {
  ScanLine,
  UserPlus,
  QrCode,
  Users
} from 'lucide-react';

export const ReceptionistDashboard: React.FC = () => {
  const {
    members,
    attendance,
    checkInMember,
    checkOutMember,
    setIsCheckInOutModalOpen,
    setIsQuickActionModalOpen
  } = useApp();

  const [inputCode, setInputCode] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const todayStr = getLocalDateStr();
  const checkInsToday = attendance.filter(a => a.date === todayStr && a.status === 'present').length;
  const currentlyInside = members.filter(m => m.isCurrentlyCheckedIn).length;
  const activeMembersCount = members.filter(m => m.status === 'Active' || m.status === 'Expiring Soon').length;
  const expiringSoonCount = members.filter(m => m.daysRemaining <= 3).length;

  const handleManualScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCode.trim()) return;

    const query = inputCode.trim().toLowerCase();
    const match = members.find(
      m =>
        m.memberNumber.toLowerCase() === query ||
        (m.pin && m.pin === inputCode.trim()) ||
        m.fullName.toLowerCase().includes(query)
    );

    if (!match) {
      setFeedback({ type: 'error', message: `No registered member found matching "${inputCode}".` });
      return;
    }

    if (match.isCurrentlyCheckedIn) {
      const res = checkOutMember(match.id);
      setFeedback({ type: res.success ? 'success' : 'error', message: res.message });
    } else {
      const res = checkInMember(match.id);
      setFeedback({ type: res.success ? 'success' : 'error', message: res.message });
    }
    setInputCode('');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Front Desk & Reception Command Station
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Rapid contactless QR check-ins, subscription validation, duplicate prevention & new walk-ins
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCheckInOutModalOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-[#0B2A20] px-4 py-2 text-xs font-bold text-white hover:bg-[#124233] cursor-pointer"
          >
            <QrCode className="h-4 w-4 text-[#8CE024]" />
            <span>Interactive Scanner UI</span>
          </button>

          <button
            onClick={() => setIsQuickActionModalOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534] cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            <span>Register Walk-in</span>
          </button>
        </div>
      </div>

      {/* 4 Live Reception KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <span className="text-xs font-bold text-slate-400">Today's Check-ins</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">{checkInsToday}</p>
          <p className="text-[11px] font-bold text-[#15803D] dark:text-[#82C326] mt-1">Live date: {todayStr}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <span className="text-xs font-bold text-slate-400">Currently Inside</span>
          <p className="text-3xl font-black text-blue-600 dark:text-blue-400 mt-1">{currentlyInside}</p>
          <p className="text-[11px] font-medium text-slate-400 mt-1">Active floor sessions</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <span className="text-xs font-bold text-slate-400">Active Members</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">{activeMembersCount}</p>
          <p className="text-[11px] font-medium text-slate-400 mt-1">{members.length} total registered</p>
        </div>

        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 p-4 shadow-xs">
          <span className="text-xs font-bold text-rose-700 dark:text-rose-400">Expiring (≤3 Days)</span>
          <p className="text-3xl font-black text-rose-900 dark:text-rose-300 mt-1">{expiringSoonCount}</p>
          <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-1">Requires renewal follow-up</p>
        </div>
      </div>

      {/* Fast Barcode/QR Punch Bar */}
      <div className="rounded-3xl border-2 border-emerald-500/40 bg-emerald-50/30 dark:bg-emerald-950/20 p-6 shadow-sm">
        <div className="w-full max-w-4xl mx-auto text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#15803D] text-white">
            <ScanLine className="h-6 w-6 text-[#8CE024]" />
          </div>
          <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
            Instant Barcode / QR / PIN Punch Input
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Scan member pass or enter Member ID, 4-digit PIN, or full name
          </p>

          <form onSubmit={handleManualScan} className="flex gap-2 pt-2">
            <input
              type="text"
              placeholder="Scan or enter Member ID, 4-digit PIN, or name..."
              value={inputCode}
              onChange={e => setInputCode(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 shadow-xs focus:border-[#15803D] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#15803D] px-6 py-2.5 text-xs sm:text-sm font-extrabold text-white hover:bg-[#166534] shadow-sm cursor-pointer"
            >
              Punch In/Out
            </button>
          </form>

          {feedback && (
            <div
              className={`rounded-xl p-3 text-xs font-bold ${
                feedback.type === 'success'
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
              }`}
            >
              {feedback.message}
            </div>
          )}
        </div>
      </div>

      {/* Desk Queue List */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            Registered Members & Active Floor Sessions
          </h3>
          <span className="text-xs font-bold text-[#15803D] dark:text-[#82C326]">
            {currentlyInside} active on floor
          </span>
        </div>

        {members.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-400">
            <Users className="h-8 w-8 mx-auto opacity-50" />
            <p className="text-sm font-bold text-slate-600 dark:text-slate-300">No members registered yet</p>
            <p className="text-xs">Click "Register Walk-in" above to enroll your first client.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {members.map(m => (
              <div
                key={m.id}
                className={`flex items-center justify-between rounded-2xl border p-3 transition-all ${
                  m.isCurrentlyCheckedIn
                    ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    name={m.fullName}
                    src={m.profilePhoto}
                    sizeClass="h-10 w-10 text-xs"
                    className="ring-2 ring-emerald-500/30"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{m.fullName}</p>
                    <p className="font-mono text-[10px] text-slate-400 truncate">
                      {m.memberNumber} • {m.currentPlanName}
                    </p>
                    <span className="text-[10px] text-slate-500 font-semibold">
                      {m.isCurrentlyCheckedIn ? `Since ${m.lastCheckInTime}` : 'Away'}
                    </span>
                  </div>
                </div>

                <div>
                  {m.isCurrentlyCheckedIn ? (
                    <button
                      onClick={() => checkOutMember(m.id)}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 shadow-xs cursor-pointer"
                    >
                      Check Out
                    </button>
                  ) : (
                    <button
                      onClick={() => checkInMember(m.id)}
                      className="rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#166534] shadow-xs cursor-pointer"
                    >
                      Check In
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
