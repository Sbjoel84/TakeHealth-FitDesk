import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Member, isFullAccessRole } from '../../types';
import { computeLiveMemberStats, getLocalDateStr } from '../../utils/attendanceUtils';
import {
  ClientOnboardingAssessmentForm,
  ClientOnboardingSubmission
} from '../fitness/ClientOnboardingAssessmentForm';
import { UserAvatar } from '../common/UserAvatar';
import {
  AFitStaffMeasurementsPanel,
  AFitBodyCompositionRecord
} from '../../modules/AFitHealthIntegration';
import {
  ChevronRight,
  UserPlus,
  FileUp,
  QrCode,
  CheckCircle2,
  X,
  KeyRound,
  Paperclip,
  Send,
  Bluetooth,
  Activity,
  HeartPulse,
  Scale,
  Plus
} from 'lucide-react';

export const TrainerDashboard: React.FC = () => {
  const {
    currentUser,
    members,
    plans,
    reports,
    attendance,
    workouts,
    cycles,
    metrics,
    registerMember,
    updateMemberProfile,
    logClientProgress,
    addWorkoutSession,
    submitDepartmentReport,
    setSelectedMemberId,
    setActiveView,
    setIsStaffQrModalOpen
  } = useApp();

  const trainerClients = members.filter(
    m =>
      m.trainerId === currentUser.id ||
      (m.trainerName && m.trainerName.toLowerCase() === currentUser.name.toLowerCase()) ||
      isFullAccessRole(currentUser.role)
  );
  const selectableClients = trainerClients.length > 0 ? trainerClients : members;

  // Add Client Modal State (auto-creates Client Portal + QR + PIN + 12-Section Fitness Assessment)
  const [showAddClientModal, setShowAddClientModal] = useState(false);
  const [createdClient, setCreatedClient] = useState<Member | null>(null);

  // Upload Report to Super Admin Modal State
  const [showUploadReportModal, setShowUploadReportModal] = useState(false);
  const [reportForm, setReportForm] = useState({
    reportType: 'Weekly' as 'Daily' | 'Weekly' | 'Monthly',
    period: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    highlights: '',
    challenges: '',
    attendanceOrUsageSummary: '',
    attachmentName: '',
    attachmentSize: ''
  });
  const [reportSuccessMsg, setReportSuccessMsg] = useState<string | null>(null);

  // Quick Session Logger State
  const [sessionClientId, setSessionClientId] = useState<string>(selectableClients[0]?.id || '');
  const [sessionSplit, setSessionSplit] = useState('Lower Body Power & Core');
  const [sessionNotes, setSessionNotes] = useState('');
  const [sessionSavedMsg, setSessionSavedMsg] = useState<string | null>(null);

  // AFit Body Composition & Wellness Synchronization State
  const afitSectionRef = useRef<HTMLDivElement | null>(null);
  const [afitClientId, setAfitClientId] = useState<string>(selectableClients[0]?.id || '');
  const activeAfitClient =
    selectableClients.find(c => c.id === afitClientId) || selectableClients[0] || null;
  const [afitProfileDraft, setAfitProfileDraft] = useState<string>(activeAfitClient?.afitProfileId || '');
  const [showCoachCheckInForm, setShowCoachCheckInForm] = useState(false);
  const [coachSyncNotice, setCoachSyncNotice] = useState<string | null>(null);
  const [coachMetricsForm, setCoachMetricsForm] = useState({
    weight: activeAfitClient ? String(activeAfitClient.currentWeight || '') : '',
    bodyFat: activeAfitClient?.bodyFat !== undefined ? String(activeAfitClient.bodyFat) : '',
    muscleMass: activeAfitClient?.muscleMass !== undefined ? String(activeAfitClient.muscleMass) : '',
    bmi: activeAfitClient?.bmi !== undefined ? String(activeAfitClient.bmi) : '',
    restingHeartRate:
      activeAfitClient?.restingHeartRate !== undefined ? String(activeAfitClient.restingHeartRate) : '',
    steps: '',
    notes: ''
  });

  useEffect(() => {
    if (!activeAfitClient) return;
    setAfitProfileDraft(activeAfitClient.afitProfileId || '');
    setCoachMetricsForm(prev => ({
      ...prev,
      weight: String(activeAfitClient.currentWeight || ''),
      bodyFat: activeAfitClient.bodyFat !== undefined ? String(activeAfitClient.bodyFat) : '',
      muscleMass: activeAfitClient.muscleMass !== undefined ? String(activeAfitClient.muscleMass) : '',
      bmi: activeAfitClient.bmi !== undefined ? String(activeAfitClient.bmi) : '',
      restingHeartRate:
        activeAfitClient.restingHeartRate !== undefined ? String(activeAfitClient.restingHeartRate) : ''
    }));
  }, [
    activeAfitClient?.id,
    activeAfitClient?.afitProfileId,
    activeAfitClient?.currentWeight,
    activeAfitClient?.bodyFat,
    activeAfitClient?.muscleMass,
    activeAfitClient?.bmi,
    activeAfitClient?.restingHeartRate
  ]);

  const activeAfitClientMetrics = activeAfitClient
    ? metrics.filter(mt => !mt.memberId || mt.memberId === activeAfitClient.id)
    : [];

  const todayStr = getLocalDateStr();
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const trainerWorkoutsToday = workouts.filter(
    w =>
      w.date === todayStr &&
      (w.trainerName.toLowerCase() === currentUser.name.toLowerCase() ||
        trainerClients.some(c => c.id === w.memberId))
  );

  const liveAttendanceAvg =
    trainerClients.length > 0
      ? Math.round(
          trainerClients.reduce(
            (sum, c) => sum + computeLiveMemberStats(c, attendance, cycles, metrics).attendanceRatePercent,
            0
          ) / trainerClients.length
        )
      : 0;

  const handleOnboardingSubmit = ({ memberData }: ClientOnboardingSubmission) => {
    const member = registerMember({
      ...memberData,
      trainerId: currentUser.id,
      trainerName: memberData.trainerName || currentUser.name
    });
    setCreatedClient(member);
    if (!sessionClientId) setSessionClientId(member.id);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    setReportForm(prev => ({
      ...prev,
      attachmentName: file.name,
      attachmentSize: sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`
    }));
  };

  const handleUploadReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportForm.highlights.trim()) return;
    submitDepartmentReport({
      departmentId: currentUser.departmentId || 'dept-fitness',
      departmentName: currentUser.departmentName || 'Fitness & Coaching',
      reportType: reportForm.reportType,
      period: reportForm.period,
      submittedBy: currentUser.name,
      highlights: reportForm.highlights,
      challenges: reportForm.challenges || 'None reported',
      attendanceOrUsageSummary: reportForm.attendanceOrUsageSummary,
      metrics: [
        { label: 'Active PT Clients', value: String(trainerClients.length) },
        {
          label: 'Sessions Completed',
          value: String(
            workouts.filter(
              w =>
                w.completed &&
                (w.trainerName.toLowerCase() === currentUser.name.toLowerCase() ||
                  trainerClients.some(c => c.id === w.memberId))
            ).length
          )
        },
        { label: 'Avg Attendance', value: `${liveAttendanceAvg}%` }
      ],
      attachmentName: reportForm.attachmentName || undefined,
      attachmentSize: reportForm.attachmentSize || undefined,
      recipientRole: 'super_admin'
    });
    setShowUploadReportModal(false);
    setReportForm(prev => ({ ...prev, highlights: '', challenges: '', attachmentName: '', attachmentSize: '' }));
    setReportSuccessMsg('Report uploaded and dispatched directly to the Super Admin Dashboard.');
    setTimeout(() => setReportSuccessMsg(null), 5000);
  };

  const handleSaveSession = () => {
    const resolvedClientId = sessionClientId || trainerClients[0]?.id;
    const c = members.find(m => m.id === resolvedClientId);
    if (!c) return;
    addWorkoutSession({
      title: sessionSplit.trim() || 'Personal Training Session',
      date: todayStr,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      memberId: c.id,
      memberName: c.fullName,
      trainerName: currentUser.name,
      type: c.fitnessGoal || 'Personal Training',
      durationMinutes: 60,
      exercises: [
        {
          name: sessionSplit.trim() || 'Guided Conditioning Block',
          sets: 4,
          reps: '10–12',
          weight: 'Progressive'
        }
      ],
      completed: true,
      notes: sessionNotes.trim() || undefined
    });
    setSessionSavedMsg(`Saved "${sessionSplit}" workout record for ${c.fullName}.`);
    setSessionNotes('');
    setTimeout(() => setSessionSavedMsg(null), 4000);
  };

  const myUploadedReports = reports.filter(
    r => r.submittedBy === currentUser.name || r.recipientRole === 'super_admin'
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Good Morning, {currentUser.name.split(' ')[0]} 👋
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Coach & Personal Trainer Hub • Add Clients (Auto-Provisions Client Portal & QR PIN), Log Workouts, & Send Reports to Super Admin
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsStaffQrModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 text-xs font-bold text-[#086938] dark:text-[#82C326] hover:bg-emerald-100 transition-all cursor-pointer"
          >
            <QrCode className="h-4 w-4" />
            <span>My Staff QR & Clock ({currentUser.isCurrentlyClockedIn ? 'On Shift' : 'Clock In'})</span>
          </button>

          <button
            onClick={() => setShowUploadReportModal(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#82C326] transition-all cursor-pointer"
          >
            <FileUp className="h-4 w-4 text-[#086938] dark:text-[#82C326]" />
            <span>Upload Report to Super Admin</span>
          </button>

          <button
            onClick={() => {
              setCreatedClient(null);
              setShowAddClientModal(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-[#086938] hover:bg-[#064e29] px-4 py-2 text-xs font-black text-white shadow-sm transition-all cursor-pointer"
          >
            <UserPlus className="h-4 w-4 text-[#82C326]" />
            <span>+ Add Client & Create Portal</span>
          </button>
        </div>
      </div>

      {reportSuccessMsg && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 p-3.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#086938] dark:text-[#82C326]" />
          <span>{reportSuccessMsg}</span>
        </div>
      )}

      {/* 4 Trainer KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <span className="text-xs font-bold text-slate-400">Your Assigned Clients</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">{trainerClients.length}</p>
          <p className="text-[11px] font-bold text-[#15803D] dark:text-[#82C326] mt-1">All with active Client Portals</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <span className="text-xs font-bold text-slate-400">Today's Sessions</span>
          <p className="text-3xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{trainerWorkoutsToday.length}</p>
          <p className="text-[11px] font-medium text-slate-400 mt-1">
            {trainerWorkoutsToday.filter(w => w.completed).length} completed, {trainerWorkoutsToday.filter(w => !w.completed).length} upcoming
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <span className="text-xs font-bold text-slate-400">Reports Sent</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">{myUploadedReports.length}</p>
          <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400 mt-1">Synced with Super Admin</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <span className="text-xs font-bold text-slate-400">Average Attendance</span>
          <p className="text-3xl font-black text-[#15803D] dark:text-[#82C326] mt-1">{liveAttendanceAvg}%</p>
          <p className="text-[11px] font-bold text-[#15803D] dark:text-[#82C326] mt-1">Live client check-in rate</p>
        </div>
      </div>

      {/* Today's Schedule + Workout Logging */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Today's Personal Training Schedule
            </h3>
            <span className="text-xs font-semibold text-slate-400">{todayLabel}</span>
          </div>

          {trainerWorkoutsToday.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs text-slate-400">
              No personal training sessions logged today yet. Use the Session Logger on the right or enroll a client to start tracking sessions.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {trainerWorkoutsToday.map(sess => {
                const clientMatch = members.find(m => m.id === sess.memberId);
                return (
                  <div key={sess.id} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold text-slate-400 w-16">
                        {sess.time}
                      </span>
                      <UserAvatar
                        src={clientMatch?.profilePhoto}
                        name={sess.memberName}
                        className="h-9 w-9 rounded-full ring-1 ring-slate-200 dark:ring-slate-700"
                        textClassName="text-xs"
                      />
                      <div>
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white">{sess.memberName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{sess.title}</p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        sess.completed
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-[#15803D] dark:text-[#82C326]'
                          : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {sess.completed ? 'Completed' : 'Upcoming'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Workout Logger */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Session Logger</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Record sets, weights, and performance notes directly into client profile
            </p>

            {sessionSavedMsg && (
              <div className="mt-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 p-2.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                {sessionSavedMsg}
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Client</label>
                <select
                  value={sessionClientId}
                  onChange={e => setSessionClientId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  {trainerClients.map(c => (
                    <option key={c.id} value={c.id}>{c.fullName} ({c.memberNumber})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Focus Split</label>
                <input
                  type="text"
                  value={sessionSplit}
                  onChange={e => setSessionSplit(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Notes / PR</label>
                <textarea
                  rows={2}
                  value={sessionNotes}
                  onChange={e => setSessionNotes(e.target.value)}
                  placeholder="e.g. Squat +5kg personal best. Form was crisp."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          <button
            onClick={handleSaveSession}
            className="mt-4 rounded-xl bg-[#15803D] py-2.5 text-xs font-bold text-white hover:bg-[#166534] cursor-pointer"
          >
            Save Workout Record
          </button>
        </div>
      </div>

      {/* My Assigned Clients Cards */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">My Assigned Clients ({trainerClients.length})</h3>
          <button
            onClick={() => {
              setCreatedClient(null);
              setShowAddClientModal(true);
            }}
            className="text-xs font-bold text-[#086938] dark:text-[#82C326] hover:underline cursor-pointer"
          >
            + Enroll New Client
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {trainerClients.map(c => (
            <div
              key={c.id}
              onClick={() => {
                setSelectedMemberId(c.id);
                setActiveView('clients');
              }}
              className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 p-4 hover:border-emerald-300 dark:hover:border-[#82C326] hover:shadow-md transition-all bg-slate-50/40 dark:bg-slate-800/40"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    src={c.profilePhoto}
                    name={c.fullName}
                    className="h-12 w-12 rounded-xl ring-2 ring-emerald-500/20"
                    textClassName="text-sm"
                  />
                  <div className="min-w-0">
                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{c.fullName}</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold truncate">{c.fitnessGoal}</p>
                  </div>
                </div>
                {c.pin && (
                  <span className="rounded-lg bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-mono font-black text-[#086938] dark:text-[#82C326]">
                    PIN: {c.pin}
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-xs bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Weight</span>
                  <p className="font-extrabold text-slate-800 dark:text-slate-200">{c.currentWeight} kg</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Body Fat</span>
                  <p className="font-extrabold text-slate-800 dark:text-slate-200">
                    {c.bodyFat !== undefined ? `${c.bodyFat}%` : '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Attend.</span>
                  <p className="font-extrabold text-[#15803D] dark:text-[#82C326]">{c.monthlyAttendanceRate}%</p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 text-xs font-bold text-[#15803D] dark:text-[#82C326]">
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setAfitClientId(c.id);
                    afitSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 text-[10px] font-black text-[#086938] dark:text-[#82C326] hover:bg-emerald-100 cursor-pointer"
                >
                  <Bluetooth className="h-3 w-3" />
                  <span>{c.afitProfileId ? `AFit: ${c.afitProfileId}` : 'AFit & Metrics'}</span>
                </button>
                <span className="inline-flex items-center gap-1">
                  <span>View Profile & Journey</span>
                  <ChevronRight className="h-4 w-4" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AFit Health Body Composition & Wellness Metrics Synchronization */}
      <div
        ref={afitSectionRef}
        className="rounded-3xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 p-2.5 text-[#086938] dark:text-[#82C326] shrink-0">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                AFit Health Body Composition &amp; Wellness Metrics Sync
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Monitor live AFit Smart Scale readings synced by your clients, link AFit Profile IDs, import AFit exports, and log coach body-comp &amp; wellness check-ins.
              </p>
            </div>
          </div>

          {selectableClients.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeAfitClient?.id || ''}
                onChange={e => setAfitClientId(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white"
              >
                {selectableClients.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.memberNumber})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowCoachCheckInForm(prev => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#086938] hover:bg-[#064e29] px-3.5 py-2 text-xs font-black text-white shadow-xs cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#82C326]" />
                <span>{showCoachCheckInForm ? 'Close Check-In' : 'Log Wellness Check-In'}</span>
              </button>
            </div>
          )}
        </div>

        {coachSyncNotice && (
          <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 p-3 text-xs font-bold text-[#086938] dark:text-[#82C326] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{coachSyncNotice}</span>
          </div>
        )}

        {!activeAfitClient ? (
          <p className="text-xs text-slate-400 text-center py-6">
            Enroll or assign a client above to inspect their AFit body composition and wellness metrics.
          </p>
        ) : (
          <>
            {/* Client AFit Profile ID Handshake + Current Body Comp & Wellness Snapshot */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <form
                onSubmit={e => {
                  e.preventDefault();
                  const cleanId = afitProfileDraft.trim();
                  if (!cleanId) return;
                  updateMemberProfile(activeAfitClient.id, { afitProfileId: cleanId });
                  setCoachSyncNotice(
                    `Linked AFit Profile ID "${cleanId}" to ${activeAfitClient.fullName} (${activeAfitClient.memberNumber}).`
                  );
                  setTimeout(() => setCoachSyncNotice(null), 4000);
                }}
                className="lg:col-span-5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Bluetooth className="h-4 w-4 text-[#086938] dark:text-[#82C326]" />
                    <span>Client AFit Profile ID</span>
                  </span>
                  {activeAfitClient.afitProfileId && (
                    <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-mono font-black text-[#086938] dark:text-[#82C326]">
                      {activeAfitClient.afitProfileId}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Match this client&apos;s AFit app handle so incoming scale exports route straight into their portal.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={120}
                    value={afitProfileDraft}
                    onChange={e => setAfitProfileDraft(e.target.value)}
                    placeholder="e.g. AFIT-CLIENT-01"
                    className="flex-1 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={!afitProfileDraft.trim()}
                    className="rounded-xl bg-[#086938] hover:bg-[#064e29] disabled:opacity-50 px-3.5 py-1.5 text-xs font-black text-white cursor-pointer"
                  >
                    Save ID
                  </button>
                </div>
              </form>

              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-xs">
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Weight</span>
                  <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {activeAfitClient.currentWeight} kg
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Target</span>
                  <p className="text-lg font-black text-blue-600 dark:text-blue-400 mt-0.5">
                    {activeAfitClient.targetWeight} kg
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Body Fat</span>
                  <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                    {activeAfitClient.bodyFat !== undefined ? `${activeAfitClient.bodyFat}%` : '—'}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Muscle</span>
                  <p className="text-lg font-black text-[#086938] dark:text-[#82C326] mt-0.5">
                    {activeAfitClient.muscleMass !== undefined ? `${activeAfitClient.muscleMass} kg` : '—'}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
                  <span className="text-[10px] font-bold uppercase text-slate-400">BMI</span>
                  <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {activeAfitClient.bmi !== undefined ? activeAfitClient.bmi : '—'}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Resting HR</span>
                  <p className="text-lg font-black text-rose-600 dark:text-rose-400 mt-0.5 flex items-center gap-1">
                    <HeartPulse className="h-3.5 w-3.5" />
                    {activeAfitClient.restingHeartRate !== undefined
                      ? `${activeAfitClient.restingHeartRate}`
                      : '—'}
                  </p>
                </div>
              </div>
            </div>

            {/* Coach Body-Comp & Wellness Check-In Form */}
            {showCoachCheckInForm && (
              <form
                onSubmit={e => {
                  e.preventDefault();
                  const w = Number(coachMetricsForm.weight);
                  if (!w || w <= 0) return;
                  logClientProgress({
                    memberId: activeAfitClient.id,
                    weight: w,
                    bodyFat: coachMetricsForm.bodyFat ? Number(coachMetricsForm.bodyFat) : undefined,
                    muscleMass: coachMetricsForm.muscleMass ? Number(coachMetricsForm.muscleMass) : undefined,
                    bmi: coachMetricsForm.bmi ? Number(coachMetricsForm.bmi) : undefined,
                    restingHeartRate: coachMetricsForm.restingHeartRate
                      ? Number(coachMetricsForm.restingHeartRate)
                      : undefined,
                    steps: coachMetricsForm.steps ? Number(coachMetricsForm.steps) : undefined,
                    notes:
                      coachMetricsForm.notes.trim() ||
                      `Coach check-in logged by ${currentUser.name}`
                  });
                  setShowCoachCheckInForm(false);
                  setCoachMetricsForm(prev => ({ ...prev, steps: '', notes: '' }));
                  setCoachSyncNotice(
                    `Saved body composition & wellness check-in for ${activeAfitClient.fullName}.`
                  );
                  setTimeout(() => setCoachSyncNotice(null), 4000);
                }}
                className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-slate-50/80 dark:bg-slate-800/40 p-4 space-y-3 text-xs"
              >
                <p className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Activity className="h-4 w-4 text-[#086938] dark:text-[#82C326]" />
                  <span>Log Coach Body-Comp &amp; Wellness Check-In — {activeAfitClient.fullName}</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Weight (kg) *</label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      value={coachMetricsForm.weight}
                      onChange={e => setCoachMetricsForm({ ...coachMetricsForm, weight: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Body Fat (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={coachMetricsForm.bodyFat}
                      onChange={e => setCoachMetricsForm({ ...coachMetricsForm, bodyFat: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Muscle Mass (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={coachMetricsForm.muscleMass}
                      onChange={e => setCoachMetricsForm({ ...coachMetricsForm, muscleMass: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">BMI</label>
                    <input
                      type="number"
                      step="0.1"
                      value={coachMetricsForm.bmi}
                      onChange={e => setCoachMetricsForm({ ...coachMetricsForm, bmi: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Resting HR (bpm)</label>
                    <input
                      type="number"
                      value={coachMetricsForm.restingHeartRate}
                      onChange={e =>
                        setCoachMetricsForm({ ...coachMetricsForm, restingHeartRate: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Avg Steps</label>
                    <input
                      type="number"
                      placeholder="e.g. 9200"
                      value={coachMetricsForm.steps}
                      onChange={e => setCoachMetricsForm({ ...coachMetricsForm, steps: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                    />
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Coach assessment notes (e.g. Lean mass +0.8kg over 3-week block)"
                    value={coachMetricsForm.notes}
                    onChange={e => setCoachMetricsForm({ ...coachMetricsForm, notes: e.target.value })}
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#086938] hover:bg-[#064e29] px-4 py-1.5 text-xs font-black text-white cursor-pointer"
                  >
                    Save Client Metrics
                  </button>
                </div>
              </form>
            )}

            {/* Recent Wellness & Biometric Trend */}
            {activeAfitClientMetrics.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                {activeAfitClientMetrics.slice(0, 4).map((mt, idx) => (
                  <div
                    key={`${mt.date}-${idx}`}
                    className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white">{mt.date}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {mt.steps.toLocaleString()} steps • {mt.heartRateAvg} bpm
                      </p>
                    </div>
                    <span className="font-mono font-black text-[#086938] dark:text-[#82C326] shrink-0">
                      {mt.weight}kg{mt.bodyFat !== undefined ? ` / ${mt.bodyFat}%` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Real-Time Cloud AFit Scale Synced Records & Export Importer */}
            <AFitStaffMeasurementsPanel
              memberId={activeAfitClient.id}
              memberNumber={activeAfitClient.memberNumber}
              memberName={activeAfitClient.fullName}
              identity={{
                userId: currentUser.id,
                memberId: activeAfitClient.id,
                memberNumber: activeAfitClient.memberNumber,
                fullName: activeAfitClient.fullName,
                currentWeightKg: activeAfitClient.currentWeight,
                afitProfileId: activeAfitClient.afitProfileId
              }}
              onRecordImported={(record: AFitBodyCompositionRecord) => {
                if (record.weightKg === undefined) return;
                logClientProgress({
                  memberId: activeAfitClient.id,
                  weight: record.weightKg,
                  bodyFat: record.bodyFatPct,
                  muscleMass: record.muscleMassKg ?? record.skeletalMuscleMassKg ?? record.leanBodyMassKg,
                  bmi: record.bmi,
                  notes: `AFit Smart Scale (${record.sourceAppName} • ${record.measurementMethod} • Measured ${record.measuredAt.slice(0, 10)})`
                });
                setCoachSyncNotice(
                  `Synced AFit scale reading (${record.weightKg} kg) into ${activeAfitClient.fullName}'s wellness record.`
                );
                setTimeout(() => setCoachSyncNotice(null), 5000);
              }}
            />
          </>
        )}
      </div>

      {/* Add Client & Auto-Create Portal Modal (Includes Complete 12-Section TakeHealth Fitness Test & Assessment Form) */}
      {showAddClientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs">
          <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Client Onboarding — Fitness Test &amp; Assessment Form
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Captures the full 12-section TakeHealth baseline assessment and auto-provisions Client Portal, personalised QR &amp; PIN
                </p>
              </div>
              <button
                onClick={() => setShowAddClientModal(false)}
                className="rounded-full bg-slate-100 dark:bg-slate-800 p-2 text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {createdClient ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-[#086938] dark:text-[#82C326] font-black text-sm">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>Client Onboarded, Assessment Saved &amp; Personalised QR Created!</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-xl bg-white dark:bg-slate-900 p-3 border border-emerald-200 dark:border-emerald-800">
                      <span className="text-[10px] uppercase text-slate-400 font-bold">Client Name &amp; ID</span>
                      <p className="font-black text-slate-900 dark:text-white mt-0.5">{createdClient.fullName}</p>
                      <p className="font-mono text-[#086938] dark:text-[#82C326] font-bold">{createdClient.memberNumber}</p>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-slate-900 p-3 border border-emerald-200 dark:border-emerald-800">
                      <span className="text-[10px] uppercase text-slate-400 font-bold">Portal Email &amp; Clock PIN</span>
                      <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5 truncate">{createdClient.email}</p>
                      <p className="font-mono text-amber-600 dark:text-amber-400 font-black flex items-center gap-1 mt-0.5">
                        <KeyRound className="h-3.5 w-3.5" /> PIN: {createdClient.pin}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-slate-900 p-3 border border-emerald-200 dark:border-emerald-800">
                      <span className="text-[10px] uppercase text-slate-400 font-bold">Assessment Record</span>
                      <p className="font-mono font-black text-slate-900 dark:text-white mt-0.5">
                        {createdClient.fitnessAssessment?.assessmentId || 'Baseline Saved'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Retest: {createdClient.fitnessAssessment?.summary.retestDate || '8–12 wks'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    onClick={() => {
                      setShowAddClientModal(false);
                      setSelectedMemberId(createdClient.id);
                      setActiveView('clients');
                    }}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    View Client Profile &amp; Assessment
                  </button>
                  <button
                    onClick={() => {
                      setShowAddClientModal(false);
                      setSelectedMemberId(createdClient.id);
                      setActiveView('qr-checkin');
                    }}
                    className="rounded-xl bg-[#086938] px-4 py-2 text-xs font-black text-white cursor-pointer"
                  >
                    Open QR Check-In Station →
                  </button>
                </div>
              </div>
            ) : (
              <ClientOnboardingAssessmentForm
                plans={plans}
                assessorName={currentUser.name}
                assessorId={currentUser.id}
                existingMemberCount={members.length}
                submitLabel="Create Client Portal, Save Assessment & QR Pass"
                onCancel={() => setShowAddClientModal(false)}
                onSubmit={handleOnboardingSubmit}
              />
            )}
          </div>
        </div>
      )}

      {/* Upload Report to Super Admin Modal */}
      {showUploadReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Upload Performance Report to Super Admin
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Attach training logs, client body comp progress PDF/CSV, and operational notes
                </p>
              </div>
              <button
                onClick={() => setShowUploadReportModal(false)}
                className="rounded-full bg-slate-100 dark:bg-slate-800 p-2 text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUploadReport} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Report Frequency</label>
                  <select
                    value={reportForm.reportType}
                    onChange={e => setReportForm({ ...reportForm, reportType: e.target.value as 'Daily' | 'Weekly' | 'Monthly' })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-semibold"
                  >
                    <option value="Daily">Daily Summary</option>
                    <option value="Weekly">Weekly Coaching Report</option>
                    <option value="Monthly">Monthly Transformation Review</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Period</label>
                  <input
                    type="text"
                    required
                    value={reportForm.period}
                    onChange={e => setReportForm({ ...reportForm, period: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Key Highlights & Client Progress</label>
                <textarea
                  rows={3}
                  required
                  value={reportForm.highlights}
                  onChange={e => setReportForm({ ...reportForm, highlights: e.target.value })}
                  placeholder="Summarize client milestones, body composition changes, and coaching wins..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Challenges / Equipment Needs</label>
                <input
                  type="text"
                  value={reportForm.challenges}
                  onChange={e => setReportForm({ ...reportForm, challenges: e.target.value })}
                  placeholder="Optional floor or schedule notes for Super Admin"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Attach Report File (PDF, CSV, XLSX, DOCX)</label>
                <label className="flex items-center justify-between rounded-xl border-2 border-dashed border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20 px-4 py-3 cursor-pointer hover:border-[#086938]">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-semibold">
                    <Paperclip className="h-4 w-4 text-[#086938] dark:text-[#82C326]" />
                    <span>
                      {reportForm.attachmentName
                        ? `${reportForm.attachmentName} (${reportForm.attachmentSize})`
                        : 'Choose report document to upload...'}
                    </span>
                  </div>
                  <input type="file" onChange={handleFileChange} className="hidden" />
                  <span className="rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[10px] font-bold">
                    Browse
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUploadReportModal(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 font-bold text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl bg-[#086938] hover:bg-[#064e29] px-5 py-2 font-black text-white cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5 text-[#82C326]" />
                  <span>Send Report to Super Admin</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
