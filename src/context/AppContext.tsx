import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Role,
  UserProfile,
  CoachProfile,
  Department,
  MembershipPlan,
  Member,
  MembershipCycle,
  AttendanceRecord,
  WorkoutSession,
  FitnessMetric,
  Achievement,
  OperationalRequest,
  RequestStatus,
  Expense,
  Deliverable,
  InventoryItem,
  InventoryMovement,
  DepartmentReport,
  NotificationItem,
  AuditEvent,
  StaffClockRecord,
  isFullAccessRole
} from '../types';
import { ROLE_DEFAULT_PAGES } from '../data/seedData';
import { verifyAndDecryptToken } from '../utils/qrSecurity';
import { getLocalDateStr, formatDurationCompact } from '../utils/attendanceUtils';
import { playLowCycleAlertBeep, playClockSuccessChime } from '../utils/audioAlerts';
import {
  signInWithGoogleForCloudSync,
  signOutCloudSync,
  subscribeCloudAuth,
  testFirestoreConnection
} from '../modules/AFitHealthIntegration/cloud/firebaseClient';
import {
  bootstrapClinicTemplatesIfEmpty,
  fsCreateAchievement,
  fsCreateAttendance,
  fsCreateAuditEvent,
  fsCreateCycle,
  fsCreateDeliverable,
  fsCreateExpense,
  fsCreateInventoryItem,
  fsCreateInventoryMovement,
  fsCreateMember,
  fsCreateMetric,
  fsCreateNotification,
  fsCreatePlan,
  fsCreateReport,
  fsCreateRequest,
  fsCreateStaffClock,
  fsCreateWorkspaceUser,
  fsCreateWorkout,
  fsMarkNotificationRead,
  fsUpdateAttendance,
  fsUpdateCycle,
  fsUpdateDeliverable,
  fsUpdateDepartment,
  fsUpdateExpense,
  fsUpdateInventoryItem,
  fsUpdateMember,
  fsUpdateReport,
  fsUpdateRequest,
  fsUpdateStaffClock,
  fsUpdateWorkspaceUser,
  fsUpdateWorkout,
  isAdminRole,
  normalizeEmail,
  resolveOrBootstrapSignedInUser,
  subscribeWorkspaceData
} from '../services/firestoreWorkspace';
import confetti from 'canvas-confetti';

interface ClockPunchResult {
  success: boolean;
  entityType?: 'client' | 'staff';
  action?: 'clock-in' | 'clock-out';
  name?: string;
  code?: string;
  message: string;
  lowCycleDaysRemaining?: number;
  lateMinutes?: number;
}

export interface DailyAttendanceAuditSummary {
  date: string;
  absentClients: Member[];
  absentStaff: UserProfile[];
  lateStaff: { user: UserProfile; clock: StaffClockRecord }[];
}

export interface CreateStaffInput {
  name: string;
  email: string;
  role: Role;
  departmentName?: string;
  phone?: string;
  pin?: string;
  shiftStartTime?: string;
  assignedPages?: string[];
  coachTitle?: string;
  experienceYears?: number;
  bio?: string;
  philosophy?: string;
  certifications?: string[];
  specialties?: string[];
  studioLocation?: string;
  availableHours?: string;
  languages?: string[];
}

export interface LogProgressInput {
  memberId: string;
  weight: number;
  bodyFat?: number;
  muscleMass?: number;
  bmi?: number;
  restingHeartRate?: number;
  steps?: number;
  caloriesBurned?: number;
  notes?: string;
}

const GUEST_USER: UserProfile = {
  id: 'unauthenticated',
  name: 'Guest',
  email: '',
  role: 'member',
  assignedPages: []
};

interface AppContextType {
  currentUser: UserProfile;
  firebaseUser: FirebaseUser | null;
  authLoading: boolean;
  authError: string | null;
  users: UserProfile[];
  coachProfiles: CoachProfile[];
  members: Member[];
  plans: MembershipPlan[];
  cycles: MembershipCycle[];
  attendance: AttendanceRecord[];
  staffClockHistory: StaffClockRecord[];
  workouts: WorkoutSession[];
  metrics: FitnessMetric[];
  achievements: Achievement[];
  departments: Department[];
  requests: OperationalRequest[];
  expenses: Expense[];
  deliverables: Deliverable[];
  inventory: InventoryItem[];
  movements: InventoryMovement[];
  reports: DepartmentReport[];
  notifications: NotificationItem[];
  auditLogs: AuditEvent[];

  // Navigation
  activeView: string;
  setActiveView: (view: string) => void;
  selectedMemberId: string | null;
  setSelectedMemberId: (id: string | null) => void;
  isQuickActionModalOpen: boolean;
  setIsQuickActionModalOpen: (open: boolean) => void;
  isCheckInOutModalOpen: boolean;
  setIsCheckInOutModalOpen: (open: boolean) => void;
  isStaffQrModalOpen: boolean;
  setIsStaffQrModalOpen: (open: boolean) => void;
  isMobileNavOpen: boolean;
  setIsMobileNavOpen: (open: boolean) => void;

  // Auth & Actions
  isAuthenticated: boolean;
  signInWithGoogle: () => Promise<boolean>;
  logout: () => Promise<void>;
  hasPageAccess: (pageId: string) => boolean;
  initializeClinicTemplates: () => Promise<{ seededDepartments: number; seededPlans: number }>;
  updateUserRoleAndPages: (userId: string, role: Role, assignedPages: string[]) => void;
  createStaffUser: (data: CreateStaffInput) => UserProfile;
  checkInMember: (memberId: string) => { success: boolean; message: string; member?: Member; lowCycleDaysRemaining?: number };
  checkOutMember: (memberId: string) => { success: boolean; message: string; duration?: number };
  toggleStaffClock: (userId: string, method?: 'QR' | 'PIN') => ClockPunchResult;
  clockInOutByPinOrQr: (codeOrPin: string) => ClockPunchResult;
  runDailyAttendanceAudit: (targetDateStr?: string, sendNotifications?: boolean) => DailyAttendanceAuditSummary;
  registerMember: (data: Partial<Member> & { planId: string; pin?: string; amountPaid?: number }) => Member;
  updateMemberProfile: (memberId: string, updates: Partial<Member>) => void;
  logClientProgress: (input: LogProgressInput) => void;
  addWorkoutSession: (session: Omit<WorkoutSession, 'id'>) => WorkoutSession;
  toggleWorkoutCompleted: (workoutId: string) => void;
  addMembershipPlan: (plan: Omit<MembershipPlan, 'id' | 'memberCount' | 'isActive'>) => MembershipPlan;
  renewMembership: (memberId: string, planId: string, discount?: number, notes?: string) => void;
  createRequest: (req: Omit<OperationalRequest, 'id' | 'createdAt' | 'comments' | 'status'>) => OperationalRequest;
  updateRequestStatus: (requestId: string, status: RequestStatus, comment?: string) => void;
  submitExpense: (expense: Omit<Expense, 'id' | 'status' | 'submittedBy'> & { submittedBy?: string }) => Expense;
  approveExpense: (expenseId: string) => void;
  rejectExpense: (expenseId: string, reason: string) => void;
  settleExpense: (expenseId: string) => void;
  addDeliverable: (deliverable: Omit<Deliverable, 'id' | 'progress' | 'status'>) => Deliverable;
  updateDeliverableProgress: (id: string, progress: number, status?: Deliverable['status']) => void;
  addInventoryItem: (item: Omit<InventoryItem, 'id' | 'lastUpdated'>) => InventoryItem;
  recordInventoryMovement: (itemId: string, type: InventoryMovement['type'], qty: number, reason: string) => void;
  submitDepartmentReport: (report: Omit<DepartmentReport, 'id' | 'submissionDate' | 'status'>) => void;
  reviewDepartmentReport: (reportId: string, status: 'Approved' | 'Returned', feedback?: string) => void;
  publishOfficialCircular: (title: string, message: string, type?: NotificationItem['type']) => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;

