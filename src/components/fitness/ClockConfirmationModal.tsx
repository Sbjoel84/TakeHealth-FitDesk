import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Sparkles, LogIn, AlertTriangle, Volume2 } from 'lucide-react';
import { playLowCycleAlertBeep } from '../../utils/audioAlerts';

interface ClockConfirmationModalProps {
  isOpen: boolean;
  action: 'clock-in' | 'clock-out';
  entityType: 'client' | 'staff';
  name: string;
  code?: string;
  message?: string;
  lowCycleDaysRemaining?: number;
  lateMinutes?: number;
  countdownSeconds?: number;
  onDone: () => void;
  onGoToLogin?: () => void;
}

export const ClockConfirmationModal: React.FC<ClockConfirmationModalProps> = ({
  isOpen,
  action,
  entityType,
  name,
  code,
  message,
  lowCycleDaysRemaining,
  lateMinutes,
  countdownSeconds = 4,
  onDone,
  onGoToLogin
}) => {
  const [secondsLeft, setSecondsLeft] = useState(countdownSeconds);

  useEffect(() => {
    if (!isOpen) return;
    setSecondsLeft(countdownSeconds);

    const interval = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          onDone();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, countdownSeconds, onDone]);

  if (!isOpen) return null;

  const isClockIn = action === 'clock-in';
  const showLowCycleAlert =
    entityType === 'client' &&
    typeof lowCycleDaysRemaining === 'number' &&
    lowCycleDaysRemaining <= 5;
  const showLateBanner =
    entityType === 'staff' && isClockIn && typeof lateMinutes === 'number' && lateMinutes > 0;
  const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 p-7 sm:p-8 text-center shadow-2xl space-y-5">
        {/* Emblem */}
        <div
          className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full shadow-lg ${
            isClockIn
              ? 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326] ring-4 ring-[#82C326]/40'
              : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400 ring-4 ring-blue-400/30'
          }`}
        >
          <CheckCircle2 className="h-11 w-11" />
        </div>

        {/* Title & Badge */}
        <div className="space-y-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-wider ${
              isClockIn
                ? 'bg-[#82C326]/20 text-[#086938] dark:text-[#82C326]'
                : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{entityType === 'staff' ? 'Staff Attendance' : 'Client Attendance'}</span>
          </span>

          <h2 className="text-2xl font-black text-slate-900 dark:text-white leading-tight">
            {isClockIn ? 'Hurray! You are Clocked In' : 'Great Session! You are Clocked Out'}
          </h2>

          <p className="text-sm font-bold text-[#086938] dark:text-[#82C326]">
            {name} {code ? `(${code})` : ''}
          </p>

          {message && (
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {message}
            </p>
          )}
        </div>

        {/* Low Billing Cycle Alert (<= 5 Days Remaining) */}
        {showLowCycleAlert && (
          <div className="rounded-2xl border-2 border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50 p-3.5 text-left text-xs space-y-1.5 animate-pulse">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-black text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                Low Billing Cycle Alert
              </span>
              <button
                type="button"
                onClick={() => playLowCycleAlertBeep()}
                className="flex items-center gap-1 rounded-lg bg-amber-200/80 dark:bg-amber-900/60 px-2 py-0.5 text-[10px] font-black text-amber-900 dark:text-amber-200 cursor-pointer"
              >
                <Volume2 className="h-3 w-3" />
                <span>Beep</span>
              </button>
            </div>
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              Only <strong>{lowCycleDaysRemaining}</strong>{' '}
              {lowCycleDaysRemaining === 1 ? 'day' : 'days'} remaining on your package. Please renew at reception to avoid interruption.
            </p>
          </div>
        )}

        {/* Staff Late Arrival Notice */}
        {showLateBanner && (
          <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200 font-semibold flex items-center justify-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>Logged as Late Arrival (+{lateMinutes} min after shift start)</span>
          </div>
        )}

        {/* Timestamp & Auto-Return Countdown */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs space-y-1">
          <div className="flex items-center justify-center gap-2 font-mono font-bold text-slate-800 dark:text-slate-200">
            <Clock className="h-4 w-4 text-[#086938] dark:text-[#82C326]" />
            <span>Recorded at {timeNow}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Returning to QR Code page in <strong className="text-slate-900 dark:text-white">{secondsLeft}s</strong> for the next person...
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2.5 pt-1">
          <button
            onClick={onDone}
            className="w-full rounded-xl bg-[#086938] hover:bg-[#064e29] py-3 text-xs sm:text-sm font-black text-white shadow-md transition-all cursor-pointer active:scale-95"
          >
            Done — Ready for Next Person
          </button>

          {onGoToLogin && (
            <button
              onClick={onGoToLogin}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#82C326] transition-all cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#086938] dark:text-[#82C326]" />
              <span>Want to view your portal? Go to Login</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
