import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { TakeHealthLogo } from '../common/TakeHealthLogo';
import { UserAvatar } from '../common/UserAvatar';
import { FitnessAssessmentSummaryView } from './ClientOnboardingAssessmentForm';
import { AFitStaffMeasurementsPanel } from '../../modules/AFitHealthIntegration';
import {
  calculateAge,
  computeLiveMemberStats,
  formatDurationCompact,
  formatHoursDecimal
} from '../../utils/attendanceUtils';
import {
  User,
  Flame,
  CalendarCheck,
  Activity,
  ChevronLeft,
  QrCode,
  RefreshCw,
  Edit,
  CheckCircle2,
  Clock,
  HeartPulse,
  Scale,
  Shield,
  Plus
} from 'lucide-react';

interface MemberProfileViewProps {
  memberId?: string;
  onBack?: () => void;
}

export const MemberProfileView: React.FC<MemberProfileViewProps> = ({ memberId, onBack }) => {
  const {
    members,
    selectedMemberId,
    setSelectedMemberId,
    cycles,
    plans,
    metrics,
    renewMembership,
    attendance,
    workouts
  } = useApp();

  const activeId = memberId || selectedMemberId || members[0]?.id;
  const member = members.find(m => m.id === activeId || m.memberNumber === activeId) || members[0];

  const [activeTab, setActiveTab] = useState<
    'Overview' | 'Assessment' | 'Measurements' | 'Workouts' | 'Attendance' | 'Payments' | 'Cycles'
  >('Overview');

  const [showRenewalModal, setShowRenewalModal] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState(member?.currentPlanId || plans[0]?.id || 'plan-premium');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [renewalNotes, setRenewalNotes] = useState('');

  if (!member) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-500 font-semibold">No registered client profile selected yet.</p>
        {onBack && (
          <button onClick={onBack} className="mt-4 text-xs font-bold text-[#15803D] cursor-pointer">
            ← Return to directory
          </button>
        )}
      </div>
    );
  }

  const liveStats = computeLiveMemberStats(member, attendance, cycles, metrics);
  const ageLabel = calculateAge(member.dob);
  const memberCycles = cycles.filter(c => c.memberId === member.id);
  const memberAttendance = attendance.filter(
    a => a.memberId === member.id || a.memberNumber === member.memberNumber
  );
  const memberWorkouts = workouts.filter(
    w => w.memberId === member.id || w.memberName.toLowerCase() === member.fullName.toLowerCase()
  );
  const currentMonthLabel = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const circleCircumference = 238.7;
  const elapsedOffset = Number(
    (circleCircumference * (1 - Math.min(100, liveStats.cycleProgressPercent) / 100)).toFixed(1)
  );
  const attendanceOffset = Number(
    (circleCircumference * (1 - Math.min(100, liveStats.attendanceRatePercent) / 100)).toFixed(1)
  );
  const avgSecondsPerActiveDay =
    liveStats.dailyBreakdown.length > 0
      ? Math.round(liveStats.totalSecondsLogged / liveStats.dailyBreakdown.length)
      : 0;



  const handleRenewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    renewMembership(member.id, selectedPlanId, Number(discountAmount), renewalNotes);
    setShowRenewalModal(false);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Breadcrumb & Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <button
            onClick={() => {
              if (onBack) onBack();
              setSelectedMemberId(null);
            }}
            className="flex items-center gap-1 hover:text-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Clients</span>
          </button>
          <span>/</span>
          <span className="text-slate-900 font-bold">{member.fullName}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowRenewalModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#166534]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Renew Membership</span>
          </button>

          <button className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <Edit className="h-3.5 w-3.5 text-slate-500" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* Main Profile Header Card matching fitdesk 2.png top right */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="relative">
            <UserAvatar
              src={member.profilePhoto}
              name={member.fullName}
              className="h-20 w-20 rounded-2xl ring-4 ring-emerald-500/30"
              textClassName="text-2xl"
            />
            <span className="absolute -bottom-1 -right-1 rounded-full bg-[#15803D] p-1 text-white ring-2 ring-white">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                <h2 className="text-2xl font-black text-slate-900">{member.fullName}</h2>
                <span className="inline-block self-center rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-[#15803D]">
                  {member.currentPlanName}
                </span>
                <span className="font-mono text-xs font-semibold text-slate-400">
                  {member.memberNumber}
                </span>
              </div>
              <div className="hidden sm:block shrink-0">
                <TakeHealthLogo variant="dark" size="sm" showSlogan={false} />
              </div>
            </div>

            {/* Quick Stats Pill Row from prototype */}
            <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-semibold text-slate-600">
              <div className="flex items-center gap-1.5">
                <CalendarCheck className="h-4 w-4 text-slate-400" />
                <span>{ageLabel !== null ? `${ageLabel} yrs` : member.dob || 'DOB not set'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <User className="h-4 w-4 text-slate-400" />
                <span>{member.gender}{member.maritalStatus ? ` • ${member.maritalStatus}` : ''}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Activity className="h-4 w-4 text-slate-400" />
                <span>{member.height || 'Height —'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Scale className="h-4 w-4 text-slate-400" />
                <span>{member.currentWeight} kg (Target: {member.targetWeight} kg)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <HeartPulse className="h-4 w-4 text-rose-500" />
                <span>Blood Group {member.bloodGroup}</span>
              </div>
              {member.nin && (
                <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                  <span>NIN: {member.nin}</span>
                </div>
              )}
            </div>
          </div>

          {/* QR Code Pass Box */}
          <div className="hidden lg:flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
            <QrCode className="h-12 w-12 text-[#0B2A20]" />
            <span className="text-[10px] font-mono font-bold text-slate-500 mt-1">
              {member.memberNumber}
            </span>
            {member.pin && (
              <span className="text-[10px] font-mono font-black text-[#15803D]">
                PIN: {member.pin}
              </span>
            )}
          </div>
        </div>

        {/* Tabs Bar */}
        <div className="mt-6 flex overflow-x-auto border-b border-slate-200 gap-6 text-xs font-bold">
          {(['Overview', 'Assessment', 'Measurements', 'Workouts', 'Attendance', 'Payments', 'Cycles'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-3 transition-colors shrink-0 cursor-pointer ${
                activeTab === tab
                  ? 'border-b-2 border-[#15803D] text-[#15803D]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab === 'Cycles'
                ? `Membership Cycles (${memberCycles.length})`
                : tab === 'Assessment'
                ? 'Assessment Form'
                : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: Onboarding Fitness Test & Assessment Form */}
      {activeTab === 'Assessment' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <FitnessAssessmentSummaryView
            assessment={member.fitnessAssessment}
            memberName={member.fullName}
          />
        </div>
      )}

      {/* Tab: Overview (Direct prototype reproduction) */}
      {activeTab === 'Overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Membership Overview */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Membership Overview
                </h3>
                <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                  {liveStats.totalCycleDays} Days Cycle
                </span>
              </div>

              {/* Radial gauge representation */}
              <div className="my-4 flex items-center justify-center">
                <div className="relative flex items-center justify-center">
                  <svg width="120" height="120" viewBox="0 0 100 100" className="-rotate-90">
                    <circle cx="50" cy="50" r="38" stroke="#E2E8F0" strokeWidth="10" fill="none" />
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#15803D"
                      strokeWidth="10"
                      strokeDasharray={circleCircumference}
                      strokeDashoffset={elapsedOffset}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-lg font-black text-slate-900">
                      {liveStats.daysPresent} / {liveStats.totalCycleDays}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Days Present</span>
                  </div>
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-[#15803D]">{liveStats.daysRemaining} Days Remaining</span>
                  <span className="text-slate-400">{liveStats.cycleProgressPercent}% used</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#15803D] transition-all"
                    style={{ width: `${Math.min(100, liveStats.cycleProgressPercent)}%` }}
                  ></div>
                </div>
                <p className="text-[11px] text-slate-400 text-center pt-1">
                  Next renewal: <strong className="text-slate-700">{member.nextRenewalDate}</strong>
                </p>
              </div>
            </div>

            {/* Card 2: Workout Streak */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Workout Streak &amp; Hours
                </h3>
                <span className="rounded-full bg-orange-100 p-1.5 text-orange-600">
                  <Flame className="h-4 w-4" />
                </span>
              </div>

              <div className="my-3 text-center">
                <div className="inline-flex items-center gap-2">
                  <span className="text-3xl font-black text-slate-900">🔥 {member.workoutStreak} Days</span>
                </div>
                <p className="text-xs font-bold text-orange-600 mt-1">
                  Today: {formatHoursDecimal(liveStats.todaySecondsLogged)} • Total: {formatHoursDecimal(liveStats.totalSecondsLogged)}
                </p>
              </div>

              {/* Wave Graphic */}
              <div className="h-16 w-full">
                <svg viewBox="0 0 200 60" className="h-full w-full stroke-orange-500 fill-orange-50/50">
                  <path
                    d="M0 45 Q 25 20, 50 40 T 100 25 T 150 15 T 200 10 L 200 60 L 0 60 Z"
                  />
                  <path
                    d="M0 45 Q 25 20, 50 40 T 100 25 T 150 15 T 200 10"
                    fill="none"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              <p className="text-[11px] text-slate-400 text-center">
                Avg/day: <strong>{formatHoursDecimal(avgSecondsPerActiveDay)}</strong>
              </p>
            </div>

            {/* Card 3: Attendance Rate */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Attendance
                </h3>
                <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                  {currentMonthLabel}
                </span>
              </div>

              {/* Donut representation */}
              <div className="my-2 flex items-center justify-center">
                <div className="relative flex items-center justify-center">
                  <svg width="100" height="100" viewBox="0 0 100 100" className="-rotate-90">
                    <circle cx="50" cy="50" r="38" stroke="#E2E8F0" strokeWidth="10" fill="none" />
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#15803D"
                      strokeWidth="10"
                      strokeDasharray={circleCircumference}
                      strokeDashoffset={attendanceOffset}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-lg font-black text-slate-900">{liveStats.attendanceRatePercent}%</span>
                    <span className="text-[9px] font-bold text-slate-400">Cycle Rate</span>
                  </div>
                </div>
              </div>

              {/* Legend */}
              <div className="flex justify-around text-xs border-t border-slate-100 pt-2 font-medium">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#15803D]" />
                  <span>Present: <strong>{liveStats.daysPresent}</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-blue-500" />
                  <span>Sessions: <strong>{liveStats.totalSessions}</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <span>Left: <strong>{liveStats.daysRemaining}d</strong></span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Info Bar from prototype */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-slate-100 p-2 text-slate-600">
                <User className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">Assigned Coach</p>
                <p className="text-xs font-bold text-slate-900">{member.trainerName || 'Unassigned'}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-slate-100 p-2 text-slate-600">
                <CalendarCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">Joined On</p>
                <p className="text-xs font-bold text-slate-900">{member.joinedDate}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-slate-100 p-2 text-slate-600">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">Last Clock In / Out</p>
                <p className="text-xs font-bold text-slate-900">
                  {member.lastCheckInTime
                    ? `${member.lastCheckInTime}${member.lastCheckOutTime && !member.isCurrentlyCheckedIn ? ` → ${member.lastCheckOutTime}` : ''}`
                    : 'No check-in yet'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-100 p-2 text-[#15803D]">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">Status</p>
                <p className="text-xs font-bold text-[#15803D]">
                  {member.status} {member.isCurrentlyCheckedIn ? '• In Gym' : ''}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Membership Cycles (Prompt requirement #24: Historical integrity!) */}
      {activeTab === 'Cycles' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Permanent Membership Cycles Ledger
              </h3>
              <p className="text-xs text-slate-500">
                History is append-only. Renewals generate new cycles without overwriting prior records.
              </p>
            </div>
            <button
              onClick={() => setShowRenewalModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#166534]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Renew New Cycle</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {memberCycles.map(c => (
              <div key={c.id} className="py-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 font-extrabold text-xs text-[#15803D]">
                      #{c.cycleNumber}
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {c.planName} (Cycle #{c.cycleNumber})
                      </p>
                      <p className="text-xs text-slate-500">
                        {c.startDate} to {c.endDate} ({c.totalCycleDays} days)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        c.status === 'active'
                          ? 'bg-emerald-100 text-[#15803D]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {c.status.toUpperCase()}
                    </span>
                    <span className="text-xs font-extrabold text-slate-800">
                      ₦{c.amountPaid.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5">
                  <div>
                    <span className="text-slate-400">Attendance:</span>{' '}
                    <strong>{c.attendanceDays} / {c.totalCycleDays} Days</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Trainer:</span>{' '}
                    <strong>{c.trainerName || 'Self-Guided'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Weight delta:</span>{' '}
                    <strong>{c.startingWeight}kg → {c.endingWeight || member.currentWeight}kg</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Notes:</span>{' '}
                    <span className="truncate">{c.notes || 'Normal cycle progression.'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Attendance */}
      {activeTab === 'Attendance' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900">Attendance &amp; Daily Hours Log</h3>
            <span className="text-xs font-bold text-[#15803D]">
              {liveStats.daysPresent} Days Present • {formatHoursDecimal(liveStats.totalSecondsLogged)} Total
            </span>
          </div>
          {memberAttendance.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No clock-in records logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {memberAttendance.map(a => (
                <div key={a.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-slate-800">{a.date}</p>
                    <p className="text-slate-500">
                      Time In: <strong className="font-mono text-slate-700">{a.checkInTime}</strong>
                      {' • '}
                      Time Out: <strong className="font-mono text-slate-700">{a.checkOutTime || 'In Session'}</strong>
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Present
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                      {a.durationSeconds
                        ? `${formatDurationCompact(a.durationSeconds)} (${formatHoursDecimal(a.durationSeconds, a.durationMinutes)})`
                        : a.durationMinutes
                        ? `${a.durationMinutes} mins`
                        : 'Active'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Workouts */}
      {activeTab === 'Workouts' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <h3 className="text-base font-extrabold text-slate-900">Prescribed Workout Sessions</h3>
          {memberWorkouts.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No workout sessions logged yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {memberWorkouts.map(w => (
                <div key={w.id} className="rounded-2xl border border-slate-200 p-4 bg-slate-50/50">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900">{w.title}</h4>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${w.completed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {w.completed ? 'Completed' : 'Upcoming'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{w.date} at {w.time} • Coach: {w.trainerName}</p>
                  <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2 text-xs">
                    {w.exercises.map((e, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span className="text-slate-700 font-medium">{e.name}</span>
                        <span className="font-bold text-slate-900">{e.sets} × {e.reps} {e.weight ? `(${e.weight})` : ''}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Measurements */}
      {activeTab === 'Measurements' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">Body Composition Metrics</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-xs text-slate-400">Current Weight</span>
                <p className="text-xl font-black text-slate-900">{member.currentWeight} kg</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-xs text-slate-400">Target Weight</span>
                <p className="text-xl font-black text-slate-900">{member.targetWeight} kg</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-xs text-slate-400">Body Fat %</span>
                <p className="text-xl font-black text-slate-900">{member.bodyFat !== undefined ? `${member.bodyFat}%` : '—'}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-xs text-slate-400">Skeletal Muscle</span>
                <p className="text-xl font-black text-slate-900">{member.muscleMass !== undefined ? `${member.muscleMass} kg` : '—'}</p>
              </div>
            </div>
          </div>

          <AFitStaffMeasurementsPanel
            memberId={member.id}
            memberNumber={member.memberNumber}
            memberName={member.fullName}
          />
        </div>
      )}

      {/* Tab: Payments */}
      {activeTab === 'Payments' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <h3 className="text-base font-extrabold text-slate-900">Payment History & Invoices</h3>
          <div className="divide-y divide-slate-100">
            {memberCycles.map(c => (
              <div key={c.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-800">Invoice #{c.id.toUpperCase()}</p>
                  <p className="text-slate-500">{c.planName} Subscription • {c.startDate}</p>
                </div>
                <div className="text-right">
                  <span className="font-black text-slate-900">₦{c.amountPaid.toLocaleString()}</span>
                  <p className="text-[10px] text-emerald-600 font-bold">Paid via Card</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Renewal Modal */}
      {showRenewalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              Renew Membership Cycle
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Member: <strong>{member.fullName}</strong> ({member.memberNumber})
            </p>

            <form onSubmit={handleRenewSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Plan</label>
                <select
                  value={selectedPlanId}
                  onChange={e => setSelectedPlanId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800"
                >
                  {plans.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} (₦{p.price.toLocaleString()} / {p.cycleDays} days)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Discount (₦)</label>
                <input
                  type="number"
                  value={discountAmount}
                  onChange={e => setDiscountAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={renewalNotes}
                  onChange={e => setRenewalNotes(e.target.value)}
                  placeholder="Renewal comments or payment reference..."
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowRenewalModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white hover:bg-[#166534]"
                >
                  Confirm Renewal (Create Cycle)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
