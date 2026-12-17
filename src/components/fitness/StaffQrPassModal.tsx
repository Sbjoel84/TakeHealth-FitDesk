import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { generateQrSvgString } from '../../utils/qrSecurity';
import { TakeHealthLogo } from '../common/TakeHealthLogo';
import {
  X,
  QrCode,
  Clock,
  KeyRound,
  CheckCircle2,
  ShieldCheck,
  History
} from 'lucide-react';

interface StaffQrPassModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StaffQrPassModal: React.FC<StaffQrPassModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, toggleStaffClock, staffClockHistory } = useApp();
  const [qrSvg, setQrSvg] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const staffCode = currentUser.staffCode || 'THS-100';
  const staffPin = currentUser.pin || '1000';
  const qrPayload =
    currentUser.staffQrValue ||
    `TH-FITDESK:STAFF:${staffCode}:${currentUser.name.toUpperCase().replace(/\s+/g, '_')}`;

  useEffect(() => {
    if (!isOpen) return;
    generateQrSvgString(qrPayload, { darkColor: '#0B2A20' })
      .then(svg => setQrSvg(svg))
      .catch(() => {});
  }, [isOpen, qrPayload]);

  if (!isOpen) return null;

  const myHistory = staffClockHistory.filter(
    r => r.userId === currentUser.id || r.staffCode === staffCode
  );

  const handleClockToggle = () => {
    const res = toggleStaffClock(currentUser.id, 'QR');
    setFeedback(res.message);
    setTimeout(() => setFeedback(null), 5000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-4xl max-h-[95vh] overflow-y-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-2xl text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <TakeHealthLogo variant="light" size="sm" showSlogan={false} />
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Staff Personalised QR & Clock-In Pass
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scan at front turnstile or use your 4-digit PIN for shift clock-in / clock-out
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-slate-100 dark:bg-slate-800 p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {feedback && (
          <div className="mb-5 rounded-2xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 p-3.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#086938] dark:text-[#82C326] shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Left: Staff QR Badge & PIN */}
          <div className="md:col-span-5 rounded-3xl border border-emerald-700/40 bg-gradient-to-br from-[#0B2A20] via-[#0E3D2E] to-[#086938] p-6 text-white flex flex-col items-center text-center justify-between shadow-xl">
            <div className="w-full flex items-center justify-between text-xs">
              <span className="rounded-full bg-[#82C326] px-2.5 py-0.5 text-[10px] font-black uppercase text-[#086938]">
                {currentUser.role.replace('_', ' ')}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                  currentUser.isCurrentlyClockedIn
                    ? 'bg-emerald-900/80 border-emerald-400 text-[#82C326]'
                    : 'bg-slate-900/70 border-slate-600 text-slate-300'
                }`}
              >
                {currentUser.isCurrentlyClockedIn ? 'ON SHIFT' : 'OFF SHIFT'}
              </span>
            </div>

            <div className="my-5 rounded-2xl bg-white p-4 shadow-xl ring-4 ring-[#82C326]/50">
              {qrSvg ? (
                <div
                  className="h-44 w-44 [&>svg]:h-full [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              ) : (
                <QrCode className="h-44 w-44 text-[#0B2A20]" />
              )}
            </div>

            <div className="w-full space-y-2">
              <p className="text-base font-black text-white">{currentUser.name}</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-emerald-950/70 border border-emerald-700/40 p-2.5">
                  <span className="text-[10px] uppercase text-emerald-300 font-bold block">Staff Code</span>
                  <span className="font-mono font-black text-white">{staffCode}</span>
                </div>
                <div className="rounded-xl bg-emerald-950/70 border border-emerald-700/40 p-2.5">
                  <span className="text-[10px] uppercase text-emerald-300 font-bold block">Clock PIN</span>
                  <span className="font-mono font-black text-[#82C326] flex items-center justify-center gap-1">
                    <KeyRound className="h-3 w-3" />
                    {staffPin}
                  </span>
                </div>
              </div>

              <button
                onClick={handleClockToggle}
                className={`mt-3 w-full rounded-xl py-3 text-xs font-black transition-all shadow-lg cursor-pointer active:scale-95 ${
                  currentUser.isCurrentlyClockedIn
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-[#82C326] hover:bg-[#93d92f] text-[#086938]'
                }`}
              >
                {currentUser.isCurrentlyClockedIn ? 'Clock Out of Shift Now' : 'Clock In to Shift Now'}
              </button>
            </div>
          </div>

          {/* Right: Shift Details & Clock History */}
          <div className="md:col-span-7 space-y-4 flex flex-col">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4">
                <span className="text-[10px] font-bold uppercase text-slate-400">Last Clock-In</span>
                <p className="text-sm font-black text-slate-900 dark:text-white mt-1 font-mono">
                  {currentUser.lastClockInTime || 'Not clocked in today'}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4">
                <span className="text-[10px] font-bold uppercase text-slate-400">Department</span>
                <p className="text-sm font-black text-[#086938] dark:text-[#82C326] mt-1">
                  {currentUser.departmentName || 'TakeHealth Operations'}
                </p>
              </div>
            </div>

            <div className="flex-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
                  <History className="h-4 w-4 text-[#086938] dark:text-[#82C326]" />
                  My Shift Clock-In & Clock-Out History
                </span>
                <span className="text-[10px] font-bold text-slate-500">
                  {myHistory.length} Records
                </span>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {myHistory.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No clock records yet. Click "Clock In to Shift Now" or scan your QR badge at the gate.
                  </div>
                ) : (
                  myHistory.map(rec => (
                    <div key={rec.id} className="px-4 py-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-[#086938] dark:text-[#82C326]" />
                          <span>{rec.date}</span>
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono">
                            {rec.method}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                          In: {rec.clockInTime} {rec.clockOutTime ? `• Out: ${rec.clockOutTime}` : '• Active Shift'}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          rec.clockOutTime
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {rec.clockOutTime
                          ? rec.durationMinutes
                            ? `${Math.round(rec.durationMinutes / 60)}h ${rec.durationMinutes % 60}m`
                            : 'Completed'
                          : 'Active'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#086938] dark:text-[#82C326] shrink-0" />
              <span>Your Staff QR code and 4-digit PIN work both on the Front Page kiosk and the Reception Turnstile Scanner.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
