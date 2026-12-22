import {
  Department,
  MembershipPlan,
  Role
} from '../types';

export const ALL_PLATFORM_PAGES: {
  id: string;
  label: string;
  description: string;
  category: 'Core' | 'Fitness & Clients' | 'Operations & Finance' | 'Admin';
}[] = [
  { id: 'dashboard', label: 'Executive Dashboard', description: 'Main command center & live KPIs', category: 'Core' },
  { id: 'qr-checkin', label: 'QR Clock-In Station', description: 'Client & Staff QR/PIN attendance kiosk', category: 'Fitness & Clients' },
  { id: 'clients', label: 'Clients Directory', description: 'Manage member accounts & profiles', category: 'Fitness & Clients' },
  { id: 'memberships', label: 'Membership Plans', description: 'Subscription plans & pricing cycles', category: 'Fitness & Clients' },
  { id: 'attendance', label: 'Attendance Calendar', description: 'Daily floor attendance & hours logs', category: 'Fitness & Clients' },
  { id: 'trainers', label: 'Coach / Trainer Hub', description: 'Add clients, workouts & progress tracking', category: 'Fitness & Clients' },
  { id: 'workouts', label: 'Workout Programs', description: 'Training splits & session logging', category: 'Fitness & Clients' },
  { id: 'reception', label: 'Reception Desk', description: 'Front desk check-ins & walk-ins', category: 'Fitness & Clients' },
  { id: 'client-portal', label: 'Client Portal', description: 'Member journey, body comp, QR & circulars', category: 'Fitness & Clients' },
  { id: 'operations', label: 'Operations OS', description: 'Cross-department workflow matrix', category: 'Operations & Finance' },
  { id: 'requests', label: 'Service Requests', description: 'Procurement & facilities tickets', category: 'Operations & Finance' },
  { id: 'approvals', label: 'Approval Center', description: 'Review & approve workflows', category: 'Operations & Finance' },
  { id: 'deliverables', label: 'Deliverables / My Work', description: 'Floor staff task execution', category: 'Operations & Finance' },
  { id: 'inventory', label: 'Inventory Store', description: 'Stock levels & movements', category: 'Operations & Finance' },
  { id: 'expenses', label: 'Expenses & Audits', description: 'Expense claims & finance reviews', category: 'Operations & Finance' },
  { id: 'billing', label: 'Billing & Payments', description: 'Settlements & revenue ledger', category: 'Operations & Finance' },
  { id: 'departments', label: 'Departments', description: 'Department overview & budgets', category: 'Operations & Finance' },
  { id: 'reports-analytics', label: 'Reports & Analytics', description: 'Upload & review staff/dept reports', category: 'Admin' },
  { id: 'settings', label: 'Settings & Access Control', description: 'Register coaches/staff, assign roles & circulars', category: 'Admin' }
];

export const ROLE_DEFAULT_PAGES: Record<Role, string[]> = {
  super_admin: ALL_PLATFORM_PAGES.map(p => p.id),
  admin: ALL_PLATFORM_PAGES.map(p => p.id),
  chairman: ALL_PLATFORM_PAGES.map(p => p.id),
  org_admin: ['dashboard', 'qr-checkin', 'clients', 'memberships', 'attendance', 'operations', 'requests', 'approvals', 'departments', 'reports-analytics', 'billing'],
  gym_admin: ['dashboard', 'qr-checkin', 'clients', 'memberships', 'attendance', 'workouts', 'trainers', 'reception', 'reports-analytics'],
  receptionist: ['reception', 'qr-checkin', 'clients', 'attendance', 'memberships'],
  trainer: ['trainers', 'clients', 'workouts', 'attendance', 'qr-checkin', 'reports-analytics'],
  dentist: ['clients', 'attendance', 'qr-checkin', 'requests', 'reports-analytics'],
  dept_lead: ['departments', 'deliverables', 'inventory', 'requests', 'reports-analytics', 'qr-checkin'],
  dept_staff: ['deliverables', 'expenses', 'inventory', 'requests', 'qr-checkin', 'reports-analytics'],
  finance_reviewer: ['dashboard', 'expenses', 'approvals', 'billing', 'reports-analytics', 'qr-checkin'],
  procurement_reviewer: ['dashboard', 'requests', 'inventory', 'approvals', 'departments', 'qr-checkin'],
  facilities_reviewer: ['dashboard', 'requests', 'inventory', 'deliverables', 'qr-checkin', 'reports-analytics'],
  ordinary_staff: [],
  member: ['client-portal', 'qr-checkin', 'attendance', 'workouts', 'memberships', 'trainers']
};

