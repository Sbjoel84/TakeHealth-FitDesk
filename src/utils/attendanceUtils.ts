import { AttendanceRecord, Member, MembershipCycle, FitnessMetric } from '../types';

export function getLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDurationCompact(seconds?: number, minutesFallback?: number): string {
  const totalSec =
    typeof seconds === 'number' && seconds >= 0
      ? Math.round(seconds)
      : typeof minutesFallback === 'number' && minutesFallback >= 0
      ? Math.round(minutesFallback * 60)
      : 0;

  if (totalSec === 0) return '0m';
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  return `${secs}s`;
}

export function formatHoursDecimal(seconds?: number, minutesFallback?: number): string {
  const totalSec =
    typeof seconds === 'number' && seconds >= 0
      ? seconds
      : typeof minutesFallback === 'number' && minutesFallback >= 0
      ? minutesFallback * 60
      : 0;
  const hrs = totalSec / 3600;
  if (hrs === 0) return '0.00 hrs';
  if (hrs < 0.01) return `${hrs.toFixed(4)} hrs`;
  return `${hrs.toFixed(2)} hrs`;
}

export function calculateAge(dob?: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

export interface DailyHoursSummary {
  date: string;
  sessionsCount: number;
  firstIn: string;
  lastOut: string;
  totalSeconds: number;
  totalHours: number;
  hasActiveSession: boolean;
  records: AttendanceRecord[];
}

export interface LiveMemberStats {
  totalCycleDays: number;
  daysPresent: number;
  daysRemaining: number;
  cycleProgressPercent: number;
  attendanceRatePercent: number;
  totalSessions: number;
  totalSecondsLogged: number;
  totalHoursLogged: number;
  todaySecondsLogged: number;
  todayHoursLogged: number;
  dailyBreakdown: DailyHoursSummary[];
  activeSession: AttendanceRecord | null;
  weightProgressPercent: number;
  weightDeltaFromStart: number;
  startingWeight: number;
}

export function computeLiveMemberStats(
  member: Member,
  allAttendance: AttendanceRecord[],
  allCycles: MembershipCycle[],
  allMetrics: FitnessMetric[],
  nowMs: number = Date.now()
): LiveMemberStats {
  const memberAttendance = allAttendance.filter(
    a => a.memberId === member.id || a.memberNumber === member.memberNumber
  );
  const memberCycles = allCycles.filter(c => c.memberId === member.id);
  const activeCycle = memberCycles.find(c => c.status === 'active') || memberCycles[0];
  const memberMetrics = allMetrics
    .filter(mt => mt.memberId === member.id)
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalCycleDays = activeCycle?.totalCycleDays || member.totalCycleDays || 28;
  const uniquePresentDates = new Set(
    memberAttendance.filter(a => a.status === 'present').map(a => a.date)
  );
  const daysPresent = Math.max(uniquePresentDates.size, activeCycle?.attendanceDays || 0);
  const daysRemaining = Math.max(0, member.daysRemaining);
  const daysUsed = Math.min(totalCycleDays, Math.max(daysPresent, totalCycleDays - daysRemaining));
  const cycleProgressPercent =
    totalCycleDays > 0 ? Math.min(100, Math.round((daysUsed / totalCycleDays) * 100)) : 0;

  // Group records by date for Hours Done Per Day
  const byDate = new Map<string, AttendanceRecord[]>();
  for (const rec of memberAttendance) {
    const arr = byDate.get(rec.date) || [];
    arr.push(rec);
    byDate.set(rec.date, arr);
  }

  let totalSecondsLogged = 0;
  let activeSession: AttendanceRecord | null = null;
  const todayStr = getLocalDateStr();
  let todaySecondsLogged = 0;

  const dailyBreakdown: DailyHoursSummary[] = Array.from(byDate.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, recs]) => {
      let daySecs = 0;
      let hasActive = false;
      const ordered = [...recs].reverse();
      for (const r of ordered) {
        if (!r.checkOutTime) {
          hasActive = true;
          activeSession = r;
          if (r.checkInTimestamp) {
            daySecs += Math.max(0, Math.round((nowMs - r.checkInTimestamp) / 1000));
          }
        } else if (typeof r.durationSeconds === 'number') {
          daySecs += r.durationSeconds;
        } else if (typeof r.durationMinutes === 'number') {
          daySecs += Math.round(r.durationMinutes * 60);
        }
      }
      totalSecondsLogged += daySecs;
      if (date === todayStr) {
        todaySecondsLogged = daySecs;
      }
      const firstIn = ordered[0]?.checkInTime || '--:--';
      const lastRec = ordered[ordered.length - 1];
      const lastOut = lastRec?.checkOutTime || (hasActive ? 'In Session' : '--:--');

      return {
        date,
        sessionsCount: ordered.length,
        firstIn,
        lastOut,
        totalSeconds: daySecs,
        totalHours: Number((daySecs / 3600).toFixed(2)),
        hasActiveSession: hasActive,
        records: ordered
      };
    });

  const attendanceRatePercent =
    totalCycleDays > 0 ? Math.min(100, Math.round((daysPresent / totalCycleDays) * 100)) : 0;

  // Weight / body progress calculation
  const startingWeight =
    memberMetrics[0]?.weight ?? activeCycle?.startingWeight ?? member.currentWeight;
  const weightDeltaFromStart = Number((member.currentWeight - startingWeight).toFixed(1));
  const totalGoalDiff = Math.abs(startingWeight - member.targetWeight);
  const achievedDiff =
    startingWeight > member.targetWeight
      ? Math.max(0, startingWeight - member.currentWeight)
      : Math.max(0, member.currentWeight - startingWeight);
  const weightProgressPercent =
    totalGoalDiff > 0 ? Math.min(100, Math.round((achievedDiff / totalGoalDiff) * 100)) : 0;

  return {
    totalCycleDays,
    daysPresent,
    daysRemaining,
    cycleProgressPercent,
    attendanceRatePercent,
    totalSessions: memberAttendance.length,
    totalSecondsLogged,
    totalHoursLogged: Number((totalSecondsLogged / 3600).toFixed(2)),
    todaySecondsLogged,
    todayHoursLogged: Number((todaySecondsLogged / 3600).toFixed(2)),
    dailyBreakdown,
    activeSession,
    weightProgressPercent,
    weightDeltaFromStart,
    startingWeight
  };
}
