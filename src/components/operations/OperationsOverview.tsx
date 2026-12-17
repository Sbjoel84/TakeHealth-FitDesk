import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  CheckCircle2,
  ArrowRight,
  ShieldAlert
} from 'lucide-react';

interface LiveEscalation {
  id: string;
  badge: string;
  badgeClass: string;
  rightLabel: string;
  title: string;
  description: string;
  actionLabel: string;
  actionClass: string;
  borderClass: string;
  targetView: string;
}

export const OperationsOverview: React.FC = () => {
  const {
    requests,
    expenses,
    deliverables,
    inventory,
    reports,
    departments,
    setActiveView
  } = useApp();

  const openRequestsCount = requests.filter(r => r.status !== 'Complete' && r.status !== 'Rejected').length;
  const pendingApprovalsCount =
    requests.filter(r => r.status === 'In Review' || r.status === 'Submitted').length +
    expenses.filter(e => e.status === 'Pending Review').length;
  const expensesAwaitingReview = expenses.filter(e => e.status === 'Pending Review').length;
  const overdueDeliverables = deliverables.filter(d => d.status === 'Overdue' || d.status === 'Due Soon').length;
  const lowStockCount = inventory.filter(i => i.quantity <= i.minLevel).length;
  const reportsDueCount = reports.filter(r => r.status === 'Submitted').length;

  // Build real-time escalations directly from Firestore collections
  const liveEscalations: LiveEscalation[] = [];

  const pendingRequest = requests.find(
    r => r.status === 'In Review' || r.status === 'Submitted' || r.priority === 'Urgent' || r.priority === 'High'
  );
  if (pendingRequest) {
    liveEscalations.push({
      id: `req-${pendingRequest.id}`,
      badge: pendingRequest.status,
      badgeClass: 'bg-amber-100 text-amber-800',
      rightLabel:
        pendingRequest.estimatedCost !== undefined
          ? `₦${pendingRequest.estimatedCost.toLocaleString()}`
          : pendingRequest.id,
      title: `${pendingRequest.departmentName} — ${pendingRequest.type}`,
      description: pendingRequest.title,
      actionLabel: 'Review in Approval Center',
      actionClass: 'text-[#15803D]',
      borderClass: 'border-rose-200',
      targetView: 'approvals'
    });
  }

  const urgentDeliverable = deliverables.find(d => d.status === 'Overdue' || d.status === 'Due Soon');
  if (urgentDeliverable) {
    liveEscalations.push({
      id: `del-${urgentDeliverable.id}`,
      badge: urgentDeliverable.status,
      badgeClass: 'bg-rose-100 text-rose-800',
      rightLabel: `Due ${urgentDeliverable.dueDate}`,
      title: urgentDeliverable.title,
      description: `${urgentDeliverable.departmentName} • Owner: ${urgentDeliverable.ownerName} (${urgentDeliverable.progress}%)`,
      actionLabel: 'Open Deliverables',
      actionClass: 'text-rose-600',
      borderClass: 'border-rose-200',
      targetView: 'deliverables'
    });
  }

  const lowStockItem = inventory.find(i => i.quantity <= i.minLevel);
  if (lowStockItem) {
    liveEscalations.push({
      id: `inv-${lowStockItem.id}`,
      badge: 'Low Stock Alert',
      badgeClass: 'bg-amber-100 text-amber-800',
      rightLabel: lowStockItem.sku,
      title: `${lowStockItem.departmentName} — ${lowStockItem.name}`,
      description: `Only ${lowStockItem.quantity} ${lowStockItem.unit} remaining (Minimum level: ${lowStockItem.minLevel}).`,
      actionLabel: 'View Stock Ledger',
      actionClass: 'text-amber-700',
      borderClass: 'border-amber-200',
      targetView: 'inventory'
    });
  }

  const pendingExpense = expenses.find(e => e.status === 'Pending Review');
  if (pendingExpense && liveEscalations.length < 3) {
    liveEscalations.push({
      id: `exp-${pendingExpense.id}`,
      badge: 'Expense Pending',
      badgeClass: 'bg-purple-100 text-purple-800',
      rightLabel: `₦${pendingExpense.amount.toLocaleString()}`,
      title: `${pendingExpense.departmentName} Expense Claim`,
      description: `${pendingExpense.purpose} (${pendingExpense.supplier})`,
      actionLabel: 'Review Expense Queue',
      actionClass: 'text-[#15803D]',
      borderClass: 'border-amber-200',
      targetView: 'expenses'
    });
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Domain B — Organization Operations OS
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Service desk, multi-department requests, expenditure audits, deliverables &amp; supply logistics
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveView('requests')}
            className="rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534] shadow-xs cursor-pointer"
          >
            Open Service Desk
          </button>
        </div>
      </div>

      {/* 6 Executive Operations KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Open Requests</span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{openRequestsCount}</p>
          <span className="text-[10px] text-blue-600 font-bold">Active tickets</span>
        </div>

        <div className="rounded-2xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20 p-3.5 shadow-xs">
          <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase">Pending Approvals</span>
          <p className="text-2xl font-black text-amber-900 dark:text-amber-200 mt-1">{pendingApprovalsCount}</p>
          <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold">Needs review</span>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Expenses Awaiting</span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{expensesAwaitingReview}</p>
          <span className="text-[10px] text-purple-600 font-bold">Finance queue</span>
        </div>

        <div className="rounded-2xl border border-rose-200 dark:border-rose-800/50 bg-rose-50/40 dark:bg-rose-950/20 p-3.5 shadow-xs">
          <span className="text-[11px] font-bold text-rose-800 dark:text-rose-300 uppercase">Overdue / Due Soon</span>
          <p className="text-2xl font-black text-rose-900 dark:text-rose-200 mt-1">{overdueDeliverables}</p>
          <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold">Deliverables</span>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Low Stock Alerts</span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{lowStockCount}</p>
          <span className="text-[10px] text-orange-600 font-bold">Below reorder point</span>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Reports Due</span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{reportsDueCount}</p>
          <span className="text-[10px] text-[#15803D] dark:text-[#82C326] font-bold">Department sign-off</span>
        </div>
      </div>

      {/* Live Operational Escalations */}
      <div
        className={`rounded-3xl border-2 p-6 shadow-xs ${
          liveEscalations.length > 0
            ? 'border-rose-200 dark:border-rose-900/60 bg-linear-to-r from-rose-50/40 to-amber-50/30 dark:from-rose-950/20 dark:to-amber-950/10'
            : 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/20'
        }`}
      >
        <div className="flex items-center gap-2 mb-4">
          {liveEscalations.length > 0 ? (
            <ShieldAlert className="h-5 w-5 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-5 w-5 text-[#15803D] dark:text-[#82C326]" />
          )}
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Attention Required (Live Operational Escalations)
          </h3>
        </div>

        {liveEscalations.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/50 bg-white dark:bg-slate-900 p-6 text-center space-y-1">
            <p className="text-sm font-extrabold text-slate-900 dark:text-white">
              All clear — no active escalations
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pending approvals, overdue deliverables, and low stock alerts will appear here automatically in real time.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {liveEscalations.slice(0, 3).map(esc => (
              <div
                key={esc.id}
                className={`rounded-2xl border ${esc.borderClass} dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xs flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${esc.badgeClass}`}>
                      {esc.badge}
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 truncate">
                      {esc.rightLabel}
                    </span>
                  </div>
                  <h4 className="mt-2 text-xs font-bold text-slate-900 dark:text-white">
                    {esc.title}
                  </h4>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {esc.description}
                  </p>
                </div>
                <button
                  onClick={() => setActiveView(esc.targetView)}
                  className={`mt-3 flex items-center justify-between text-xs font-bold ${esc.actionClass} hover:underline pt-2 border-t border-slate-100 dark:border-slate-800 cursor-pointer`}
                >
                  <span>{esc.actionLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Departments Grid */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Department Operations &amp; Shared Services
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configurable departmental entities with operational budgets and lead custodians
            </p>
          </div>
          <button
            onClick={() => setActiveView('departments')}
            className="text-xs font-bold text-[#15803D] dark:text-[#82C326] hover:underline cursor-pointer"
          >
            View All ({departments.length})
          </button>
        </div>

        {departments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs text-slate-400">
            No departments configured yet. Initialize default departments from Platform Settings or Departments view.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {departments.slice(0, 4).map(d => (
              <div
                key={d.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4 hover:border-emerald-300 hover:bg-white dark:hover:bg-slate-800 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300">
                    {d.isSharedService ? 'Shared Service' : 'Service Dept'}
                  </span>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{d.staffCount} Staff</span>
                </div>

                <h4 className="mt-2 text-sm font-extrabold text-slate-900 dark:text-white">{d.name}</h4>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{d.description}</p>

                <div className="mt-3 border-t border-slate-200 dark:border-slate-700 pt-2 text-[11px] text-slate-600 dark:text-slate-300 flex justify-between">
                  <span>Lead: <strong>{d.leadName}</strong></span>
                  <span className="text-emerald-700 dark:text-[#82C326] font-bold">{d.openRequestsCount} Requests</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
