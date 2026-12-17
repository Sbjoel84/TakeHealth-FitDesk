import React, { useState } from 'react';
import { FitnessAssessmentForm, Member, MembershipPlan, ParQAnswer } from '../../types';
import { getLocalDateStr } from '../../utils/attendanceUtils';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  KeyRound,
  ShieldCheck,
  UserPlus
} from 'lucide-react';

export interface ClientOnboardingSubmission {
  memberData: Partial<Member> & { planId: string; pin: string; amountPaid?: number };
  assessment: FitnessAssessmentForm;
}

const PARQ_QUESTIONS: {
  key: keyof Omit<FitnessAssessmentForm['parq'], 'yesDetails'>;
  label: string;
}[] = [
  {
    key: 'heartCondition',
    label:
      'Has your doctor ever said you have a heart condition or that you should only do physical activity recommended by a doctor?'
  },
  {
    key: 'chestPainDuringActivity',
    label: 'Do you feel pain in your chest during physical activity?'
  },
  {
    key: 'chestPainAtRest',
    label: 'In the past month, have you had chest pain when not doing physical activity?'
  },
  {
    key: 'dizzinessOrLossOfConsciousness',
    label: 'Do you lose balance because of dizziness, or do you ever lose consciousness?'
  },
  {
    key: 'boneOrJointProblem',
    label:
      'Do you have a bone/joint problem (back, knee, hip, shoulder) that could worsen with exercise?'
  },
  {
    key: 'bpOrHeartMedication',
    label: 'Are you currently taking medication for blood pressure or a heart condition?'
  },
  {
    key: 'pregnantOrPostpartum',
    label: 'Are you pregnant or less than 6 months postpartum?'
  },
  {
    key: 'otherMedicalReason',
    label: 'Do you have any other medical reason why you should not do physical activity?'
  }
];

const CARDIO_TEST_OPTIONS: FitnessAssessmentForm['cardioEndurance']['selectedTest'][] = [
  '3-Min Step Test (recovery HR)',
  'Rockport 1-mile walk (time + HR)',
  '6-Min Walk Test (distance)',
  'Cooper 12-Min Run (distance)',
  'Treadmill/Bike Submax Test (protocol name)'
];

export function createDefaultFitnessAssessment(
  assessorName = '',
  existingCount = 0
): FitnessAssessmentForm {
  const today = new Date();
  const retest = new Date(today);
  retest.setDate(today.getDate() + 56); // Recommended 8–12 weeks
  const seq = String(existingCount + 1).padStart(2, '0');

  return {
    assessmentDate: getLocalDateStr(today),
    assessmentId: `TH-FT-00${seq}`,
    clientName: '',
    phoneWhatsapp: '',
    dobAge: '',
    gender: 'Male',
    nin: '',
    maritalStatus: '',
    assessorCoach: assessorName,
    location: 'B02-B09 Premium Plaza, FCT Nigeria',
    parq: {
      heartCondition: 'NO',
      chestPainDuringActivity: 'NO',
      chestPainAtRest: 'NO',
      dizzinessOrLossOfConsciousness: 'NO',
      boneOrJointProblem: 'NO',
      bpOrHeartMedication: 'NO',
      pregnantOrPostpartum: 'NO',
      otherMedicalReason: 'NO',
      yesDetails: ''
    },
    goalsAndBackground: {
      primaryGoals: '',
      currentActivityLevel: '',
      injuriesPain: ''
    },
    vitals: {
      restingBp: '',
      restingHr: '',
      heightCm: '',
      weightKg: '',
      bmi: '',
      waistCm: '',
      hipCm: '',
      waistHipRatio: '',
      spo2: '',
      temperatureC: ''
    },
    bodyComposition: {
      bodyFatPct: { result: '', notesTarget: '' },
      skeletalMuscleMass: { result: '', notesTarget: '' },
      visceralFatLevel: { result: '', notesTarget: '' },
      totalBodyWater: { result: '', notesTarget: '' }
    },
    movementScreen: {
      postureCheck: { scoreResult: '', observations: '' },
      overheadSquat: { scoreResult: '', observations: '' },
      hingeHipFlexion: { scoreResult: '', observations: '' },
      lungePattern: { scoreResult: '', observations: '' },
      shoulderMobility: { scoreResult: '', observations: '' },
      coreStability: { scoreResult: '', observations: '' },
      balanceSingleLeg: { scoreResult: '', observations: '' }
    },
    flexibilityTests: {
      sitAndReach: { right: '', left: '', notes: '' },
      shoulderReach: { right: '', left: '', notes: '' },
      ankleDorsiflexion: { right: '', left: '', notes: '' },
      hipFlexorLength: { right: '', left: '', notes: '' }
    },
    strengthEndurance: {
      pushUps: { result: '', notesTechnique: '' },
      plankHold: { result: '', notesTechnique: '' },
      wallSit: { result: '', notesTechnique: '' },
      gripStrength: { result: '', notesTechnique: '' },
      squatLegPressEstimate: { result: '', notesTechnique: '' }
    },
    cardioEndurance: {
      selectedTest: '3-Min Step Test (recovery HR)',
      protocolName: '',
      result: '',
      interpretationZones: ''
    },
    powerSpeedAgility: {
      verticalJump: { result: '', notes: '' },
      sprint10m: { result: '', notes: '' },
      sprint20m: { result: '', notes: '' },
      tTestAgility: { result: '', notes: '' }
    },
    summary: {
      keyFindings: '',
      trainingFocus: '',
      retestDate: getLocalDateStr(retest)
    },
    consent: {
      infoAccurate: false,
      understandPhysicalActivity: false,
      consentDataRecording: false,
      understandNotMedicalDiagnosis: false,
      clientSignature: '',
      assessorSignature: assessorName
    }
  };
}