// Standard TakeHealth organizational templates (only written to Firestore once when Super Admin initializes an empty clinic)
export const DEFAULT_DEPARTMENTS: Department[] = [
  {
    id: 'dept-fitness',
    name: 'Fitness & Wellness',
    type: 'fitness',
    description: 'Gym floor, aerobic studios, personal training, and workout monitoring.',
    leadName: 'Unassigned',
    leadEmail: '',
    staffCount: 0,
    openRequestsCount: 0,
    monthlyBudget: 0,
    spentBudget: 0,
    isSharedService: false
  },
  {
    id: 'dept-spa',
    name: 'Spa & Recovery',
    type: 'spa',
    description: 'Hydrotherapy, sports massage, sauna, steam rooms, and skin recovery.',
    leadName: 'Unassigned',
    leadEmail: '',
    staffCount: 0,
    openRequestsCount: 0,
    monthlyBudget: 0,
    spentBudget: 0,
    isSharedService: false
  },
  {
    id: 'dept-dental',
    name: 'Dental Clinic',
    type: 'dental',
    description: 'Oral wellness, facility equipment sterilization, clinic consumables.',
    leadName: 'Unassigned',
    leadEmail: '',
    staffCount: 0,
    openRequestsCount: 0,
    monthlyBudget: 0,
    spentBudget: 0,
    isSharedService: false
  },
  {
    id: 'dept-nutrition',
    name: 'Nutrition & Dietetics',
    type: 'nutrition',
    description: 'Nutritional meal planning, body composition analysis, recovery shakes & supplements.',
    leadName: 'Unassigned',
    leadEmail: '',
    staffCount: 0,
    openRequestsCount: 0,
    monthlyBudget: 0,
    spentBudget: 0,
    isSharedService: false
  },
  {
    id: 'dept-finance',
    name: 'Finance & Accounts',
    type: 'finance',
    description: 'Budgeting, payroll, member billing settlements, and expense reviews.',
    leadName: 'Unassigned',
    leadEmail: '',
    staffCount: 0,
    openRequestsCount: 0,
    monthlyBudget: 0,
    spentBudget: 0,
    isSharedService: true
  },
  {
    id: 'dept-procurement',
    name: 'Procurement & Logistics',
    type: 'procurement',
    description: 'Vendor management, supply replenishment, and purchase orders.',
    leadName: 'Unassigned',
    leadEmail: '',
    staffCount: 0,
    openRequestsCount: 0,
    monthlyBudget: 0,
    spentBudget: 0,
    isSharedService: true
  },
  {
    id: 'dept-facilities',
    name: 'Facilities & Maintenance',
    type: 'facilities',
    description: 'Gym machinery servicing, air conditioning, power backups, and building safety.',
    leadName: 'Unassigned',
    leadEmail: '',
    staffCount: 0,
    openRequestsCount: 0,
    monthlyBudget: 0,
    spentBudget: 0,
    isSharedService: true
  },
  {
    id: 'dept-admin',
    name: 'Administration & HR',
    type: 'administration',
    description: 'Organizational compliance, executive reporting, and cross-departmental operations.',
    leadName: 'Super Admin',
    leadEmail: '',
    staffCount: 1,
    openRequestsCount: 0,
    monthlyBudget: 0,
    spentBudget: 0,
    isSharedService: true
  }
];

export const DEFAULT_PLANS: MembershipPlan[] = [
  {
    id: 'plan-premium',
    name: 'Premium Plan',
    cycleDays: 28,
    price: 20000,
    description: 'Full access to all facilities, personal trainer sessions, spa & recovery access.',
    features: ['Full Gym Floor Access', 'Dedicated Coach', 'Spa & Hydrotherapy', 'Locker & Towel Service', 'Body Composition Tracking'],
    isActive: true,
    memberCount: 0,
    color: '#16A34A'
  },
  {
    id: 'plan-standard',
    name: 'Standard Plan',
    cycleDays: 28,
    price: 15000,
    description: 'Gym floor access plus group fitness & aerobic classes.',
    features: ['Full Gym Access', 'Aerobic & Spin Classes', 'Locker Room Access', 'Monthly Progress Check'],
    isActive: true,
    memberCount: 0,
    color: '#3B82F6'
  },
  {
    id: 'plan-basic',
    name: 'Basic Plan',
    cycleDays: 28,
    price: 10000,
    description: 'Gym access for self-guided training during standard hours.',
    features: ['Standard Gym Access (6 AM - 9 PM)', 'Cardio & Free Weights', 'Shower Facilities'],
    isActive: true,
    memberCount: 0,
    color: '#6366F1'
  },
  {
    id: 'plan-student',
    name: 'Student Plan',
    cycleDays: 28,
    price: 7000,
    description: 'Discounted access for students with valid institution identification.',
    features: ['Gym Access (10 AM - 5 PM)', 'Free Wi-Fi', 'Locker Access'],
    isActive: true,
    memberCount: 0,
    color: '#EC4899'
  }
];
