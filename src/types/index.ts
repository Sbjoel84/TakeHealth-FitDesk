export type Role =
  | 'super_admin'
  | 'admin'
  | 'chairman'
  | 'org_admin'
  | 'gym_admin'
  | 'receptionist'
  | 'trainer'
  | 'dentist'
  | 'dept_lead'
  | 'dept_staff'
  | 'finance_reviewer'
  | 'procurement_reviewer'
  | 'facilities_reviewer'
  | 'ordinary_staff'
  | 'member';

/** Roles with unrestricted access to every page and the whole OS. */
export const FULL_ACCESS_ROLES: Role[] = ['super_admin', 'admin', 'chairman'];
export const isFullAccessRole = (role?: Role | null): boolean =>
  !!role && FULL_ACCESS_ROLES.includes(role);

export type DepartmentType =
  | 'fitness'
  | 'spa'
  | 'dental'
  | 'nutrition'
  | 'finance'
  | 'procurement'
  | 'facilities'
  | 'administration';

export interface StaffClockRecord {
  id: string;
  userId: string;
  userName: string;
  staffCode: string;
  role: Role;
  date: string;
  clockInTime: string;
  clockOutTime?: string;
  clockInTimestamp?: number;
  clockOutTimestamp?: number;
  durationSeconds?: number;
  durationMinutes?: number;
  hoursLogged?: number;
  method: 'QR' | 'PIN';
  expectedShiftStart?: string;
  isLate?: boolean;
  lateMinutes?: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  departmentId?: string;
  departmentName?: string;
  avatarUrl?: string;
  phone?: string;
  memberId?: string; // If role is member
  assignedPages?: string[]; // Pages assigned by Super Admin in Settings
  staffCode?: string; // e.g. THS-001
  pin?: string; // 4-digit clock-in/out PIN
  staffQrValue?: string;
  isCurrentlyClockedIn?: boolean;
  lastClockInTime?: string;
  lastClockOutTime?: string;
  shiftStartTime?: string; // Expected daily clock-in time e.g. "08:00"
  // Coach Bio Profile fields (populated by Super Admin when registering a coach)
  coachTitle?: string;
  experienceYears?: number;
  bio?: string;
  philosophy?: string;
  certifications?: string[];
  specialties?: string[];
  studioLocation?: string;
  availableHours?: string;
  languages?: string[];
  uid?: string;
}

export interface CoachProfile {
  id: string;
  name: string;
  email?: string;
  departmentName?: string;
  avatarUrl?: string;
  coachTitle?: string;
  experienceYears?: number;
  bio?: string;
  philosophy?: string;
  certifications?: string[];
  specialties?: string[];
  studioLocation?: string;
  availableHours?: string;
  languages?: string[];
  isActive: boolean;
}

export interface Department {
  id: string;
  name: string;
  type: DepartmentType;
  description: string;
  leadName: string;
  leadEmail: string;
  staffCount: number;
  openRequestsCount: number;
  monthlyBudget: number;
  spentBudget: number;
  isSharedService: boolean;
}

export interface MembershipPlan {
  id: string;
  name: string;
  cycleDays: number;
  price: number; // in NGN (₦)
  description: string;
  features: string[];
  isActive: boolean;
  memberCount: number;
  color: string;
}

export interface MembershipCycle {
  id: string;
  memberId: string;
  cycleNumber: number;
  planId: string;
  planName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  amountPaid: number;
  discount: number;
  trainerId?: string;
  trainerName?: string;
  attendanceDays: number;
  totalCycleDays: number;
  startingWeight?: number;
  endingWeight?: number;
  status: 'active' | 'completed' | 'expired' | 'frozen';
  notes?: string;
  createdAt: string;
}

export interface Member {
  id: string;
  memberNumber: string; // e.g. THF10001
  fullName: string;
  email: string;
  phone: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  bloodGroup: string;
  height: string; // e.g. "5ft 10in" or "178 cm"
  currentWeight: number; // in kg
  targetWeight: number; // in kg
  bodyFat?: number; // %
  muscleMass?: number; // kg
  bmi?: number;
  restingHeartRate?: number;
  pin?: string; // 4-digit personalised clock-in PIN
  profilePhoto: string;
  address: string;
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
  currentPlanId: string;
  currentPlanName: string;
  status: 'Active' | 'Expiring Soon' | 'Expired' | 'Frozen';
  trainerId?: string;
  trainerName?: string;
  joinedDate: string;
  nextRenewalDate: string;
  totalCycleDays?: number;
  daysRemaining: number;
  totalDaysPresent?: number;
  totalHoursLogged?: number;
  workoutStreak: number;
  monthlyAttendanceRate: number; // percentage 0 - 100
  qrCodeValue: string;
  isCurrentlyCheckedIn: boolean;
  lastCheckInTime?: string;
  lastCheckOutTime?: string;
  activeSessionId?: string;
  fitnessGoal: string;
  allergies?: string;
  nin?: string;
  maritalStatus?: string;
  afitProfileId?: string; // Client's AFit App Profile ID / Handle for Health Hub matching
  fitnessAssessment?: FitnessAssessmentForm;
  fitnessAssessments?: FitnessAssessmentForm[];
}

