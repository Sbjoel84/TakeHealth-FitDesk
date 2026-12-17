import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Briefcase,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquare,
  ArrowRight,
  Send,
  X
} from 'lucide-react';
import { RequestStatus, RequestType } from '../../types';

export const RequestsServiceDesk: React.FC = () => {
  const {
    requests,
    updateRequestStatus,
    setIsQuickActionModalOpen,
    currentUser
  } = useApp();

  const [selectedReqId, setSelectedReqId] = useState<string | null>(requests[0]?.id || null);
  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [newComment, setNewComment] = useState('');

  const selectedRequest = requests.find(r => r.id === selectedReqId) || requests[0];

  const filteredRequests = requests.filter(r => {
    if (filterDept !== 'All' && r.departmentName !== filterDept) return false;
    if (filterStatus !== 'All' && r.status !== filterStatus) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.requesterName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedRequest) return;
    updateRequestStatus(selectedRequest.id, selectedRequest.status, newComment);
    setNewComment('');
  };

  const getStatusBadge = (status: RequestStatus) => {
    switch (status) {
      case 'Approved':
      case 'Complete':
      case 'Fulfilled':
        return 'bg-emerald-100 text-emerald-800';
      case 'In Review':
      case 'In Progress':
        return 'bg-blue-100 text-blue-800';
      case 'Rejected':
        return 'bg-rose-100 text-rose-800';
      case 'Needs Information':
        return 'bg-amber-100 text-amber-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Operations Service Desk
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Inter-departmental requisitions, procurement workflows & facilities work orders
          </p>
        </div>

        <button
          onClick={() => setIsQuickActionModalOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534] shadow-xs"
        >
          <Plus className="h-4 w-4" />
          <span>New Service Request</span>
        </button>
      </div>

      {/* Main 2-column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Tickets List (5 cols) */}
        <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col h-[750px]">
          {/* Search & Filters */}
          <div className="space-y-2 pb-3 border-b border-slate-100">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search requests..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs font-medium focus:outline-none focus:border-[#15803D]"
              />
            </div>

            <div className="flex gap-2">
              <select
                value={filterDept}
                onChange={e => setFilterDept(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 p-1.5 text-[11px] font-bold text-slate-700"
              >
                <option value="All">All Departments</option>
                <option value="Fitness & Wellness">Fitness & Wellness</option>
                <option value="Spa & Recovery">Spa & Recovery</option>
                <option value="Dental Clinic">Dental Clinic</option>
                <option value="Nutrition & Dietetics">Nutrition & Dietetics</option>
              </select>

              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 p-1.5 text-[11px] font-bold text-slate-700"
              >
                <option value="All">All Statuses</option>
                <option value="In Review">In Review</option>
                <option value="Approved">Approved</option>
                <option value="In Progress">In Progress</option>
                <option value="Submitted">Submitted</option>
              </select>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 pt-2 space-y-1">
            {filteredRequests.map(req => {
              const isSelected = selectedRequest?.id === req.id;
              return (
                <div
                  key={req.id}
                  onClick={() => setSelectedReqId(req.id)}
                  className={`cursor-pointer rounded-2xl p-3 transition-all ${
                    isSelected
                      ? 'border border-[#15803D] bg-emerald-50/50 shadow-xs'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono font-bold text-slate-500">{req.id}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${getStatusBadge(req.status)}`}>
                      {req.status}
                    </span>
                  </div>

                  <h4 className="mt-1 text-xs font-extrabold text-slate-900 line-clamp-1">
                    {req.title}
                  </h4>

                  <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                    <span>{req.departmentName}</span>
                    <span className="font-black text-slate-700">₦{req.estimatedCost.toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Ticket Detail & State Machine (7 cols) */}
        {selectedRequest && (
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between h-[750px] overflow-y-auto">
            <div>
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-400">
                      {selectedRequest.id}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${getStatusBadge(selectedRequest.status)}`}>
                      {selectedRequest.status}
                    </span>
                    <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                      {selectedRequest.priority} Priority
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-slate-900 mt-1">
                    {selectedRequest.title}
                  </h3>
                </div>

                <div className="text-right">
                  <span className="text-xs text-slate-400">Estimated Budget</span>
                  <p className="text-xl font-black text-slate-900">
                    ₦{selectedRequest.estimatedCost.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* State Machine Transition Buttons */}
              <div className="my-4 flex flex-wrap items-center gap-2 border-b border-slate-100 pb-4">
                <span className="text-xs font-bold text-slate-500 mr-2">Transition State:</span>
                <button
                  onClick={() => updateRequestStatus(selectedRequest.id, 'Approved', 'Approved by authorized reviewer.')}
                  className="rounded-xl bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#166534]"
                >
                  ✓ Approve
                </button>
                <button
                  onClick={() => updateRequestStatus(selectedRequest.id, 'In Progress', 'Work commenced by shared service team.')}
                  className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  In Progress
                </button>
                <button
                  onClick={() => updateRequestStatus(selectedRequest.id, 'Fulfilled', 'Procured and delivered to department.')}
                  className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  Mark Fulfilled
                </button>
                <button
                  onClick={() => updateRequestStatus(selectedRequest.id, 'Rejected', 'Budget rejected by management.')}
                  className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Reject
                </button>
              </div>

              {/* Meta details */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 rounded-2xl p-4 my-4">
                <div>
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Department</span>
                  <p className="font-extrabold text-slate-800">{selectedRequest.departmentName}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Requester</span>
                  <p className="font-extrabold text-slate-800">{selectedRequest.requesterName}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Shared Service</span>
                  <p className="font-extrabold text-slate-800">{selectedRequest.assignedSharedService}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Desired By</span>
                  <p className="font-extrabold text-slate-800">{selectedRequest.desiredDate}</p>
                </div>
              </div>

              {/* Business Reason */}
              <div className="space-y-1 my-3 text-xs">
                <span className="font-bold text-slate-500 uppercase text-[10px]">Business Reason</span>
                <p className="rounded-xl border border-slate-200 p-3 text-slate-700 bg-white leading-relaxed">
                  {selectedRequest.businessReason}
                </p>
              </div>

              {/* Technical Specifications */}
              <div className="space-y-1 my-3 text-xs">
                <span className="font-bold text-slate-500 uppercase text-[10px]">Specification / Scope</span>
                <p className="rounded-xl border border-slate-200 p-3 text-slate-700 bg-white leading-relaxed">
                  {selectedRequest.specification}
                </p>
              </div>

              {/* Audit Comments Stream */}
              <div className="space-y-3 mt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Audit Activity & Notes ({selectedRequest.comments.length})
                </h4>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedRequest.comments.map(c => (
                    <div key={c.id} className="rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div className="flex justify-between items-center text-[10px] text-slate-400">
                        <span className="font-bold text-slate-700">{c.author} ({c.role})</span>
                        <span>{c.timestamp}</span>
                      </div>
                      <p className="text-slate-600 mt-1">{c.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Comment Form */}
            <form onSubmit={handleAddComment} className="flex gap-2 pt-4 border-t border-slate-100">
              <input
                type="text"
                placeholder="Add audit note or reply..."
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#15803D]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534]"
              >
                Post
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
