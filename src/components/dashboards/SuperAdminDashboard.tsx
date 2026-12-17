import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserAvatar } from '../common/UserAvatar';
import { getLocalDateStr } from '../../utils/attendanceUtils';
import {
  Users,
  Dumbbell,
  CreditCard,
  QrCode,
  Calendar,
  Clock,
  TrendingUp,
  RefreshCw,
  Crown,
  Building2,
  Receipt,
  Truck,
  Wrench,
  FileText,
  Paperclip,
  SlidersHorizontal,
  UserPlus,
  CheckCircle2,
  Activity,
  AlertTriangle,
  Bell
} from 'lucide-react';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function formatCompactNaira(amount: number): string {
  if (amount >= 1_000_000) return `₦${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 1_000) return `₦${(amount / 1_000).toFixed(1)}k`;
  return `₦${amount.toLocaleString()}`;
}

export const SuperAdminDashboard: React.FC = () => {
  const {
    currentUser,
    users,
    members,
    plans,
    cycles,
    attendance,
    staffClockHistory,
    requests,
    expenses,
    inventory,
    reports,
    auditLogs,
    reviewDepartmentReport,
    runDailyAttendanceAudit,
    setActiveView,
    setSelectedMemberId,
    setIsCheckInOutModalOpen
  } = useApp();

  const [revenueRange, setRevenueRange] = useState<'This Month' | 'Last Month' | 'Year to Date'>('This Month');
  const [auditSentBanner, setAuditSentBanner] = useState<string | null>(null);

  const todayStr = getLocalDateStr();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // Live Member KPIs
  const activeMembersList = useMemo(
    () => members.filter(m => m.status === 'Active' || m.status === 'Expiring Soon'),
    [members]
  );
  const totalActiveMembers = activeMembersList.length;
  const currentlyWorkingOut = useMemo(
    () => members.filter(m => m.isCurrentlyCheckedIn).length,
    [members]
  );

  // Live Attendance Today
  const todayAttendance = useMemo(
    () => attendance.filter(a => a.date === todayStr),
    [attendance, todayStr]
  );
  const checkInsToday = todayAttendance.filter(a => a.status === 'present').length;
  const checkOutsToday = todayAttendance.filter(a => a.status === 'present' && Boolean(a.checkOutTime)).length;
  const absentToday = todayAttendance.filter(a => a.status === 'absent').length;
  const holidayToday = todayAttendance.filter(a => a.status === 'holiday').length;
  const attendanceRateToday = totalActiveMembers > 0
    ? Math.min(100, Math.round((checkInsToday / totalActiveMembers) * 100))
    : 0;

  // Live Upcoming Renewals (daysRemaining <= 7)
  const upcomingRenewals = useMemo(
    () =>
      members
        .filter(m => m.daysRemaining <= 7)
        .sort((a, b) => a.daysRemaining - b.daysRemaining),
    [members]
  );
  const expiringTomorrowCount = upcomingRenewals.filter(m => m.daysRemaining <= 1).length;

  // Live Revenue Calculation from Membership Cycles
  const filteredCycles = useMemo(() => {
    return cycles.filter(c => {
      const dt = new Date(c.startDate || c.createdAt);
      if (Number.isNaN(dt.getTime())) return true;
      if (revenueRange === 'This Month') {
        return dt.getFullYear() === currentYear && dt.getMonth() === currentMonth;
      }
      if (revenueRange === 'Last Month') {
        const lastMonthDate = new Date(currentYear, currentMonth - 1, 1);
        return dt.getFullYear() === lastMonthDate.getFullYear() && dt.getMonth() === lastMonthDate.getMonth();
      }
      return dt.getFullYear() === currentYear;
    });
  }, [cycles, revenueRange, currentYear, currentMonth]);

  const totalRevenueRange = useMemo(
    () => filteredCycles.reduce((sum, c) => sum + (Number(c.amountPaid) || 0), 0),
    [filteredCycles]
  );
  const totalRevenueMtd = useMemo(
    () =>
      cycles
        .filter(c => {
          const dt = new Date(c.startDate || c.createdAt);
          return !Number.isNaN(dt.getTime()) && dt.getFullYear() === currentYear && dt.getMonth() === currentMonth;
        })
        .reduce((sum, c) => sum + (Number(c.amountPaid) || 0), 0),
    [cycles, currentYear, currentMonth]
  );

  // Live Revenue Buckets across 7 intervals for SVG trend chart
  const revenueTrendPoints = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0, 0, 0];
    filteredCycles.forEach(c => {
      const dt = new Date(c.startDate || c.createdAt);
      const day = Number.isNaN(dt.getTime()) ? 1 : dt.getDate();
      const idx = Math.min(6, Math.floor((day - 1) / 5));
      buckets[idx] += Number(c.amountPaid) || 0;
    });
    // Cumulative curve
    let running = 0;
    const cumulative = buckets.map(v => {
      running += v;
      return running;
    });
    const maxVal = Math.max(1, ...cumulative);
    return cumulative.map((val, i) => ({
      x: Math.round((i / 6) * 320),
      y: Math.round(108 - (val / maxVal) * 84),
      val
    }));
  }, [filteredCycles]);

  const linePath = revenueTrendPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const areaPath = `${linePath} L 320 120 L 0 120 Z`;

  // Live Plan Breakdown
  const planBreakdown = useMemo(() => {
    const palette = ['#15803D', '#3B82F6', '#6366F1', '#EC4899', '#F59E0B'];
    const total = Math.max(1, members.length);
    return plans.map((p, idx) => {
      const count = members.filter(m => m.currentPlanId === p.id || m.currentPlanName === p.name).length;
      const pct = members.length > 0 ? Math.round((count / total) * 100) : 0;
      return {
        id: p.id,
        name: p.name,
        count,
        pct,
        color: p.color || palette[idx % palette.length]
      };
    });
  }, [plans, members]);

  // Live Operational Reviewer Counts
  const pendingFinanceTotal = useMemo(
    () => expenses.filter(e => e.status === 'Pending Review').reduce((s, e) => s + (Number(e.amount) || 0), 0),
    [expenses]
  );
  const lowStockCount = useMemo(
    () => inventory.filter(i => i.quantity <= i.reorderLevel).length,
    [inventory]
  );
  const openFacilitiesRequests = useMemo(
    () =>
      requests.filter(
        r =>
          r.assignedSharedService === 'Facilities' &&
          !['Complete', 'Fulfilled', 'Rejected'].includes(r.status)
      ).length,
    [requests]
  );

  const staffUsersList = useMemo(() => users.filter(u => u.role !== 'member'), [users]);
  const staffCount = staffUsersList.length;
  const coachCount = users.filter(u => u.role === 'trainer').length;

  // Live Daily Absenteeism, Staff Late-Coming & 5-Day Low-Cycle Metrics
  const liveOpsAlerts = useMemo(() => {
    const presentIds = new Set(
      todayAttendance.filter(a => a.status === 'present').flatMap(a => [a.memberId, a.memberNumber])
    );
    const absentClientsToday = activeMembersList.filter(
      m => m.joinedDate <= todayStr && !presentIds.has(m.id) && !presentIds.has(m.memberNumber)
    );
    const todayStaffClocks = staffClockHistory.filter(c => c.date === todayStr);
    const clockedStaffIds = new Set(todayStaffClocks.map(c => c.userId));
    const absentStaffToday = staffUsersList.filter(s => !clockedStaffIds.has(s.id));
    const lateStaffToday = todayStaffClocks.filter(c => c.isLate);
    const lowCycleClients = members.filter(m => m.daysRemaining > 0 && m.daysRemaining <= 5);
    return { absentClientsToday, absentStaffToday, lateStaffToday, lowCycleClients };
  }, [activeMembersList, members, staffClockHistory, staffUsersList, todayAttendance, todayStr]);

  const handleRunTodayAudit = () => {
    const res = runDailyAttendanceAudit(todayStr, true);
    setAuditSentBanner(
      `Daily audit dispatched: ${res.absentClients.length} absent clients, ${res.absentStaff.length} absent staff, ${res.lateStaff.length} late staff.`
    );
    setTimeout(() => setAuditSentBanner(null), 5000);
  };

  // Live Peak Hours Heatmap computed from real attendance timestamps
  const heatmapData = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const slotHours = [6, 8, 10, 12, 14, 16, 18, 20];
    const counts = days.map(() => slotHours.map(() => 0));

    attendance.forEach(a => {
      if (a.status !== 'present') return;
      const dt = a.checkInTimestamp ? new Date(a.checkInTimestamp) : new Date(`${a.date}T09:00:00`);
      if (Number.isNaN(dt.getTime())) return;
      const jsDay = dt.getDay(); // 0=Sun..6=Sat
      const dayIdx = jsDay === 0 ? 6 : jsDay - 1;
      const hour = dt.getHours();
      let slotIdx = Math.floor((hour - 6) / 2);
      slotIdx = Math.max(0, Math.min(slotHours.length - 1, slotIdx));
      counts[dayIdx][slotIdx] += 1;
    });

    const maxCount = Math.max(1, ...counts.flat());
    return days.map((day, dIdx) => ({
      day,
      slots: counts[dIdx].map(c => ({
        count: c,
        pct: c === 0 ? 0 : Math.round((c / maxCount) * 100)
      }))
    }));
  }, [attendance]);

  const handleOpenClient = (memberId: string) => {
    setSelectedMemberId(memberId);
    setActiveView('clients');
  };

  const firstName = (currentUser.name || 'Admin').split(' ')[0];
  const monthLabel = now.toLocaleDateString('en-GB', { month: 'short' });
  const maxBar = Math.max(1, checkInsToday, checkOutsToday);

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Dynamic Personalized Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {getTimeGreeting()}, {firstName}
          </h1>
          <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
            Live real-time overview of TakeHealth FitDesk operations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveView('settings')}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#82C326] transition-all shadow-xs cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#15803D] dark:text-[#82C326]" />
            <span>Assign Roles & Pages</span>
          </button>

          <button
            onClick={handleRunTodayAudit}
            className="flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 transition-all shadow-xs cursor-pointer"
          >
            <Bell className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>Run Daily Absence Audit</span>
          </button>

          <button
            onClick={() => setIsCheckInOutModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#166534] transition-all cursor-pointer"
          >
            <QrCode className="h-4 w-4 text-[#8CE024]" />
            <span>Scan Station</span>
          </button>
        </div>
      </div>

      {auditSentBanner && (
        <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 p-3.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#086938] dark:text-[#82C326] shrink-0" />
          <span>{auditSentBanner}</span>
        </div>
      )}

      {/* Live Daily Absenteeism, Staff Punctuality & 5-Day Low-Cycle Alert Bar */}
      {(liveOpsAlerts.absentClientsToday.length > 0 ||
        liveOpsAlerts.absentStaffToday.length > 0 ||
        liveOpsAlerts.lateStaffToday.length > 0 ||
        liveOpsAlerts.lowCycleClients.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setActiveView('attendance')}
            className="text-left rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20 p-3.5 hover:border-rose-400 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-rose-600 dark:text-rose-400">
                Clients Not Yet In Today
              </span>
              <AlertTriangle className="h-4 w-4 text-rose-500" />
            </div>
            <p className="text-xl font-black text-rose-700 dark:text-rose-300 mt-1">
              {liveOpsAlerts.absentClientsToday.length}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
              Open Attendance &amp; Absenteeism Report →
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('attendance')}
            className="text-left rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-3.5 hover:border-amber-400 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-400">
                Staff Late Today
              </span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="text-xl font-black text-amber-700 dark:text-amber-300 mt-1">
              {liveOpsAlerts.lateStaffToday.length}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
              {liveOpsAlerts.lateStaffToday[0]
                ? `${liveOpsAlerts.lateStaffToday[0].userName} (+${liveOpsAlerts.lateStaffToday[0].lateMinutes || 0}m)`
                : 'No late arrivals logged'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('attendance')}
            className="text-left rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-3.5 hover:border-rose-400 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-rose-600 dark:text-rose-400">
                Staff Absent Today
              </span>
              <Users className="h-4 w-4 text-rose-500" />
            </div>
            <p className="text-xl font-black text-rose-700 dark:text-rose-300 mt-1">
              {liveOpsAlerts.absentStaffToday.length}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
              {liveOpsAlerts.absentStaffToday[0]
                ? liveOpsAlerts.absentStaffToday.slice(0, 2).map(s => s.name).join(', ')
                : 'All staff clocked in'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('clients')}
            className="text-left rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 hover:border-amber-500 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-amber-800 dark:text-amber-300">
                Low Billing Cycle (≤ 5 Days)
              </span>
              <Bell className="h-4 w-4 text-amber-600" />
            </div>
            <p className="text-xl font-black text-amber-800 dark:text-amber-200 mt-1">
              {liveOpsAlerts.lowCycleClients.length}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
              {liveOpsAlerts.lowCycleClients[0]
                ? `${liveOpsAlerts.lowCycleClients[0].fullName} (${liveOpsAlerts.lowCycleClients[0].daysRemaining}d left)`
                : 'No urgent renewals'}
            </p>
          </button>
        </div>
      )}

      {/* Incoming Uploaded Staff & Coach Reports Panel */}
      {reports.length > 0 && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="rounded-xl bg-emerald-100 dark:bg-emerald-950 p-2 text-[#15803D] dark:text-[#82C326]">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Incoming Staff & Coach Reports ({reports.length})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Uploaded reports dispatched for executive review
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveView('reports-analytics')}
              className="text-xs font-bold text-[#15803D] dark:text-[#82C326] hover:underline cursor-pointer"
            >
              View All Reports →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {reports.slice(0, 4).map(rep => (
              <div
                key={rep.id}
                className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      {rep.departmentName} • {rep.reportType}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        rep.status === 'Approved'
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-[#15803D] dark:text-[#82C326]'
                          : rep.status === 'Returned'
                          ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                          : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {rep.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Submitted by <strong className="text-slate-800 dark:text-slate-200">{rep.submittedBy}</strong> • {rep.period}
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-2 line-clamp-2">
                    {rep.highlights}
                  </p>
                  {rep.attachmentName && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">
                      <Paperclip className="h-3 w-3 text-[#086938] dark:text-[#82C326]" />
                      {rep.attachmentName} {rep.attachmentSize ? `(${rep.attachmentSize})` : ''}
                    </span>
                  )}
                </div>

                {rep.status === 'Submitted' && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => reviewDepartmentReport(rep.id, 'Approved', 'Reviewed & acknowledged by Super Admin.')}
                      className="rounded-lg bg-[#086938] hover:bg-[#064e29] px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                    >
                      Approve Report
                    </button>
                    <button
                      onClick={() => reviewDepartmentReport(rep.id, 'Returned', 'Please add updated breakdown.')}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Return
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Executive Operations Summary Strip (100% Live Data) */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-[#0B2A20] via-[#0E3D2E] to-[#086938] p-5 text-white shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-emerald-800/80 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#82C326] p-2 text-[#086938]">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                TakeHealth Executive Operations Center
              </h3>
              <p className="text-xs text-emerald-100/80">
                Real-time clinic staffing, revenue ledger, attendance flow, and department queues.
              </p>
            </div>
          </div>

          <button
            onClick={() => setActiveView('clients')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#82C326] hover:bg-[#91d42f] px-3.5 py-2 text-xs font-black text-[#086938] transition-colors cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Enroll Client</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-emerald-800/60 bg-emerald-950/40 p-3.5">
            <div className="flex items-center justify-between text-xs text-emerald-300">
              <span className="font-bold flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#82C326]" />
                Team Accounts
              </span>
            </div>
            <p className="mt-2 text-xl font-black text-white">{staffCount} Staff</p>
            <p className="text-[11px] text-emerald-200/80 mt-0.5">
              {coachCount} Coaches • {members.length} Enrolled Clients
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-800/60 bg-emerald-950/40 p-3.5">
            <div className="flex items-center justify-between text-xs text-emerald-300">
              <span className="font-bold flex items-center gap-1.5">
                <Receipt className="h-3.5 w-3.5 text-[#82C326]" />
                Revenue MTD
              </span>
            </div>
            <p className="mt-2 text-xl font-black text-white">₦{totalRevenueMtd.toLocaleString()}</p>
            <p className="text-[11px] text-emerald-200/80 mt-0.5">
              From {cycles.length} recorded subscription cycle{cycles.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-800/60 bg-emerald-950/40 p-3.5">
            <div className="flex items-center justify-between text-xs text-emerald-300">
              <span className="font-bold flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-[#82C326]" />
                Today's Gate Punches
              </span>
            </div>
            <p className="mt-2 text-xl font-black text-white">{checkInsToday} Check-Ins</p>
            <p className="text-[11px] text-emerald-200/80 mt-0.5">
              {checkOutsToday} Completed • {currentlyWorkingOut} On Floor
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-800/60 bg-emerald-950/40 p-3.5">
            <div className="flex items-center justify-between text-xs text-emerald-300">
              <span className="font-bold flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#82C326]" />
                Open Tickets
              </span>
            </div>
            <p className="mt-2 text-xl font-black text-white">
              {requests.filter(r => !['Complete', 'Fulfilled', 'Rejected'].includes(r.status)).length} Active
            </p>
            <p className="text-[11px] text-emerald-200/80 mt-0.5">
              {reports.filter(r => r.status === 'Submitted').length} Reports Awaiting Review
            </p>
          </div>
        </div>

        {/* Operational Queue Summary Bar */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-950/60 px-4 py-2.5 text-xs border border-emerald-700/40">
          <div className="flex items-center gap-2 text-emerald-200">
            <Building2 className="h-4 w-4 text-[#82C326]" />
            <span className="font-bold text-white">Live Department Queues:</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <span className="flex items-center gap-1 text-emerald-200">
              <Receipt className="h-3 w-3 text-emerald-400" />
              <strong>Finance Pending:</strong> ₦{pendingFinanceTotal.toLocaleString()}
            </span>
            <span className="flex items-center gap-1 text-emerald-200">
              <Truck className="h-3 w-3 text-sky-400" />
              <strong>Reorder Triggers:</strong> {lowStockCount} item{lowStockCount === 1 ? '' : 's'}
            </span>
            <span className="flex items-center gap-1 text-emerald-200">
              <Wrench className="h-3 w-3 text-amber-400" />
              <strong>Facilities Open:</strong> {openFacilitiesRequests} ticket{openFacilitiesRequests === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Top 5 Live Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-emerald-100/80 dark:bg-emerald-950 p-2.5 text-[#15803D] dark:text-[#82C326]">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Active Members</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{totalActiveMembers}</p>
            <p className="mt-1 text-[11px] font-medium text-slate-400">
              {members.length} total registered
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-blue-100/80 dark:bg-blue-950 p-2.5 text-blue-600 dark:text-blue-400">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              <span>Floor</span>
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Currently Working Out</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{currentlyWorkingOut}</p>
            <p className="mt-1 text-[11px] font-medium text-slate-400">
              Active open gym sessions
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-purple-100/80 dark:bg-purple-950 p-2.5 text-purple-700 dark:text-purple-400">
              <CreditCard className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Monthly Revenue</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              {formatCompactNaira(totalRevenueMtd)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-400">
              {now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-amber-100/80 dark:bg-amber-950 p-2.5 text-amber-700 dark:text-amber-400">
              <QrCode className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Check-ins Today</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{checkInsToday}</p>
            <p className="mt-1 text-[11px] font-medium text-slate-400">
              {checkOutsToday} checked out
            </p>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-rose-100/80 dark:bg-rose-950 p-2.5 text-rose-600 dark:text-rose-400">
              <Calendar className="h-5 w-5" />
            </div>
            <span className="rounded-full bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
              Next 7 days
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Expiring Soon</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{upcomingRenewals.length}</p>
            <p className="mt-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
              {expiringTomorrowCount} due within 24h
            </p>
          </div>
        </div>
      </div>

      {/* 3. Middle Row: Attendance Overview + Checkins vs Checkouts + Upcoming Renewals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Overview (Today) */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Attendance Overview (Today)
            </h3>
            <span className="rounded-lg bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 text-[11px] font-bold text-[#15803D] dark:text-[#82C326]">
              {attendanceRateToday}% Rate
            </span>
          </div>

          <div className="my-4 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <svg width="150" height="150" viewBox="0 0 100 100" className="-rotate-90">
                <circle cx="50" cy="50" r="40" stroke="#E2E8F0" strokeWidth="12" fill="none" />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke="#15803D"
                  strokeWidth="12"
                  strokeDasharray="251.2"
                  strokeDashoffset={251.2 - (251.2 * attendanceRateToday) / 100}
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-black text-slate-900 dark:text-white">{attendanceRateToday}%</span>
                <span className="text-[10px] font-semibold text-slate-400">Attendance Rate</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" />
                <span className="text-slate-600 dark:text-slate-400 font-medium">Present</span>
              </div>
              <span className="font-bold text-slate-900 dark:text-white">{checkInsToday}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                <span className="text-slate-600 dark:text-slate-400 font-medium">Absent</span>
              </div>
              <span className="font-bold text-slate-900 dark:text-white">{absentToday}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                <span className="text-slate-600 dark:text-slate-400 font-medium">Holiday</span>
              </div>
              <span className="font-bold text-slate-900 dark:text-white">{holidayToday}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="text-slate-600 dark:text-slate-400 font-medium">Not Yet In</span>
              </div>
              <span className="font-bold text-slate-900 dark:text-white">
                {Math.max(0, totalActiveMembers - checkInsToday)}
              </span>
            </div>
          </div>
          <div className="mt-3 text-center text-[11px] font-semibold text-slate-400">
            Active Enrolled Members: {totalActiveMembers}
          </div>
        </div>

        {/* Check-ins vs Check-outs */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Check-ins vs Check-outs
            </h3>
            <span className="text-xs font-semibold text-slate-400">Today</span>
          </div>

          <div className="my-4 flex items-end justify-center gap-10 h-44 px-6">
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">{checkInsToday}</span>
              <div
                className="w-14 rounded-t-xl bg-[#15803D] transition-all duration-500 shadow-sm shadow-emerald-700/20"
                style={{ height: `${Math.max(12, Math.round((checkInsToday / maxBar) * 136))}px` }}
              />
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Check-ins</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">{checkOutsToday}</span>
              <div
                className="w-14 rounded-t-xl bg-indigo-600 transition-all duration-500 shadow-sm shadow-indigo-700/20"
                style={{ height: `${Math.max(12, Math.round((checkOutsToday / maxBar) * 136))}px` }}
              />
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Check-outs</span>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-center text-xs text-slate-600 dark:text-slate-300 flex justify-between items-center">
            <span>Currently Active On Floor:</span>
            <span className="font-black text-[#15803D] dark:text-[#82C326] text-sm">
              {currentlyWorkingOut} in gym
            </span>
          </div>
        </div>

        {/* Upcoming Renewals List */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Upcoming Renewals
            </h3>
            <button
              onClick={() => setActiveView('clients')}
              className="text-xs font-bold text-[#15803D] dark:text-[#82C326] hover:underline cursor-pointer"
            >
              View all ({upcomingRenewals.length})
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 my-2">
            {upcomingRenewals.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                <CheckCircle2 className="h-6 w-6 mx-auto mb-2 text-emerald-500 opacity-70" />
                No memberships expiring within the next 7 days.
              </div>
            ) : (
              upcomingRenewals.slice(0, 4).map(member => (
                <div
                  key={member.id}
                  onClick={() => handleOpenClient(member.id)}
                  className="flex cursor-pointer items-center justify-between py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl px-1.5 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <UserAvatar
                      name={member.fullName}
                      src={member.profilePhoto}
                      sizeClass="h-8 w-8 text-[11px]"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-[#15803D]">
                        {member.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500">{member.currentPlanName}</p>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-extrabold ${
                      member.daysRemaining <= 2 ? 'text-rose-600' : 'text-amber-600'
                    }`}
                  >
                    {member.daysRemaining === 0
                      ? 'Expired'
                      : `${member.daysRemaining} day${member.daysRemaining === 1 ? '' : 's'} left`}
                  </span>
                </div>
              ))
            )}
          </div>

          <button
            onClick={() => setActiveView('clients')}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Open Clients Directory →
          </button>
        </div>
      </div>

      {/* 4. Bottom Row: Revenue Overview + Top Membership Plans + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Overview Area Chart */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Revenue Overview</p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  ₦{totalRevenueRange.toLocaleString()}
                </span>
                {filteredCycles.length > 0 && (
                  <span className="text-xs font-bold text-[#15803D] dark:text-[#82C326] flex items-center">
                    <TrendingUp className="h-3 w-3 mr-0.5" /> {filteredCycles.length} paid
                  </span>
                )}
              </div>
            </div>

            <select
              value={revenueRange}
              onChange={e => setRevenueRange(e.target.value as 'This Month' | 'Last Month' | 'Year to Date')}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              <option value="This Month">This Month</option>
              <option value="Last Month">Last Month</option>
              <option value="Year to Date">Year to Date</option>
            </select>
          </div>

          <div className="my-3 h-36 w-full">
            <svg viewBox="0 0 320 120" className="h-full w-full overflow-visible">
              <defs>
                <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#15803D" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#15803D" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <line x1="0" y1="30" x2="320" y2="30" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="0" y1="60" x2="320" y2="60" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="0" y1="90" x2="320" y2="90" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />

              {totalRevenueRange > 0 ? (
                <>
                  <path d={areaPath} fill="url(#revenueGrad)" />
                  <path d={linePath} fill="none" stroke="#15803D" strokeWidth="3" strokeLinecap="round" />
                  <circle
                    cx={revenueTrendPoints[revenueTrendPoints.length - 1].x}
                    cy={revenueTrendPoints[revenueTrendPoints.length - 1].y}
                    r="4.5"
                    fill="#8CE024"
                    stroke="#15803D"
                    strokeWidth="2.5"
                  />
                </>
              ) : (
                <text x="160" y="65" textAnchor="middle" className="fill-slate-400 text-[11px] font-semibold">
                  No membership revenue recorded in this period
                </text>
              )}
            </svg>
          </div>

          <div className="flex justify-between text-[10px] font-semibold text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
            <span>1 {monthLabel}</span>
            <span>6 {monthLabel}</span>
            <span>11 {monthLabel}</span>
            <span>16 {monthLabel}</span>
            <span>21 {monthLabel}</span>
            <span>26 {monthLabel}</span>
            <span>30 {monthLabel}</span>
          </div>
        </div>

        {/* Top Membership Plans */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Membership Plan Distribution
            </h3>
            <span className="text-xs font-semibold text-slate-500">{members.length} Total</span>
          </div>

          <div className="my-2 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <svg width="130" height="130" viewBox="0 0 100 100" className="-rotate-90">
                <circle cx="50" cy="50" r="38" stroke="#E2E8F0" strokeWidth="14" fill="none" />
                {members.length > 0 &&
                  planBreakdown.reduce<{ elements: React.ReactNode[]; offset: number }>(
                    (acc, item) => {
                      const circumference = 238.76;
                      const segLen = (item.pct / 100) * circumference;
                      if (segLen > 0) {
                        acc.elements.push(
                          <circle
                            key={item.id}
                            cx="50"
                            cy="50"
                            r="38"
                            stroke={item.color}
                            strokeWidth="14"
                            strokeDasharray={`${segLen} ${circumference}`}
                            strokeDashoffset={-acc.offset}
                            fill="none"
                          />
                        );
                        acc.offset += segLen;
                      }
                      return acc;
                    },
                    { elements: [], offset: 0 }
                  ).elements}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-black text-slate-900 dark:text-white">{members.length}</span>
                <span className="text-[10px] font-semibold text-slate-400">Members</span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs border-t border-slate-100 dark:border-slate-800 pt-2.5">
            {planBreakdown.length === 0 ? (
              <p className="text-center text-slate-400 py-2">No membership plans configured yet.</p>
            ) : (
              planBreakdown.map(p => (
                <div key={p.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{p.name}</span>
                  </div>
                  <span className="font-extrabold text-slate-900 dark:text-white">
                    {p.count} ({p.pct}%)
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Live Activity Stream (from Real Firestore Audit Logs) */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Recent Activity</h3>
              <span className="h-2 w-2 rounded-full bg-[#8CE024]"></span>
            </div>
            <button
              onClick={() => setActiveView('settings')}
              className="text-xs font-bold text-[#15803D] dark:text-[#82C326] hover:underline cursor-pointer"
            >
              Audit Trail
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 my-2 space-y-1">
            {auditLogs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No activity recorded yet. Real-time check-ins, registrations, and approvals will appear here.
              </div>
            ) : (
              auditLogs.slice(0, 5).map(ev => {
                const Icon =
                  ev.recordType === 'Attendance' || ev.recordType === 'StaffClock'
                    ? Clock
                    : ev.recordType === 'Member'
                    ? RefreshCw
                    : ev.recordType === 'Expense'
                    ? CreditCard
                    : Users;
                return (
                  <div key={ev.id} className="flex items-center justify-between py-2 text-xs gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="rounded-lg p-1.5 bg-emerald-100 dark:bg-emerald-950 text-[#15803D] dark:text-[#82C326] shrink-0">
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 dark:text-slate-200 truncate">{ev.actor}</p>
                        <p className="text-[11px] text-slate-500 truncate">{ev.action}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-medium text-slate-400 shrink-0">
                      {ev.timestamp.split(' ').slice(1).join(' ') || ev.timestamp}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <div className="rounded-xl border border-emerald-100 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30 p-2.5 text-center text-xs font-semibold text-[#15803D] dark:text-[#82C326]">
            Synchronized in real time with Cloud Firestore
          </div>
        </div>
      </div>

      {/* 5. Live Gym Peak Hours Heatmap (Computed from real attendance records) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Gym Traffic & Peak Hours Heatmap
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live check-in density computed from real attendance timestamps (6:00 AM – 10:00 PM)
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /> None
            </span>
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-xs bg-emerald-200" /> Low
            </span>
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-xs bg-emerald-500" /> Moderate
            </span>
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-xs bg-[#15803D]" /> Peak
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[600px] space-y-2">
            {heatmapData.map(row => (
              <div key={row.day} className="flex items-center gap-3">
                <span className="w-10 text-xs font-extrabold text-slate-500">{row.day}</span>
                <div className="flex-1 grid grid-cols-8 gap-2">
                  {row.slots.map((slot, idx) => {
                    const color =
                      slot.count === 0
                        ? 'bg-slate-100 dark:bg-slate-800/70 text-slate-400'
                        : slot.pct > 75
                        ? 'bg-[#15803D] text-white'
                        : slot.pct > 40
                        ? 'bg-emerald-500 text-white'
                        : 'bg-emerald-200 text-emerald-900';
                    return (
                      <div
                        key={idx}
                        className={`h-9 rounded-xl flex items-center justify-center text-xs font-bold transition-transform hover:scale-105 ${color}`}
                        title={`${row.day} at ${['6 AM', '8 AM', '10 AM', '12 PM', '2 PM', '4 PM', '6 PM', '8 PM'][idx]}: ${slot.count} check-in(s)`}
                      >
                        {slot.count > 0 ? slot.count : '—'}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex items-center gap-3 pt-2">
              <span className="w-10"></span>
              <div className="flex-1 grid grid-cols-8 gap-2 text-center text-xs font-bold text-slate-400">
                <span>6 AM</span>
                <span>8 AM</span>
                <span>10 AM</span>
                <span>12 PM</span>
                <span>2 PM</span>
                <span>4 PM</span>
                <span>6 PM</span>
                <span>8 PM</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
