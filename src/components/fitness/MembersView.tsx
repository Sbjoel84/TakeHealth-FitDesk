import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserAvatar } from '../common/UserAvatar';
import {
  Users,
  Search,
  UserPlus,
  Filter,
  CheckCircle2,
  Clock,
  ChevronRight,
  Flame,
  QrCode,
  AlertTriangle,
  ArrowUpDown
} from 'lucide-react';

interface MembersViewProps {
  onSelectMember: (id: string) => void;
}

export const MembersView: React.FC<MembersViewProps> = ({ onSelectMember }) => {
  const {
    members,
    setIsQuickActionModalOpen,
    setIsCheckInOutModalOpen,
    checkInMember,
    checkOutMember
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Expiring Soon' | 'In Gym'>('All');

  const filtered = members.filter(m => {
    const matchesSearch =
      m.fullName.toLowerCase().includes(search.toLowerCase()) ||
      m.memberNumber.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase()) ||
      m.phone.includes(search);

    if (!matchesSearch) return false;

    if (statusFilter === 'In Gym') return m.isCurrentlyCheckedIn;
    if (statusFilter === 'Active') return m.status === 'Active';
    if (statusFilter === 'Expiring Soon') return m.status === 'Expiring Soon';

    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Clients & Member Directory
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Complete member records, subscription cycles, workout streaks, and QR pass management
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCheckInOutModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4 text-[#15803D]" />
            <span>Scan Station</span>
          </button>

          <button
            onClick={() => setIsQuickActionModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534] shadow-xs"
          >
            <UserPlus className="h-4 w-4" />
            <span>Register Member</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, ID, phone..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
          />
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {(['All', 'Active', 'Expiring Soon', 'In Gym'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all shrink-0 ${
                statusFilter === tab
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab === 'In Gym' ? `Currently in Gym (${members.filter(m => m.isCurrentlyCheckedIn).length})` : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Members Table */}
      <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3.5 pl-6 pr-3">Member</th>
                <th className="px-3 py-3.5">Plan & Cycle</th>
                <th className="px-3 py-3.5">Streak & Attendance</th>
                <th className="px-3 py-3.5">Assigned Trainer</th>
                <th className="px-3 py-3.5">Renewal Due</th>
                <th className="px-3 py-3.5">Floor Status</th>
                <th className="py-3.5 pl-3 pr-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filtered.map(m => (
                <tr
                  key={m.id}
                  className="hover:bg-emerald-50/40 transition-colors group cursor-pointer"
                  onClick={() => onSelectMember(m.id)}
                >
                  {/* Member Cell */}
                  <td className="py-3.5 pl-6 pr-3">
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        src={m.profilePhoto}
                        name={m.fullName}
                        className="h-10 w-10 rounded-full ring-1 ring-slate-200"
                        textClassName="text-xs"
                      />
                      <div>
                        <p className="font-extrabold text-slate-900 group-hover:text-[#15803D] transition-colors">
                          {m.fullName}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">{m.memberNumber}</p>
                      </div>
                    </div>
                  </td>

                  {/* Plan */}
                  <td className="px-3 py-3.5">
                    <span className="font-bold text-slate-800">{m.currentPlanName}</span>
                    <p className="text-[11px] text-slate-400">{m.totalCycleDays || 28} Days Cycle</p>
                  </td>

                  {/* Streak & Rate */}
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 font-bold text-orange-600">
                        <Flame className="h-3.5 w-3.5" /> {m.workoutStreak}d
                      </span>
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-[#15803D] text-[10px]">
                        {m.monthlyAttendanceRate}%
                      </span>
                    </div>
                  </td>

                  {/* Trainer */}
                  <td className="px-3 py-3.5">
                    <span className="text-slate-800 font-semibold">{m.trainerName || 'Self-Guided'}</span>
                  </td>

                  {/* Renewal Due */}
                  <td className="px-3 py-3.5">
                    <span
                      className={`font-bold ${
                        m.daysRemaining <= 3 ? 'text-rose-600 font-extrabold' : 'text-slate-800'
                      }`}
                    >
                      {m.nextRenewalDate}
                    </span>
                    <p className="text-[10px] text-slate-400">
                      {m.daysRemaining} days remaining
                    </p>
                  </td>

                  {/* Floor Status */}
                  <td className="px-3 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        m.isCurrentlyCheckedIn
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          m.isCurrentlyCheckedIn ? 'bg-[#8CE024] animate-ping' : 'bg-slate-400'
                        }`}
                      />
                      {m.isCurrentlyCheckedIn ? 'In Gym 🏋️' : 'Away'}
                    </span>
                  </td>

                  {/* Action */}
                  <td className="py-3.5 pl-3 pr-6 text-right" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-2">
                      {m.isCurrentlyCheckedIn ? (
                        <button
                          onClick={() => checkOutMember(m.id)}
                          className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                        >
                          Check Out
                        </button>
                      ) : (
                        <button
                          onClick={() => checkInMember(m.id)}
                          className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#15803D] hover:bg-emerald-100"
                        >
                          Check In
                        </button>
                      )}
                      <button
                        onClick={() => onSelectMember(m.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
