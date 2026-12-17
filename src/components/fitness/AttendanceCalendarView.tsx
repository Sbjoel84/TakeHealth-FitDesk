import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  formatDurationCompact,
  formatHoursDecimal,
  getLocalDateStr
} from '../../utils/attendanceUtils';
import {
  AlertTriangle,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Filter,
  UserX,
  Users
} from 'lucide-react';

export const AttendanceCalendarView: React.FC = () => {
  const {
    currentUser,
    users,
    members,
    attendance,
    staffClockHistory,
    runDailyAttendanceAudit,
    setIsCheckInOutModalOpen
  } = useApp();

  const isStaffOrAdmin = currentUser.role !== 'member';
  const now = new Date();
  const todayStr = getLocalDateStr(now);

  const [activeTab, setActiveTab] = useState<'calendar' | 'absenteeism'>('calendar');
  const [reportDate, setReportDate] = useState<string>(todayStr);
  const [auditToast, setAuditToast] = useState<string | null>(null);

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-indexed
  const [selectedMemberId, setSelectedMemberId] = useState<string>(members[0]?.id || '');
  const [selectedDay, setSelectedDay] = useState<number | null>(now.getDate());

  const member = members.find(m => m.id === selectedMemberId) || members[0];

  // Live Daily Absenteeism & Staff Late-Coming Computation for reportDate
  const dailyReport = useMemo(() => {
    const presentMemberIds = new Set(
      attendance
        .filter(a => a.date === reportDate && a.status === 'present')
        .flatMap(a => [a.memberId, a.memberNumber])
    );

    const expectedClients = members.filter(
      m => (m.status === 'Active' || m.status === 'Expiring Soon') && m.joinedDate <= reportDate
    );
    const presentClients = expectedClients.filter(
      m => presentMemberIds.has(m.id) || presentMemberIds.has(m.memberNumber)
    );
    const absentClients = expectedClients.filter(
      m => !presentMemberIds.has(m.id) && !presentMemberIds.has(m.memberNumber)
    );

    const staffList = users.filter(u => u.role !== 'member');
    const clocksOnDate = staffClockHistory.filter(c => c.date === reportDate);

    const staffRows = staffList.map(staff => {
      const clocks = clocksOnDate
        .filter(c => c.userId === staff.id)
        .sort((a, b) => (a.clockInTimestamp || 0) - (b.clockInTimestamp || 0));
      const firstClock = clocks[0];
      const latestClock = clocks[clocks.length - 1];
      const totalSeconds = clocks.reduce(
        (sum, c) => sum + (c.durationSeconds ?? Math.round((c.durationMinutes || 0) * 60)),
        0
      );

      let punctuality: 'On Time' | 'Late' | 'Absent' = 'Absent';
      let lateMinutes = 0;
      if (firstClock) {
        if (firstClock.isLate) {
          punctuality = 'Late';
          lateMinutes = firstClock.lateMinutes || 0;
        } else {
          punctuality = 'On Time';
        }
      }

      return {
        staff,
        punctuality,
        lateMinutes,
        expectedShiftStart: firstClock?.expectedShiftStart || staff.shiftStartTime || '08:00',
        clockInTime: firstClock?.clockInTime || '—',
        clockOutTime: latestClock?.clockOutTime || (firstClock ? 'On Duty' : '—'),
        totalSeconds
      };
    });

    const staffOnTimeCount = staffRows.filter(r => r.punctuality === 'On Time').length;
    const staffLateCount = staffRows.filter(r => r.punctuality === 'Late').length;
    const staffAbsentCount = staffRows.filter(r => r.punctuality === 'Absent').length;

    return {
      expectedClients,
      presentClients,
      absentClients,
      staffRows,
      staffOnTimeCount,
      staffLateCount,
      staffAbsentCount
    };
  }, [attendance, members, reportDate, staffClockHistory, users]);

  const handleDispatchDailyAudit = () => {
    const summary = runDailyAttendanceAudit(reportDate, true);
    setAuditToast(
      `Audit logged for ${summary.date}: ${summary.absentClients.length} absent clients, ${summary.absentStaff.length} absent staff, ${summary.lateStaff.length} late staff. Super Admin notifications sent.`
    );
    setTimeout(() => setAuditToast(null), 6000);
  };

  const handleExportReportCsv = () => {
    const lines: string[] = [
      `TakeHealth Wellness_OS Daily Attendance & Late-Coming Report (${reportDate})`,
      '',
      'STAFF PUNCTUALITY & ABSENTEEISM',
      'Staff Name,Staff Code,Role,Shift Start,Clock In,Clock Out,Status,Late Minutes,Hours Logged',
      ...dailyReport.staffRows.map(r =>
        [
          `"${r.staff.name.replace(/"/g, '""')}"`,
          r.staff.staffCode || '',
          r.staff.role,
          r.expectedShiftStart,
          r.clockInTime,
          r.clockOutTime,
          r.punctuality,
          r.lateMinutes,
          r.totalSeconds > 0 ? (r.totalSeconds / 3600).toFixed(2) : '0.00'
        ].join(',')
      ),
      '',
      'ABSENT CLIENTS',
      'Client Name,Client ID,Phone,Assigned Coach,Package,Days Remaining',
      ...dailyReport.absentClients.map(c =>
        [
          `"${c.fullName.replace(/"/g, '""')}"`,
          c.memberNumber,
          `"${(c.phone || '').replace(/"/g, '""')}"`,
          `"${(c.trainerName || 'Unassigned').replace(/"/g, '""')}"`,
          `"${c.currentPlanName.replace(/"/g, '""')}"`,
          c.daysRemaining
        ].join(',')
      )
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `takehealth-attendance-audit-${reportDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
  const leadingEmptySlots = (firstWeekday + 6) % 7; // Convert to Mon=0..Sun=6

  const memberAttendance = member
    ? attendance.filter(a => a.memberId === member.id || a.memberNumber === member.memberNumber)
    : [];

  const getDateStrForDay = (day: number) => {
    const m = String(viewMonth + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${viewYear}-${m}-${d}`;
  };

  const getRecordsForDay = (day: number) => {
    const dateKey = getDateStrForDay(day);
    return memberAttendance.filter(a => a.date === dateKey);
  };

  const getDayStatus = (day: number): 'present' | 'absent' | 'holiday' | 'future' => {
    if (!member) return 'future';
    const dateKey = getDateStrForDay(day);
    const recs = getRecordsForDay(day);
    if (recs.some(r => r.status === 'present')) return 'present';
    if (recs.some(r => r.status === 'holiday')) return 'holiday';
    if (dateKey > todayStr) return 'future';
    if (dateKey < member.joinedDate) return 'future';
    return 'absent';
  };

  const presentCount = Array.from({ length: daysInMonth }).filter(
    (_, i) => getDayStatus(i + 1) === 'present'
  ).length;
  const absentCount = Array.from({ length: daysInMonth }).filter(
    (_, i) => getDayStatus(i + 1) === 'absent'
  ).length;

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
    setSelectedDay(null);
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
    setSelectedDay(null);
  };

  const selectedRecords = selectedDay ? getRecordsForDay(selectedDay) : [];
  const selectedStatus = selectedDay ? getDayStatus(selectedDay) : null;
  const totalDaySeconds = selectedRecords.reduce(
    (acc, r) => acc + (r.durationSeconds || (r.durationMinutes || 0) * 60),
    0
  );
  const totalDayCalories = selectedRecords.reduce((acc, r) => acc + (r.caloriesBurned || 0), 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Attendance, Absenteeism &amp; Staff Punctuality
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Live client presence matrix, daily client absenteeism alerts, and staff late-coming reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isStaffOrAdmin && (
            <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
              <button
                onClick={() => setActiveTab('calendar')}
                className={`rounded-lg px-3 py-1.5 transition-all cursor-pointer ${
                  activeTab === 'calendar'
                    ? 'bg-white dark:bg-slate-900 text-[#086938] dark:text-[#82C326] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Client Calendar
              </button>
              <button
                onClick={() => setActiveTab('absenteeism')}
                className={`rounded-lg px-3 py-1.5 transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'absenteeism'
                    ? 'bg-white dark:bg-slate-900 text-[#086938] dark:text-[#82C326] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <span>Absenteeism &amp; Late Report</span>
                {(dailyReport.absentClients.length > 0 ||
                  dailyReport.staffAbsentCount > 0 ||
                  dailyReport.staffLateCount > 0) && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-black text-white">
                    {dailyReport.absentClients.length +
                      dailyReport.staffAbsentCount +
                      dailyReport.staffLateCount}
                  </span>
                )}
              </button>
            </div>
          )}

          <button
            onClick={() => setIsCheckInOutModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#166534] cursor-pointer"
          >
            <span>Scan Punch</span>
          </button>
        </div>
      </div>

      {/* TAB 1: DAILY CLIENT ABSENTEEISM & STAFF LATE-COMING REPORT */}
      {isStaffOrAdmin && activeTab === 'absenteeism' && (
        <div className="space-y-6">
          {auditToast && (
            <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 p-3.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#086938] dark:text-[#82C326] shrink-0" />
              <span>{auditToast}</span>
            </div>
          )}

          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Audit Date:
              </label>
              <input
                type="date"
                value={reportDate}
                max={todayStr}
                onChange={e => setReportDate(e.target.value || todayStr)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleDispatchDailyAudit}
                className="flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 px-4 py-2 text-xs font-black text-white shadow-xs cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>Notify Super Admin &amp; Log Daily Audit</span>
              </button>
              <button
                onClick={handleExportReportCsv}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">Clients Present</p>
              <p className="text-2xl font-black text-[#086938] dark:text-[#82C326] mt-1">
                {dailyReport.presentClients.length}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-4">
              <p className="text-[10px] font-bold uppercase text-rose-500">Absent Clients</p>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
                {dailyReport.absentClients.length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">Staff On Time</p>
              <p className="text-2xl font-black text-[#086938] dark:text-[#82C326] mt-1">
                {dailyReport.staffOnTimeCount}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-4">
              <p className="text-[10px] font-bold uppercase text-amber-600">Staff Late</p>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                {dailyReport.staffLateCount}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-4">
              <p className="text-[10px] font-bold uppercase text-rose-500">Staff Absent</p>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
                {dailyReport.staffAbsentCount}
              </p>
            </div>
          </div>

          {/* Staff Punctuality, Late-Coming & Absenteeism Table */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto shadow-xs">
            <div className="border-b border-slate-100 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#086938] dark:text-[#82C326]" />
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Staff Punctuality, Late-Coming &amp; Absenteeism Report ({reportDate})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tracks all registered staff (including Ordinary Staff) against their official shift resumption time.
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-slate-500">
                {dailyReport.staffRows.length} Total Staff
              </span>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase text-slate-400">
                <tr>
                  <th className="py-3 pl-6 pr-3">Staff Member</th>
                  <th className="px-3 py-3">Role / Dept</th>
                  <th className="px-3 py-3">Shift Start</th>
                  <th className="px-3 py-3">Clock-In</th>
                  <th className="px-3 py-3">Clock-Out</th>
                  <th className="px-3 py-3">Hours</th>
                  <th className="py-3 pl-3 pr-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dailyReport.staffRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No staff members registered yet.
                    </td>
                  </tr>
                ) : (
                  dailyReport.staffRows.map(row => (
                    <tr key={row.staff.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 pl-6 pr-3">
                        <p className="font-bold text-slate-900 dark:text-white">{row.staff.name}</p>
                        <p className="text-[10px] font-mono text-slate-400">
                          {row.staff.staffCode || 'Staff'} • {row.staff.email}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-slate-700 dark:text-slate-300 capitalize">
                          {row.staff.role.replace(/_/g, ' ')}
                        </p>
                        <p className="text-[10px] text-slate-400">{row.staff.departmentName || 'General'}</p>
                      </td>
                      <td className="px-3 py-3 font-mono font-bold text-slate-600 dark:text-slate-300">
                        {row.expectedShiftStart}
                      </td>
                      <td className="px-3 py-3 font-mono font-bold text-slate-900 dark:text-white">
                        {row.clockInTime}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-600 dark:text-slate-300">
                        {row.clockOutTime}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-600 dark:text-slate-300">
                        {row.totalSeconds > 0 ? formatHoursDecimal(row.totalSeconds) : '—'}
                      </td>
                      <td className="py-3 pl-3 pr-6">
                        {row.punctuality === 'On Time' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950 px-2.5 py-0.5 text-[10px] font-black text-[#086938] dark:text-[#82C326]">
                            <CheckCircle2 className="h-3 w-3" /> On Time
                          </span>
                        )}
                        {row.punctuality === 'Late' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950 px-2.5 py-0.5 text-[10px] font-black text-amber-800 dark:text-amber-300">
                            <AlertTriangle className="h-3 w-3" /> Late (+{row.lateMinutes}m)
                          </span>
                        )}
                        {row.punctuality === 'Absent' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 dark:bg-rose-950 px-2.5 py-0.5 text-[10px] font-black text-rose-700 dark:text-rose-300">
                            <UserX className="h-3 w-3" /> Absent
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Absent Clients Table */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto shadow-xs">
            <div className="border-b border-slate-100 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Absent Active Clients ({reportDate})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Active clients who have not clocked in on {reportDate}. Click &ldquo;Notify Super Admin&rdquo; above to dispatch an alert.
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-rose-100 dark:bg-rose-950 px-2.5 py-0.5 text-xs font-black text-rose-700 dark:text-rose-300">
                {dailyReport.absentClients.length} Absent
              </span>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase text-slate-400">
                <tr>
                  <th className="py-3 pl-6 pr-3">Client</th>
                  <th className="px-3 py-3">Phone</th>
                  <th className="px-3 py-3">Assigned Coach</th>
                  <th className="px-3 py-3">Plan</th>
                  <th className="py-3 pl-3 pr-6">Days Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dailyReport.absentClients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-emerald-700 dark:text-[#82C326] font-bold">
                      All active clients have clocked in on {reportDate} (or no active clients enrolled by this date).
                    </td>
                  </tr>
                ) : (
                  dailyReport.absentClients.map(client => (
                    <tr key={client.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 pl-6 pr-3">
                        <p className="font-bold text-slate-900 dark:text-white">{client.fullName}</p>
                        <p className="text-[10px] font-mono text-slate-400">{client.memberNumber}</p>
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                        {client.phone || '—'}
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                        {client.trainerName || 'Unassigned'}
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-700 dark:text-slate-200">
                        {client.currentPlanName}
                      </td>
                      <td className="py-3 pl-3 pr-6">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                            client.daysRemaining <= 5
                              ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                              : 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                          }`}
                        >
                          {client.daysRemaining} days left
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CLIENT MONTHLY CONTRIBUTION CALENDAR */}
      {(!isStaffOrAdmin || activeTab === 'calendar') && (
        <>
          {!member ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                Attendance Contribution Calendar
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No clients onboarded yet. Once a coach adds a client and they clock in/out, daily presence, timestamps, and hours logged appear here in real time.
              </p>
            </div>
          ) : (
            <>
              <div className="flex justify-end">
                <select
                  value={member.id}
                  onChange={e => setSelectedMemberId(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none"
                >
                  {members.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.memberNumber})
                    </option>
                  ))}
                </select>
              </div>

              {/* Main Calendar Card */}
              <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
                {/* Calendar Nav */}
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-5">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={prevMonth}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{monthLabel}</h3>
                    <button
                      onClick={nextMonth}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                      Month View
                    </span>
                    <button className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500">
                      <Filter className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Days of Week */}
                <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-400 mb-2">
                  <span>Mon</span>
                  <span>Tue</span>
                  <span>Wed</span>
                  <span>Thu</span>
                  <span>Fri</span>
                  <span>Sat</span>
                  <span>Sun</span>
                </div>

                {/* Dynamic Calendar Grid */}
                <div className="grid grid-cols-7 gap-2">
                  {Array.from({ length: leadingEmptySlots }).map((_, i) => (
                    <div
                      key={`empty-${i}`}
                      className="h-14 sm:h-16 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-2"
                    />
                  ))}

                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const dateKey = getDateStrForDay(day);
                    const isToday = dateKey === todayStr;
                    const status = getDayStatus(day);
                    const isSelected = selectedDay === day;
                    const recs = getRecordsForDay(day);
                    const daySeconds = recs.reduce(
                      (s, r) => s + (r.durationSeconds ?? Math.round((r.durationMinutes || 0) * 60)),
                      0
                    );

                    let badgeColor = 'bg-slate-100 dark:bg-slate-800 text-slate-400';
                    if (status === 'present') badgeColor = 'bg-[#15803D] text-white';
                    if (status === 'absent') badgeColor = 'bg-rose-500 text-white';
                    if (status === 'holiday') badgeColor = 'bg-blue-500 text-white';
                    if (status === 'future') badgeColor = 'bg-slate-50 dark:bg-slate-800/40 text-slate-300';

                    return (
                      <div
                        key={day}
                        onClick={() => setSelectedDay(day)}
                        className={`group relative h-14 sm:h-16 cursor-pointer rounded-2xl border p-2 flex flex-col justify-between transition-all hover:scale-105 ${
                          isSelected
                            ? 'border-[#15803D] ring-2 ring-[#8CE024]/50 shadow-md bg-emerald-50/30 dark:bg-emerald-950/30'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-bold ${
                              isToday ? 'text-[#15803D] dark:text-[#82C326] font-black' : 'text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {day}
                          </span>
                          {isToday && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[#8CE024]" title="Today" />
                          )}
                        </div>

                        <div className="flex items-center justify-between">
                          <span
                            className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-extrabold ${badgeColor}`}
                          >
                            {status === 'present' ? '✓' : status === 'absent' ? '✕' : status === 'holiday' ? '★' : ''}
                          </span>
                          {status === 'present' && (
                            <span className="hidden sm:inline text-[9px] font-bold text-emerald-800 dark:text-[#82C326]">
                              {daySeconds > 0 ? formatHoursDecimal(daySeconds) : 'Present'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="mt-6 flex flex-wrap items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4 text-xs font-semibold text-slate-600 dark:text-slate-300 gap-4">
                  <div className="flex items-center gap-5">
                    <span className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-[#15803D]" /> Present ({presentCount} days)
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-rose-500" /> Absent ({absentCount} days)
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-slate-200 dark:bg-slate-700" /> Upcoming / Pre-Join
                    </span>
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Selected: <strong>{selectedDay ? `${selectedDay} ${monthLabel}` : 'Click any day'}</strong>
                  </div>
                </div>
              </div>

              {/* Selected Day Detail Drawer */}
              {selectedDay && selectedStatus && selectedStatus !== 'future' && (
                <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`rounded-xl p-2 text-white ${
                          selectedStatus === 'present'
                            ? 'bg-[#15803D]'
                            : selectedStatus === 'holiday'
                            ? 'bg-blue-600'
                            : 'bg-rose-600'
                        }`}
                      >
                        <CalendarIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                          {selectedDay} {monthLabel}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Client: {member.fullName} ({member.memberNumber})
                        </p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                        selectedStatus === 'present'
                          ? 'bg-emerald-100 text-[#15803D]'
                          : selectedStatus === 'holiday'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {selectedStatus}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                      <span className="text-slate-400 font-semibold">Time In:</span>
                      <p className="mt-1 text-sm font-bold font-mono text-slate-800 dark:text-slate-100">
                        {selectedRecords[selectedRecords.length - 1]?.checkInTime || '--:--'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                      <span className="text-slate-400 font-semibold">Time Out:</span>
                      <p className="mt-1 text-sm font-bold font-mono text-slate-800 dark:text-slate-100">
                        {selectedRecords[0]?.checkOutTime || (selectedRecords.length > 0 ? 'In Progress' : '--:--')}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                      <span className="text-slate-400 font-semibold">Hours Done Today:</span>
                      <p className="mt-1 text-sm font-bold font-mono text-slate-800 dark:text-slate-100">
                        {totalDaySeconds > 0
                          ? `${formatDurationCompact(totalDaySeconds)} (${formatHoursDecimal(totalDaySeconds)})`
                          : '0 hrs'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                      <span className="text-slate-400 font-semibold">Est. Calories:</span>
                      <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
                        {totalDayCalories} kcal
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
