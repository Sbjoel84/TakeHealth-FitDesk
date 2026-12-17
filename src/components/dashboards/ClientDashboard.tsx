import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { TakeHealthLogo } from '../common/TakeHealthLogo';
import { UserAvatar } from '../common/UserAvatar';
import { ClientQrGenerator } from '../fitness/ClientQrGenerator';
import { FitnessAssessmentSummaryView } from '../fitness/ClientOnboardingAssessmentForm';
import {
  AFitConnectedDevicesPanel,
  AFitBodyCompositionRecord,
  useAFitSync
} from '../../modules/AFitHealthIntegration';
import {
  computeLiveMemberStats,
  formatDurationCompact,
  formatHoursDecimal
} from '../../utils/attendanceUtils';
import {
  Flame,
  Dumbbell,
  Scale,
  QrCode,
  Sparkles,
  X,
  ArrowLeft,
  Megaphone,
  KeyRound,
  HeartPulse,
  Activity,
  History,
  FileText,
  AlertTriangle,
  Volume2,
  Bluetooth,
  RefreshCw,
  Plus,
  CheckCircle2
} from 'lucide-react';
import { playLowCycleAlertBeep } from '../../utils/audioAlerts';
import confetti from 'canvas-confetti';

export const ClientDashboard: React.FC = () => {
  const {
    currentUser,
    activeView,
    selectedMemberId,
    members,
    cycles,
    attendance,
    workouts,
    metrics,
    notifications,
    markNotificationAsRead,
    checkInMember,
    checkOutMember,
    updateMemberProfile,
    logClientProgress,
    achievements
  } = useApp();

  // Resolve logged-in client dynamically, falling back to selectedMemberId or first registered member
  const member =
    members.find(
      m =>
        (currentUser.memberId && m.memberNumber === currentUser.memberId) ||
        m.email.toLowerCase() === currentUser.email.toLowerCase()
    ) ||
    members.find(m => m.id === selectedMemberId) ||
    members[0];

  const [activeTab, setActiveTab] = useState<
    'overview' | 'body-comp' | 'assessment' | 'clock-history' | 'circulars' | 'qr-generator'
  >(activeView === 'client-qr' ? 'qr-generator' : 'overview');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showVitalsForm, setShowVitalsForm] = useState(false);
  const [vitalsSavedMsg, setVitalsSavedMsg] = useState<string | null>(null);
  const [vitalsForm, setVitalsForm] = useState({
    weight: member ? String(member.currentWeight || '') : '',
    bodyFat: member?.bodyFat !== undefined ? String(member.bodyFat) : '',
    muscleMass: member?.muscleMass !== undefined ? String(member.muscleMass) : '',
    bmi: member?.bmi !== undefined ? String(member.bmi) : '',
    restingHeartRate: member?.restingHeartRate !== undefined ? String(member.restingHeartRate) : '',
    steps: '',
    caloriesBurned: '',
    notes: ''
  });

  const loggedAfitIdsRef = useRef<Set<string>>(new Set());

  const afitIdentity = useMemo(
    () =>
      member
        ? {
            userId: currentUser.id,
            memberId: member.id,
            memberNumber: member.memberNumber,
            fullName: member.fullName,
            currentWeightKg: member.currentWeight,
            afitProfileId: member.afitProfileId
          }
        : null,
    [
      currentUser.id,
      member?.id,
      member?.memberNumber,
      member?.fullName,
      member?.currentWeight,
      member?.afitProfileId
    ]
  );

  const afitSummary = useAFitSync({ identity: afitIdentity });

  useEffect(() => {
    if (activeView === 'client-qr') {
      setActiveTab('qr-generator');
    }
  }, [activeView]);

  useEffect(() => {
    if (!member) return;
    setVitalsForm(prev => ({
      ...prev,
      weight: String(member.currentWeight || ''),
      bodyFat: member.bodyFat !== undefined ? String(member.bodyFat) : '',
      muscleMass: member.muscleMass !== undefined ? String(member.muscleMass) : '',
      bmi: member.bmi !== undefined ? String(member.bmi) : '',
      restingHeartRate: member.restingHeartRate !== undefined ? String(member.restingHeartRate) : ''
    }));
  }, [member?.id, member?.currentWeight, member?.bodyFat, member?.muscleMass, member?.bmi, member?.restingHeartRate]);

  if (!member) {
    return (
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
        <h2 className="text-xl font-black text-slate-900 dark:text-white">
          Client Portal Not Provisioned Yet
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Ask your TakeHealth Coach or Admin to onboard you using the Fitness Test &amp; Assessment Form so your portal, QR code, and PIN are activated.
        </p>
      </div>
    );
  }

  const liveStats = computeLiveMemberStats(member, attendance, cycles, metrics);
  const isCheckedIn = member.isCurrentlyCheckedIn;
  const memberClockHistory = attendance.filter(
    a => a.memberId === member.id || a.memberNumber === member.memberNumber
  );
  const memberMetrics = metrics.filter(m => !m.memberId || m.memberId === member.id);
  const memberWorkouts = workouts.filter(
    w => w.memberId === member.id || w.memberName.toLowerCase() === member.fullName.toLowerCase()
  );
  const memberAchievements = achievements.filter(a => !a.memberId || a.memberId === member.id);
  const officialCirculars = notifications.filter(n => n.category === 'official_circular');
  const unreadCirculars = officialCirculars.filter(n => !n.read).length;
  const attendanceDashOffset = Number(
    (238.7 * (1 - Math.min(100, liveStats.attendanceRatePercent) / 100)).toFixed(1)
  );

  const handlePunch = () => {
    if (isCheckedIn) {
      checkOutMember(member.id);
    } else {
      checkInMember(member.id);
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#8CE024', '#15803D', '#3B82F6']
        });
      } catch {}
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100">
              Welcome back, {member.fullName.split(' ')[0]} 👋
            </h1>
            <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-2.5 py-0.5 text-[11px] font-mono font-black text-[#086938] dark:text-[#82C326]">
              {member.memberNumber}{member.pin ? ` • PIN: ${member.pin}` : ''}
            </span>
          </div>
          <p className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400 mt-1">
            "Move Better. Feel Better. Live Fully." Goal: {member.fitnessGoal}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('qr-generator')}
            className="flex items-center gap-2 rounded-xl bg-[#0B2A20] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#124233] transition-all ring-1 ring-emerald-500/40 cursor-pointer"
          >
            <QrCode className="h-4 w-4 text-[#8CE024]" />
            <span>My QR &amp; PIN Pass</span>
          </button>
        </div>
      </div>

      {/* Low Billing Cycle Alert Strip (<= 5 Days Remaining) */}
      {liveStats.daysRemaining <= 5 && (
        <div className="rounded-2xl border-2 border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-amber-200/80 dark:bg-amber-900/70 p-2 text-amber-800 dark:text-amber-300 shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-black text-amber-950 dark:text-amber-200">
                {liveStats.daysRemaining === 0
                  ? 'Billing Cycle Expired (0 Days Remaining)'
                  : `Low Billing Cycle Alert — Only ${liveStats.daysRemaining} ${liveStats.daysRemaining === 1 ? 'Day' : 'Days'} Remaining`}
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                Your <strong>{member.currentPlanName}</strong> cycle is almost up (renewal date: {member.nextRenewalDate}). Please renew at reception or with your coach to continue uninterrupted check-ins.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => playLowCycleAlertBeep()}
            className="flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 px-3.5 py-2 text-xs font-black text-white shadow-xs shrink-0 cursor-pointer"
          >
            <Volume2 className="h-4 w-4" />
            <span>Play Alert Beep</span>
          </button>
        </div>
      )}

      {/* Navigation View Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'overview'
              ? 'border-[#15803D] dark:border-[#82C326] text-[#15803D] dark:text-[#82C326]'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span>Journey & Progress</span>
        </button>

        <button
          onClick={() => setActiveTab('body-comp')}
          className={`flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'body-comp'
              ? 'border-[#15803D] dark:border-[#82C326] text-[#15803D] dark:text-[#82C326]'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Scale className="h-4 w-4" />
          <span>Body Comp &amp; AFit Sync</span>
          {afitSummary.pendingReviewRecords.length > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-black text-white">
              {afitSummary.pendingReviewRecords.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('assessment')}
          className={`flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'assessment'
              ? 'border-[#15803D] dark:border-[#82C326] text-[#15803D] dark:text-[#82C326]'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>Assessment Form</span>
        </button>

        <button
          onClick={() => setActiveTab('clock-history')}
          className={`flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'clock-history'
              ? 'border-[#15803D] dark:border-[#82C326] text-[#15803D] dark:text-[#82C326]'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <History className="h-4 w-4" />
          <span>Clock In / Out History ({memberClockHistory.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('circulars')}
          className={`flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'circulars'
              ? 'border-[#15803D] dark:border-[#82C326] text-[#15803D] dark:text-[#82C326]'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Megaphone className="h-4 w-4" />
          <span>Official Circulars</span>
          {unreadCirculars > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-black text-white">
              {unreadCirculars}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('qr-generator')}
          className={`flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'qr-generator'
              ? 'border-[#15803D] dark:border-[#82C326] text-[#15803D] dark:text-[#82C326]'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <QrCode className="h-4 w-4" />
          <span>Personalised QR & PIN</span>
        </button>
      </div>

      {/* Tab: QR Generator & Personalised PIN */}
      {activeTab === 'qr-generator' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 shadow-sm">
            <button
              onClick={() => setActiveTab('overview')}
              className="flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#086938] hover:text-white px-4 py-2 text-xs font-black text-slate-800 dark:text-slate-200 transition-all shadow-xs cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Journey Overview</span>
            </button>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="text-slate-500">Client ID: {member.memberNumber}</span>
              <span className="rounded-lg bg-emerald-100 dark:bg-emerald-950 px-3 py-1 font-mono font-black text-[#086938] dark:text-[#82C326] flex items-center gap-1">
                <KeyRound className="h-3.5 w-3.5" />
                Clock-In/Out PIN: {member.pin || '—'}
              </span>
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
            <ClientQrGenerator initialMemberId={member.id} onBack={() => setActiveTab('overview')} />
          </div>
        </div>
      )}

      {/* Tab: Saved Onboarding Fitness Test & Assessment Form */}
      {activeTab === 'assessment' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
          <FitnessAssessmentSummaryView
            assessment={member.fitnessAssessment}
            memberName={member.fullName}
          />
        </div>
      )}

      {/* Tab: Personal Info & Body Composition */}
      {activeTab === 'body-comp' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Personal Profile Card */}
            <div className="lg:col-span-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-4">
                <UserAvatar
                  src={member.profilePhoto}
                  name={member.fullName}
                  className="h-16 w-16 rounded-2xl ring-2 ring-[#82C326]"
                  textClassName="text-lg"
                />
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">{member.fullName}</h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{member.email}</p>
                  <span className="mt-1 inline-block rounded-full bg-emerald-100 dark:bg-emerald-950 px-2.5 py-0.5 text-[10px] font-black text-[#086938] dark:text-[#82C326]">
                    {member.currentPlanName} • {member.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Member ID</span>
                  <p className="font-mono font-bold text-slate-900 dark:text-white">{member.memberNumber}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Personal PIN</span>
                  <p className="font-mono font-black text-[#086938] dark:text-[#82C326]">{member.pin || '—'}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Phone / WhatsApp</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{member.phone || '—'}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Blood Group</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{member.bloodGroup}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">NIN</span>
                  <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">{member.nin || '—'}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Marital Status</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{member.maritalStatus || '—'}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Assigned Coach</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{member.trainerName || 'Assigned by TakeHealth'}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Location / Address</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{member.address || '—'}</p>
                </div>
              </div>
            </div>

            {/* Body Composition Metrics */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="h-5 w-5 text-[#086938] dark:text-[#82C326]" />
                  <span>Body Composition &amp; Vitals Breakdown</span>
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#086938] dark:text-[#82C326]">
                    Goal: {member.targetWeight} kg
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowVitalsForm(prev => !prev)}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 text-[11px] font-black text-[#086938] dark:text-[#82C326] hover:bg-emerald-100 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{showVitalsForm ? 'Close Logger' : 'Log Wellness Vitals'}</span>
                  </button>
                </div>
              </div>

              {vitalsSavedMsg && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 p-2.5 text-xs font-bold text-[#086938] dark:text-[#82C326] flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{vitalsSavedMsg}</span>
                </div>
              )}

              {showVitalsForm && (
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    const w = Number(vitalsForm.weight);
                    if (!w || w <= 0) return;
                    logClientProgress({
                      memberId: member.id,
                      weight: w,
                      bodyFat: vitalsForm.bodyFat ? Number(vitalsForm.bodyFat) : undefined,
                      muscleMass: vitalsForm.muscleMass ? Number(vitalsForm.muscleMass) : undefined,
                      bmi: vitalsForm.bmi ? Number(vitalsForm.bmi) : undefined,
                      restingHeartRate: vitalsForm.restingHeartRate ? Number(vitalsForm.restingHeartRate) : undefined,
                      steps: vitalsForm.steps ? Number(vitalsForm.steps) : undefined,
                      caloriesBurned: vitalsForm.caloriesBurned ? Number(vitalsForm.caloriesBurned) : undefined,
                      notes: vitalsForm.notes.trim() || 'Client wellness vitals log'
                    });
                    setShowVitalsForm(false);
                    setVitalsForm(prev => ({ ...prev, steps: '', caloriesBurned: '', notes: '' }));
                    setVitalsSavedMsg('Wellness vitals & body composition entry saved to your cloud profile.');
                    setTimeout(() => setVitalsSavedMsg(null), 4000);
                  }}
                  className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-3 text-xs"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Weight (kg) *</label>
                      <input
                        type="number"
                        step="0.1"
                        required
                        value={vitalsForm.weight}
                        onChange={e => setVitalsForm({ ...vitalsForm, weight: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Body Fat (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={vitalsForm.bodyFat}
                        onChange={e => setVitalsForm({ ...vitalsForm, bodyFat: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Muscle Mass (kg)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={vitalsForm.muscleMass}
                        onChange={e => setVitalsForm({ ...vitalsForm, muscleMass: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Resting HR (bpm)</label>
                      <input
                        type="number"
                        value={vitalsForm.restingHeartRate}
                        onChange={e => setVitalsForm({ ...vitalsForm, restingHeartRate: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Daily Steps</label>
                      <input
                        type="number"
                        placeholder="e.g. 8500"
                        value={vitalsForm.steps}
                        onChange={e => setVitalsForm({ ...vitalsForm, steps: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Calories Burned</label>
                      <input
                        type="number"
                        placeholder="e.g. 420"
                        value={vitalsForm.caloriesBurned}
                        onChange={e => setVitalsForm({ ...vitalsForm, caloriesBurned: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="Notes (e.g. Morning fasted weigh-in)"
                      value={vitalsForm.notes}
                      onChange={e => setVitalsForm({ ...vitalsForm, notes: e.target.value })}
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#086938] hover:bg-[#064e29] px-4 py-1.5 text-xs font-black text-white cursor-pointer"
                    >
                      Save Wellness Entry
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Height</span>
                  <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{member.height}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Current Weight</span>
                  <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{member.currentWeight} kg</p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Body Fat %</span>
                  <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">
                    {member.bodyFat !== undefined ? `${member.bodyFat}%` : '—'}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Muscle Mass</span>
                  <p className="text-xl font-black text-[#086938] dark:text-[#82C326] mt-1">
                    {member.muscleMass !== undefined ? `${member.muscleMass} kg` : '—'}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">BMI Index</span>
                  <p className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {member.bmi !== undefined ? member.bmi : '—'}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Resting HR</span>
                  <p className="text-xl font-black text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1">
                    <HeartPulse className="h-4 w-4" />
                    {member.restingHeartRate !== undefined ? `${member.restingHeartRate} bpm` : '—'}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Target Weight</span>
                  <p className="text-xl font-black text-blue-600 dark:text-blue-400 mt-1">{member.targetWeight} kg</p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Progress Gap</span>
                  <p className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {Math.abs(member.currentWeight - member.targetWeight).toFixed(1)} kg
                  </p>
                </div>
              </div>

              {memberMetrics.length > 0 && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                  <p className="text-xs font-bold text-slate-500 mb-2">Recent Biometric Trend</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {memberMetrics.slice(0, 4).map((mt, idx) => (
                      <div key={`${mt.date}-${idx}`} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{mt.date}</p>
                          <p className="text-[11px] text-slate-500">{mt.steps.toLocaleString()} steps • {mt.heartRateAvg} bpm</p>
                        </div>
                        <span className="font-mono font-black text-[#086938] dark:text-[#82C326]">
                          {mt.weight}kg {mt.bodyFat !== undefined ? `/ ${mt.bodyFat}% BF` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Additive Connected Devices: AFit Smart Scale Integration */}
          <AFitConnectedDevicesPanel
            identity={{
              userId: currentUser.id,
              memberId: member.id,
              memberNumber: member.memberNumber,
              fullName: member.fullName,
              currentWeightKg: member.currentWeight,
              afitProfileId: member.afitProfileId
            }}
            onSaveAfitProfileId={(nextAfitId: string) => {
              updateMemberProfile(member.id, { afitProfileId: nextAfitId });
            }}
            onRecordConfirmed={(record: AFitBodyCompositionRecord) => {
              if (record.weightKg === undefined || loggedAfitIdsRef.current.has(record.id)) return;
              loggedAfitIdsRef.current.add(record.id);
              logClientProgress({
                memberId: member.id,
                weight: record.weightKg,
                bodyFat: record.bodyFatPct,
                muscleMass: record.muscleMassKg ?? record.skeletalMuscleMassKg ?? record.leanBodyMassKg,
                bmi: record.bmi,
                notes: `AFit Smart Scale (${record.sourceAppName} • ${record.measurementMethod} • Measured ${record.measuredAt.slice(0, 10)})`
              });
            }}
          />
        </div>
      )}

      {/* Tab: Clock In & Clock Out History */}
      {activeTab === 'clock-history' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto shadow-xs">
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-6 py-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Clock-In & Clock-Out History
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Complete attendance log for {member.fullName} ({member.memberNumber})
              </p>
            </div>
            <button
              onClick={handlePunch}
              className={`rounded-xl px-4 py-2 text-xs font-black text-white cursor-pointer ${
                isCheckedIn ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#086938] hover:bg-[#064e29]'
              }`}
            >
              {isCheckedIn ? 'Clock Out Now' : 'Clock In Now'}
            </button>
          </div>

          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3 pl-6 pr-3">Date</th>
                <th className="px-3 py-3">Clock-In Time</th>
                <th className="px-3 py-3">Clock-Out Time</th>
                <th className="px-3 py-3">Duration</th>
                <th className="px-3 py-3">Workout / Coach</th>
                <th className="py-3 pl-3 pr-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {memberClockHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No clock-in records yet. Scan your QR{member.pin ? ` or enter PIN ${member.pin}` : ''} to clock in!
                  </td>
                </tr>
              ) : (
                memberClockHistory.map(rec => (
                  <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pl-6 pr-3 font-mono font-bold text-slate-900 dark:text-white">{rec.date}</td>
                    <td className="px-3 py-3 font-mono text-emerald-700 dark:text-emerald-400 font-bold">{rec.checkInTime || '-'}</td>
                    <td className="px-3 py-3 font-mono text-slate-600 dark:text-slate-300">{rec.checkOutTime || 'In Session'}</td>
                    <td className="px-3 py-3 font-semibold font-mono">
                      {rec.durationSeconds
                        ? `${formatDurationCompact(rec.durationSeconds)} (${formatHoursDecimal(rec.durationSeconds, rec.durationMinutes)})`
                        : rec.durationMinutes
                        ? `${rec.durationMinutes} mins`
                        : 'Live'}
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{rec.workoutType || 'Gym Session'}</td>
                    <td className="py-3 pl-3 pr-6">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          rec.status === 'present'
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                            : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Official Circulars */}
      {activeTab === 'circulars' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-amber-500" />
                <span>Official Circulars & Management Bulletins</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Important announcements published directly by TakeHealth Administration
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {officialCirculars.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No official circulars at this time.</p>
            ) : (
              officialCirculars.map(c => (
                <div
                  key={c.id}
                  onClick={() => markNotificationAsRead(c.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                    c.read
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40'
                      : 'border-amber-300 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-950/30 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">{c.title}</h4>
                    <span className="rounded-full bg-amber-100 dark:bg-amber-900/70 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-800 dark:text-amber-200">
                      {c.read ? 'Read' : 'New Circular'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">{c.message}</p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Issued by: {c.senderName || 'Super Admin Office'}</span>
                    <span>{c.timestamp}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab: Overview & Journey Progress */}
      {activeTab === 'overview' && (
        <>
          {/* Quick QR + PIN Security Key Banner */}
          <div className="rounded-2xl border border-emerald-200/90 bg-linear-to-r from-emerald-950 via-[#0D382A] to-[#082219] p-4 text-white shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[#8CE024]/20 p-2.5 text-[#8CE024]">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-black text-white">
                    Personalised QR Pass & PIN Active
                  </h3>
                  <span className="rounded-full bg-[#8CE024] px-2.5 py-0.2 text-[10px] font-black text-[#0B2A20] font-mono">
                    PIN: {member.pin || '—'}
                  </span>
                </div>
                <p className="text-xs text-emerald-200/80 mt-0.5">
                  Use your encrypted QR code{member.pin ? ` or 4-digit PIN (${member.pin})` : ''} at the gate to clock in and clock out.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handlePunch}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold text-white transition-all cursor-pointer ${
                  isCheckedIn ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                {isCheckedIn ? 'Clock Out Now' : 'Instant Clock-In'}
              </button>
              <button
                onClick={() => setActiveTab('qr-generator')}
                className="rounded-xl border border-emerald-500/40 bg-emerald-900/40 px-3.5 py-2 text-xs font-bold text-[#8CE024] hover:bg-emerald-800/40 transition-all cursor-pointer"
              >
                View My QR →
              </button>
            </div>
          </div>

          {/* Official Circular Callout Strip */}
          {officialCirculars[0] && (
            <div
              onClick={() => setActiveTab('circulars')}
              className="cursor-pointer rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Megaphone className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-black text-amber-900 dark:text-amber-200 truncate">
                    {officialCirculars[0].title}
                  </p>
                  <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 truncate">
                    {officialCirculars[0].message}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-extrabold text-amber-700 dark:text-amber-300 shrink-0">
                Read Circulars ({officialCirculars.length}) →
              </span>
            </div>
          )}

          {/* Top Row: Membership Cycle & Workout Streak & Attendance */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card A: Membership Progress */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Journey & Membership
                </span>
                <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2.5 py-0.5 text-xs font-bold text-[#15803D] dark:text-[#82C326]">
                  {member.currentPlanName}
                </span>
              </div>

              <div className="my-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-black text-slate-900 dark:text-slate-100">
                    {liveStats.daysPresent} / {liveStats.totalCycleDays} Days
                  </span>
                  <span className="text-xs font-bold text-[#15803D] dark:text-[#82C326]">
                    {liveStats.daysRemaining} Days Remaining
                  </span>
                </div>

                <div className="mt-2 h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#15803D] dark:bg-[#82C326] transition-all"
                    style={{ width: `${Math.min(100, liveStats.cycleProgressPercent)}%` }}
                  ></div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-3">
                <span>Body Comp: {member.currentWeight}kg → {member.targetWeight}kg</span>
                <span>Renewal: <strong className="text-slate-700 dark:text-slate-300">{member.nextRenewalDate}</strong></span>
              </div>
            </div>

            {/* Card B: Workout Streak */}
            <div className="rounded-2xl border border-orange-200/60 dark:border-orange-800/40 bg-linear-to-br from-white to-orange-50/30 dark:from-slate-900 dark:to-orange-950/20 p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Workout Streak &amp; Hours
                </span>
                <div className="rounded-full bg-orange-500 p-1.5 text-white shadow-xs">
                  <Flame className="h-4 w-4 animate-bounce" />
                </div>
              </div>

              <div className="my-3 text-center">
                <p className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-slate-100">
                  🔥 {member.workoutStreak} Days
                </p>
                <p className="text-xs font-bold text-orange-600 dark:text-orange-400 mt-1">
                  Today: {formatHoursDecimal(liveStats.todaySecondsLogged)} • Total: {formatHoursDecimal(liveStats.totalSecondsLogged)}
                </p>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-orange-100 dark:border-orange-900/40 pt-3">
                <span>Body Fat: {member.bodyFat !== undefined ? `${member.bodyFat}%` : '—'}</span>
                <span className="font-bold text-orange-700 dark:text-orange-300">
                  Muscle: {member.muscleMass !== undefined ? `${member.muscleMass} kg` : '—'}
                </span>
              </div>
            </div>

            {/* Card C: Attendance Gauge */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Attendance Rate
                </span>
                <span className="rounded bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-xs font-bold text-[#15803D] dark:text-[#82C326]">
                  {liveStats.attendanceRatePercent}%
                </span>
              </div>

              <div className="my-2 flex items-center justify-center">
                <div className="relative flex items-center justify-center">
                  <svg width="110" height="110" viewBox="0 0 100 100" className="-rotate-90">
                    <circle cx="50" cy="50" r="38" stroke="#334155" strokeWidth="10" fill="none" opacity="0.4" />
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#15803D"
                      strokeWidth="10"
                      strokeDasharray="238.7"
                      strokeDashoffset={attendanceDashOffset}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-black text-slate-900 dark:text-slate-100">{liveStats.attendanceRatePercent}%</span>
                    <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500">Cycle</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-around text-xs border-t border-slate-100 dark:border-slate-800 pt-2 font-medium text-slate-600 dark:text-slate-300">
                <span>Days Present: <strong className="text-[#15803D] dark:text-[#82C326]">{liveStats.daysPresent}</strong></span>
                <span>BMI: <strong className="text-blue-600 dark:text-blue-400">{member.bmi ?? '—'}</strong></span>
              </div>
            </div>
          </div>

          {/* Middle Strip: Next Workout & Gym Floor Presence */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Dumbbell className="h-5 w-5 text-[#15803D] dark:text-[#82C326]" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Latest Assigned Workout</h3>
                </div>
                <span className="rounded-full bg-blue-100 dark:bg-blue-950/60 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                  {memberWorkouts[0] ? `${memberWorkouts[0].date} ${memberWorkouts[0].time}` : 'Awaiting Coach'}
                </span>
              </div>

              <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                {memberWorkouts[0] ? (
                  <>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{memberWorkouts[0].title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Personal Coach: <strong className="text-slate-800 dark:text-slate-200">{memberWorkouts[0].trainerName}</strong> • {memberWorkouts[0].durationMinutes} mins
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {memberWorkouts[0].exercises.map((ex, i) => (
                        <span key={i} className="rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1">
                          {ex.name} {ex.sets}×{ex.reps}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Your coach ({member.trainerName || 'TakeHealth Coach'}) will assign workout splits here once your program begins.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode className="h-5 w-5 text-[#15803D] dark:text-[#82C326]" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Gym Floor Presence</h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    isCheckedIn
                      ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isCheckedIn ? 'Currently Checked In 🏋️' : 'Not Checked In'}
                </span>
              </div>

              <div className="my-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-xs space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Today's Check-in:</span>
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {isCheckedIn ? member.lastCheckInTime : 'None yet'}
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Member ID / PIN:</span>
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {member.memberNumber}{member.pin ? ` • PIN ${member.pin}` : ''}
                  </strong>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handlePunch}
                  className={`flex-1 rounded-xl py-2.5 px-4 text-xs font-bold transition-all shadow-xs cursor-pointer ${
                    isCheckedIn
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-[#15803D] hover:bg-[#166534] text-white'
                  }`}
                >
                  {isCheckedIn ? 'Complete & Check Out' : 'Quick Check In'}
                </button>
                <button
                  onClick={() => setShowQrModal(true)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                  title="Show QR Code"
                >
                  <QrCode className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>
          </div>

          {/* AFit Health & Wellness Sync Strip */}
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-emerald-100 dark:bg-emerald-950/70 p-2.5 text-[#086938] dark:text-[#82C326] shrink-0">
                  <Bluetooth className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      AFit Health &amp; Body Composition Sync
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                        afitSummary.connection?.status === 'connected' || afitSummary.confirmedRecords.length > 0
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {afitSummary.connection?.status === 'connected'
                        ? 'Scale Connected'
                        : afitSummary.confirmedRecords.length > 0
                        ? `${afitSummary.confirmedRecords.length} Synced Readings`
                        : 'Ready to Connect'}
                    </span>
                    {afitSummary.pendingReviewRecords.length > 0 && (
                      <span className="rounded-full bg-amber-100 dark:bg-amber-950 px-2.5 py-0.5 text-[10px] font-black text-amber-800 dark:text-amber-300">
                        {afitSummary.pendingReviewRecords.length} Pending Confirmation
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {afitSummary.confirmedRecords[0]
                      ? `Latest reading (${afitSummary.confirmedRecords[0].measuredAt.slice(0, 10)}) via ${afitSummary.confirmedRecords[0].sourceAppName}`
                      : 'Connect Apple Health, Android Health Connect, or upload an AFit Smart Scale export to stream your body composition metrics.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {afitSummary.connection?.status === 'connected' &&
                  afitSummary.connection.platform !== 'file_export' && (
                    <button
                      type="button"
                      disabled={afitSummary.isSyncing}
                      onClick={() => afitSummary.synchronizeNow('manual')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 text-xs font-bold text-[#086938] dark:text-[#82C326] hover:bg-emerald-100 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${afitSummary.isSyncing ? 'animate-spin' : ''}`} />
                      <span>Sync Now</span>
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setActiveTab('body-comp')}
                  className="rounded-xl bg-[#086938] hover:bg-[#064e29] px-4 py-2 text-xs font-black text-white shadow-xs cursor-pointer"
                >
                  Open AFit Sync &amp; Body Comp →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-400">Weight</span>
                <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                  {afitSummary.confirmedRecords[0]?.weightKg ?? member.currentWeight} kg
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-400">Body Fat</span>
                <p className="text-base font-black text-amber-600 dark:text-amber-400 mt-0.5">
                  {(afitSummary.confirmedRecords[0]?.bodyFatPct ?? member.bodyFat) !== undefined
                    ? `${afitSummary.confirmedRecords[0]?.bodyFatPct ?? member.bodyFat}%`
                    : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-400">Muscle Mass</span>
                <p className="text-base font-black text-[#086938] dark:text-[#82C326] mt-0.5">
                  {(afitSummary.confirmedRecords[0]?.muscleMassKg ?? member.muscleMass) !== undefined
                    ? `${afitSummary.confirmedRecords[0]?.muscleMassKg ?? member.muscleMass} kg`
                    : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-400">Body Water</span>
                <p className="text-base font-black text-blue-600 dark:text-blue-400 mt-0.5">
                  {afitSummary.confirmedRecords[0]?.bodyWaterPct !== undefined
                    ? `${afitSummary.confirmedRecords[0].bodyWaterPct}%`
                    : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-400">Visceral Fat</span>
                <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                  {afitSummary.confirmedRecords[0]?.visceralFatLevel ?? '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-400">BMR</span>
                <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                  {afitSummary.confirmedRecords[0]?.basalMetabolicRateKcal !== undefined
                    ? `${afitSummary.confirmedRecords[0].basalMetabolicRateKcal} kcal`
                    : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Achievements Wall */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  Unlocked Achievements & Badges
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Celebrate consistency, personal records, and physical wellness milestones
                </p>
              </div>
              <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{memberAchievements.length} Unlocked</span>
              </span>
            </div>

            {memberAchievements.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                Clock in for your first session to unlock your first achievement badge!
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {memberAchievements.map(ach => (
                  <div
                    key={ach.id}
                    className="group flex flex-col items-center text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 p-4 hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-white dark:hover:bg-slate-800 hover:shadow-md transition-all"
                  >
                    <span className="text-3xl mb-2 transition-transform group-hover:scale-125">
                      {ach.icon}
                    </span>
                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{ach.title}</h4>
                    <p className="mt-1 text-[11px] leading-tight text-slate-500 dark:text-slate-400 line-clamp-2">
                      {ach.description}
                    </p>
                    <span className="mt-2 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                      {ach.earnedDate}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* QR Pass Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-xs">
          <div className="relative w-full h-full overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <TakeHealthLogo variant="light" size="sm" showSlogan={false} />
              <button
                onClick={() => setShowQrModal(false)}
                className="rounded-full bg-slate-100 dark:bg-slate-800 p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ClientQrGenerator
              initialMemberId={member.id}
              isModal={true}
              onClose={() => setShowQrModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
