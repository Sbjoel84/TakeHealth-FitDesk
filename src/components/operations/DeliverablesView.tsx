import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Plus, X, CheckSquare } from 'lucide-react';
import { Deliverable } from '../../types';

export const DeliverablesView: React.FC = () => {
  const { currentUser, deliverables, addDeliverable, updateDeliverableProgress, departments } = useApp();
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [showAddModal, setShowAddModal] = useState(false);

  // New deliverable form
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [deptId, setDeptId] = useState(departments[0]?.id || '');
  const [owner, setOwner] = useState(currentUser.name || '');
  const [priority, setPriority] = useState<Deliverable['priority']>('Medium');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [dod, setDod] = useState('');

  useEffect(() => {
    if (!deptId && departments[0]?.id) {
      setDeptId(departments[0].id);
    }
  }, [departments, deptId]);

  useEffect(() => {
    if (!owner && currentUser.name) {
      setOwner(currentUser.name);
    }
  }, [currentUser.name, owner]);

  const handleCreateDeliverable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const dept = departments.find(d => d.id === deptId);
    addDeliverable({
      title: title.trim(),
      description: desc.trim() || 'Operational milestone deliverable',
      departmentId: dept?.id || deptId || 'dept-general',
      departmentName: dept?.name || currentUser.departmentName || 'General Operations',
      ownerName: owner.trim() || currentUser.name,
      priority,
      dueDate,
      definitionOfDone: dod.trim() || 'Verified complete and reviewed by department lead'
    });
    setTitle('');
    setDesc('');
    setDod('');
    setShowAddModal(false);
  };

  const filtered = deliverables.filter(d => {
    if (filterStatus !== 'All' && d.status !== filterStatus) return false;
    return true;
  });

  const getStatusBadge = (status: Deliverable['status']) => {
    switch (status) {
      case 'Complete':
        return 'bg-emerald-100 text-emerald-800';
      case 'In Progress':
        return 'bg-blue-100 text-blue-800';
      case 'Due Soon':
        return 'bg-amber-100 text-amber-800';
      case 'Overdue':
        return 'bg-rose-100 text-rose-800';
      case 'Blocked':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Deliverables &amp; Task Accountability ("My Work")
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Department milestones, progress tracking, and verifiable definition of done (DoD)
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534] shadow-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Deliverable</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 overflow-x-auto">
        {(['All', 'Not Started', 'In Progress', 'Due Soon', 'Complete'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setFilterStatus(tab)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all shrink-0 cursor-pointer ${
              filterStatus === tab
                ? 'bg-[#15803D] text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Deliverables Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <CheckSquare className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-extrabold text-slate-800 dark:text-white">
            No deliverables in this view yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create a department deliverable to assign ownership, track progress, and enforce definition of done.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(del => (
            <div
              key={del.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs hover:border-emerald-300 transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${getStatusBadge(del.status)}`}>
                    {del.status}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-slate-400">
                    Due: {del.dueDate}
                  </span>
                </div>

                <h3 className="mt-2 text-sm font-extrabold text-slate-900 dark:text-white">{del.title}</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{del.description}</p>

                {/* Definition of Done */}
                <div className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 border border-slate-100 dark:border-slate-800 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300 text-[10px] uppercase">
                    Definition of Done:
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">{del.definitionOfDone}</p>
                </div>

                {/* Progress Slider */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-600 dark:text-slate-300">Completion</span>
                    <span className="text-[#15803D] dark:text-[#82C326]">{del.progress}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={del.progress}
                    onChange={e => updateDeliverableProgress(del.id, Number(e.target.value))}
                    className="w-full accent-[#15803D] cursor-pointer"
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Owner: <strong className="text-slate-800 dark:text-slate-200">{del.ownerName}</strong> ({del.departmentName})
                </span>
                <button
                  onClick={() => updateDeliverableProgress(del.id, 100, 'Complete')}
                  className="rounded-lg bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 font-bold text-[#15803D] dark:text-[#82C326] hover:bg-emerald-100 cursor-pointer"
                >
                  Mark 100% Done
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Deliverable Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Create Department Deliverable</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDeliverable} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Deliverable Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Monthly Studio Equipment Safety Inspection"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Department</label>
                  <select
                    value={deptId}
                    onChange={e => setDeptId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 font-semibold text-slate-900 dark:text-white"
                  >
                    {departments.length === 0 ? (
                      <option value="dept-general">General Operations</option>
                    ) : (
                      departments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Owner Name</label>
                  <input
                    type="text"
                    required
                    value={owner}
                    onChange={e => setOwner(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={e => setPriority(e.target.value as Deliverable['priority'])}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={desc}
                  onChange={e => setDesc(e.target.value)}
                  placeholder="Scope and context of this milestone..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Definition of Done (DoD)</label>
                <input
                  type="text"
                  value={dod}
                  onChange={e => setDod(e.target.value)}
                  placeholder="e.g. Checklist signed off and uploaded to Super Admin"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl px-4 py-2 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#15803D] px-5 py-2 font-bold text-white hover:bg-[#166534] cursor-pointer"
                >
                  Save Deliverable
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