export type ParQAnswer = 'YES' | 'NO' | '';

export interface FitnessAssessmentForm {
  // 1) Client & Session Details
  assessmentDate: string;
  assessmentId: string; // e.g. TH-FT-001
  clientName: string;
  phoneWhatsapp: string;
  dobAge: string;
  gender: 'Male' | 'Female' | 'Other';
  nin: string;
  maritalStatus: string;
  assessorCoach: string;
  location: string;

  // 2) Readiness & Medical Screening (PAR-Q)
  parq: {
    heartCondition: ParQAnswer;
    chestPainDuringActivity: ParQAnswer;
    chestPainAtRest: ParQAnswer;
    dizzinessOrLossOfConsciousness: ParQAnswer;
    boneOrJointProblem: ParQAnswer;
    bpOrHeartMedication: ParQAnswer;
    pregnantOrPostpartum: ParQAnswer;
    otherMedicalReason: ParQAnswer;
    yesDetails: string;
  };

  // 3) Goals & Training Background
  goalsAndBackground: {
    primaryGoals: string;
    currentActivityLevel: string;
    injuriesPain: string;
  };

  // 4) Vitals & Anthropometrics
  vitals: {
    restingBp: string;
    restingHr: string;
    heightCm: string;
    weightKg: string;
    bmi: string;
    waistCm: string;
    hipCm: string;
    waistHipRatio: string;
    spo2: string;
    temperatureC: string;
  };

  // 5) Body Composition (InBody or equivalent)
  bodyComposition: {
    bodyFatPct: { result: string; notesTarget: string };
    skeletalMuscleMass: { result: string; notesTarget: string };
    visceralFatLevel: { result: string; notesTarget: string };
    totalBodyWater: { result: string; notesTarget: string };
  };

  // 6) Posture, Mobility & Functional Movement Screen
  movementScreen: {
    postureCheck: { scoreResult: string; observations: string };
    overheadSquat: { scoreResult: string; observations: string };
    hingeHipFlexion: { scoreResult: string; observations: string };
    lungePattern: { scoreResult: string; observations: string };
    shoulderMobility: { scoreResult: string; observations: string };
    coreStability: { scoreResult: string; observations: string };
    balanceSingleLeg: { scoreResult: string; observations: string };
  };

  // 7) Flexibility & Mobility Tests
  flexibilityTests: {
    sitAndReach: { right: string; left: string; notes: string };
    shoulderReach: { right: string; left: string; notes: string };
    ankleDorsiflexion: { right: string; left: string; notes: string };
    hipFlexorLength: { right: string; left: string; notes: string };
  };

  // 8) Strength & Muscular Endurance
  strengthEndurance: {
    pushUps: { result: string; notesTechnique: string };
    plankHold: { result: string; notesTechnique: string };
    wallSit: { result: string; notesTechnique: string };
    gripStrength: { result: string; notesTechnique: string };
    squatLegPressEstimate: { result: string; notesTechnique: string };
  };

  // 9) Cardiovascular Endurance
  cardioEndurance: {
    selectedTest:
      | '3-Min Step Test (recovery HR)'
      | 'Rockport 1-mile walk (time + HR)'
      | '6-Min Walk Test (distance)'
      | 'Cooper 12-Min Run (distance)'
      | 'Treadmill/Bike Submax Test (protocol name)'
      | '';
    protocolName?: string;
    result: string;
    interpretationZones: string;
  };

  // 10) Power, Speed & Agility (Optional – Athletes/Advanced Clients)
  powerSpeedAgility: {
    verticalJump: { result: string; notes: string };
    sprint10m: { result: string; notes: string };
    sprint20m: { result: string; notes: string };
    tTestAgility: { result: string; notes: string };
  };

  // 11) Summary, Risk Notes & Recommendations
  summary: {
    keyFindings: string;
    trainingFocus: string;
    retestDate: string;
  };

  // 12) Consent & Signatures
  consent: {
    infoAccurate: boolean;
    understandPhysicalActivity: boolean;
    consentDataRecording: boolean;
    understandNotMedicalDiagnosis: boolean;
    clientSignature: string;
    assessorSignature: string;
  };
}

export interface AttendanceRecord {
  id: string;
  memberId: string;
  memberName: string;
  memberNumber: string;
  date: string; // YYYY-MM-DD
  checkInTime: string; // formatted local time
  checkOutTime?: string; // formatted local time
  checkInTimestamp?: number; // Unix ms
  checkOutTimestamp?: number; // Unix ms
  durationSeconds?: number;
  durationMinutes?: number;
  hoursLogged?: number;
  status: 'present' | 'absent' | 'holiday' | 'future';
  trainerName?: string;
  workoutType?: string;
  caloriesBurned?: number;
  notes?: string;
}

