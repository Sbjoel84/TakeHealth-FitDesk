import React from 'react';
import { useApp } from '../../context/AppContext';
import { TakeHealthLogo } from '../common/TakeHealthLogo';
import { UserAvatar } from '../common/UserAvatar';
import { isFullAccessRole } from '../../types';
import { ROLE_DEFAULT_PAGES } from '../../data/seedData';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  CalendarCheck,
  Dumbbell,
  UserCheck,
  Receipt,
  BarChart3,
  MessageSquare,
  Bell,
  Settings,
  Briefcase,
  ShieldCheck,
  QrCode,
  CheckCircle2,
  Package,
  Layers,
  Compass,
  LogOut,
  Sun,
  Moon
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const {
    currentUser,
    activeView,
    setActiveView,
    hasPageAccess,
    logout,
    notifications,
    setIsCheckInOutModalOpen,
    setIsStaffQrModalOpen,
    isMobileNavOpen,
    setIsMobileNavOpen,
    isDarkMode,
    toggleDarkMode
  } = useApp();

  const unreadNotifs = notifications.filter(n => !n.read).length;
  const role = currentUser.role;

  const masterNavCatalog: {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'client-portal', label: 'Client Portal', icon: LayoutDashboard },
    { id: 'trainers', label: 'Coach / Trainer Hub', icon: UserCheck },
    { id: 'reception', label: 'Reception Desk', icon: LayoutDashboard },
    { id: 'qr-checkin', label: 'QR Check-In Station', icon: QrCode },
    { id: 'clients', label: 'Clients Directory', icon: Users },
    { id: 'memberships', label: 'Memberships', icon: CreditCard },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'workouts', label: 'Workouts', icon: Dumbbell },
    { id: 'departments', label: 'Departments', icon: Layers },
    { id: 'deliverables', label: 'My Work & Tasks', icon: CheckCircle2 },
    { id: 'requests', label: 'Service Requests', icon: Briefcase },
    { id: 'approvals', label: 'Approval Center', icon: CheckCircle2 },
    { id: 'inventory', label: 'Inventory Store', icon: Package },
    { id: 'expenses', label: 'Expenses & Audits', icon: Receipt },
    { id: 'billing', label: 'Billing & Payments', icon: CreditCard },
    { id: 'operations', label: 'Operations OS', icon: Briefcase },
    { id: 'reports-analytics', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifs },
    { id: 'settings', label: 'Settings & Access', icon: Settings }
  ];

  const getNavItems = () => {
    if (isFullAccessRole(role)) {
      return [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'qr-checkin', label: 'QR Check-In Station', icon: QrCode },
        { id: 'clients', label: 'Clients', icon: Users },
        { id: 'memberships', label: 'Memberships', icon: CreditCard },
        { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
        { id: 'workouts', label: 'Workouts', icon: Dumbbell },
        { id: 'trainers', label: 'Coach / Trainers', icon: UserCheck },
        { id: 'billing', label: 'Billing & Payments', icon: Receipt },
        { id: 'reports-analytics', label: 'Reports & Analytics', icon: BarChart3 },
        { id: 'operations', label: 'Operations OS', icon: Briefcase },
        { id: 'requests', label: 'Service Requests', icon: Layers },
        { id: 'inventory', label: 'Inventory Store', icon: Package },
        { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadNotifs },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifs },
        { id: 'settings', label: 'Settings & RBAC', icon: Settings }
      ];
    }

    const assigned = currentUser.assignedPages ?? ROLE_DEFAULT_PAGES[role] ?? [];
    const clientLabelOverrides: Record<string, string> = {
      'client-portal': 'My Dashboard',
      trainers: 'My Coach',
      workouts: 'My Workouts',
      attendance: 'My Attendance',
      memberships: 'My Membership',
      'qr-checkin': 'QR Check-In Station'
    };
    return masterNavCatalog
      .filter(item => {
        if (item.id === 'notifications') return true;
        return assigned.includes(item.id) && hasPageAccess(item.id);
      })
      .map(item =>
        role === 'member' && clientLabelOverrides[item.id]
          ? { ...item, label: clientLabelOverrides[item.id] }
          : item
      );
  };

  const navItems = getNavItems();

  const handleNavClick = (item: { id: string; isAction?: boolean }) => {
    if (item.isAction) {
      setIsCheckInOutModalOpen(true);
    } else {
      setActiveView(item.id);
    }
    setIsMobileNavOpen(false);
  };

  const roleLabelMap: Record<string, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    chairman: 'Chairman',
    org_admin: 'Org Admin',
    gym_admin: 'Gym Admin',
    receptionist: 'Receptionist',
    trainer: 'Personal Trainer',
    dentist: 'Dentist',
    dept_lead: 'Department Lead',
    dept_staff: 'Department Staff',
    finance_reviewer: 'Finance Reviewer',
    procurement_reviewer: 'Procurement Reviewer',
    facilities_reviewer: 'Facilities Reviewer',
    ordinary_staff: 'Ordinary Staff (Attendance)',
    member: 'Member / Client'
  };

  return (
    <>
      {isMobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setIsMobileNavOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col justify-between bg-[#0B2A20] text-slate-200 transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isMobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top: Logo & Brand */}
        <div className="flex flex-col border-b border-emerald-900/40 px-5 py-5">
          <div className="flex items-center justify-between">
            <TakeHealthLogo variant="light" size="md" showSlogan={true} />
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-400/90">
            <span className="inline-block h-2 w-2 rounded-full bg-[#8CE024]"></span>
            <span>FitDesk Operating System</span>
          </div>
        </div>

        {/* Middle: Navigation Links */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item)}
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-[#15803D] text-white shadow-sm shadow-emerald-950/30'
                    : 'text-slate-300 hover:bg-emerald-900/30 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`h-4.5 w-4.5 transition-colors ${
                      isActive ? 'text-[#8CE024]' : 'text-slate-400 group-hover:text-emerald-300'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      isActive
                        ? 'bg-[#8CE024] text-[#0B2A20]'
                        : 'bg-emerald-800/80 text-emerald-200 group-hover:bg-emerald-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Staff QR Clock-In Pass + Front Gate */}
          <div className="pt-3 space-y-2">
            {role !== 'member' && (
              <button
                onClick={() => setIsStaffQrModalOpen(true)}
                className="flex w-full items-center justify-between rounded-xl border border-[#82C326]/40 bg-emerald-900/40 px-3.5 py-2 text-xs font-bold text-[#8CE024] hover:border-[#82C326] hover:bg-emerald-900/60 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-[#8CE024]" />
                  <span>My Staff QR & Clock</span>
                </div>
                <span className="rounded bg-[#8CE024]/20 px-1.5 py-0.5 text-[10px] font-extrabold">
                  {currentUser.isCurrentlyClockedIn ? 'IN' : 'OUT'}
                </span>
              </button>
            )}

            <button
              onClick={() => setActiveView('onboarding')}
              className="flex w-full items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-900/30 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:border-[#82C326] hover:bg-emerald-900/50 hover:text-white transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-[#82C326]" />
                <span>Front QR Gate</span>
              </div>
              <span className="rounded bg-[#82C326]/20 px-1.5 py-0.5 text-[10px] text-[#82C326] font-extrabold">
                Kiosk
              </span>
            </button>
          </div>
        </div>

        {/* Bottom: Current User Profile */}
        <div className="border-t border-emerald-900/40 p-3">
          <div className="flex items-center justify-between rounded-xl bg-emerald-950/60 p-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative">
                <UserAvatar
                  name={currentUser.name}
                  src={currentUser.avatarUrl}
                  sizeClass="h-9 w-9 text-xs"
                  className="ring-2 ring-emerald-500/50"
                />
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#8CE024] ring-2 ring-[#0B2A20]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-white">{currentUser.name}</p>
                <div className="flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-[#8CE024] shrink-0" />
                  <p className="truncate text-[11px] font-medium text-emerald-300">
                    {roleLabelMap[currentUser.role] || currentUser.role}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-slate-400">
            <button
              onClick={toggleDarkMode}
              className="flex items-center gap-1 text-slate-400 hover:text-[#8CE024] transition-colors cursor-pointer"
              title="Toggle Dark / Light Theme"
            >
              {isDarkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{isDarkMode ? 'Light' : 'Dark'}</span>
            </button>
            <button
              onClick={() => void logout()}
              className="flex items-center gap-1 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="h-3 w-3" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
