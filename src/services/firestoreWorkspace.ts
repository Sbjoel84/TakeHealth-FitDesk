import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Unsubscribe
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  db,
  auth,
  handleFirestoreError,
  OperationType
} from '../modules/AFitHealthIntegration/cloud/firebaseClient';
import {
  Achievement,
  AttendanceRecord,
  AuditEvent,
  CoachProfile,
  Deliverable,
  Department,
  DepartmentReport,
  Expense,
  FitnessMetric,
  InventoryItem,
  InventoryMovement,
  Member,
  MembershipCycle,
  MembershipPlan,
  NotificationItem,
  OperationalRequest,
  Role,
  StaffClockRecord,
  UserProfile,
  WorkoutSession,
  isFullAccessRole
} from '../types';
import { DEFAULT_DEPARTMENTS, DEFAULT_PLANS, ROLE_DEFAULT_PAGES } from '../data/seedData';

export const ROOT_SUPER_ADMIN_EMAIL = 'ravoltng@gmail.com';
export const ROOT_SUPER_ADMIN_EMAILS = ['ravoltng@gmail.com', 'joelyahaya7@gmail.com'];

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isStaffRole(role: Role): boolean {
  return role !== 'member';
}

export function isAdminRole(role: Role): boolean {
  return isFullAccessRole(role) || role === 'org_admin' || role === 'gym_admin';
}

/**
 * Resolves the signed-in Google user against Firestore workspaceUsers & roleAssignments.
 * - Root owner emails are automatically bootstrapped as Super Admin.
 * - Pre-registered staff or clients match by normalized Google email and link their Firebase UID.
 * - Unrecognized emails land safely as a standard 'member' profile with zero elevated permissions.
 */