export interface WorkoutSession {
  id: string;
  title: string;
  date: string;
  time: string;
  memberId: string;
  memberName: string;
  trainerName: string;
  type: string;
  durationMinutes: number;
  exercises: {
    name: string;
    sets: number;
    reps: string;
    weight?: string;
  }[];
  completed: boolean;
  notes?: string;
}

export interface FitnessMetric {
  id?: string;
  memberId?: string;
  date: string;
  weight: number;
  bodyFat?: number;
  muscleMass?: number;
  bmi: number;
  caloriesBurned: number;
  steps: number;
  heartRateAvg: number;
  notes?: string;
}

export interface Achievement {
  id: string;
  memberId?: string;
  title: string;
  description: string;
  icon: string;
  earnedDate: string;
  category: 'streak' | 'visits' | 'weight' | 'pr' | 'consistency';
}

export type RequestType =
  | 'Equipment'
  | 'Consumables'
  | 'Maintenance'
  | 'Service'
  | 'Software'
  | 'Facility'
  | 'Other';

export type RequestStatus =
  | 'Draft'
  | 'Submitted'
  | 'In Review'
  | 'Needs Information'
  | 'Approved'
  | 'Rejected'
  | 'In Progress'
  | 'Fulfilled'
  | 'Complete';

export interface OperationalRequest {
  id: string;
  title: string;
  departmentId: string;
  departmentName: string;
  requesterName: string;
  requesterEmail: string;
  ownerName: string;
  type: RequestType;
  businessReason: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  desiredDate: string;
  estimatedCost: number; // in NGN
  quantity?: number;
  specification: string;
  assignedSharedService: 'Procurement' | 'Facilities' | 'Finance' | 'Administration';
  status: RequestStatus;
  createdAt: string;
  comments: {
    id: string;
    author: string;
    role: string;
    message: string;
    timestamp: string;
  }[];
}

export interface Expense {
  id: string;
  departmentId: string;
  departmentName: string;
  amount: number;
  currency: string; // 'NGN'
  category: 'Equipment' | 'Supplies' | 'Maintenance' | 'Utilities' | 'Staff' | 'Marketing';
  date: string;
  purpose: string;
  supplier: string;
  receiptName?: string;
  status: 'Pending Review' | 'Approved' | 'Rejected' | 'Settled';
  submittedBy: string;
  reviewerName?: string;
  rejectionReason?: string;
  settlementDate?: string;
}

export interface Deliverable {
  id: string;
  title: string;
  description: string;
  departmentId: string;
  departmentName: string;
  ownerName: string;
  dueDate: string;
  priority: 'Low' | 'Medium' | 'High';
  progress: number; // 0 - 100
  definitionOfDone: string;
  status: 'Not Started' | 'In Progress' | 'Blocked' | 'Due Soon' | 'Overdue' | 'Submitted' | 'Complete';
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  departmentId: string;
  departmentName: string;
  category: string;
  unit: string;
  quantity: number;
  minLevel: number;
  reorderLevel: number;
  location: string;
  custodian: string;
  lastUpdated: string;
}

export interface InventoryMovement {
  id: string;
  itemId: string;
  itemName: string;
  departmentName: string;
  type: 'Receipt' | 'Usage' | 'Transfer' | 'Correction' | 'Wastage';
  quantityChange: number;
  newQuantity: number;
  reason: string;
  performedBy: string;
  timestamp: string;
}

export interface DepartmentReport {
  id: string;
  departmentId: string;
  departmentName: string;
  reportType: 'Daily' | 'Weekly' | 'Monthly';
  period: string;
  submittedBy: string;
  submissionDate: string;
  status: 'Draft' | 'Submitted' | 'Reviewed' | 'Approved' | 'Returned';
  highlights: string;
  challenges: string;
  attendanceOrUsageSummary: string;
  metrics: {
    label: string;
    value: string;
  }[];
  attachmentName?: string;
  attachmentSize?: string;
  recipientRole?: 'super_admin' | 'org_admin';
  reviewedBy?: string;
  feedback?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'alert';
  category?: 'general' | 'official_circular';
  senderName?: string;
  timestamp: string;
  read: boolean;
  actionUrl?: string;
}

export interface AuditEvent {
  id: string;
  actor: string;
  role: string;
  timestamp: string;
  department: string;
  recordType: 'Member' | 'Attendance' | 'Request' | 'Expense' | 'Inventory' | 'Report' | 'Plan' | 'UserAccess' | 'StaffClock';
  recordId: string;
  action: string;
  previousStatus?: string;
  newStatus?: string;
  comment: string;
}
