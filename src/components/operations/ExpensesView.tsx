import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Plus } from 'lucide-react';

export const ExpensesView: React.FC = () => {
  const { expenses, cycles, approveExpense, settleExpense, setIsQuickActionModalOpen } = useApp();
  const [filterCategory, setFilterCategory] = useState<string>('All');

  const totalSpent = expenses
    .filter(e => e.status === 'Approved' || e.status === 'Settled')
    .reduce((sum, e) => sum + e.amount, 0);

  const pendingAmount = expenses
    .filter(e => e.status === 'Pending Review')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalRevenue = cycles.reduce((sum, c) => sum + (Number(c.amountPaid) || 0), 0);
  const operatingMargin =
    totalRevenue > 0 ? Math.round(((totalRevenue - totalSpent) / totalRevenue) * 100) : 0;

  const categories = ['All', ...Array.from(new Set(expenses.map(e => e.category).filter(Boolean)))];

  const filtered = expenses.filter(e => {
    if (filterCategory !== 'All' && e.category !== filterCategory) return false;
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Expenses &amp; Financial Disbursals
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Departmental spending governance, receipt audit trails, and settlement processing
          </p>
        </div>

        <button
          onClick={() => setIsQuickActionModalOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534] shadow-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Submit Expense Claim</span>
        </button>
      </div>

      {/* Live Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <span className="text-xs font-bold text-slate-400 uppercase">Total Settled / Approved</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">₦{totalSpent.toLocaleString()}</p>
          <span className="text-[11px] text-emerald-700 dark:text-[#82C326] font-bold">
            Live Operational Spend
          </span>
        </div>

        <div className="rounded-2xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20 p-5 shadow-xs">
          <span className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase">Pending Review</span>
          <p className="text-3xl font-black text-amber-900 dark:text-amber-200 mt-1">₦{pendingAmount.toLocaleString()}</p>
          <span className="text-[11px] text-amber-700 dark:text-amber-400 font-bold">
            Awaiting Finance Sign-off
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <span className="text-xs font-bold text-slate-400 uppercase">Recorded Membership Revenue</span>
          <p className="text-3xl font-black text-[#15803D] dark:text-[#82C326] mt-1">
            ₦{totalRevenue.toLocaleString()}
          </p>
          <span className="text-[11px] text-[#15803D] dark:text-[#82C326] font-bold">
            {totalRevenue > 0 ? `Operating Margin: ${operatingMargin}%` : 'Awaiting billing cycles'}
          </span>
        </div>
      </div>

      {/* Category Filter */}
      {categories.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                filterCategory === cat
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Expenses Table */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3.5 pl-6 pr-3">Expense ID</th>
                <th className="px-3 py-3.5">Department</th>
                <th className="px-3 py-3.5">Purpose &amp; Supplier</th>
                <th className="px-3 py-3.5">Amount</th>
                <th className="px-3 py-3.5">Category</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="py-3.5 pl-3 pr-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-700 dark:text-slate-300">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No expense claims recorded yet. Click "Submit Expense Claim" to log departmental spend.
                  </td>
                </tr>
              ) : (
                filtered.map(exp => (
                  <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 pl-6 pr-3 font-mono font-bold text-slate-500">
                      {exp.id}
                    </td>
                    <td className="px-3 py-3.5 font-bold text-slate-900 dark:text-white">{exp.departmentName}</td>
                    <td className="px-3 py-3.5">
                      <p className="font-extrabold text-slate-800 dark:text-slate-200">{exp.purpose}</p>
                      <p className="text-[11px] text-slate-400">Vendor: {exp.supplier}</p>
                    </td>
                    <td className="px-3 py-3.5 text-sm font-black text-slate-900 dark:text-white">
                      ₦{exp.amount.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                        {exp.category}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          exp.status === 'Settled'
                            ? 'bg-emerald-100 text-emerald-800'
                            : exp.status === 'Approved'
                            ? 'bg-blue-100 text-blue-800'
                            : exp.status === 'Rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {exp.status}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right">
                      {exp.status === 'Pending Review' ? (
                        <button
                          onClick={() => approveExpense(exp.id)}
                          className="rounded-lg bg-[#15803D] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#166534] cursor-pointer"
                        >
                          Approve
                        </button>
                      ) : exp.status === 'Approved' ? (
                        <button
                          onClick={() => settleExpense(exp.id)}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 cursor-pointer"
                        >
                          Disburse &amp; Settle
                        </button>
                      ) : exp.status === 'Settled' ? (
                        <span className="text-[11px] text-emerald-600 font-bold">Settled ✓</span>
                      ) : (
                        <span className="text-[11px] text-rose-600 font-bold">Rejected</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