  // Theme
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'takehealth_theme_mode';

function getDefaultLandingView(role: Role, allowedPages?: string[]): string {
  const preferredOrder: Record<Role, string> = {
    super_admin: 'dashboard',
    admin: 'dashboard',
    chairman: 'dashboard',
    org_admin: 'dashboard',
    gym_admin: 'dashboard',
    receptionist: 'reception',
    trainer: 'trainers',
    dentist: 'clients',
    member: 'client-portal',
    dept_lead: 'departments',
    dept_staff: 'deliverables',
    ordinary_staff: 'attendance',
    finance_reviewer: 'expenses',
    procurement_reviewer: 'requests',
    facilities_reviewer: 'requests'
  };
  const ideal = preferredOrder[role] || 'dashboard';
  if (!allowedPages || allowedPages.length === 0) return ideal;
  if (allowedPages.includes(ideal)) return ideal;
  return allowedPages[0] || ideal;
}

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Theme state (UI preference only)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme) return savedTheme === 'dark';
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      if (isDarkMode) {
        document.documentElement.classList.add('dark');
        localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem(THEME_STORAGE_KEY, 'light');
      }
    } catch {
      // ignore
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => setIsDarkMode(prev => !prev);

  // Firebase Auth & Real-Time Firestore Data State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile>(GUEST_USER);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [coachProfiles, setCoachProfiles] = useState<CoachProfile[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [cycles, setCycles] = useState<MembershipCycle[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [staffClockHistory, setStaffClockHistory] = useState<StaffClockRecord[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([]);
  const [metrics, setMetrics] = useState<FitnessMetric[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [requests, setRequests] = useState<OperationalRequest[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [reports, setReports] = useState<DepartmentReport[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEvent[]>([]);

  // Navigation & Modal State
  const [activeView, setActiveView] = useState<string>('onboarding');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [isQuickActionModalOpen, setIsQuickActionModalOpen] = useState(false);
  const [isCheckInOutModalOpen, setIsCheckInOutModalOpen] = useState(false);
  const [isStaffQrModalOpen, setIsStaffQrModalOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;

  // Test Firestore connectivity once on startup
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Real-time Firebase Auth & Firestore Workspace Subscription Lifecycle
  useEffect(() => {
    let unsubWorkspace: (() => void) | null = null;
    let cancelled = false;

    const unsubAuth = subscribeCloudAuth(async fbUser => {
      if (unsubWorkspace) {
        unsubWorkspace();
        unsubWorkspace = null;
      }

      setFirebaseUser(fbUser);
      setAuthError(null);

      if (!fbUser) {
        setCurrentUser(GUEST_USER);
        setIsAuthenticated(false);
        setUsers([]);
        setCoachProfiles([]);
        setMembers([]);
        setPlans([]);
        setCycles([]);
        setAttendance([]);
        setStaffClockHistory([]);
        setWorkouts([]);
        setMetrics([]);
        setAchievements([]);
        setDepartments([]);
        setRequests([]);
        setExpenses([]);
        setDeliverables([]);
        setInventory([]);
        setMovements([]);
        setReports([]);
        setNotifications([]);
        setAuditLogs([]);
        setSelectedMemberId(null);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const profile = await resolveOrBootstrapSignedInUser(fbUser);
        if (cancelled) return;

        // First-time root admin setup: populate clean department & plan structure once if Firestore is empty
        if (isAdminRole(profile.role)) {
          await bootstrapClinicTemplatesIfEmpty(profile.email).catch(() => {});
        }
        if (cancelled) return;

        setCurrentUser(profile);
        setIsAuthenticated(true);

        // Route into workspace automatically if user was on login screen
        if (activeViewRef.current === 'login') {
          setActiveView(getDefaultLandingView(profile.role, profile.assignedPages));
        }

        unsubWorkspace = subscribeWorkspaceData(profile, {
          onUsers: items => {
            setUsers(items);
            const refreshed = items.find(
              u => u.id === profile.id || (u.uid && u.uid === fbUser.uid) || normalizeEmail(u.email) === normalizeEmail(profile.email)
            );
            if (refreshed) {
              setCurrentUser(refreshed);
            }
          },
          onCoachProfiles: setCoachProfiles,
          onMembers: setMembers,
          onPlans: setPlans,
          onDepartments: setDepartments,
          onCycles: setCycles,
          onAttendance: setAttendance,
          onStaffClock: setStaffClockHistory,
          onWorkouts: setWorkouts,
          onMetrics: setMetrics,
          onAchievements: setAchievements,
          onRequests: setRequests,
          onExpenses: setExpenses,
          onDeliverables: setDeliverables,
          onInventory: setInventory,
          onMovements: setMovements,
          onReports: setReports,
          onNotifications: setNotifications,
          onAuditLogs: setAuditLogs,
          onError: err => {
            console.error('Workspace sync error:', err.message);
          }
        });
      } catch (err) {
        if (!cancelled) {
          setAuthError(err instanceof Error ? err.message : 'Unable to initialize your TakeHealth workspace.');
          setIsAuthenticated(false);
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubAuth();
      if (unsubWorkspace) unsubWorkspace();
    };
  }, []);

  // Automatically link member portal user to their real Member record as Firestore syncs
  useEffect(() => {
    if (!isAuthenticated || currentUser.role !== 'member') return;
    const linked = members.find(
      m =>
        (currentUser.memberId && m.memberNumber === currentUser.memberId) ||
        normalizeEmail(m.email) === normalizeEmail(currentUser.email)
    );
    if (linked && selectedMemberId !== linked.id) {
      setSelectedMemberId(linked.id);
    }
  }, [isAuthenticated, currentUser, members, selectedMemberId]);

  const signInWithGoogle = async (): Promise<boolean> => {
    setAuthError(null);
    try {
      await signInWithGoogleForCloudSync();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.';
      setAuthError(msg);
      return false;
    }
  };

  const logout = async () => {
    try {
      await signOutCloudSync();
    } catch (err) {
      console.error('Sign out error:', err);
    }
    setIsAuthenticated(false);
    setActiveView('login');
  };

  const initializeClinicTemplates = async () => {
    return bootstrapClinicTemplatesIfEmpty(currentUser.email);
  };

  // Super Admin dynamic page access check
  const hasPageAccess = (pageId: string): boolean => {
    if (isFullAccessRole(currentUser.role)) return true;
    const assigned = currentUser.assignedPages ?? ROLE_DEFAULT_PAGES[currentUser.role] ?? [];
    if (pageId === 'notifications' || pageId === 'onboarding' || pageId === 'login') return true;
    return assigned.includes(pageId);
  };

  const addAuditEvent = (
    recordType: AuditEvent['recordType'],
    recordId: string,
    action: string,
    comment: string,
    prev?: string,
    next?: string
  ) => {
    const now = new Date();
    const timeStr = `${getLocalDateStr(now)} ${now.toLocaleTimeString()}`;
    const newEvent: AuditEvent = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      actor: currentUser.name,
      role: currentUser.role,
      timestamp: timeStr,
      department: currentUser.departmentName || 'Operations',
      recordType,
      recordId,
      action,
      previousStatus: prev,
      newStatus: next,
      comment
    };
    setAuditLogs(prevLogs => [newEvent, ...prevLogs]);
    void fsCreateAuditEvent(newEvent).catch(() => {});
  };

  const addNotification = (
    title: string,
    message: string,
    type: NotificationItem['type'] = 'info',
    targetEmail?: string
  ) => {
    const newNotif: NotificationItem & { targetEmail?: string } = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      title,
      message,
      type,
      category: 'general',
      targetEmail,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false
    };
    setNotifications(prev => [newNotif, ...prev]);
    void fsCreateNotification(newNotif).catch(() => {});
  };

  const updateUserRoleAndPages = (userId: string, role: Role, assignedPages: string[]) => {
    const target = users.find(u => u.id === userId);
    setUsers(prev =>
      prev.map(u => {
        if (u.id === userId) {
          const updated = { ...u, role, assignedPages };
          if (currentUser.id === userId) {
            setCurrentUser(updated);
          }
          return updated;
        }
        return u;
      })
    );
    void fsUpdateWorkspaceUser(userId, { role, assignedPages }, target?.email).catch(() => {});
    addAuditEvent(
      'UserAccess',
      userId,
      'Update Role & Page Access',
      `Assigned role "${role}" and ${assignedPages.length} pages to ${target?.name || userId}.`
    );
    addNotification(
      'Permissions Updated',
      `${target?.name || 'User'} access updated (${assignedPages.length} active pages).`,
      'info',
      target?.email
    );
  };

  const createStaffUser = (data: CreateStaffInput): UserProfile => {
    const staffCount = users.filter(u => u.role !== 'member').length;
    const code = `THS-${String(staffCount + 1).padStart(3, '0')}`;
    const pin = data.pin && /^\d{4}$/.test(data.pin) ? data.pin : String(Math.floor(1000 + Math.random() * 8999));
    const newUser: UserProfile = {
      id: `user-${Date.now()}`,
      name: data.name.trim(),
      email: normalizeEmail(data.email),
      role: data.role,
      phone: data.phone?.trim() || undefined,
      departmentName: data.departmentName || 'Fitness & Wellness',
      staffCode: code,
      pin,
      staffQrValue: `TH-FITDESK:STAFF:${code}:${data.name.trim().toUpperCase().replace(/\s+/g, '_')}`,
      isCurrentlyClockedIn: false,
      shiftStartTime: data.shiftStartTime?.trim() || '08:00',
      assignedPages: data.assignedPages ?? ROLE_DEFAULT_PAGES[data.role] ?? [],
      coachTitle: data.coachTitle?.trim() || (data.role === 'trainer' ? 'Certified Personal Trainer & Wellness Coach' : undefined),
      experienceYears: data.experienceYears,
      bio: data.bio?.trim() || undefined,
      philosophy: data.philosophy?.trim() || undefined,
      certifications: data.certifications && data.certifications.length > 0 ? data.certifications : undefined,
      specialties: data.specialties && data.specialties.length > 0 ? data.specialties : undefined,
      studioLocation: data.studioLocation?.trim() || undefined,
      availableHours: data.availableHours?.trim() || undefined,
      languages: data.languages && data.languages.length > 0 ? data.languages : undefined
    };

    setUsers(prev => [newUser, ...prev]);
    void fsCreateWorkspaceUser(newUser, true).catch(() => {});

    // Update department staff count if matching department exists
    if (newUser.departmentName) {
      const matchedDept = departments.find(d => d.name.toLowerCase() === newUser.departmentName!.toLowerCase());
      if (matchedDept) {
        const nextCount = matchedDept.staffCount + 1;
        setDepartments(prev => prev.map(d => (d.id === matchedDept.id ? { ...d, staffCount: nextCount } : d)));
        void fsUpdateDepartment(matchedDept.id, { staffCount: nextCount }).catch(() => {});
      }
    }

    addAuditEvent(
      'UserAccess',
      newUser.id,
      'Register Staff / Coach',
      `Registered ${newUser.name} (${newUser.role}) with Staff Code ${code} & PIN ${pin}.`
    );
    addNotification(
      data.role === 'trainer' ? 'Coach Registered & Assigned' : 'Staff Account Created',
      `${newUser.name} registered as ${newUser.role.replace('_', ' ')} (${code}, PIN: ${pin}).`,
      'success'
    );
    return newUser;
  };

  // CHECK IN MEMBER — LIVE FIRESTORE SYNC
  const checkInMember = (memberId: string) => {
    const member = members.find(m => m.id === memberId || m.memberNumber === memberId);
    if (!member) {
      return { success: false, message: 'Member not found. Please verify Member ID or QR code.' };
    }

    if (member.status === 'Expired' || member.daysRemaining <= 0) {
      return {
        success: false,
        message: 'Membership Expired (0 days remaining). Please renew plan at reception or with your coach.'
      };
    }

    if (member.isCurrentlyCheckedIn) {
      return {
        success: false,
        message: `${member.fullName} is already clocked in since ${member.lastCheckInTime}.`
      };
    }

    const now = new Date();
    const nowMs = now.getTime();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = getLocalDateStr(now);

    const activeCycle = cycles.find(c => c.memberId === member.id && c.status === 'active');
    const totalCycleDays = activeCycle?.totalCycleDays || member.totalCycleDays || 28;

    const alreadyAttendedToday = attendance.some(
      a => (a.memberId === member.id || a.memberNumber === member.memberNumber) && a.date === dateStr && a.status === 'present'
    );

    const existingPresentDates = new Set(
      attendance
        .filter(a => (a.memberId === member.id || a.memberNumber === member.memberNumber) && a.status === 'present')
        .map(a => a.date)
    );
    existingPresentDates.add(dateStr);

    const newDaysPresent = existingPresentDates.size;
    const newDaysRemaining = alreadyAttendedToday
      ? member.daysRemaining
      : Math.max(0, member.daysRemaining - 1);
    const newStreak = alreadyAttendedToday
      ? Math.max(1, member.workoutStreak)
      : member.workoutStreak + 1;
    const newAttendanceRate = Math.min(100, Math.round((newDaysPresent / Math.max(1, totalCycleDays)) * 100));
    const newStatus: Member['status'] =
      newDaysRemaining === 0 ? 'Expired' : newDaysRemaining <= 5 ? 'Expiring Soon' : 'Active';

    const newAttendanceId = `att-${nowMs}`;

    const newAttendance: AttendanceRecord = {
      id: newAttendanceId,
      memberId: member.id,
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      date: dateStr,
      checkInTime: timeStr,
      checkInTimestamp: nowMs,
      status: 'present',
      trainerName: member.trainerName || 'Self-Guided',
      workoutType: member.fitnessGoal || 'Floor Workout'
    };
    setAttendance(prev => [newAttendance, ...prev]);
    void fsCreateAttendance(newAttendance, member.email).catch(() => {});

    const memberPatch: Partial<Member> = {
      isCurrentlyCheckedIn: true,
      lastCheckInTime: timeStr,
      activeSessionId: newAttendanceId,
      daysRemaining: newDaysRemaining,
      totalDaysPresent: newDaysPresent,
      workoutStreak: newStreak,
      monthlyAttendanceRate: newAttendanceRate,
      status: newStatus
    };
    const updatedMember: Member = { ...member, ...memberPatch, totalCycleDays };
    setMembers(prev => prev.map(m => (m.id === member.id ? updatedMember : m)));
    void fsUpdateMember(member.id, memberPatch).catch(() => {});

    if (activeCycle) {
      setCycles(prev => prev.map(c => (c.id === activeCycle.id ? { ...c, attendanceDays: newDaysPresent } : c)));
      void fsUpdateCycle(activeCycle.id, { attendanceDays: newDaysPresent }).catch(() => {});
    }

    const existingMemberAchievements = achievements.filter(a => a.memberId === member.id);
    const newUnlocks: (Achievement & { memberId: string })[] = [];
    if (newDaysPresent === 1 && !existingMemberAchievements.some(a => a.title === 'First Check-In')) {
      newUnlocks.push({
        id: `ach-${nowMs}-1`,
        memberId: member.id,
        title: 'First Check-In',
        description: `Completed first live gym clock-in on ${dateStr}.`,
        icon: '🎉',
        earnedDate: dateStr,
        category: 'visits'
      });
    }
    if (newStreak >= 3 && !existingMemberAchievements.some(a => a.title === '3-Day Consistency Streak')) {
      newUnlocks.push({
        id: `ach-${nowMs}-3`,
        memberId: member.id,
        title: '3-Day Consistency Streak',
        description: 'Trained 3 active days in the current membership cycle.',
        icon: '🔥',
        earnedDate: dateStr,
        category: 'streak'
      });
    }
    if (newUnlocks.length > 0) {
      setAchievements(prev => [...newUnlocks, ...prev]);
      newUnlocks.forEach(a => void fsCreateAchievement(a, member.email).catch(() => {}));
    }

    addAuditEvent(
      'Attendance',
      newAttendanceId,
      'Client Clock-In',
      `${member.fullName} (${member.memberNumber}) clocked IN at ${timeStr}. Days present: ${newDaysPresent}, Remaining: ${newDaysRemaining} days.`,
      'Away',
      'Present'
    );
    addNotification(
      'Client Clocked In',
      `${member.fullName} clocked in at ${timeStr} • Day ${newDaysPresent}/${totalCycleDays} (${newDaysRemaining} days left).`,
      'success',
      member.email
    );

    if (newDaysRemaining <= 5) {
      playLowCycleAlertBeep();
      addNotification(
        `Low Billing Cycle Alert — ${member.fullName}`,
        `${member.fullName} (${member.memberNumber}) has only ${newDaysRemaining} ${newDaysRemaining === 1 ? 'day' : 'days'} remaining on ${member.currentPlanName}. Renewal is due soon.`,
        'alert',
        member.email
      );
    } else {
      playClockSuccessChime();
    }

    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#8CE024', '#15803D', '#3B82F6']
      });
    } catch {
      // ignore
    }

    return {
      success: true,
      message: `Clock-In confirmed at ${timeStr}. Day ${newDaysPresent} recorded • ${newDaysRemaining} days remaining.`,
      member: updatedMember,
      lowCycleDaysRemaining: newDaysRemaining <= 5 ? newDaysRemaining : undefined
    };
  };

  // CHECK OUT MEMBER — LIVE FIRESTORE SYNC
  const checkOutMember = (memberId: string) => {
    const member = members.find(m => m.id === memberId || m.memberNumber === memberId);
    if (!member) {
      return { success: false, message: 'Member not found.' };
    }

    if (!member.isCurrentlyCheckedIn) {
      return {
        success: false,
        message: `${member.fullName} does not have an active open clock-in session.`
      };
    }

    const now = new Date();
    const nowMs = now.getTime();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    const openRecord = attendance.find(
      a => (a.memberId === member.id || a.memberNumber === member.memberNumber) && !a.checkOutTime
    );

    const elapsedSeconds = openRecord?.checkInTimestamp
      ? Math.max(1, Math.round((nowMs - openRecord.checkInTimestamp) / 1000))
      : 60;
    const durationMinutes = Number((elapsedSeconds / 60).toFixed(2));
    const hoursLogged = Number((elapsedSeconds / 3600).toFixed(4));
    const caloriesBurned = Math.max(1, Math.round((elapsedSeconds / 60) * 6.5));

    if (openRecord) {
      const attPatch: Partial<AttendanceRecord> = {
        checkOutTime: timeStr,
        checkOutTimestamp: nowMs,
        durationSeconds: elapsedSeconds,
        durationMinutes,
        hoursLogged,
        caloriesBurned
      };
      setAttendance(prev => prev.map(a => (a.id === openRecord.id ? { ...a, ...attPatch } : a)));
      void fsUpdateAttendance(openRecord.id, attPatch).catch(() => {});
    }

    const totalHoursLogged = Number(((member.totalHoursLogged || 0) + hoursLogged).toFixed(4));
    const memberPatch: Partial<Member> = {
      isCurrentlyCheckedIn: false,
      lastCheckOutTime: timeStr,
      activeSessionId: '',
      totalHoursLogged
    };
    setMembers(prev => prev.map(m => (m.id === member.id ? { ...m, ...memberPatch, activeSessionId: undefined } : m)));
    void fsUpdateMember(member.id, memberPatch).catch(() => {});

    const compactDuration = formatDurationCompact(elapsedSeconds);
    addAuditEvent(
      'Attendance',
      openRecord?.id || member.id,
      'Client Clock-Out',
      `${member.fullName} clocked OUT at ${timeStr}. Session duration: ${compactDuration} (${hoursLogged.toFixed(2)} hrs).`,
      'Present',
      'Completed'
    );
    addNotification(
      'Client Clocked Out',
      `${member.fullName} finished training at ${timeStr} (${compactDuration} logged).`,
      'info',
      member.email
    );
    playClockSuccessChime();

    return {
      success: true,
      message: `Clock-Out confirmed at ${timeStr}. Session duration: ${compactDuration} (${hoursLogged.toFixed(2)} hrs logged).`,
      duration: durationMinutes
    };
  };

  // STAFF CLOCK IN / CLOCK OUT — LIVE FIRESTORE SYNC
  const toggleStaffClock = (userId: string, method: 'QR' | 'PIN' = 'QR'): ClockPunchResult => {
    const staff = users.find(u => u.id === userId || u.staffCode === userId);
    if (!staff) {
      return { success: false, message: 'Staff member not found.' };
    }

    const now = new Date();
    const nowMs = now.getTime();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = getLocalDateStr(now);

    if (staff.isCurrentlyClockedIn) {
      const openClock = staffClockHistory.find(rec => rec.userId === staff.id && !rec.clockOutTime);
      const elapsedSeconds = openClock?.clockInTimestamp
        ? Math.max(1, Math.round((nowMs - openClock.clockInTimestamp) / 1000))
        : 60;
      const durationMinutes = Number((elapsedSeconds / 60).toFixed(2));
      const hoursLogged = Number((elapsedSeconds / 3600).toFixed(4));

      setUsers(prev =>
        prev.map(u => (u.id === staff.id ? { ...u, isCurrentlyClockedIn: false, lastClockOutTime: timeStr } : u))
      );
      if (currentUser.id === staff.id) {
        setCurrentUser(prev => ({ ...prev, isCurrentlyClockedIn: false, lastClockOutTime: timeStr }));
      }
      void fsUpdateWorkspaceUser(staff.id, { isCurrentlyClockedIn: false, lastClockOutTime: timeStr }).catch(() => {});

      if (openClock) {
        const clkPatch: Partial<StaffClockRecord> = {
          clockOutTime: timeStr,
          clockOutTimestamp: nowMs,
          durationSeconds: elapsedSeconds,
          durationMinutes,
          hoursLogged
        };
        setStaffClockHistory(prev => prev.map(rec => (rec.id === openClock.id ? { ...rec, ...clkPatch } : rec)));
        void fsUpdateStaffClock(openClock.id, clkPatch).catch(() => {});
      }

      const compactDuration = formatDurationCompact(elapsedSeconds);
      addAuditEvent('StaffClock', staff.id, 'Staff Clock-Out', `${staff.name} (${staff.staffCode}) clocked out via ${method} (${compactDuration}).`);
      addNotification('Staff Clocked Out', `${staff.name} clocked out at ${timeStr} (${compactDuration}).`, 'info');
      playClockSuccessChime();
      return {
        success: true,
        entityType: 'staff',
        action: 'clock-out',
        name: staff.name,
        code: staff.staffCode,
        message: `${staff.name} (${staff.staffCode}) clocked OUT at ${timeStr}. Shift logged: ${compactDuration}.`
      };
    } else {
      // Compute late-coming against configured shift start time (default 08:00)
      const expectedShiftStart = staff.shiftStartTime || '08:00';
      const [expH, expM] = expectedShiftStart.split(':').map(n => parseInt(n, 10));
      const expectedTotalMinutes =
        (Number.isFinite(expH) ? expH : 8) * 60 + (Number.isFinite(expM) ? expM : 0);
      const actualTotalMinutes = now.getHours() * 60 + now.getMinutes();
      const lateMinutes = Math.max(0, actualTotalMinutes - expectedTotalMinutes);
      const isLate = lateMinutes > 0;

      const newClock: StaffClockRecord = {
        id: `stf-clk-${nowMs}`,
        userId: staff.id,
        userName: staff.name,
        staffCode: staff.staffCode || 'THS-STAFF',
        role: staff.role,
        date: dateStr,
        clockInTime: timeStr,
        clockInTimestamp: nowMs,
        method,
        expectedShiftStart,
        isLate,
        lateMinutes
      };
      setUsers(prev =>
        prev.map(u => (u.id === staff.id ? { ...u, isCurrentlyClockedIn: true, lastClockInTime: timeStr } : u))
      );
      if (currentUser.id === staff.id) {
        setCurrentUser(prev => ({ ...prev, isCurrentlyClockedIn: true, lastClockInTime: timeStr }));
      }
      void fsUpdateWorkspaceUser(staff.id, { isCurrentlyClockedIn: true, lastClockInTime: timeStr }).catch(() => {});
      setStaffClockHistory(prev => [newClock, ...prev]);
      void fsCreateStaffClock(newClock).catch(() => {});

      addAuditEvent(
        'StaffClock',
        staff.id,
        isLate ? 'Staff Late Clock-In' : 'Staff Clock-In',
        `${staff.name} (${staff.staffCode}) clocked in via ${method} at ${timeStr}${isLate ? ` (+${lateMinutes} min late vs ${expectedShiftStart})` : ' (On Time)'}.`
      );
      if (isLate) {
        addNotification(
          `Staff Late Arrival — ${staff.name}`,
          `${staff.name} (${staff.staffCode || 'Staff'}) clocked in at ${timeStr} (+${lateMinutes} mins late; shift start ${expectedShiftStart}).`,
          'warning',
          staff.email
        );
      } else {
        addNotification('Staff Clocked In', `${staff.name} started shift on time at ${timeStr}.`, 'success');
      }
      playClockSuccessChime();
      try {
        confetti({ particleCount: 45, spread: 55, origin: { y: 0.7 }, colors: ['#8CE024', '#086938'] });
      } catch {
        // ignore
      }
      return {
        success: true,
        entityType: 'staff',
        action: 'clock-in',
        name: staff.name,
        code: staff.staffCode,
        lateMinutes: isLate ? lateMinutes : undefined,
        message: isLate
          ? `Welcome ${staff.name}! Clock-In confirmed at ${timeStr} (Late by ${lateMinutes} min; shift start ${expectedShiftStart}).`
          : `Welcome ${staff.name}! Staff Clock-In confirmed on time at ${timeStr}.`
      };
    }
  };

  // UNIFIED CLOCK IN / OUT BY PIN, ID OR QR TOKEN
  const clockInOutByPinOrQr = (codeOrPin: string): ClockPunchResult => {
    const queryStr = codeOrPin.trim();
    if (!queryStr) {
      return { success: false, message: 'Please enter your Member ID, Staff Code, 4-digit PIN, or scan QR code.' };
    }

    if (!isAuthenticated) {
      return {
        success: false,
        message: 'Sign in with Google first to connect this terminal to the live TakeHealth cloud database.'
      };
    }

    let token = queryStr;
    if (token.includes('token=')) {
      const match = token.match(/token=([a-zA-Z0-9_-]+)/);
      if (match && match[1]) token = match[1];
    }
    const decrypted = verifyAndDecryptToken(token);
    if (decrypted.valid && decrypted.payload) {
      const m = members.find(
        mem => mem.id === decrypted.payload?.memberId || mem.memberNumber === decrypted.payload?.memberNumber
      );
      if (m) {
        const wasInside = m.isCurrentlyCheckedIn;
        const res = wasInside ? checkOutMember(m.id) : checkInMember(m.id);
        return {
          success: res.success,
          entityType: 'client',
          action: wasInside ? 'clock-out' : 'clock-in',
          name: m.fullName,
          code: m.memberNumber,
          message: res.message,
          lowCycleDaysRemaining: !wasInside && 'lowCycleDaysRemaining' in res ? res.lowCycleDaysRemaining : undefined
        };
      }
    }

    const memberMatch = members.find(
      m =>
        m.memberNumber.toLowerCase() === queryStr.toLowerCase() ||
        (m.pin && m.pin === queryStr) ||
        m.qrCodeValue.toLowerCase() === queryStr.toLowerCase() ||
        m.fullName.toLowerCase() === queryStr.toLowerCase()
    );
    if (memberMatch) {
      const wasInside = memberMatch.isCurrentlyCheckedIn;
      const res = wasInside ? checkOutMember(memberMatch.id) : checkInMember(memberMatch.id);
      return {
        success: res.success,
        entityType: 'client',
        action: wasInside ? 'clock-out' : 'clock-in',
        name: memberMatch.fullName,
        code: memberMatch.memberNumber,
        message: res.message,
        lowCycleDaysRemaining: !wasInside && 'lowCycleDaysRemaining' in res ? res.lowCycleDaysRemaining : undefined
      };
    }

    const staffMatch = users.find(
      u =>
        u.role !== 'member' &&
        ((u.staffCode && u.staffCode.toLowerCase() === queryStr.toLowerCase()) ||
          (u.pin && u.pin === queryStr) ||
          (u.staffQrValue && u.staffQrValue.toLowerCase() === queryStr.toLowerCase()) ||
          u.name.toLowerCase() === queryStr.toLowerCase())
    );
    if (staffMatch) {
      return toggleStaffClock(staffMatch.id, /^\d{4}$/.test(queryStr) ? 'PIN' : 'QR');
    }

    return {
      success: false,
      message: `No registered Client or Staff record found for "${queryStr}". Verify the Member ID, Staff Code, or 4-digit PIN issued at registration.`
    };
  };

  // DAILY CLIENT ABSENTEEISM & STAFF LATE-COMING / ABSENTEEISM AUDIT
  const runDailyAttendanceAudit = (
    targetDateStr?: string,
    sendNotifications = true
  ): DailyAttendanceAuditSummary => {
    const dateKey = targetDateStr || getLocalDateStr();
    const presentMemberIds = new Set(
      attendance
        .filter(a => a.date === dateKey && a.status === 'present')
        .flatMap(a => [a.memberId, a.memberNumber])
    );

    const absentClients = members.filter(
      m =>
        (m.status === 'Active' || m.status === 'Expiring Soon') &&
        m.joinedDate <= dateKey &&
        !presentMemberIds.has(m.id) &&
        !presentMemberIds.has(m.memberNumber)
    );

    const staffList = users.filter(u => u.role !== 'member');
    const clocksOnDate = staffClockHistory.filter(c => c.date === dateKey);
    const clockedInStaffIds = new Set(clocksOnDate.map(c => c.userId));

    const absentStaff = staffList.filter(s => !clockedInStaffIds.has(s.id));
    const lateStaff: { user: UserProfile; clock: StaffClockRecord }[] = [];
    staffList.forEach(s => {
      const firstClock = clocksOnDate
        .filter(c => c.userId === s.id)
        .sort((a, b) => (a.clockInTimestamp || 0) - (b.clockInTimestamp || 0))[0];
      if (!firstClock) return;
      if (firstClock.isLate) {
        lateStaff.push({ user: s, clock: firstClock });
      }
    });

    if (sendNotifications) {
      if (absentClients.length > 0) {
        const previewNames = absentClients.slice(0, 5).map(c => c.fullName).join(', ');
        const extra = absentClients.length > 5 ? ` +${absentClients.length - 5} more` : '';
        addNotification(
          `Client Absenteeism Alert (${dateKey})`,
          `${absentClients.length} active ${absentClients.length === 1 ? 'client did' : 'clients did'} not clock in on ${dateKey}: ${previewNames}${extra}.`,
          'warning'
        );
      }

      if (absentStaff.length > 0 || lateStaff.length > 0) {
        const parts: string[] = [];
        if (absentStaff.length > 0) {
          parts.push(
            `${absentStaff.length} absent (${absentStaff.slice(0, 4).map(s => s.name).join(', ')}${absentStaff.length > 4 ? '...' : ''})`
          );
        }
        if (lateStaff.length > 0) {
          parts.push(
            `${lateStaff.length} late (${lateStaff.slice(0, 4).map(l => `${l.user.name} +${l.clock.lateMinutes || 0}m`).join(', ')})`
          );
        }
        addNotification(
          `Staff Attendance & Late Report (${dateKey})`,
          `Daily staff audit for ${dateKey}: ${parts.join(' • ')}.`,
          'alert'
        );
      }

      addAuditEvent(
        'Attendance',
        `audit-${dateKey}`,
        'Daily Absenteeism & Punctuality Audit',
        `Checked ${dateKey}: ${absentClients.length} absent clients, ${absentStaff.length} absent staff, ${lateStaff.length} late staff.`
      );
    }

    return { date: dateKey, absentClients, absentStaff, lateStaff };
  };

  // REGISTER NEW MEMBER + CLIENT PORTAL ACCOUNT + CYCLE #1 + BASELINE METRIC
  const registerMember = (data: Partial<Member> & { planId: string; pin?: string; amountPaid?: number }): Member => {
    const count = members.length + 1;
    const memberNumber = `THF${10000 + count}`;
    const plan = plans.find(p => p.id === data.planId) || plans[0] || {
      id: 'plan-standard',
      name: 'Standard Plan',
      cycleDays: 28,
      price: 15000
    };
    const today = new Date();
    const todayStr = getLocalDateStr(today);
    const renewalDate = new Date(today);
    renewalDate.setDate(today.getDate() + plan.cycleDays);
    const renewalStr = getLocalDateStr(renewalDate);
    const clientPin =
      data.pin && /^\d{4}$/.test(data.pin)
        ? data.pin
        : String(Math.floor(1000 + Math.random() * 8999));

    const newMemberId = `mem-${Date.now()}`;
    const assignedTrainerId = data.trainerId || (currentUser.role === 'trainer' ? currentUser.id : undefined);
    const assignedTrainerName = data.trainerName || (currentUser.role === 'trainer' ? currentUser.name : undefined);
    const cleanEmail = normalizeEmail(data.email?.trim() || `${memberNumber.toLowerCase()}@client.takehealthglobal.com`);

    const newMember: Member = {
      id: newMemberId,
      memberNumber,
      fullName: data.fullName?.trim() || 'New Client',
      email: cleanEmail,
      phone: data.phone?.trim() || '',
      gender: data.gender || 'Male',
      dob: data.dob || '',
      bloodGroup: data.bloodGroup || 'O+',
      height: data.height || '',
      currentWeight: Number(data.currentWeight) || 70,
      targetWeight: Number(data.targetWeight) || 65,
      bodyFat: data.bodyFat !== undefined ? Number(data.bodyFat) : undefined,
      muscleMass: data.muscleMass !== undefined ? Number(data.muscleMass) : undefined,
      bmi: data.bmi !== undefined ? Number(data.bmi) : undefined,
      restingHeartRate: data.restingHeartRate !== undefined ? Number(data.restingHeartRate) : undefined,
      pin: clientPin,
      profilePhoto: data.profilePhoto || '',
      address: data.address?.trim() || '',
      emergencyContact: {
        name: data.emergencyContact?.name?.trim() || '',
        relationship: data.emergencyContact?.relationship?.trim() || '',
        phone: data.emergencyContact?.phone?.trim() || ''
      },
      currentPlanId: plan.id,
      currentPlanName: plan.name,
      status: 'Active',
      trainerId: assignedTrainerId,
      trainerName: assignedTrainerName,
      joinedDate: todayStr,
      nextRenewalDate: renewalStr,
      totalCycleDays: plan.cycleDays,
      daysRemaining: plan.cycleDays,
      totalDaysPresent: 0,
      totalHoursLogged: 0,
      workoutStreak: 0,
      monthlyAttendanceRate: 0,
      qrCodeValue: `TH-FITDESK:MEMBER:${memberNumber}:${(data.fullName || 'MEMBER').trim().toUpperCase().replace(/\s+/g, '_')}:${renewalStr}`,
      isCurrentlyCheckedIn: false,
      fitnessGoal: data.fitnessGoal?.trim() || 'General Fitness & Health',
      allergies: data.allergies?.trim() || 'None',
      nin: data.nin?.trim() || data.fitnessAssessment?.nin?.trim() || undefined,
      maritalStatus: data.maritalStatus?.trim() || data.fitnessAssessment?.maritalStatus?.trim() || undefined,
      afitProfileId: data.afitProfileId?.trim() || undefined,
      fitnessAssessment: data.fitnessAssessment,
      fitnessAssessments: data.fitnessAssessment ? [data.fitnessAssessment] : undefined
    };

    setMembers(prev => [newMember, ...prev]);
    void fsCreateMember(newMember).catch(() => {});

    const clientPortalAccount: UserProfile = {
      id: `user-client-${Date.now()}`,
      name: newMember.fullName,
      email: cleanEmail,
      role: 'member',
      phone: newMember.phone,
      memberId: newMember.memberNumber,
      pin: clientPin,
      avatarUrl: newMember.profilePhoto || undefined,
      assignedPages: ROLE_DEFAULT_PAGES.member
    };
    setUsers(prev => [clientPortalAccount, ...prev]);
    void fsCreateWorkspaceUser(clientPortalAccount, isAdminRole(currentUser.role)).catch(() => {});

    const resolvedAmountPaid =
      data.amountPaid !== undefined && Number.isFinite(Number(data.amountPaid)) && Number(data.amountPaid) >= 0
        ? Number(data.amountPaid)
        : plan.price;
    const computedDiscount = Math.max(0, plan.price - resolvedAmountPaid);

    const cycle1: MembershipCycle = {
      id: `cyc-${Date.now()}`,
      memberId: newMember.id,
      cycleNumber: 1,
      planId: plan.id,
      planName: plan.name,
      startDate: todayStr,
      endDate: renewalStr,
      amountPaid: resolvedAmountPaid,
      discount: computedDiscount,
      trainerId: newMember.trainerId,
      trainerName: newMember.trainerName,
      attendanceDays: 0,
      totalCycleDays: plan.cycleDays,
      startingWeight: newMember.currentWeight,
      endingWeight: newMember.currentWeight,
      status: 'active',
      notes: 'Initial registration onboarding cycle.',
      createdAt: new Date().toISOString()
    };
    setCycles(prev => [cycle1, ...prev]);
    void fsCreateCycle(cycle1, cleanEmail).catch(() => {});

    const baselineMetric: FitnessMetric & { id: string; memberId: string } = {
      id: `met-${Date.now()}`,
      memberId: newMember.id,
      date: todayStr,
      weight: newMember.currentWeight,
      bodyFat: newMember.bodyFat,
      muscleMass: newMember.muscleMass,
      bmi: newMember.bmi ?? 22.5,
      caloriesBurned: 0,
      steps: 0,
      heartRateAvg: newMember.restingHeartRate ?? 68,
      notes: 'Initial onboarding baseline measurement'
    };
    setMetrics(prev => [baselineMetric, ...prev]);
    void fsCreateMetric(baselineMetric, cleanEmail).catch(() => {});

    addAuditEvent(
      'Member',
      newMember.id,
      'Register Client & Create Portal',
      `Registered ${newMember.fullName} (${memberNumber}, PIN: ${clientPin}) under ${assignedTrainerName || 'TakeHealth'} on ${plan.name} (${plan.cycleDays} days).`
    );
    addNotification(
      'New Client Registered',
      `${newMember.fullName} (${memberNumber}) enrolled on ${plan.name} with QR & PIN ${clientPin}.`,
      'success',
      cleanEmail
    );

    return newMember;
  };

  // UPDATE CLIENT BIO INFO
  const updateMemberProfile = (memberId: string, updates: Partial<Member>) => {
    const target = members.find(m => m.id === memberId);
    setMembers(prev => prev.map(m => (m.id === memberId ? { ...m, ...updates } : m)));
    void fsUpdateMember(memberId, updates).catch(() => {});

    if (target && (updates.fullName || updates.email)) {
      const linkedUser = users.find(u => u.memberId === target.memberNumber);
      if (linkedUser) {
        const userPatch = {
          name: updates.fullName || linkedUser.name,
          email: updates.email ? normalizeEmail(updates.email) : linkedUser.email
        };
        setUsers(prev => prev.map(u => (u.id === linkedUser.id ? { ...u, ...userPatch } : u)));
        void fsUpdateWorkspaceUser(linkedUser.id, userPatch).catch(() => {});
      }
    }
    addAuditEvent('Member', memberId, 'Update Client Profile', `Updated profile details for ${target?.fullName || memberId}.`);
  };

  // LOG REAL CLIENT PROGRESS
  const logClientProgress = (input: LogProgressInput) => {
    const member = members.find(m => m.id === input.memberId);
    if (!member) return;

    const todayStr = getLocalDateStr();
    const newMetric: FitnessMetric & { id: string; memberId: string } = {
      id: `met-${Date.now()}`,
      memberId: member.id,
      date: todayStr,
      weight: Number(input.weight),
      bodyFat: input.bodyFat !== undefined ? Number(input.bodyFat) : member.bodyFat,
      muscleMass: input.muscleMass !== undefined ? Number(input.muscleMass) : member.muscleMass,
      bmi: input.bmi !== undefined ? Number(input.bmi) : (member.bmi ?? 22.5),
      caloriesBurned: Number(input.caloriesBurned) || 0,
      steps: Number(input.steps) || 0,
      heartRateAvg: Number(input.restingHeartRate) || member.restingHeartRate || 66,
      notes: input.notes?.trim() || 'Coach progress check-in'
    };

    setMetrics(prev => [newMetric, ...prev]);
    void fsCreateMetric(newMetric, member.email).catch(() => {});

    const memberPatch: Partial<Member> = {
      currentWeight: newMetric.weight,
      bodyFat: newMetric.bodyFat,
      muscleMass: newMetric.muscleMass,
      bmi: newMetric.bmi,
      restingHeartRate: newMetric.heartRateAvg
    };
    setMembers(prev => prev.map(m => (m.id === member.id ? { ...m, ...memberPatch } : m)));
    void fsUpdateMember(member.id, memberPatch).catch(() => {});

    const activeCycle = cycles.find(c => c.memberId === member.id && c.status === 'active');
    if (activeCycle) {
      setCycles(prev => prev.map(c => (c.id === activeCycle.id ? { ...c, endingWeight: newMetric.weight } : c)));
      void fsUpdateCycle(activeCycle.id, { endingWeight: newMetric.weight }).catch(() => {});
    }

    const hasProgressBadge = achievements.some(
      a => a.memberId === member.id && a.title === 'Progress Milestone Logged'
    );
    if (!hasProgressBadge) {
      const newAch: Achievement & { memberId: string } = {
        id: `ach-prog-${Date.now()}`,
        memberId: member.id,
        title: 'Progress Milestone Logged',
        description: `Recorded body composition update (${newMetric.weight} kg) with ${currentUser.name}.`,
        icon: '📈',
        earnedDate: todayStr,
        category: 'weight'
      };
      setAchievements(prev => [newAch, ...prev]);
      void fsCreateAchievement(newAch, member.email).catch(() => {});
    }

    addAuditEvent(
      'Member',
      member.id,
      'Log Body Progress',
      `Recorded ${newMetric.weight} kg${newMetric.bodyFat !== undefined ? `, ${newMetric.bodyFat}% BF` : ''} for ${member.fullName}.`
    );
    addNotification(
      'Client Progress Updated',
      `${member.fullName} updated to ${newMetric.weight} kg (${newMetric.notes}).`,
      'success',
      member.email
    );
  };

  // ADD REAL WORKOUT SESSION
  const addWorkoutSession = (session: Omit<WorkoutSession, 'id'>): WorkoutSession => {
    const member = members.find(m => m.id === session.memberId);
    const created: WorkoutSession = {
      ...session,
      id: `wkt-${Date.now()}`
    };
    setWorkouts(prev => [created, ...prev]);
    void fsCreateWorkout(created, member?.email || currentUser.email).catch(() => {});

    addAuditEvent(
      'Member',
      created.memberId,
      'Assign Workout Program',
      `Assigned "${created.title}" (${created.exercises.length} exercises) to ${created.memberName}.`
    );
    addNotification(
      'New Workout Assigned',
      `${created.trainerName} assigned "${created.title}" to ${created.memberName}.`,
      'info',
      member?.email
    );
    return created;
  };

  const toggleWorkoutCompleted = (workoutId: string) => {
    const existing = workouts.find(w => w.id === workoutId);
    if (!existing) return;
    const nextCompleted = !existing.completed;
    setWorkouts(prev => prev.map(w => (w.id === workoutId ? { ...w, completed: nextCompleted } : w)));
    void fsUpdateWorkout(workoutId, { completed: nextCompleted }).catch(() => {});
  };

  const addMembershipPlan = (plan: Omit<MembershipPlan, 'id' | 'memberCount' | 'isActive'>): MembershipPlan => {
    const newPlan: MembershipPlan = {
      ...plan,
      id: `plan-${Date.now()}`,
      isActive: true,
      memberCount: 0
    };
    setPlans(prev => [newPlan, ...prev]);
    void fsCreatePlan(newPlan).catch(() => {});
    addAuditEvent('Plan', newPlan.id, 'Create Membership Plan', `Created plan "${newPlan.name}" (₦${newPlan.price.toLocaleString()} / ${newPlan.cycleDays} days).`);
    return newPlan;
  };

  // RENEW MEMBERSHIP
  const renewMembership = (memberId: string, planId: string, discount = 0, notes = '') => {
    const member = members.find(m => m.id === memberId);
    const plan = plans.find(p => p.id === planId) || plans[0];
    if (!member || !plan) return;

    const memberCycles = cycles.filter(c => c.memberId === memberId);
    const nextCycleNumber = memberCycles.length + 1;

    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + plan.cycleDays);

    const startStr = getLocalDateStr(startDate);
    const endStr = getLocalDateStr(endDate);

    const newCycle: MembershipCycle = {
      id: `cyc-${Date.now()}`,
      memberId: member.id,
      cycleNumber: nextCycleNumber,
      planId: plan.id,
      planName: plan.name,
      startDate: startStr,
      endDate: endStr,
      amountPaid: Math.max(0, plan.price - discount),
      discount,
      trainerId: member.trainerId,
      trainerName: member.trainerName,
      attendanceDays: 0,
      totalCycleDays: plan.cycleDays,
      startingWeight: member.currentWeight,
      endingWeight: member.currentWeight,
      status: 'active',
      notes: notes || `Cycle ${nextCycleNumber} renewed on ${plan.name}.`,
      createdAt: new Date().toISOString()
    };

    const prevActive = cycles.filter(c => c.memberId === memberId && c.status === 'active');
    prevActive.forEach(c => {
      void fsUpdateCycle(c.id, { status: 'completed', endingWeight: member.currentWeight }).catch(() => {});
    });

    setCycles(prev => [
      newCycle,
      ...prev.map(c => (c.memberId === memberId && c.status === 'active' ? { ...c, status: 'completed' as const, endingWeight: member.currentWeight } : c))
    ]);
    void fsCreateCycle(newCycle, member.email).catch(() => {});

    const memberPatch: Partial<Member> = {
      currentPlanId: plan.id,
      currentPlanName: plan.name,
      status: 'Active',
      totalCycleDays: plan.cycleDays,
      daysRemaining: plan.cycleDays,
      nextRenewalDate: endStr
    };
    setMembers(prev => prev.map(m => (m.id === memberId ? { ...m, ...memberPatch } : m)));
    void fsUpdateMember(memberId, memberPatch).catch(() => {});

    addAuditEvent(
      'Member',
      member.id,
      'Renew Membership',
      `Renewed ${member.fullName} for Cycle ${nextCycleNumber} on ${plan.name}. Payment: ₦${Math.max(0, plan.price - discount).toLocaleString()}`
    );
    addNotification('Membership Renewed', `${member.fullName} renewed for ${plan.cycleDays} days on ${plan.name}.`, 'success', member.email);

    try {
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.7 },
        colors: ['#8CE024', '#22C55E', '#F59E0B']
      });
    } catch {
      // ignore
    }
  };

  // OPERATIONS: Create Request
  const createRequest = (req: Omit<OperationalRequest, 'id' | 'createdAt' | 'comments' | 'status'>) => {
    const id = `REQ-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const newReq: OperationalRequest = {
      ...req,
      id,
      status: 'Submitted',
      createdAt: new Date().toISOString(),
      comments: [
        {
          id: `c-${Date.now()}`,
          author: currentUser.name,
          role: currentUser.role,
          message: `Created request for ${req.title}. Reason: ${req.businessReason}`,
          timestamp: new Date().toLocaleDateString()
        }
      ]
    };
    setRequests(prev => [newReq, ...prev]);
    void fsCreateRequest(newReq).catch(() => {});
    addAuditEvent('Request', id, 'Submit Request', `New ${req.type} request created by ${currentUser.name} for ${req.departmentName}.`);
    addNotification('New Operational Request', `${req.title} submitted by ${currentUser.name}.`, 'info');
    return newReq;
  };

  // OPERATIONS: Update Request Status
  const updateRequestStatus = (requestId: string, status: RequestStatus, comment?: string) => {
    const target = requests.find(r => r.id === requestId);
    const updatedComments = target ? [...target.comments] : [];
    if (comment) {
      updatedComments.push({
        id: `c-${Date.now()}`,
        author: currentUser.name,
        role: currentUser.role,
        message: comment,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    }
    setRequests(prev => prev.map(r => (r.id === requestId ? { ...r, status, comments: updatedComments } : r)));
    void fsUpdateRequest(requestId, { status, comments: updatedComments }).catch(() => {});
    addAuditEvent('Request', requestId, `Status Update: ${status}`, comment || `Updated to ${status}`);
    addNotification('Request Status Changed', `Request ${requestId} is now ${status}.`, 'info');
  };

  // EXPENSES
  const submitExpense = (expense: Omit<Expense, 'id' | 'status' | 'submittedBy'> & { submittedBy?: string }) => {
    const id = `EXP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const newExp: Expense = {
      ...expense,
      id,
      status: 'Pending Review',
      submittedBy: expense.submittedBy || currentUser.name
    };
    setExpenses(prev => [newExp, ...prev]);
    void fsCreateExpense(newExp).catch(() => {});
    addAuditEvent('Expense', id, 'Submit Expense', `Submitted ₦${expense.amount.toLocaleString()} for ${expense.purpose}`);
    addNotification('Expense Awaiting Review', `₦${expense.amount.toLocaleString()} submitted by ${currentUser.name}.`, 'warning');
    return newExp;
  };

  const approveExpense = (expenseId: string) => {
    setExpenses(prev => prev.map(e => (e.id === expenseId ? { ...e, status: 'Approved', reviewerName: currentUser.name } : e)));
    void fsUpdateExpense(expenseId, { status: 'Approved', reviewerName: currentUser.name }).catch(() => {});
    addAuditEvent('Expense', expenseId, 'Approve Expense', `Approved by ${currentUser.name}`);
    addNotification('Expense Approved', `Expense ${expenseId} was approved.`, 'success');
  };

  const rejectExpense = (expenseId: string, reason: string) => {
    setExpenses(prev =>
      prev.map(e => (e.id === expenseId ? { ...e, status: 'Rejected', reviewerName: currentUser.name, rejectionReason: reason } : e))
    );
    void fsUpdateExpense(expenseId, { status: 'Rejected', reviewerName: currentUser.name, rejectionReason: reason }).catch(() => {});
    addAuditEvent('Expense', expenseId, 'Reject Expense', `Rejected by ${currentUser.name}. Reason: ${reason}`);
    addNotification('Expense Rejected', `Expense ${expenseId} was rejected.`, 'alert');
  };

  const settleExpense = (expenseId: string) => {
    const now = getLocalDateStr();
    setExpenses(prev => prev.map(e => (e.id === expenseId ? { ...e, status: 'Settled', settlementDate: now } : e)));
    void fsUpdateExpense(expenseId, { status: 'Settled', settlementDate: now }).catch(() => {});
    addAuditEvent('Expense', expenseId, 'Settle Expense', `Settled and disbursed on ${now}`);
    addNotification('Expense Settled', `Disbursement completed for ${expenseId}.`, 'success');
  };

  // DELIVERABLES
  const addDeliverable = (deliv: Omit<Deliverable, 'id' | 'progress' | 'status'>): Deliverable => {
    const newDeliv: Deliverable = {
      ...deliv,
      id: `del-${Date.now()}`,
      progress: 0,
      status: 'Not Started'
    };
    setDeliverables(prev => [newDeliv, ...prev]);
    void fsCreateDeliverable(newDeliv).catch(() => {});
    addAuditEvent('Report', newDeliv.id, 'Create Deliverable', `Assigned deliverable "${newDeliv.title}" to ${newDeliv.ownerName}.`);
    return newDeliv;
  };

  const updateDeliverableProgress = (id: string, progress: number, status?: Deliverable['status']) => {
    const determinedStatus = status || (progress === 100 ? 'Complete' : progress > 0 ? 'In Progress' : 'Not Started');
    setDeliverables(prev => prev.map(d => (d.id === id ? { ...d, progress, status: determinedStatus } : d)));
    void fsUpdateDeliverable(id, { progress, status: determinedStatus }).catch(() => {});
  };

  // INVENTORY
  const addInventoryItem = (item: Omit<InventoryItem, 'id' | 'lastUpdated'>): InventoryItem => {
    const todayStr = getLocalDateStr();
    const newItem: InventoryItem = {
      ...item,
      id: `inv-${Date.now()}`,
      lastUpdated: todayStr
    };
    setInventory(prev => [newItem, ...prev]);
    void fsCreateInventoryItem(newItem).catch(() => {});
    addAuditEvent('Inventory', newItem.id, 'Add Stock Item', `Added "${newItem.name}" (${newItem.sku}) with ${newItem.quantity} ${newItem.unit}.`);
    return newItem;
  };

  const recordInventoryMovement = (itemId: string, type: InventoryMovement['type'], qty: number, reason: string) => {
    const item = inventory.find(i => i.id === itemId);
    if (!item) return;

    const newQty = Math.max(0, item.quantity + qty);
    const todayStr = getLocalDateStr();
    setInventory(prev => prev.map(i => (i.id === itemId ? { ...i, quantity: newQty, lastUpdated: todayStr } : i)));
    void fsUpdateInventoryItem(itemId, { quantity: newQty, lastUpdated: todayStr }).catch(() => {});

    const newMov: InventoryMovement = {
      id: `mov-${Date.now()}`,
      itemId,
      itemName: item.name,
      departmentName: item.departmentName,
      type,
      quantityChange: qty,
      newQuantity: newQty,
      reason,
      performedBy: currentUser.name,
      timestamp: `${todayStr} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    };
    setMovements(prev => [newMov, ...prev]);
    void fsCreateInventoryMovement(newMov).catch(() => {});

    addAuditEvent('Inventory', itemId, `Inventory ${type}`, `${qty > 0 ? '+' : ''}${qty} ${item.unit}. New Stock: ${newQty}. Reason: ${reason}`);

    if (newQty <= item.minLevel) {
      addNotification('Low Stock Alert', `${item.name} is down to ${newQty} ${item.unit} (Below minimum of ${item.minLevel}).`, 'alert');
    }
  };

  // REPORTS
  const submitDepartmentReport = (report: Omit<DepartmentReport, 'id' | 'submissionDate' | 'status'>) => {
    const id = `rep-${Date.now()}`;
    const newRep: DepartmentReport = {
      ...report,
      id,
      submissionDate: `${getLocalDateStr()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      status: 'Submitted'
    };
    setReports(prev => [newRep, ...prev]);
    void fsCreateReport(newRep).catch(() => {});
    addAuditEvent('Report', id, 'Submit Report', `${report.reportType} report for ${report.departmentName} submitted by ${report.submittedBy}.`);
    addNotification('Department Report Submitted', `${report.departmentName} submitted ${report.reportType} report.`, 'info');
  };

  const reviewDepartmentReport = (reportId: string, status: 'Approved' | 'Returned', feedback?: string) => {
    setReports(prev => prev.map(r => (r.id === reportId ? { ...r, status, reviewedBy: currentUser.name, feedback } : r)));
    void fsUpdateReport(reportId, { status, reviewedBy: currentUser.name, feedback }).catch(() => {});
    addAuditEvent('Report', reportId, `Review Report: ${status}`, feedback || `Report ${status}`);
    addNotification('Report Reviewed', `Report ${reportId} marked as ${status}.`, 'info');
  };

  const publishOfficialCircular = (
    title: string,
    message: string,
    type: NotificationItem['type'] = 'info'
  ) => {
    const newCircular: NotificationItem = {
      id: `notif-circular-${Date.now()}`,
      title: title.startsWith('Official Circular') ? title : `Official Circular: ${title}`,
      message,
      type,
      category: 'official_circular',
      senderName: `${currentUser.name} (${currentUser.role.replace('_', ' ')})`,
      timestamp: `${getLocalDateStr()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      read: false
    };
    setNotifications(prev => [newCircular, ...prev]);
    void fsCreateNotification(newCircular).catch(() => {});
    addAuditEvent('UserAccess', newCircular.id, 'Broadcast Official Circular', `Published circular: "${newCircular.title}"`);
  };

  const markNotificationAsRead = (id: string) => {
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
    void fsMarkNotificationRead(id).catch(() => {});
  };

  const markAllNotificationsAsRead = () => {
    const unread = notifications.filter(n => !n.read);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    unread.forEach(n => void fsMarkNotificationRead(n.id).catch(() => {}));
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        firebaseUser,
        authLoading,
        authError,
        users,
        coachProfiles,
        members,
        plans,
        cycles,
        attendance,
        staffClockHistory,
        workouts,
        metrics,
        achievements,
        departments,
        requests,
        expenses,
        deliverables,
        inventory,
        movements,
        reports,
        notifications,
        auditLogs,

        activeView,
        setActiveView,
        selectedMemberId,
        setSelectedMemberId,
        isQuickActionModalOpen,
        setIsQuickActionModalOpen,
        isCheckInOutModalOpen,
        setIsCheckInOutModalOpen,
        isStaffQrModalOpen,
        setIsStaffQrModalOpen,
        isMobileNavOpen,
        setIsMobileNavOpen,

        isAuthenticated,
        signInWithGoogle,
        logout,
        hasPageAccess,
        initializeClinicTemplates,
        updateUserRoleAndPages,
        createStaffUser,
        checkInMember,
        checkOutMember,
        toggleStaffClock,
        clockInOutByPinOrQr,
        runDailyAttendanceAudit,
        registerMember,
        updateMemberProfile,
        logClientProgress,
        addWorkoutSession,
        toggleWorkoutCompleted,
        addMembershipPlan,
        renewMembership,
        createRequest,
        updateRequestStatus,
        submitExpense,
        approveExpense,
        rejectExpense,
        settleExpense,
        addDeliverable,
        updateDeliverableProgress,
        addInventoryItem,
        recordInventoryMovement,
        submitDepartmentReport,
        reviewDepartmentReport,
        publishOfficialCircular,
        markNotificationAsRead,
        markAllNotificationsAsRead,

        isDarkMode,
        toggleDarkMode
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