export async function resolveOrBootstrapSignedInUser(fbUser: FirebaseUser): Promise<UserProfile> {
  const email = normalizeEmail(fbUser.email || '');
  const displayName = (fbUser.displayName?.trim() || email.split('@')[0] || 'TakeHealth User').slice(0, 120);
  const avatarUrl = fbUser.photoURL && fbUser.photoURL.length <= 500 ? fbUser.photoURL : undefined;
  const uid = fbUser.uid;
  const isRootAdmin = ROOT_SUPER_ADMIN_EMAILS.includes(email);

  let currentOp: OperationType = OperationType.GET;
  let currentPath = `workspaceUsers/${uid}`;

  try {
    // 1. If root Super Admin, ensure /admins/{uid} and /roleAssignments/{email} exist
    if (isRootAdmin) {
      const adminRef = doc(db, 'admins', uid);
      currentOp = OperationType.GET;
      currentPath = `admins/${uid}`;
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        currentOp = OperationType.CREATE;
        await setDoc(adminRef, {
          uid,
          email,
          role: 'super_admin',
          createdAt: serverTimestamp()
        });
      }
    }

    // 2. Check existing /workspaceUsers/{uid}
    const directRef = doc(db, 'workspaceUsers', uid);
    currentOp = OperationType.GET;
    currentPath = `workspaceUsers/${uid}`;
    const directSnap = await getDoc(directRef);
    if (directSnap.exists()) {
      const data = directSnap.data() as UserProfile & { uid?: string };
      // If root admin somehow had non-super_admin role, promote cleanly
      if (isRootAdmin && data.role !== 'super_admin') {
        currentOp = OperationType.UPDATE;
        await updateDoc(directRef, {
          role: 'super_admin',
          assignedPages: ROLE_DEFAULT_PAGES.super_admin,
          updatedAt: serverTimestamp()
        });
        return { ...data, role: 'super_admin', assignedPages: ROLE_DEFAULT_PAGES.super_admin };
      }
      return data;
    }

    // 3. Look up pre-registered workspaceUser by normalized email
    if (email) {
      currentOp = OperationType.LIST;
      currentPath = 'workspaceUsers';
      const emailQuery = query(
        collection(db, 'workspaceUsers'),
        where('email', '==', email),
        limit(5)
      );
      const emailSnap = await getDocs(emailQuery);
      if (!emailSnap.empty) {
        const matchedDoc = emailSnap.docs[0];
        const matchedData = matchedDoc.data() as UserProfile;
        // Link Firebase UID & avatar if not yet linked
        const patch: Record<string, unknown> = {
          uid,
          updatedAt: serverTimestamp()
        };
        if (avatarUrl && !matchedData.avatarUrl) {
          patch.avatarUrl = avatarUrl;
        }
        currentOp = OperationType.UPDATE;
        currentPath = `workspaceUsers/${matchedDoc.id}`;
        await updateDoc(matchedDoc.ref, patch);
        return {
          ...matchedData,
          uid,
          avatarUrl: matchedData.avatarUrl || avatarUrl
        };
      }
    }

    // 4. Create initial workspaceUsers/{uid} document
    const newRole: Role = isRootAdmin ? 'super_admin' : 'member';
    const assignedPages = ROLE_DEFAULT_PAGES[newRole];
    const staffCode = isRootAdmin ? 'THS-001' : undefined;
    const pin = isRootAdmin ? '0001' : undefined;

    const newProfile: UserProfile = {
      id: uid,
      uid,
      name: displayName,
      email,
      role: newRole,
      departmentId: isRootAdmin ? 'dept-admin' : undefined,
      departmentName: isRootAdmin ? 'Administration & HR' : undefined,
      avatarUrl,
      staffCode,
      pin,
      staffQrValue: isRootAdmin
        ? `TH-FITDESK:STAFF:THS-001:${displayName.toUpperCase().replace(/\s+/g, '_')}`.slice(0, 240)
        : undefined,
      isCurrentlyClockedIn: isRootAdmin ? false : undefined,
      assignedPages
    };

    currentOp = OperationType.CREATE;
    currentPath = `workspaceUsers/${uid}`;
    await setDoc(
      directRef,
      stripUndefined({
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    if (isRootAdmin && email) {
      currentOp = OperationType.WRITE;
      currentPath = `roleAssignments/${email}`;
      await setDoc(doc(db, 'roleAssignments', email), {
        email,
        role: 'super_admin',
        workspaceUserId: uid,
        assignedPages,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    return newProfile;
  } catch (error) {
    handleFirestoreError(error, currentOp, currentPath);
  }
}

/**
 * Seeds default TakeHealth Departments and Membership Plan templates ONCE when an Admin
 * initializes a brand-new empty Firestore workspace. Never overwrites existing records.
 */
export async function bootstrapClinicTemplatesIfEmpty(leadEmail: string): Promise<{ seededDepartments: number; seededPlans: number }> {
  let seededDepartments = 0;
  let seededPlans = 0;
  try {
    const deptSnap = await getDocs(query(collection(db, 'departments'), limit(1)));
    if (deptSnap.empty) {
      for (const d of DEFAULT_DEPARTMENTS) {
        const docData = stripUndefined({
          ...d,
          leadEmail: d.id === 'dept-admin' ? normalizeEmail(leadEmail) : d.leadEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'departments', d.id), docData);
        seededDepartments++;
      }
    }

    const planSnap = await getDocs(query(collection(db, 'plans'), limit(1)));
    if (planSnap.empty) {
      for (const p of DEFAULT_PLANS) {
        await setDoc(
          doc(db, 'plans', p.id),
          stripUndefined({
            ...p,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          })
        );
        seededPlans++;
      }
    }
    return { seededDepartments, seededPlans };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'departments|plans');
  }
}

export interface WorkspaceSubscriptionCallbacks {
  onUsers: (items: UserProfile[]) => void;
  onCoachProfiles: (items: CoachProfile[]) => void;
  onMembers: (items: Member[]) => void;
  onPlans: (items: MembershipPlan[]) => void;
  onDepartments: (items: Department[]) => void;
  onCycles: (items: MembershipCycle[]) => void;
  onAttendance: (items: AttendanceRecord[]) => void;
  onStaffClock: (items: StaffClockRecord[]) => void;
  onWorkouts: (items: WorkoutSession[]) => void;
  onMetrics: (items: FitnessMetric[]) => void;
  onAchievements: (items: Achievement[]) => void;
  onRequests: (items: OperationalRequest[]) => void;
  onExpenses: (items: Expense[]) => void;
  onDeliverables: (items: Deliverable[]) => void;
  onInventory: (items: InventoryItem[]) => void;
  onMovements: (items: InventoryMovement[]) => void;
  onReports: (items: DepartmentReport[]) => void;
  onNotifications: (items: NotificationItem[]) => void;
  onAuditLogs: (items: AuditEvent[]) => void;
  onError?: (err: Error) => void;
}

function sortByTimestampDesc<T extends { createdAt?: unknown; id: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aMs = typeof a.createdAt === 'object' && a.createdAt && 'toMillis' in a.createdAt
      ? (a.createdAt as { toMillis: () => number }).toMillis()
      : 0;
    const bMs = typeof b.createdAt === 'object' && b.createdAt && 'toMillis' in b.createdAt
      ? (b.createdAt as { toMillis: () => number }).toMillis()
      : 0;
    return bMs - aMs;
  });
}

/**
 * Sets up real-time Firestore `onSnapshot` subscriptions tailored to the user's role.
 * All queries are strictly bounded (`limit(200)`) and scoped to satisfy Firestore Security Rules.
 */
export function subscribeWorkspaceData(
  user: UserProfile,
  cb: WorkspaceSubscriptionCallbacks
): () => void {
  const unsubs: Unsubscribe[] = [];
  const email = normalizeEmail(user.email);
  const staff = isStaffRole(user.role);

  const safeError = (path: string) => (err: Error) => {
    console.error(`Firestore snapshot error [${path}]:`, err.message);
    cb.onError?.(err);
  };

  // Plans (everyone sees active plans; staff sees all)
  unsubs.push(
    onSnapshot(
      staff
        ? query(collection(db, 'plans'), limit(100))
        : query(collection(db, 'plans'), where('isActive', '==', true), limit(100)),
      snap => cb.onPlans(snap.docs.map(d => d.data() as MembershipPlan)),
      safeError('plans')
    )
  );

  // Coach profiles (everyone sees active coaches; staff sees all)
  unsubs.push(
    onSnapshot(
      staff
        ? query(collection(db, 'coachProfiles'), limit(100))
        : query(collection(db, 'coachProfiles'), where('isActive', '==', true), limit(100)),
      snap => cb.onCoachProfiles(snap.docs.map(d => d.data() as CoachProfile)),
      safeError('coachProfiles')
    )
  );

  if (staff) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'workspaceUsers'), limit(200)),
        snap => cb.onUsers(sortByTimestampDesc(snap.docs.map(d => d.data() as UserProfile & { createdAt?: unknown }))),
        safeError('workspaceUsers')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'members'), limit(200)),
        snap => cb.onMembers(sortByTimestampDesc(snap.docs.map(d => d.data() as Member & { createdAt?: unknown }))),
        safeError('members')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'departments'), limit(100)),
        snap => cb.onDepartments(snap.docs.map(d => d.data() as Department)),
        safeError('departments')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'cycles'), limit(200)),
        snap =>
          cb.onCycles(
            sortByTimestampDesc(
              snap.docs.map(d => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as MembershipCycle),
                  createdAt: typeof raw.createdDateStr === 'string' ? raw.createdDateStr : new Date().toISOString()
                };
              })
            )
          ),
        safeError('cycles')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'attendance'), limit(200)),
        snap => cb.onAttendance(sortByTimestampDesc(snap.docs.map(d => d.data() as AttendanceRecord & { createdAt?: unknown }))),
        safeError('attendance')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'staffClock'), limit(200)),
        snap => cb.onStaffClock(sortByTimestampDesc(snap.docs.map(d => d.data() as StaffClockRecord & { createdAt?: unknown }))),
        safeError('staffClock')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'workouts'), limit(200)),
        snap => cb.onWorkouts(sortByTimestampDesc(snap.docs.map(d => d.data() as WorkoutSession & { createdAt?: unknown }))),
        safeError('workouts')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'metrics'), limit(200)),
        snap => cb.onMetrics(sortByTimestampDesc(snap.docs.map(d => d.data() as FitnessMetric & { id: string; createdAt?: unknown }))),
        safeError('metrics')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'achievements'), limit(200)),
        snap => cb.onAchievements(sortByTimestampDesc(snap.docs.map(d => d.data() as Achievement & { createdAt?: unknown }))),
        safeError('achievements')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'requests'), limit(200)),
        snap =>
          cb.onRequests(
            sortByTimestampDesc(
              snap.docs.map(d => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  ...(raw as unknown as OperationalRequest),
                  createdAt: typeof raw.createdDateStr === 'string' ? raw.createdDateStr : new Date().toISOString()
                };
              })
            )
          ),
        safeError('requests')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'expenses'), limit(200)),
        snap => cb.onExpenses(sortByTimestampDesc(snap.docs.map(d => d.data() as Expense & { createdAt?: unknown }))),
        safeError('expenses')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'deliverables'), limit(200)),
        snap => cb.onDeliverables(sortByTimestampDesc(snap.docs.map(d => d.data() as Deliverable & { createdAt?: unknown }))),
        safeError('deliverables')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'inventory'), limit(200)),
        snap => cb.onInventory(snap.docs.map(d => d.data() as InventoryItem)),
        safeError('inventory')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'inventoryMovements'), limit(200)),
        snap => cb.onMovements(sortByTimestampDesc(snap.docs.map(d => d.data() as InventoryMovement & { createdAt?: unknown }))),
        safeError('inventoryMovements')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'reports'), limit(200)),
        snap => cb.onReports(sortByTimestampDesc(snap.docs.map(d => d.data() as DepartmentReport & { createdAt?: unknown }))),
        safeError('reports')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), limit(200)),
        snap => cb.onNotifications(sortByTimestampDesc(snap.docs.map(d => d.data() as NotificationItem & { createdAt?: unknown }))),
        safeError('notifications')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'auditLogs'), limit(200)),
        snap => cb.onAuditLogs(sortByTimestampDesc(snap.docs.map(d => d.data() as AuditEvent & { createdAt?: unknown }))),
        safeError('auditLogs')
      )
    );
  } else {
    // Member: strictly scoped to own email + public circulars
    unsubs.push(
      onSnapshot(
        query(collection(db, 'workspaceUsers'), where('email', '==', email), limit(5)),
        snap => cb.onUsers(snap.docs.map(d => d.data() as UserProfile)),
        safeError('workspaceUsers(self)')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'members'), where('email', '==', email), limit(5)),
        snap => cb.onMembers(snap.docs.map(d => d.data() as Member)),
        safeError('members(self)')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'cycles'), where('memberEmail', '==', email), limit(50)),
        snap =>
          cb.onCycles(
            snap.docs.map(d => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as MembershipCycle),
                createdAt: typeof raw.createdDateStr === 'string' ? raw.createdDateStr : new Date().toISOString()
              };
            })
          ),
        safeError('cycles(self)')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'attendance'), where('memberEmail', '==', email), limit(200)),
        snap => cb.onAttendance(sortByTimestampDesc(snap.docs.map(d => d.data() as AttendanceRecord & { createdAt?: unknown }))),
        safeError('attendance(self)')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'workouts'), where('memberEmail', '==', email), limit(100)),
        snap => cb.onWorkouts(sortByTimestampDesc(snap.docs.map(d => d.data() as WorkoutSession & { createdAt?: unknown }))),
        safeError('workouts(self)')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'metrics'), where('memberEmail', '==', email), limit(200)),
        snap => cb.onMetrics(sortByTimestampDesc(snap.docs.map(d => d.data() as FitnessMetric & { id: string; createdAt?: unknown }))),
        safeError('metrics(self)')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'achievements'), where('memberEmail', '==', email), limit(100)),
        snap => cb.onAchievements(sortByTimestampDesc(snap.docs.map(d => d.data() as Achievement & { createdAt?: unknown }))),
        safeError('achievements(self)')
      )
    );

    // Merge official circulars + member's targeted notifications
    let circularsCache: (NotificationItem & { createdAt?: unknown })[] = [];
    let personalNotifsCache: (NotificationItem & { createdAt?: unknown })[] = [];
    const emitMergedNotifs = () => {
      const map = new Map<string, NotificationItem & { createdAt?: unknown }>();
      for (const n of [...circularsCache, ...personalNotifsCache]) {
        map.set(n.id, n);
      }
      cb.onNotifications(sortByTimestampDesc(Array.from(map.values())));
    };

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('category', '==', 'official_circular'), limit(100)),
        snap => {
          circularsCache = snap.docs.map(d => d.data() as NotificationItem & { createdAt?: unknown });
          emitMergedNotifs();
        },
        safeError('notifications(circulars)')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('targetEmail', '==', email), limit(100)),
        snap => {
          personalNotifsCache = snap.docs.map(d => d.data() as NotificationItem & { createdAt?: unknown });
          emitMergedNotifs();
        },
        safeError('notifications(self)')
      )
    );
  }

  return () => {
    unsubs.forEach(u => u());
  };
}

