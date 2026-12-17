import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  Bell,
  CheckCheck,
  X,
  AlertTriangle,
  Info,
  CheckCircle,
  Clock,
  Megaphone
} from 'lucide-react';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ isOpen, onClose }) => {
  const {
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    setActiveView
  } = useApp();

  if (!isOpen) return null;

  const getIcon = (type: string, category?: string) => {
    if (category === 'official_circular') {
      return <Megaphone className="h-4 w-4 text-amber-500" />;
    }
    switch (type) {
      case 'warning':
      case 'alert':
        return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      case 'success':
        return <CheckCircle className="h-4 w-4 text-emerald-500" />;
      default:
        return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-slate-900 shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4 bg-slate-50 dark:bg-slate-800/60">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-[#15803D] dark:text-[#82C326]" />
              <h3 className="text-base font-bold text-slate-800 dark:text-white">Notifications & Circulars</h3>
              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-xs font-bold text-emerald-800 dark:text-[#82C326]">
                {notifications.filter(n => !n.read).length} new
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={markAllNotificationsAsRead}
                title="Mark all as read"
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mark all read</span>
              </button>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center text-slate-400">
                <Bell className="h-10 w-10 text-slate-300 dark:text-slate-700 mb-2" />
                <p className="text-sm font-semibold">No notifications right now.</p>
                <p className="text-xs text-slate-400 mt-1">You are all caught up!</p>
              </div>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => markNotificationAsRead(n.id)}
                  className={`flex cursor-pointer items-start gap-3 p-4 transition-colors ${
                    n.category === 'official_circular'
                      ? 'bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                      : n.read
                      ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      : 'bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70'
                  }`}
                >
                  <div className="mt-0.5 shrink-0 rounded-lg bg-white dark:bg-slate-800 p-2 shadow-xs border border-slate-100 dark:border-slate-700">
                    {getIcon(n.type, n.category)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className={`text-xs font-bold truncate ${n.read ? 'text-slate-800 dark:text-slate-200' : 'text-slate-900 dark:text-white'}`}>
                          {n.title}
                        </p>
                        {n.category === 'official_circular' && (
                          <span className="rounded bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.2 text-[9px] font-black uppercase text-amber-800 dark:text-amber-300 shrink-0">
                            Circular
                          </span>
                        )}
                      </div>
                      {!n.read && (
                        <span className="h-2 w-2 rounded-full bg-[#8CE024] shrink-0" />
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {n.message}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {n.timestamp}
                      </span>
                      {n.senderName && <span>{n.senderName}</span>}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-slate-200 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
            <button
              onClick={() => {
                setActiveView('settings');
                onClose();
              }}
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-[#82C326] cursor-pointer"
            >
              Settings & Circulars
            </button>
            <button
              onClick={onClose}
              className="rounded-lg bg-[#15803D] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#166534] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
