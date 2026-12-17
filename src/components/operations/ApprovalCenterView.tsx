import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  HelpCircle,
  Receipt,
  Briefcase,
  FileText,
  AlertTriangle,
  Clock,
  Check,
  X
} from 'lucide-react';

export const ApprovalCenterView: React.FC = () => {
  const {
    requests,
    expenses,
    reports,
    updateRequestStatus,
    approveExpense,
    rejectExpense,
    reviewDepartmentReport
  } = useApp();

  const [activeTab, setActiveTab] = useState<'All' | 'Expenses' | 'Requests' | 'Reports'>('All');
  const [rejectingItem, setRejectingItem] = useState<{ id: string; type: 'expense' | 'request' | 'report'; title: string } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Collect pending items
  const pendingExpenses = expenses.filter(e => e.status === 'Pending Review');
  const pendingRequests = requests.filter(r => r.status === 'In Review' || r.status === 'Submitted');
  const pendingReports = reports.filter(r => r.status === 'Submitted');

  const totalPending = pendingExpenses.length + pendingRequests.length + pendingReports.length;

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingItem || !rejectionReason.trim()) return;

    if (rejectingItem.type === 'expense') {
      rejectExpense(rejectingItem.id, rejectionReason);
    } else if (rejectingItem.type === 'request') {
      updateRequestStatus(rejectingItem.id, 'Rejected', rejectionReason);
    } else if (rejectingItem.type === 'report') {
      reviewDepartmentReport(rejectingItem.id, 'Returned', rejectionReason);
    }

    setRejectingItem(null);
    setRejectionReason('');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Approval Center & Governance Inbox
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Centralized authorization for expenditures, procurement tickets, deliverables & department reports
          </p>
        </div>

        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 self-start sm:self-auto">
          {totalPending} Items Awaiting Sign-off
        </span>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        {(['All', 'Expenses', 'Requests', 'Reports'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              activeTab === tab
                ? 'bg-[#15803D] text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {tab}
            {tab === 'Expenses' && ` (${pendingExpenses.length})`}
            {tab === 'Requests' && ` (${pendingRequests.length})`}
            {tab === 'Reports' && ` (${pendingReports.length})`}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="space-y-4">
        {totalPending === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-slate-400">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500 mb-2" />
            <h3 className="text-base font-bold text-slate-800">Everything is up to date!</h3>
            <p className="text-xs text-slate-400 mt-1">No pending approvals or operational escalations.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {/* 1. Pending Expenses */}
            {(activeTab === 'All' || activeTab === 'Expenses') &&
              pendingExpenses.map(exp => (
                <div
                  key={exp.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-purple-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-start gap-4">
                    <div className="rounded-2xl bg-purple-100 p-3 text-purple-700 shrink-0">
                      <Receipt className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-400">{exp.id}</span>
                        <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                          Expense Claim
                        </span>
                        <span className="text-xs text-slate-500">{exp.departmentName}</span>
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 mt-1">{exp.purpose}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Supplier: <strong>{exp.supplier}</strong> • Submitted by: {exp.submittedBy}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-center">
                    <span className="text-lg font-black text-slate-900">
                      ₦{exp.amount.toLocaleString()}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => approveExpense(exp.id)}
                        className="rounded-xl bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#166534] shadow-xs"
                      >
                        ✓ Approve
                      </button>
                      <button
                        onClick={() =>
                          setRejectingItem({
                            id: exp.id,
                            type: 'expense',
                            title: `Expense ${exp.id}: ${exp.purpose}`
                          })
                        }
                        className="rounded-xl bg-rose-100 px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-200"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}

            {/* 2. Pending Operational Requests */}
            {(activeTab === 'All' || activeTab === 'Requests') &&
              pendingRequests.map(req => (
                <div
                  key={req.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-emerald-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-start gap-4">
                    <div className="rounded-2xl bg-emerald-100 p-3 text-[#15803D] shrink-0">
                      <Briefcase className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-400">{req.id}</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                          {req.type} Requisition
                        </span>
                        <span className="text-xs text-slate-500">{req.departmentName}</span>
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 mt-1">{req.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Route to: <strong>{req.assignedSharedService}</strong> • Desired by: {req.desiredDate}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-center">
                    <span className="text-lg font-black text-slate-900">
                      ₦{req.estimatedCost.toLocaleString()}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          updateRequestStatus(req.id, 'Approved', 'Approved in Approval Center.')
                        }
                        className="rounded-xl bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#166534] shadow-xs"
                      >
                        ✓ Approve
                      </button>
                      <button
                        onClick={() =>
                          setRejectingItem({
                            id: req.id,
                            type: 'request',
                            title: `Request ${req.id}: ${req.title}`
                          })
                        }
                        className="rounded-xl bg-rose-100 px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-200"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}

            {/* 3. Pending Reports */}
            {(activeTab === 'All' || activeTab === 'Reports') &&
              pendingReports.map(rep => (
                <div
                  key={rep.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-blue-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-start gap-4">
                    <div className="rounded-2xl bg-blue-100 p-3 text-blue-700 shrink-0">
                      <FileText className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-400">{rep.id}</span>
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                          {rep.reportType} Report
                        </span>
                        <span className="text-xs text-slate-500">{rep.departmentName}</span>
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 mt-1">{rep.period}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Submitted by: <strong>{rep.submittedBy}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      onClick={() => reviewDepartmentReport(rep.id, 'Approved', 'Report approved and signed off.')}
                      className="rounded-xl bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#166534] shadow-xs"
                    >
                      ✓ Sign Off
                    </button>
                    <button
                      onClick={() =>
                        setRejectingItem({
                          id: rep.id,
                          type: 'report',
                          title: `${rep.reportType} Report for ${rep.departmentName}`
                        })
                      }
                      className="rounded-xl bg-amber-100 px-3.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-200"
                    >
                      Return with Notes
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Mandatory Rejection Reason Dialog (Prompt #40) */}
      {rejectingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              Provide Reason for Return / Rejection
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Target: <strong>{rejectingItem.title}</strong>
            </p>
            <p className="text-[11px] text-rose-600 font-semibold mt-0.5">
              * Governance policy requires an audit justification before rejecting or returning submissions.
            </p>

            <form onSubmit={handleConfirmReject} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Justification / Feedback *
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectionReason}
                  onChange={e => setRejectionReason(e.target.value)}
                  placeholder="State reason (e.g. Missing supplier quote, budget ceiling exceeded, incorrect department classification)..."
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setRejectingItem(null)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
