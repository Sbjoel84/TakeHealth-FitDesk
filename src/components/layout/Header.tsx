import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { TakeHealthLogo } from '../common/TakeHealthLogo';
import { UserAvatar } from '../common/UserAvatar';
import {
  Menu,
  Search,
  Plus,
  Bell,
  Calendar,
  ChevronDown,
  Shield,
  QrCode,
  UserPlus,
  FilePlus,
  Receipt,
  Compass,
  LogOut,
  Sun,
  Moon
} from 'lucide-react';

interface HeaderProps {
  onOpenNotifications: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenNotifications }) => {
  const {
    currentUser,
    members,
    requests,
    setIsMobileNavOpen,
    setIsQuickActionModalOpen,
    setIsCheckInOutModalOpen,
    setIsStaffQrModalOpen,
    setSelectedMemberId,
    setActiveView,
    logout,
    notifications,
    isDarkMode,
    toggleDarkMode
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [showQuickDropdown, setShowQuickDropdown] = useState(false);
  const [todayLabel, setTodayLabel] = useState(() =>
    new Date().toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setTodayLabel(
        new Date().toLocaleDateString('en-GB', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        })
      );
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const unreadNotifs = notifications.filter(n => !n.read).length;

  const matchedMembers = searchQuery.trim()
    ? members.filter(
        m =>
          m.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.memberNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.email.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const matchedRequests = searchQuery.trim()
    ? requests.filter(
        r =>
          r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.departmentName.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const handleSelectMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    setActiveView('clients');
    setSearchQuery('');
    setIsSearchFocused(false);
  };

  const handleSelectRequest = () => {
    setActiveView('requests');
    setSearchQuery('');
    setIsSearchFocused(false);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 backdrop-blur-sm sm:px-6 transition-colors duration-200">
      {/* Left: Mobile Menu + Search */}
      <div className="flex items-center gap-3 lg:gap-5 flex-1 max-w-xl">
        <button
          onClick={() => setIsMobileNavOpen(true)}
          className="rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Brand logo on mobile */}
        <div className="lg:hidden shrink-0">
          <TakeHealthLogo variant={isDarkMode ? 'light' : 'dark'} size="sm" showSlogan={false} />
        </div>

        {/* Global Search Input */}
        <div className="relative w-full max-w-md">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
              placeholder="Search members, requests, records..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 py-2 pl-10 pr-4 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition-all focus:border-[#15803D] dark:focus:border-[#82C326] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8CE024]/30"
            />
          </div>

          {/* Live Search Autocomplete Popup */}
          {isSearchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 top-full mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 shadow-xl z-50">
              {matchedMembers.length === 0 && matchedRequests.length === 0 ? (
                <div className="p-3 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching members or requests found for "{searchQuery}".
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto space-y-2">
                  {matchedMembers.length > 0 && (
                    <div>
                      <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Members ({matchedMembers.length})
                      </p>
                      {matchedMembers.slice(0, 4).map(m => (
                        <div
                          key={m.id}
                          onMouseDown={() => handleSelectMember(m.id)}
                          className="flex cursor-pointer items-center justify-between rounded-lg p-2 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <UserAvatar name={m.fullName} src={m.profilePhoto} sizeClass="h-7 w-7 text-[10px]" />
                            <div>
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{m.fullName}</p>
                              <p className="text-[11px] text-slate-500">{m.memberNumber} • {m.currentPlanName}</p>
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              m.isCurrentlyCheckedIn
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {m.isCurrentlyCheckedIn ? 'In Gym' : 'Away'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {matchedRequests.length > 0 && (
                    <div>
                      <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Operational Requests ({matchedRequests.length})
                      </p>
                      {matchedRequests.slice(0, 3).map(r => (
                        <div
                          key={r.id}
                          onMouseDown={handleSelectRequest}
                          className="flex cursor-pointer items-center justify-between rounded-lg p-2 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{r.title}</p>
                            <p className="text-[11px] text-slate-500">{r.id} • {r.departmentName}</p>
                          </div>
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                            {r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Live Current Date */}
        <div className="hidden xl:flex items-center gap-2 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Calendar className="h-3.5 w-3.5 text-[#15803D] dark:text-[#82C326]" />
          <span>{todayLabel}</span>
        </div>

        {/* Dark Mode Toggle */}
        <button
          onClick={toggleDarkMode}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#82C326] transition-all shadow-xs cursor-pointer"
          title="Toggle Dark / Light Mode"
        >
          {isDarkMode ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden lg:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-slate-600" />
              <span className="hidden lg:inline">Dark</span>
            </>
          )}
        </button>

        {/* Staff QR & Shift Clock Link */}
        {currentUser.role !== 'member' && (
          <button
            onClick={() => setIsStaffQrModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 px-2.5 py-1.5 text-xs font-bold text-[#086938] dark:text-[#82C326] hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-all shadow-xs cursor-pointer"
            title="Open My Staff QR Pass & Clock In/Out"
          >
            <QrCode className="h-3.5 w-3.5 text-[#086938] dark:text-[#82C326]" />
            <span className="hidden sm:inline">My Staff QR</span>
          </button>
        )}

        {/* Front Page QR Gate Link */}
        <button
          onClick={() => setActiveView('onboarding')}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#086938] hover:bg-emerald-50 dark:hover:bg-slate-700 hover:text-[#086938] dark:hover:text-[#82C326] transition-all shadow-xs cursor-pointer"
          title="Open Front QR Gate"
        >
          <Compass className="h-3.5 w-3.5 text-[#086938] dark:text-[#82C326]" />
          <span className="hidden md:inline">Front Gate</span>
        </button>

        {/* Authenticated Role Badge */}
        <div
          className="hidden sm:flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/90 dark:bg-emerald-950/60 px-2.5 py-1.5 text-xs font-bold text-[#15803D] dark:text-emerald-300"
          title={`Signed in as ${currentUser.email}`}
        >
          <Shield className="h-3.5 w-3.5 text-[#8CE024] fill-[#8CE024]" />
          <span className="capitalize">{currentUser.role.replace('_', ' ')}</span>
        </div>

        {/* Log Out Button */}
        <button
          onClick={() => void logout()}
          className="hidden sm:flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-rose-200 dark:hover:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 transition-all shadow-xs cursor-pointer"
          title="Sign Out"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Logout</span>
        </button>

        {/* Quick Action Button & Menu */}
        {currentUser.role !== 'member' && (
          <div className="relative">
            <button
              onClick={() => setShowQuickDropdown(prev => !prev)}
              className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-1.5 text-xs sm:text-sm font-bold text-white shadow-sm shadow-emerald-700/20 hover:bg-[#166534] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#8CE024]" />
              <span className="hidden sm:inline">Quick Action</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>

            {showQuickDropdown && (
              <div
                className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl z-50"
                onClick={() => setShowQuickDropdown(false)}
              >
                <button
                  onClick={() => setIsCheckInOutModalOpen(true)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-[#15803D] dark:hover:text-[#82C326]"
                >
                  <QrCode className="h-4 w-4 text-[#15803D] dark:text-[#82C326]" />
                  <span>QR Check-In / Check-Out</span>
                </button>
                <button
                  onClick={() => {
                    setActiveView('clients');
                    setIsQuickActionModalOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-[#15803D] dark:hover:text-[#82C326]"
                >
                  <UserPlus className="h-4 w-4 text-[#15803D] dark:text-[#82C326]" />
                  <span>Register New Member</span>
                </button>
                <button
                  onClick={() => {
                    setActiveView('requests');
                    setIsQuickActionModalOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-[#15803D] dark:hover:text-[#82C326]"
                >
                  <FilePlus className="h-4 w-4 text-[#15803D] dark:text-[#82C326]" />
                  <span>Create Service Request</span>
                </button>
                <button
                  onClick={() => {
                    setActiveView('expenses');
                    setIsQuickActionModalOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-[#15803D] dark:hover:text-[#82C326]"
                >
                  <Receipt className="h-4 w-4 text-[#15803D] dark:text-[#82C326]" />
                  <span>Submit Expense Claim</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Notifications Bell */}
        <button
          onClick={onOpenNotifications}
          className="relative rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-600 dark:text-slate-300 hover:border-emerald-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          aria-label="Notifications"
        >
          <Bell className="h-4.5 w-4.5" />
          {unreadNotifs > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white">
              {unreadNotifs}
            </span>
          )}
        </button>

        {/* User Avatar */}
        <div
          className="flex items-center gap-2 rounded-xl p-1"
          title={`${currentUser.name} (${currentUser.email})`}
        >
          <UserAvatar
            name={currentUser.name}
            src={currentUser.avatarUrl}
            sizeClass="h-8 w-8 text-xs"
            className="ring-2 ring-emerald-600/30"
          />
        </div>
      </div>
    </header>
  );
};