// ============================================================================
// STRICT FIRESTORE MUTATION HELPERS (SCHEMA-ALIGNED & ERROR-HANDLED)
// ============================================================================

export async function fsCreateWorkspaceUser(user: UserProfile, syncRoleAssignment: boolean): Promise<void> {
  const email = normalizeEmail(user.email);
  try {
    await setDoc(
      doc(db, 'workspaceUsers', user.id),
      stripUndefined({
        ...user,
        email,
        assignedPages: user.assignedPages || ROLE_DEFAULT_PAGES[user.role] || ['dashboard'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    if (syncRoleAssignment && email) {
      await setDoc(doc(db, 'roleAssignments', email), {
        email,
        role: user.role,
        workspaceUserId: user.id,
        assignedPages: user.assignedPages || ROLE_DEFAULT_PAGES[user.role] || ['dashboard'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    if (user.role === 'trainer') {
      await setDoc(
        doc(db, 'coachProfiles', user.id),
        stripUndefined({
          id: user.id,
          name: user.name,
          email,
          departmentName: user.departmentName || 'Fitness & Wellness',
          avatarUrl: user.avatarUrl,
          coachTitle: user.coachTitle,
          experienceYears: user.experienceYears,
          bio: user.bio,
          philosophy: user.philosophy,
          certifications: user.certifications,
          specialties: user.specialties,
          studioLocation: user.studioLocation,
          availableHours: user.availableHours,
          languages: user.languages,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaceUsers/${user.id}`);
  }
}

export async function fsUpdateWorkspaceUser(
  userId: string,
  patch: Partial<UserProfile>,
  roleSyncEmail?: string
): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'workspaceUsers', userId),
      stripUndefined({
        ...patch,
        email: patch.email ? normalizeEmail(patch.email) : undefined,
        updatedAt: serverTimestamp()
      })
    );

    if (roleSyncEmail && patch.role && patch.assignedPages) {
      const normEmail = normalizeEmail(roleSyncEmail);
      const roleRef = doc(db, 'roleAssignments', normEmail);
      const snap = await getDoc(roleRef);
      if (snap.exists()) {
        await updateDoc(roleRef, {
          role: patch.role,
          assignedPages: patch.assignedPages,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(roleRef, {
          email: normEmail,
          role: patch.role,
          workspaceUserId: userId,
          assignedPages: patch.assignedPages,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaceUsers/${userId}`);
  }
}

export async function fsCreateMember(member: Member): Promise<void> {
  try {
    await setDoc(
      doc(db, 'members', member.id),
      stripUndefined({
        ...member,
        email: normalizeEmail(member.email),
        totalDaysPresent: member.totalDaysPresent ?? 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `members/${member.id}`);
  }
}

export async function fsUpdateMember(memberId: string, patch: Partial<Member>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'members', memberId),
      stripUndefined({
        ...patch,
        email: patch.email ? normalizeEmail(patch.email) : undefined,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members/${memberId}`);
  }
}

export async function fsCreateCycle(cycle: MembershipCycle, memberEmail: string): Promise<void> {
  try {
    const { createdAt: createdDateStr, ...rest } = cycle;
    await setDoc(
      doc(db, 'cycles', cycle.id),
      stripUndefined({
        ...rest,
        memberEmail: normalizeEmail(memberEmail),
        createdDateStr,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cycles/${cycle.id}`);
  }
}

export async function fsUpdateCycle(cycleId: string, patch: Partial<MembershipCycle>): Promise<void> {
  try {
    const { createdAt: _ignored, ...rest } = patch;
    void _ignored;
    await updateDoc(
      doc(db, 'cycles', cycleId),
      stripUndefined({
        ...rest,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cycles/${cycleId}`);
  }
}

export async function fsCreateAttendance(record: AttendanceRecord, memberEmail: string): Promise<void> {
  try {
    await setDoc(
      doc(db, 'attendance', record.id),
      stripUndefined({
        ...record,
        memberEmail: normalizeEmail(memberEmail),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `attendance/${record.id}`);
  }
}

export async function fsUpdateAttendance(recordId: string, patch: Partial<AttendanceRecord>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'attendance', recordId),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `attendance/${recordId}`);
  }
}

export async function fsCreateStaffClock(record: StaffClockRecord): Promise<void> {
  try {
    await setDoc(
      doc(db, 'staffClock', record.id),
      stripUndefined({
        ...record,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `staffClock/${record.id}`);
  }
}

export async function fsUpdateStaffClock(recordId: string, patch: Partial<StaffClockRecord>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'staffClock', recordId),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staffClock/${recordId}`);
  }
}

export async function fsCreateWorkout(workout: WorkoutSession, memberEmail: string): Promise<void> {
  try {
    await setDoc(
      doc(db, 'workouts', workout.id),
      stripUndefined({
        ...workout,
        memberEmail: normalizeEmail(memberEmail),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workouts/${workout.id}`);
  }
}

export async function fsUpdateWorkout(workoutId: string, patch: Partial<WorkoutSession>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'workouts', workoutId),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workouts/${workoutId}`);
  }
}

export async function fsCreateMetric(metric: FitnessMetric & { id: string; memberId: string }, memberEmail: string): Promise<void> {
  try {
    await setDoc(
      doc(db, 'metrics', metric.id),
      stripUndefined({
        ...metric,
        memberEmail: normalizeEmail(memberEmail),
        createdAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `metrics/${metric.id}`);
  }
}

export async function fsCreateAchievement(ach: Achievement & { memberId: string }, memberEmail: string): Promise<void> {
  try {
    await setDoc(
      doc(db, 'achievements', ach.id),
      stripUndefined({
        ...ach,
        memberEmail: normalizeEmail(memberEmail),
        createdAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `achievements/${ach.id}`);
  }
}

export async function fsCreatePlan(plan: MembershipPlan): Promise<void> {
  try {
    await setDoc(
      doc(db, 'plans', plan.id),
      stripUndefined({
        ...plan,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `plans/${plan.id}`);
  }
}

export async function fsUpdateDepartment(deptId: string, patch: Partial<Department>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'departments', deptId),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `departments/${deptId}`);
  }
}

export async function fsCreateRequest(req: OperationalRequest): Promise<void> {
  try {
    const { createdAt: createdDateStr, ...rest } = req;
    await setDoc(
      doc(db, 'requests', req.id),
      stripUndefined({
        ...rest,
        createdDateStr,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `requests/${req.id}`);
  }
}

export async function fsUpdateRequest(requestId: string, patch: Partial<OperationalRequest>): Promise<void> {
  try {
    const { createdAt: _ignored, ...rest } = patch;
    void _ignored;
    await updateDoc(
      doc(db, 'requests', requestId),
      stripUndefined({
        ...rest,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${requestId}`);
  }
}

export async function fsCreateExpense(expense: Expense): Promise<void> {
  try {
    await setDoc(
      doc(db, 'expenses', expense.id),
      stripUndefined({
        ...expense,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `expenses/${expense.id}`);
  }
}

export async function fsUpdateExpense(expenseId: string, patch: Partial<Expense>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'expenses', expenseId),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `expenses/${expenseId}`);
  }
}

export async function fsCreateDeliverable(deliv: Deliverable): Promise<void> {
  try {
    await setDoc(
      doc(db, 'deliverables', deliv.id),
      stripUndefined({
        ...deliv,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `deliverables/${deliv.id}`);
  }
}

export async function fsUpdateDeliverable(id: string, patch: Partial<Deliverable>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'deliverables', id),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `deliverables/${id}`);
  }
}

export async function fsCreateInventoryItem(item: InventoryItem): Promise<void> {
  try {
    await setDoc(
      doc(db, 'inventory', item.id),
      stripUndefined({
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inventory/${item.id}`);
  }
}

export async function fsUpdateInventoryItem(itemId: string, patch: Partial<InventoryItem>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'inventory', itemId),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `inventory/${itemId}`);
  }
}

export async function fsCreateInventoryMovement(mov: InventoryMovement): Promise<void> {
  try {
    await setDoc(
      doc(db, 'inventoryMovements', mov.id),
      stripUndefined({
        ...mov,
        createdAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inventoryMovements/${mov.id}`);
  }
}

export async function fsCreateReport(report: DepartmentReport): Promise<void> {
  try {
    await setDoc(
      doc(db, 'reports', report.id),
      stripUndefined({
        ...report,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${report.id}`);
  }
}

export async function fsUpdateReport(reportId: string, patch: Partial<DepartmentReport>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'reports', reportId),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function fsCreateNotification(notif: NotificationItem & { targetEmail?: string }): Promise<void> {
  try {
    await setDoc(
      doc(db, 'notifications', notif.id),
      stripUndefined({
        ...notif,
        category: notif.category || 'general',
        targetEmail: notif.targetEmail ? normalizeEmail(notif.targetEmail) : undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${notif.id}`);
  }
}

export async function fsMarkNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), {
      read: true,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function fsCreateAuditEvent(event: AuditEvent): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) return;
  try {
    await setDoc(
      doc(db, 'auditLogs', event.id),
      stripUndefined({
        ...event,
        actorUid,
        createdAt: serverTimestamp()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auditLogs/${event.id}`);
  }
}