interface ClientOnboardingAssessmentFormProps {
  plans: MembershipPlan[];
  assessorName: string;
  assessorId?: string;
  existingMemberCount: number;
  submitLabel?: string;
  onCancel: () => void;
  onSubmit: (submission: ClientOnboardingSubmission) => void;
}

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:border-[#086938] focus:bg-white dark:focus:bg-slate-900 focus:outline-none';
const tableInputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-white focus:border-[#086938] focus:outline-none';

export const ClientOnboardingAssessmentForm: React.FC<ClientOnboardingAssessmentFormProps> = ({
  plans,
  assessorName,
  assessorId,
  existingMemberCount,
  submitLabel = 'Complete Onboarding & Create Client Portal',
  onCancel,
  onSubmit
}) => {
  const [form, setForm] = useState<FitnessAssessmentForm>(() =>
    createDefaultFitnessAssessment(assessorName, existingMemberCount)
  );
  const [portalEmail, setPortalEmail] = useState('');
  const initialPlan = plans[1] || plans[0];
  const [planId, setPlanId] = useState(initialPlan?.id || 'plan-standard');
  const [amountPaid, setAmountPaid] = useState(String(initialPlan?.price ?? 15000));
  const [afitProfileId, setAfitProfileId] = useState('');
  const [targetWeight, setTargetWeight] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [pin, setPin] = useState(() => String(Math.floor(1000 + Math.random() * 8999)));
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyRelationship, setEmergencyRelationship] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');

  const hasAnyParqYes = PARQ_QUESTIONS.some(q => form.parq[q.key] === 'YES');

  const updateVitals = (field: keyof FitnessAssessmentForm['vitals'], value: string) => {
    setForm(prev => {
      const nextVitals = { ...prev.vitals, [field]: value };
      // Auto-calculate BMI when height (cm) and weight (kg) are valid numbers
      if (field === 'heightCm' || field === 'weightKg') {
        const h = parseFloat(nextVitals.heightCm);
        const w = parseFloat(nextVitals.weightKg);
        if (h > 40 && w > 10) {
          const hm = h / 100;
          nextVitals.bmi = (w / (hm * hm)).toFixed(1);
        }
      }
      // Auto-calculate Waist-Hip Ratio when waist (cm) and hip (cm) are valid numbers
      if (field === 'waistCm' || field === 'hipCm') {
        const waist = parseFloat(nextVitals.waistCm);
        const hip = parseFloat(nextVitals.hipCm);
        if (waist > 20 && hip > 20) {
          nextVitals.waistHipRatio = (waist / hip).toFixed(2);
        }
      }
      return { ...prev, vitals: nextVitals };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.clientName.trim()) return;

    const cleanName = form.clientName.trim();
    const generatedEmail =
      portalEmail.trim() ||
      `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@client.takehealth.ng`;

    const parsedWeight = parseFloat(form.vitals.weightKg);
    const currentWeight = Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : 70;
    const parsedTarget = parseFloat(targetWeight);
    const resolvedTargetWeight =
      Number.isFinite(parsedTarget) && parsedTarget > 0
        ? parsedTarget
        : Math.max(45, Number((currentWeight - 5).toFixed(1)));
    const parsedBodyFat = parseFloat(form.bodyComposition.bodyFatPct.result);
    const parsedMuscle = parseFloat(form.bodyComposition.skeletalMuscleMass.result);
    const parsedBmi = parseFloat(form.vitals.bmi);
    const parsedHr = parseInt(form.vitals.restingHr, 10);

    const finalizedAssessment: FitnessAssessmentForm = {
      ...form,
      clientName: cleanName
    };

    const parsedAmountPaid = parseFloat(amountPaid);
    const memberData: Partial<Member> & { planId: string; pin: string; amountPaid?: number } = {
      fullName: cleanName,
      email: generatedEmail,
      phone: form.phoneWhatsapp.trim(),
      gender: form.gender,
      dob: form.dobAge.trim(),
      nin: form.nin.trim(),
      maritalStatus: form.maritalStatus.trim(),
      afitProfileId: afitProfileId.trim() || undefined,
      bloodGroup,
      height: form.vitals.heightCm ? `${form.vitals.heightCm} cm` : '',
      currentWeight,
      targetWeight: resolvedTargetWeight,
      bodyFat: Number.isFinite(parsedBodyFat) ? parsedBodyFat : undefined,
      muscleMass: Number.isFinite(parsedMuscle) ? parsedMuscle : undefined,
      bmi: Number.isFinite(parsedBmi) ? parsedBmi : undefined,
      restingHeartRate: Number.isFinite(parsedHr) ? parsedHr : undefined,
      address: form.location.trim(),
      fitnessGoal:
        form.goalsAndBackground.primaryGoals.trim() || 'General Fitness & Health',
      allergies: form.goalsAndBackground.injuriesPain.trim() || 'None',
      emergencyContact: {
        name: emergencyName.trim(),
        relationship: emergencyRelationship.trim(),
        phone: emergencyPhone.trim()
      },
      trainerId: assessorId,
      trainerName: form.assessorCoach.trim() || assessorName,
      planId,
      amountPaid: Number.isFinite(parsedAmountPaid) && parsedAmountPaid >= 0 ? parsedAmountPaid : undefined,
      pin: /^\d{4}$/.test(pin) ? pin : String(Math.floor(1000 + Math.random() * 8999)),
      fitnessAssessment: finalizedAssessment
    };

    onSubmit({ memberData, assessment: finalizedAssessment });
  };

  const sectionAnchors = [
    { id: 'sec-portal', label: 'Portal & Plan' },
    { id: 'sec-1', label: '1. Details' },
    { id: 'sec-2', label: '2. PAR-Q' },
    { id: 'sec-3', label: '3. Goals' },
    { id: 'sec-4', label: '4. Vitals' },
    { id: 'sec-5', label: '5. Body Comp' },
    { id: 'sec-6', label: '6. Movement' },
    { id: 'sec-7', label: '7. Flexibility' },
    { id: 'sec-8', label: '8. Strength' },
    { id: 'sec-9', label: '9. Cardio' },
    { id: 'sec-10', label: '10. Power' },
    { id: 'sec-11', label: '11. Summary' },
    { id: 'sec-12', label: '12. Consent' }
  ];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 text-xs">
      {/* Official TakeHealth Assessment Form Header */}
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-gradient-to-r from-[#0B2A20] via-[#0E3D2E] to-[#086938] p-4 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-[#82C326]">
              TakeHealth Global Ltd • Move Better. Feel Better. Live Fully
            </p>
            <h4 className="text-base font-black tracking-tight mt-0.5">
              takehealth – FITNESS TEST &amp; ASSESSMENT FORM
            </h4>
            <p className="text-[11px] text-emerald-100/85 mt-0.5">
              Baseline &amp; Progress Tracking (Recommended before starting and every 8–12 weeks) — posture and mobility evaluation.
            </p>
          </div>
          <div className="text-left sm:text-right text-[10px] text-emerald-100/80 shrink-0">
            <p className="font-bold text-white">09135893755 • www.takehealthglobal.com</p>
            <p>B02-B09 PREMIUM PLAZA, Plot 759, Akpabuyo St, FCT Nigeria</p>
          </div>
        </div>
      </div>

      {/* Quick Section Jump Bar */}
      <div className="sticky top-0 z-10 flex items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-2 backdrop-blur-xs shadow-xs">
        {sectionAnchors.map(sec => (
          <button
            key={sec.id}
            type="button"
            onClick={() => scrollToSection(sec.id)}
            className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#086938] hover:text-[#086938] dark:hover:text-[#82C326] transition-colors cursor-pointer"
          >
            {sec.label}
          </button>
        ))}
      </div>

      {/* Portal Account, Membership Plan & QR PIN */}
      <div
        id="sec-portal"
        className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-3"
      >
        <div className="flex items-center gap-2 text-[#086938] dark:text-[#82C326] font-black text-xs uppercase tracking-wider">
          <UserPlus className="h-4 w-4" />
          <span>Client Portal Account, Plan &amp; QR Clock-In Credentials</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Portal Email (Client Login) *
            </label>
            <input
              type="email"
              required
              value={portalEmail}
              onChange={e => setPortalEmail(e.target.value)}
              placeholder="client@email.com"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Membership Plan *
            </label>
            <select
              value={planId}
              onChange={e => {
                const nextId = e.target.value;
                setPlanId(nextId);
                const found = plans.find(p => p.id === nextId);
                if (found) setAmountPaid(String(found.price));
              }}
              className={inputCls}
            >
              {plans.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} (₦{p.price.toLocaleString()} / {p.cycleDays}d)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Amount Paid (₦) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={amountPaid}
              onChange={e => setAmountPaid(e.target.value)}
              placeholder="e.g. 15000"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Target Weight (kg)
            </label>
            <input
              type="number"
              step="0.1"
              value={targetWeight}
              onChange={e => setTargetWeight(e.target.value)}
              placeholder="e.g. 72"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block font-bold text-[#086938] dark:text-[#82C326] mb-1 flex items-center gap-1">
              <KeyRound className="h-3.5 w-3.5" />
              <span>4-Digit Clock-In PIN *</span>
            </label>
            <input
              type="text"
              maxLength={4}
              required
              value={pin}
              onChange={e => setPin(e.target.value.replace(/\D/g, ''))}
              className="w-full rounded-xl border-2 border-emerald-400 dark:border-emerald-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono font-black text-[#086938] dark:text-[#82C326] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              AFit Profile ID (Optional)
            </label>
            <input
              type="text"
              maxLength={120}
              value={afitProfileId}
              onChange={e => setAfitProfileId(e.target.value)}
              placeholder="e.g. AFIT-JOHN-01 or AFit username"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Blood Group</label>
            <select
              value={bloodGroup}
              onChange={e => setBloodGroup(e.target.value)}
              className={inputCls}
            >
              {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map(bg => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Emergency Contact Name</label>
            <input
              type="text"
              value={emergencyName}
              onChange={e => setEmergencyName(e.target.value)}
              placeholder="Next of kin name"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Relationship</label>
            <input
              type="text"
              value={emergencyRelationship}
              onChange={e => setEmergencyRelationship(e.target.value)}
              placeholder="e.g. Spouse, Sibling"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Emergency Phone</label>
            <input
              type="text"
              value={emergencyPhone}
              onChange={e => setEmergencyPhone(e.target.value)}
              placeholder="+234 ..."
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* SECTION 1: Client & Session Details */}
      <div
        id="sec-1"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
          1) Client &amp; Session Details
        </h5>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Assessment Date</label>
            <input
              type="date"
              value={form.assessmentDate}
              onChange={e => setForm({ ...form, assessmentDate: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Assessment ID</label>
            <input
              type="text"
              value={form.assessmentId}
              onChange={e => setForm({ ...form, assessmentId: e.target.value })}
              placeholder="TH-FT-001"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Client Name *</label>
            <input
              type="text"
              required
              value={form.clientName}
              onChange={e => setForm({ ...form, clientName: e.target.value })}
              placeholder="Full client name"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Phone / WhatsApp</label>
            <input
              type="tel"
              value={form.phoneWhatsapp}
              onChange={e => setForm({ ...form, phoneWhatsapp: e.target.value })}
              placeholder="+234 803 000 0000"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">D.O.B / Age</label>
            <input
              type="text"
              value={form.dobAge}
              onChange={e => setForm({ ...form, dobAge: e.target.value })}
              placeholder="e.g. 1995-04-12 or 30 yrs"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Gender</label>
            <select
              value={form.gender}
              onChange={e =>
                setForm({ ...form, gender: e.target.value as 'Male' | 'Female' | 'Other' })
              }
              className={inputCls}
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">NIN</label>
            <input
              type="text"
              value={form.nin}
              onChange={e => setForm({ ...form, nin: e.target.value })}
              placeholder="National Identification Number"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Marital Status</label>
            <select
              value={form.maritalStatus}
              onChange={e => setForm({ ...form, maritalStatus: e.target.value })}
              className={inputCls}
            >
              <option value="">Select marital status...</option>
              <option value="Single">Single</option>
              <option value="Married">Married</option>
              <option value="Divorced">Divorced</option>
              <option value="Widowed">Widowed</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Assessor / Coach</label>
            <input
              type="text"
              value={form.assessorCoach}
              onChange={e => setForm({ ...form, assessorCoach: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Location</label>
            <input
              type="text"
              value={form.location}
              onChange={e => setForm({ ...form, location: e.target.value })}
              placeholder="Branch / Studio location"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* SECTION 2: Readiness & Medical Screening (PAR-Q) */}
      <div
        id="sec-2"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <div>
          <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
            2) Readiness &amp; Medical Screening (PAR-Q)
          </h5>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            If any answer is YES, consult a clinician/physio before high-intensity training. Document details below.
          </p>
        </div>

        {hasAnyParqYes && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700 p-3 flex items-start gap-2 text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-[11px] font-bold">
              Clinical Screening Alert: One or more PAR-Q items were marked YES. Consult a clinician/physio before high-intensity training and record full details below.
            </p>
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
          {PARQ_QUESTIONS.map((q, idx) => {
            const val = form.parq[q.key];
            return (
              <div
                key={q.key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  <strong className="text-slate-400 mr-1.5">{idx + 1}.</strong>
                  {q.label}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {(['YES', 'NO'] as ParQAnswer[]).map(opt => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setForm(prev => ({
                          ...prev,
                          parq: { ...prev.parq, [q.key]: opt }
                        }))
                      }
                      className={`rounded-lg px-3 py-1 text-[11px] font-black border transition-all cursor-pointer ${
                        val === opt
                          ? opt === 'YES'
                            ? 'border-rose-500 bg-rose-600 text-white'
                            : 'border-[#086938] bg-[#086938] text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            If YES to any above, details:
          </label>
          <textarea
            rows={2}
            value={form.parq.yesDetails}
            onChange={e =>
              setForm(prev => ({
                ...prev,
                parq: { ...prev.parq, yesDetails: e.target.value }
              }))
            }
            placeholder="Document relevant medical notes, clinician clearance, or exercise modifications..."
            className={inputCls}
          />
        </div>
      </div>

      {/* SECTION 3: Goals & Training Background */}
      <div
        id="sec-3"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
          3) Goals &amp; Training Background
        </h5>
        <div className="space-y-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Primary goals:
            </label>
            <input
              type="text"
              value={form.goalsAndBackground.primaryGoals}
              onChange={e =>
                setForm(prev => ({
                  ...prev,
                  goalsAndBackground: { ...prev.goalsAndBackground, primaryGoals: e.target.value }
                }))
              }
              placeholder="e.g. Weight loss, strength building, posture correction, marathon prep..."
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Current activity level:
            </label>
            <input
              type="text"
              value={form.goalsAndBackground.currentActivityLevel}
              onChange={e =>
                setForm(prev => ({
                  ...prev,
                  goalsAndBackground: {
                    ...prev.goalsAndBackground,
                    currentActivityLevel: e.target.value
                  }
                }))
              }
              placeholder="e.g. Sedentary, Moderately active (2–3x/week), Active athlete..."
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Injuries / pain:
            </label>
            <textarea
              rows={2}
              value={form.goalsAndBackground.injuriesPain}
              onChange={e =>
                setForm(prev => ({
                  ...prev,
                  goalsAndBackground: { ...prev.goalsAndBackground, injuriesPain: e.target.value }
                }))
              }
              placeholder="Document any current or past injuries, discomfort, or mobility restrictions..."
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* SECTION 4: Vitals & Anthropometrics */}
      <div
        id="sec-4"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
          4) Vitals &amp; Anthropometrics
        </h5>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Resting BP (mmHg)
            </label>
            <input
              type="text"
              value={form.vitals.restingBp}
              onChange={e => updateVitals('restingBp', e.target.value)}
              placeholder="120/80"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Resting HR (bpm)
            </label>
            <input
              type="number"
              value={form.vitals.restingHr}
              onChange={e => updateVitals('restingHr', e.target.value)}
              placeholder="68"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Height (cm)
            </label>
            <input
              type="number"
              step="0.1"
              value={form.vitals.heightCm}
              onChange={e => updateVitals('heightCm', e.target.value)}
              placeholder="175"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Weight (kg)
            </label>
            <input
              type="number"
              step="0.1"
              value={form.vitals.weightKg}
              onChange={e => updateVitals('weightKg', e.target.value)}
              placeholder="78.0"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              BMI <span className="text-[10px] text-[#086938] dark:text-[#82C326]">(auto)</span>
            </label>
            <input
              type="text"
              value={form.vitals.bmi}
              onChange={e => updateVitals('bmi', e.target.value)}
              placeholder="Auto"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Waist (cm)
            </label>
            <input
              type="number"
              step="0.1"
              value={form.vitals.waistCm}
              onChange={e => updateVitals('waistCm', e.target.value)}
              placeholder="82"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Hip (cm)
            </label>
            <input
              type="number"
              step="0.1"
              value={form.vitals.hipCm}
              onChange={e => updateVitals('hipCm', e.target.value)}
              placeholder="98"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Waist–Hip Ratio <span className="text-[10px] text-[#086938] dark:text-[#82C326]">(auto)</span>
            </label>
            <input
              type="text"
              value={form.vitals.waistHipRatio}
              onChange={e => updateVitals('waistHipRatio', e.target.value)}
              placeholder="Auto"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              SpO₂ (%)
            </label>
            <input
              type="number"
              step="0.1"
              value={form.vitals.spo2}
              onChange={e => updateVitals('spo2', e.target.value)}
              placeholder="98"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Temperature (°C)
            </label>
            <input
              type="number"
              step="0.1"
              value={form.vitals.temperatureC}
              onChange={e => updateVitals('temperatureC', e.target.value)}
              placeholder="36.6"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* SECTION 5: Body Composition (InBody or equivalent) */}
      <div
        id="sec-5"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <div>
          <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
            5) Body Composition (InBody or equivalent)
          </h5>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Record results (if available):
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 w-1/3">Metric</th>
                <th className="px-3 py-2 w-1/4">Result</th>
                <th className="px-3 py-2">Notes / Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  { key: 'bodyFatPct', label: 'Body Fat %', placeholder: 'e.g. 18.5' },
                  { key: 'skeletalMuscleMass', label: 'Skeletal Muscle Mass', placeholder: 'e.g. 38.2 kg' },
                  { key: 'visceralFatLevel', label: 'Visceral Fat Level', placeholder: 'e.g. Level 6' },
                  { key: 'totalBodyWater', label: 'Total Body Water', placeholder: 'e.g. 42.5 L / 58%' }
                ] as const
              ).map(row => (
                <tr key={row.key}>
                  <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">
                    {row.label}
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.bodyComposition[row.key].result}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          bodyComposition: {
                            ...prev.bodyComposition,
                            [row.key]: { ...prev.bodyComposition[row.key], result: e.target.value }
                          }
                        }))
                      }
                      placeholder={row.placeholder}
                      className={tableInputCls}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.bodyComposition[row.key].notesTarget}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          bodyComposition: {
                            ...prev.bodyComposition,
                            [row.key]: {
                              ...prev.bodyComposition[row.key],
                              notesTarget: e.target.value
                            }
                          }
                        }))
                      }
                      placeholder="Target or remarks..."
                      className={tableInputCls}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 6: Posture, Mobility & Functional Movement Screen */}
      <div
        id="sec-6"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <div>
          <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
            6) Posture, Mobility &amp; Functional Movement Screen
          </h5>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Score 0–3 where applicable; note pain, asymmetry, compensation patterns. Movement screen summary:
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 w-1/3">Test</th>
                <th className="px-3 py-2 w-1/4">Score / Result</th>
                <th className="px-3 py-2">Observations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  { key: 'postureCheck', label: 'Posture Check (head/shoulders/hips/knees/feet)' },
                  { key: 'overheadSquat', label: 'Overhead Squat' },
                  { key: 'hingeHipFlexion', label: 'Hinge / Hip Flexion Pattern' },
                  { key: 'lungePattern', label: 'Lunge Pattern' },
                  { key: 'shoulderMobility', label: 'Shoulder Mobility' },
                  { key: 'coreStability', label: 'Core Stability (dead bug/brace)' },
                  { key: 'balanceSingleLeg', label: 'Balance (single-leg stance 30s)' }
                ] as const
              ).map(row => (
                <tr key={row.key}>
                  <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">
                    {row.label}
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.movementScreen[row.key].scoreResult}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          movementScreen: {
                            ...prev.movementScreen,
                            [row.key]: {
                              ...prev.movementScreen[row.key],
                              scoreResult: e.target.value
                            }
                          }
                        }))
                      }
                      placeholder="0–3 or result"
                      className={tableInputCls}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.movementScreen[row.key].observations}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          movementScreen: {
                            ...prev.movementScreen,
                            [row.key]: {
                              ...prev.movementScreen[row.key],
                              observations: e.target.value
                            }
                          }
                        }))
                      }
                      placeholder="Pain, asymmetry, compensation..."
                      className={tableInputCls}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 7: Flexibility & Mobility Tests */}
      <div
        id="sec-7"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <div>
          <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
            7) Flexibility &amp; Mobility Tests
          </h5>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Record flexibility measures:
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 w-1/3">Test</th>
                <th className="px-3 py-2 w-1/6">Right</th>
                <th className="px-3 py-2 w-1/6">Left</th>
                <th className="px-3 py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  { key: 'sitAndReach', label: 'Sit-and-Reach (cm)' },
                  { key: 'shoulderReach', label: 'Shoulder Reach (cm)' },
                  { key: 'ankleDorsiflexion', label: 'Ankle Dorsiflexion (knee-to-wall cm)' },
                  { key: 'hipFlexorLength', label: 'Hip Flexor Length (Thomas test)' }
                ] as const
              ).map(row => (
                <tr key={row.key}>
                  <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">
                    {row.label}
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.flexibilityTests[row.key].right}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          flexibilityTests: {
                            ...prev.flexibilityTests,
                            [row.key]: { ...prev.flexibilityTests[row.key], right: e.target.value }
                          }
                        }))
                      }
                      placeholder="R"
                      className={tableInputCls}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.flexibilityTests[row.key].left}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          flexibilityTests: {
                            ...prev.flexibilityTests,
                            [row.key]: { ...prev.flexibilityTests[row.key], left: e.target.value }
                          }
                        }))
                      }
                      placeholder="L"
                      className={tableInputCls}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.flexibilityTests[row.key].notes}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          flexibilityTests: {
                            ...prev.flexibilityTests,
                            [row.key]: { ...prev.flexibilityTests[row.key], notes: e.target.value }
                          }
                        }))
                      }
                      placeholder="Notes..."
                      className={tableInputCls}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 8: Strength & Muscular Endurance */}
      <div
        id="sec-8"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <div>
          <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
            8) Strength &amp; Muscular Endurance
          </h5>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Choose appropriate tests for the client&apos;s level. Skip any test that causes pain or results in an unsafe technique.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 w-1/3">Test</th>
                <th className="px-3 py-2 w-1/4">Result</th>
                <th className="px-3 py-2">Notes / Technique</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  { key: 'pushUps', label: 'Push-ups (max reps or 1-min)' },
                  { key: 'plankHold', label: 'Plank hold (seconds)' },
                  { key: 'wallSit', label: 'Wall-sit (seconds)' },
                  { key: 'gripStrength', label: 'Grip strength (kg) – R/L' },
                  { key: 'squatLegPressEstimate', label: 'Squat / Leg press estimate' }
                ] as const
              ).map(row => (
                <tr key={row.key}>
                  <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">
                    {row.label}
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.strengthEndurance[row.key].result}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          strengthEndurance: {
                            ...prev.strengthEndurance,
                            [row.key]: { ...prev.strengthEndurance[row.key], result: e.target.value }
                          }
                        }))
                      }
                      placeholder="Result..."
                      className={tableInputCls}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.strengthEndurance[row.key].notesTechnique}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          strengthEndurance: {
                            ...prev.strengthEndurance,
                            [row.key]: {
                              ...prev.strengthEndurance[row.key],
                              notesTechnique: e.target.value
                            }
                          }
                        }))
                      }
                      placeholder="Form / technique notes..."
                      className={tableInputCls}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 9: Cardiovascular Endurance */}
      <div
        id="sec-9"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <div>
          <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
            9) Cardiovascular Endurance
          </h5>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Select ONE main endurance test appropriate to client status (submax preferred for beginners).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CARDIO_TEST_OPTIONS.map(opt => (
            <label
              key={opt}
              className={`flex items-center gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all ${
                form.cardioEndurance.selectedTest === opt
                  ? 'border-[#086938] bg-emerald-50/70 dark:bg-emerald-950/40 dark:border-[#82C326]'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
              }`}
            >
              <input
                type="radio"
                name="cardioTest"
                checked={form.cardioEndurance.selectedTest === opt}
                onChange={() =>
                  setForm(prev => ({
                    ...prev,
                    cardioEndurance: { ...prev.cardioEndurance, selectedTest: opt }
                  }))
                }
                className="accent-[#086938]"
              />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{opt}</span>
            </label>
          ))}
        </div>

        {form.cardioEndurance.selectedTest === 'Treadmill/Bike Submax Test (protocol name)' && (
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Protocol Name
            </label>
            <input
              type="text"
              value={form.cardioEndurance.protocolName || ''}
              onChange={e =>
                setForm(prev => ({
                  ...prev,
                  cardioEndurance: { ...prev.cardioEndurance, protocolName: e.target.value }
                }))
              }
              placeholder="e.g. YMCA Submax Cycle Ergometer / Balke Treadmill"
              className={inputCls}
            />
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 w-1/3">Selected Test</th>
                <th className="px-3 py-2 w-1/3">Result</th>
                <th className="px-3 py-2">Interpretation / Zones</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">
                  {form.cardioEndurance.selectedTest || '3-Min Step Test'}
                </td>
                <td className="px-3 py-1.5">
                  <input
                    type="text"
                    value={form.cardioEndurance.result}
                    onChange={e =>
                      setForm(prev => ({
                        ...prev,
                        cardioEndurance: { ...prev.cardioEndurance, result: e.target.value }
                      }))
                    }
                    placeholder="e.g. Recovery HR 96 bpm / 1.8 km"
                    className={tableInputCls}
                  />
                </td>
                <td className="px-3 py-1.5">
                  <input
                    type="text"
                    value={form.cardioEndurance.interpretationZones}
                    onChange={e =>
                      setForm(prev => ({
                        ...prev,
                        cardioEndurance: {
                          ...prev.cardioEndurance,
                          interpretationZones: e.target.value
                        }
                      }))
                    }
                    placeholder="e.g. Good / Zone 2: 120–138 bpm"
                    className={tableInputCls}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 10: Power, Speed & Agility (Optional – Athletes/Advanced Clients) */}
      <div
        id="sec-10"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <div>
          <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
            10) Power, Speed &amp; Agility (Optional – Athletes/Advanced Clients)
          </h5>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Performance tests (optional):
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 w-1/3">Test</th>
                <th className="px-3 py-2 w-1/4">Result</th>
                <th className="px-3 py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  { key: 'verticalJump', label: 'Vertical Jump (cm)' },
                  { key: 'sprint10m', label: '10m Sprint (s)' },
                  { key: 'sprint20m', label: '20m Sprint (s)' },
                  { key: 'tTestAgility', label: 'T-Test Agility (s)' }
                ] as const
              ).map(row => (
                <tr key={row.key}>
                  <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">
                    {row.label}
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.powerSpeedAgility[row.key].result}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          powerSpeedAgility: {
                            ...prev.powerSpeedAgility,
                            [row.key]: { ...prev.powerSpeedAgility[row.key], result: e.target.value }
                          }
                        }))
                      }
                      placeholder="Result..."
                      className={tableInputCls}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={form.powerSpeedAgility[row.key].notes}
                      onChange={e =>
                        setForm(prev => ({
                          ...prev,
                          powerSpeedAgility: {
                            ...prev.powerSpeedAgility,
                            [row.key]: { ...prev.powerSpeedAgility[row.key], notes: e.target.value }
                          }
                        }))
                      }
                      placeholder="Notes..."
                      className={tableInputCls}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 11: Summary, Risk Notes & Recommendations */}
      <div
        id="sec-11"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
          11) Summary, Risk Notes &amp; Recommendations
        </h5>
        <div className="space-y-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Key findings:
            </label>
            <textarea
              rows={2}
              value={form.summary.keyFindings}
              onChange={e =>
                setForm(prev => ({
                  ...prev,
                  summary: { ...prev.summary, keyFindings: e.target.value }
                }))
              }
              placeholder="Summarize movement, posture, body composition, and endurance findings..."
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Training focus:
            </label>
            <textarea
              rows={2}
              value={form.summary.trainingFocus}
              onChange={e =>
                setForm(prev => ({
                  ...prev,
                  summary: { ...prev.summary, trainingFocus: e.target.value }
                }))
              }
              placeholder="Recommended weekly frequency, progression blocks, corrective drills..."
              className={inputCls}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Retest date: <span className="text-[10px] font-normal text-slate-400">(Recommended every 8–12 weeks)</span>
            </label>
            <input
              type="date"
              value={form.summary.retestDate}
              onChange={e =>
                setForm(prev => ({
                  ...prev,
                  summary: { ...prev.summary, retestDate: e.target.value }
                }))
              }
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* SECTION 12: Consent & Signatures */}
      <div
        id="sec-12"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3"
      >
        <h5 className="text-sm font-black text-[#086938] dark:text-[#82C326]">
          12) Consent
        </h5>

        <div className="space-y-2.5">
          {(
            [
              {
                key: 'infoAccurate',
                text: 'I confirm the information provided is accurate to the best of my knowledge.'
              },
              {
                key: 'understandPhysicalActivity',
                text: 'I understand fitness testing involves physical activity, and I will stop if I feel pain, dizziness, or discomfort.'
              },
              {
                key: 'consentDataRecording',
                text: 'I consent to Takehealth recording my assessment data for progress tracking and care planning (in a confidential and secure manner).'
              },
              {
                key: 'understandNotMedicalDiagnosis',
                text: 'I understand results are for wellness/fitness guidance and not a medical diagnosis.'
              }
            ] as const
          ).map(item => (
            <label
              key={item.key}
              className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={form.consent[item.key]}
                onChange={e =>
                  setForm(prev => ({
                    ...prev,
                    consent: { ...prev.consent, [item.key]: e.target.checked }
                  }))
                }
                className="mt-0.5 h-4 w-4 accent-[#086938]"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {item.text}
              </span>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Client Signature (Full Name / Digital Sign-off)
            </label>
            <input
              type="text"
              value={form.consent.clientSignature}
              onChange={e =>
                setForm(prev => ({
                  ...prev,
                  consent: { ...prev.consent, clientSignature: e.target.value }
                }))
              }
              placeholder="Type client full name to sign"
              className={`${inputCls} italic`}
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Assessor Signature
            </label>
            <input
              type="text"
              value={form.consent.assessorSignature}
              onChange={e =>
                setForm(prev => ({
                  ...prev,
                  consent: { ...prev.consent, assessorSignature: e.target.value }
                }))
              }
              placeholder="Assessor / Coach signature"
              className={`${inputCls} italic`}
            />
          </div>
        </div>

        <p className="text-center text-[11px] font-bold text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          Book your next assessment • Track progress every 8–12 weeks • Move Better. Feel Better. Live Fully.
        </p>
      </div>

      {/* Footer Submit Bar */}
      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-3 backdrop-blur-xs shadow-lg">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-xl bg-[#086938] hover:bg-[#064e29] px-5 py-2.5 font-black text-white shadow-sm cursor-pointer"
        >
          <ClipboardCheck className="h-4 w-4 text-[#82C326]" />
          <span>{submitLabel}</span>
        </button>
      </div>
    </form>
  );
};

/* ============================================================================
 * READ-ONLY SUMMARY VIEW FOR SAVED FITNESS TEST & ASSESSMENT FORM
 * ============================================================================ */
export const FitnessAssessmentSummaryView: React.FC<{
  assessment?: FitnessAssessmentForm;
  memberName?: string;
}> = ({ assessment, memberName }) => {
  if (!assessment) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-8 text-center space-y-2">
        <FileText className="h-8 w-8 text-slate-400 mx-auto" />
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
          No Onboarding Fitness Test &amp; Assessment Form recorded yet
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          When {memberName || 'a client'} is onboarded with the TakeHealth Fitness Test &amp; Assessment Form, all 12 baseline evaluation sections appear here.
        </p>
      </div>
    );
  }

  const parqFlagged = PARQ_QUESTIONS.some(q => assessment.parq[q.key] === 'YES');

  return (
    <div className="space-y-5 text-xs">
      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B2A20] via-[#0E3D2E] to-[#086938] p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-[#82C326]">
            TakeHealth Global Ltd • Official Onboarding Baseline
          </p>
          <h4 className="text-base font-black">
            takehealth – FITNESS TEST &amp; ASSESSMENT FORM
          </h4>
          <p className="text-[11px] text-emerald-100/85">
            Assessment ID: <strong className="font-mono text-white">{assessment.assessmentId}</strong> • Date: <strong className="text-white">{assessment.assessmentDate}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-[10px] font-black uppercase ${
              parqFlagged
                ? 'bg-amber-400 text-slate-900'
                : 'bg-[#82C326] text-[#0B2A20]'
            }`}
          >
            {parqFlagged ? 'PAR-Q Flagged (Review)' : 'PAR-Q Cleared'}
          </span>
        </div>
      </div>

      {/* 1) Client & Session Details */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
          1) Client &amp; Session Details
        </h5>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            ['Client Name', assessment.clientName],
            ['Phone / WhatsApp', assessment.phoneWhatsapp],
            ['D.O.B / Age', assessment.dobAge],
            ['Gender', assessment.gender],
            ['NIN', assessment.nin],
            ['Marital Status', assessment.maritalStatus],
            ['Assessor / Coach', assessment.assessorCoach],
            ['Location', assessment.location],
            ['Assessment Date', assessment.assessmentDate],
            ['Assessment ID', assessment.assessmentId]
          ].map(([label, val]) => (
            <div key={label} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <span className="text-[10px] font-bold uppercase text-slate-400">{label}</span>
              <p className="font-bold text-slate-900 dark:text-white mt-0.5 truncate">{val || '—'}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 2) PAR-Q & 3) Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
            2) Readiness &amp; Medical Screening (PAR-Q)
          </h5>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {PARQ_QUESTIONS.map((q, i) => (
              <div key={q.key} className="py-1.5 flex items-start justify-between gap-3">
                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                  {i + 1}. {q.label}
                </span>
                <span
                  className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-black ${
                    assessment.parq[q.key] === 'YES'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                      : 'bg-emerald-100 text-[#086938] dark:bg-emerald-950 dark:text-[#82C326]'
                  }`}
                >
                  {assessment.parq[q.key] || '—'}
                </span>
              </div>
            ))}
          </div>
          {assessment.parq.yesDetails && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-2.5 text-[11px]">
              <strong className="text-amber-800 dark:text-amber-300">PAR-Q Details: </strong>
              <span className="text-slate-700 dark:text-slate-200">{assessment.parq.yesDetails}</span>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
              3) Goals &amp; Training Background
            </h5>
            <div className="space-y-2">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                <span className="text-[10px] font-bold uppercase text-slate-400">Primary Goals</span>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {assessment.goalsAndBackground.primaryGoals || '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                <span className="text-[10px] font-bold uppercase text-slate-400">Current Activity Level</span>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {assessment.goalsAndBackground.currentActivityLevel || '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                <span className="text-[10px] font-bold uppercase text-slate-400">Injuries / Pain</span>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {assessment.goalsAndBackground.injuriesPain || 'None reported'}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
              4) Vitals &amp; Anthropometrics
            </h5>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                ['Resting BP', assessment.vitals.restingBp ? `${assessment.vitals.restingBp} mmHg` : '—'],
                ['Resting HR', assessment.vitals.restingHr ? `${assessment.vitals.restingHr} bpm` : '—'],
                ['Height', assessment.vitals.heightCm ? `${assessment.vitals.heightCm} cm` : '—'],
                ['Weight', assessment.vitals.weightKg ? `${assessment.vitals.weightKg} kg` : '—'],
                ['BMI', assessment.vitals.bmi || '—'],
                ['Waist', assessment.vitals.waistCm ? `${assessment.vitals.waistCm} cm` : '—'],
                ['Hip', assessment.vitals.hipCm ? `${assessment.vitals.hipCm} cm` : '—'],
                ['W–H Ratio', assessment.vitals.waistHipRatio || '—'],
                ['SpO₂', assessment.vitals.spo2 ? `${assessment.vitals.spo2}%` : '—'],
                ['Temp', assessment.vitals.temperatureC ? `${assessment.vitals.temperatureC} °C` : '—']
              ].map(([l, v]) => (
                <div key={l} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2">
                  <span className="text-[9px] font-bold uppercase text-slate-400">{l}</span>
                  <p className="font-black text-slate-900 dark:text-white">{v}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5) Body Composition & 6) Movement Screen */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
            5) Body Composition (InBody or equivalent)
          </h5>
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="p-2">Metric</th>
                <th className="p-2">Result</th>
                <th className="p-2">Notes / Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  ['Body Fat %', assessment.bodyComposition.bodyFatPct],
                  ['Skeletal Muscle Mass', assessment.bodyComposition.skeletalMuscleMass],
                  ['Visceral Fat Level', assessment.bodyComposition.visceralFatLevel],
                  ['Total Body Water', assessment.bodyComposition.totalBodyWater]
                ] as const
              ).map(([label, item]) => (
                <tr key={label}>
                  <td className="p-2 font-bold text-slate-800 dark:text-slate-200">{label}</td>
                  <td className="p-2 font-mono font-bold text-[#086938] dark:text-[#82C326]">{item.result || '—'}</td>
                  <td className="p-2 text-slate-500 dark:text-slate-400">{item.notesTarget || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
            6) Posture, Mobility &amp; Functional Movement Screen
          </h5>
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="p-2">Test</th>
                <th className="p-2">Score</th>
                <th className="p-2">Observations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  ['Posture Check', assessment.movementScreen.postureCheck],
                  ['Overhead Squat', assessment.movementScreen.overheadSquat],
                  ['Hinge / Hip Flexion', assessment.movementScreen.hingeHipFlexion],
                  ['Lunge Pattern', assessment.movementScreen.lungePattern],
                  ['Shoulder Mobility', assessment.movementScreen.shoulderMobility],
                  ['Core Stability', assessment.movementScreen.coreStability],
                  ['Balance (30s)', assessment.movementScreen.balanceSingleLeg]
                ] as const
              ).map(([label, item]) => (
                <tr key={label}>
                  <td className="p-2 font-bold text-slate-800 dark:text-slate-200">{label}</td>
                  <td className="p-2 font-mono font-bold">{item.scoreResult || '—'}</td>
                  <td className="p-2 text-slate-500 dark:text-slate-400">{item.observations || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 7) Flexibility, 8) Strength, 9) Cardio, 10) Power */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
            7) Flexibility &amp; Mobility Tests
          </h5>
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="p-2">Test</th>
                <th className="p-2">Right</th>
                <th className="p-2">Left</th>
                <th className="p-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  ['Sit-and-Reach (cm)', assessment.flexibilityTests.sitAndReach],
                  ['Shoulder Reach (cm)', assessment.flexibilityTests.shoulderReach],
                  ['Ankle Dorsiflexion (cm)', assessment.flexibilityTests.ankleDorsiflexion],
                  ['Hip Flexor (Thomas)', assessment.flexibilityTests.hipFlexorLength]
                ] as const
              ).map(([label, item]) => (
                <tr key={label}>
                  <td className="p-2 font-bold text-slate-800 dark:text-slate-200">{label}</td>
                  <td className="p-2 font-mono">{item.right || '—'}</td>
                  <td className="p-2 font-mono">{item.left || '—'}</td>
                  <td className="p-2 text-slate-500 dark:text-slate-400">{item.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
            8) Strength &amp; Muscular Endurance
          </h5>
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="p-2">Test</th>
                <th className="p-2">Result</th>
                <th className="p-2">Notes / Technique</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  ['Push-ups (max/1-min)', assessment.strengthEndurance.pushUps],
                  ['Plank hold (s)', assessment.strengthEndurance.plankHold],
                  ['Wall-sit (s)', assessment.strengthEndurance.wallSit],
                  ['Grip strength (kg) R/L', assessment.strengthEndurance.gripStrength],
                  ['Squat / Leg press est.', assessment.strengthEndurance.squatLegPressEstimate]
                ] as const
              ).map(([label, item]) => (
                <tr key={label}>
                  <td className="p-2 font-bold text-slate-800 dark:text-slate-200">{label}</td>
                  <td className="p-2 font-mono font-bold">{item.result || '—'}</td>
                  <td className="p-2 text-slate-500 dark:text-slate-400">{item.notesTechnique || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 9) Cardio & 10) Power */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
            9) Cardiovascular Endurance
          </h5>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <span className="text-[10px] uppercase font-bold text-slate-400">Selected Test</span>
              <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                {assessment.cardioEndurance.selectedTest || '—'}
                {assessment.cardioEndurance.protocolName ? ` (${assessment.cardioEndurance.protocolName})` : ''}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <span className="text-[10px] uppercase font-bold text-slate-400">Result</span>
              <p className="font-mono font-bold text-[#086938] dark:text-[#82C326] mt-0.5">
                {assessment.cardioEndurance.result || '—'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <span className="text-[10px] uppercase font-bold text-slate-400">Interpretation / Zones</span>
              <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                {assessment.cardioEndurance.interpretationZones || '—'}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
            10) Power, Speed &amp; Agility (Optional)
          </h5>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                ['Vertical Jump (cm)', assessment.powerSpeedAgility.verticalJump],
                ['10m Sprint (s)', assessment.powerSpeedAgility.sprint10m],
                ['20m Sprint (s)', assessment.powerSpeedAgility.sprint20m],
                ['T-Test Agility (s)', assessment.powerSpeedAgility.tTestAgility]
              ] as const
            ).map(([l, item]) => (
              <div key={l} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                <span className="text-[10px] uppercase font-bold text-slate-400">{l}</span>
                <p className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">{item.result || '—'}</p>
                {item.notes && <p className="text-[10px] text-slate-500 mt-0.5">{item.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 11) Summary & 12) Consent */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
            11) Summary, Risk Notes &amp; Recommendations
          </h5>
          <div className="space-y-2">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <span className="text-[10px] font-bold uppercase text-slate-400">Key Findings</span>
              <p className="text-slate-800 dark:text-slate-200 mt-0.5">{assessment.summary.keyFindings || '—'}</p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <span className="text-[10px] font-bold uppercase text-slate-400">Training Focus</span>
              <p className="text-slate-800 dark:text-slate-200 mt-0.5">{assessment.summary.trainingFocus || '—'}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-2.5 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-[#086938] dark:text-[#82C326]">Scheduled Retest Date (8–12 wks)</span>
              <span className="font-mono font-black text-[#086938] dark:text-[#82C326]">{assessment.summary.retestDate || '—'}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h5 className="text-xs font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326] flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" />
            <span>12) Consent &amp; Signatures</span>
          </h5>
          <div className="space-y-1.5 text-[11px]">
            {[
              ['Information provided is accurate', assessment.consent.infoAccurate],
              ['Understands physical activity & stop-on-pain rule', assessment.consent.understandPhysicalActivity],
              ['Consents to confidential TakeHealth progress tracking', assessment.consent.consentDataRecording],
              ['Understands results are fitness guidance, not medical diagnosis', assessment.consent.understandNotMedicalDiagnosis]
            ].map(([lbl, ok]) => (
              <div key={String(lbl)} className="flex items-center gap-2">
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    ok ? 'text-[#086938] dark:text-[#82C326]' : 'text-slate-300 dark:text-slate-600'
                  }`}
                />
                <span className={ok ? 'text-slate-800 dark:text-slate-200 font-medium' : 'text-slate-400'}>
                  {String(lbl)}
                </span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <span className="text-[10px] font-bold uppercase text-slate-400">Client Signature</span>
              <p className="italic font-bold text-slate-900 dark:text-white mt-0.5">
                {assessment.consent.clientSignature || '—'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <span className="text-[10px] font-bold uppercase text-slate-400">Assessor Signature</span>
              <p className="italic font-bold text-slate-900 dark:text-white mt-0.5">
                {assessment.consent.assessorSignature || '—'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
