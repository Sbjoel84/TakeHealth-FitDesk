import React, { useMemo } from 'react';
import { isFullAccessRole } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  TrendingUp,
  Calendar,
  Paperclip,
  CheckCircle2,
  FileText
} from 'lucide-react';

const PLAN_COLORS = ['#15803D', '#3B82F6', '#6366F1', '#EC4899', '#F59E0B', '#0EA5E9'];

export const ReportsAnalyticsView: React.FC = () => {
  const { currentUser, reports, reviewDepartmentReport, cycles, members, plans } = useApp();

  const currentMonthLabel = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const analytics = useMemo(() => {
    const now = new Date();
    const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const totalRevenue = cycles.reduce((sum, c) => sum + (Number(c.amountPaid) || 0), 0);
    const monthlyRevenue = cycles
      .filter(c => c.startDate?.startsWith(currentYearMonth))
      .reduce((sum, c) => sum + (Number(c.amountPaid) || 0), 0);

    const newMembersThisMonth = members.filter(m => m.joinedDate?.startsWith(currentYearMonth)).length;
    const activeMembers = members.filter(m => m.status === 'Active' || m.status === 'Expiring Soon').length;
    const retentionRate = members.length > 0 ? Math.round((activeMembers / members.length) * 100) : 0;

    // Build 5 rolling month buckets for the live revenue trend chart
    const monthBuckets: { key: string; label: string; total: number }[] = [];
    for (let offset = 4; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const total = cycles
        .filter(c => c.startDate?.startsWith(key))
        .reduce((sum, c) => sum + (Number(c.amountPaid) || 0), 0);
      monthBuckets.push({ key, label, total });
    }

    const maxBucket = Math.max(...monthBuckets.map(b => b.total), 1);

    // Build live plan subscription breakdown from enrolled members
    const planStats = plans.map((p, idx) => {
      const count = members.filter(m => m.currentPlanId === p.id).length;
      const pct = members.length > 0 ? Math.round((count / members.length) * 100) : 0;
      return {
        id: p.id,
        name: p.name,
        count,
        pct,
        color: p.color || PLAN_COLORS[idx % PLAN_COLORS.length]
      };
    });

    return {
      totalRevenue,
      monthlyRevenue,
      newMembersThisMonth,
      activeMembers,
      retentionRate,
      monthBuckets,
      maxBucket,
      planStats
    };
  }, [cycles, members, plans]);

  // SVG polyline path for live revenue trend
  const chartPoints = analytics.monthBuckets.map((b, i) => {
    const x = i * 100;
    const y = analytics.monthBuckets.every(bucket => bucket.total === 0)
      ? 135
      : Math.round(135 - (b.total / analytics.maxBucket) * 105);
    return { x, y, ...b };
  });

  const linePath = chartPoints
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const areaPath = `${linePath} L 400 150 L 0 150 Z`;

  // Donut segments computed from real enrolled members
  const circumference = 2 * Math.PI * 38;
  let cumulativeFraction = 0;
  const donutSegments = analytics.planStats
    .filter(p => p.count > 0)
    .map(p => {
      const fraction = members.length > 0 ? p.count / members.length : 0;
      const dashLength = fraction * circumference;
      const dashOffset = -cumulativeFraction * circumference;
      cumulativeFraction += fraction;
      return {
        ...p,
        dashArray: `${dashLength.toFixed(1)} ${circumference.toFixed(1)}`,
        dashOffset: dashOffset.toFixed(1)
      };
    });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Reports &amp; Organizational Analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Live executive analytics and uploaded staff/coach reports across Fitness, Spa, Dental Clinic &amp; Shared Services
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
            <Calendar className="h-3.5 w-3.5 text-[#15803D] dark:text-[#82C326]" />
            <span>{currentMonthLabel}</span>
          </div>
        </div>
      </div>

      {/* 4 Live Analytics KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <span className="text-xs font-bold text-slate-400 uppercase">Total Revenue</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">
            ₦{analytics.totalRevenue.toLocaleString()}
          </p>
          <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#15803D] dark:text-[#82C326]">
            <TrendingUp className="h-3 w-3" />
            <span>₦{analytics.monthlyRevenue.toLocaleString()}</span>
            <span className="text-slate-400 font-normal">this month</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <span className="text-xs font-bold text-slate-400 uppercase">New Members</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">
            {analytics.newMembersThisMonth}
          </p>
          <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#15803D] dark:text-[#82C326]">
            <TrendingUp className="h-3 w-3" />
            <span>{members.length} total</span>
            <span className="text-slate-400 font-normal">enrolled</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <span className="text-xs font-bold text-slate-400 uppercase">Active Retention</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">
            {analytics.retentionRate}%
          </p>
          <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#15803D] dark:text-[#82C326]">
            <CheckCircle2 className="h-3 w-3" />
            <span>{analytics.activeMembers} active</span>
            <span className="text-slate-400 font-normal">of {members.length}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <span className="text-xs font-bold text-slate-400 uppercase">Uploaded Reports</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">{reports.length}</p>
          <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#15803D] dark:text-[#82C326]">
            <CheckCircle2 className="h-3 w-3" />
            <span>{reports.filter(r => r.status === 'Submitted').length} awaiting review</span>
          </div>
        </div>
      </div>

      {/* Uploaded Reports Archive */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto shadow-xs">
        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-6 py-4 flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#15803D] dark:text-[#82C326]" />
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Staff &amp; Department Uploaded Reports ({reports.length})
          </h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-3 pl-6 pr-3">Department &amp; Period</th>
              <th className="px-3 py-3">Submitted By</th>
              <th className="px-3 py-3">Highlights</th>
              <th className="px-3 py-3">Attachment</th>
              <th className="px-3 py-3">Status</th>
              <th className="py-3 pl-3 pr-6 text-right">Review Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {reports.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-400">
                  No staff or department reports uploaded yet. Coaches and department leads can submit reports from their workspace.
                </td>
              </tr>
            ) : (
              reports.map(r => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 pl-6 pr-3">
                    <p className="font-extrabold text-slate-900 dark:text-white">{r.departmentName}</p>
                    <p className="text-[11px] text-slate-400">{r.reportType} • {r.period}</p>
                  </td>
                  <td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-200">{r.submittedBy}</td>
                  <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-xs">{r.highlights}</td>
                  <td className="px-3 py-3">
                    {r.attachmentName ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[10px] font-mono font-bold">
                        <Paperclip className="h-3 w-3 text-[#086938] dark:text-[#82C326]" />
                        {r.attachmentName}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                        r.status === 'Approved'
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-[#15803D] dark:text-[#82C326]'
                          : r.status === 'Returned'
                          ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                          : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3 pl-3 pr-6 text-right">
                    {(isFullAccessRole(currentUser.role) || currentUser.role === 'org_admin') && r.status === 'Submitted' ? (
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => reviewDepartmentReport(r.id, 'Approved', 'Approved by Super Admin')}
                          className="rounded-lg bg-[#086938] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => reviewDepartmentReport(r.id, 'Returned', 'Needs clarification')}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                        >
                          Return
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">{r.reviewedBy || 'Logged'}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Live Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Revenue Trend (Last 5 Months)</h3>
            <span className="text-xs font-bold text-[#15803D] dark:text-[#82C326]">
              {cycles.length} billing {cycles.length === 1 ? 'cycle' : 'cycles'}
            </span>
          </div>

          <div className="my-6 h-48 w-full">
            <svg viewBox="0 0 400 150" className="h-full w-full overflow-visible">
              <defs>
                <linearGradient id="liveRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#15803D" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#15803D" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#liveRevGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="#15803D"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {chartPoints.map(pt => (
                <circle
                  key={pt.key}
                  cx={pt.x}
                  cy={pt.y}
                  r="4.5"
                  fill="#8CE024"
                  stroke="#15803D"
                  strokeWidth="2.5"
                />
              ))}
            </svg>
          </div>

          <div className="flex justify-between text-xs font-semibold text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
            {analytics.monthBuckets.map(b => (
              <div key={b.key} className="text-center">
                <span>{b.label}</span>
                <p className="text-[10px] font-mono text-slate-500">₦{b.total.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Active Plan Distribution</h3>
            <span className="text-xs font-semibold text-slate-500">Live subscription share</span>
          </div>

          <div className="my-4 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <svg width="150" height="150" viewBox="0 0 100 100" className="-rotate-90">
                <circle cx="50" cy="50" r="38" stroke="#E2E8F0" strokeWidth="14" fill="none" />
                {donutSegments.map(seg => (
                  <circle
                    key={seg.id}
                    cx="50"
                    cy="50"
                    r="38"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    fill="none"
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-black text-slate-900 dark:text-white">{members.length}</span>
                <span className="text-[10px] font-bold text-slate-400">Total Enrolled</span>
              </div>
            </div>
          </div>

          {analytics.planStats.length === 0 ? (
            <p className="text-center text-xs text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
              No membership plans configured yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3">
              {analytics.planStats.map(p => (
                <div key={p.id} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                    <span className="truncate">{p.name}</span>
                  </div>
                  <strong className="text-slate-900 dark:text-white shrink-0">
                    {p.count} ({p.pct}%)
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
