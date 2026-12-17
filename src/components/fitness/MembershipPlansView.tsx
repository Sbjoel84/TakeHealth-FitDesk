import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Plus,
  Check,
  Crown,
  X
} from 'lucide-react';

export const MembershipPlansView: React.FC = () => {
  const { plans, members, addMembershipPlan } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);

  // New plan form
  const [name, setName] = useState('');
  const [price, setPrice] = useState(25000);
  const [cycleDays, setCycleDays] = useState(28);
  const [description, setDescription] = useState('');
  const [features, setFeatures] = useState('Full Gym Access, Locker Access, Assessment Tracking');

  const handleAddPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addMembershipPlan({
      name: name.trim(),
      price: Number(price) || 0,
      cycleDays: Number(cycleDays) || 28,
      description: description.trim() || 'TakeHealth membership subscription plan',
      features: features
        .split(',')
        .map(f => f.trim())
        .filter(Boolean),
      color: '#15803D'
    });
    setName('');
    setDescription('');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Membership Plans &amp; Subscriptions
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configurable cycle durations, pricing, privileges, and live member counts
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534] shadow-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Plan</span>
        </button>
      </div>

      {/* Plans Grid */}
      {plans.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <Crown className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-extrabold text-slate-800 dark:text-white">
            No membership plans configured yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click "Add Plan" above or initialize default clinic plans in Platform Settings.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plans.map(plan => {
            const enrolledCount = members.filter(m => m.currentPlanId === plan.id).length;
            return (
              <div
                key={plan.id}
                className="flex flex-col justify-between rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-xs"
                        style={{ backgroundColor: plan.color || '#15803D' }}
                      >
                        <Crown className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-lg font-black text-slate-900 dark:text-white">{plan.name}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                          {plan.cycleDays} Days Cycle • {enrolledCount} enrolled {enrolledCount === 1 ? 'member' : 'members'}
                        </p>
                      </div>
                    </div>

                    <span className="text-xl font-black text-slate-900 dark:text-white">
                      ₦{plan.price.toLocaleString()}
                    </span>
                  </div>

                  <p className="mt-4 text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                    {plan.description}
                  </p>

                  {/* Feature Checklist */}
                  <div className="mt-4 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                    {plan.features.map((feat, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950 text-[#15803D] dark:text-[#82C326]">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#15803D] dark:text-[#82C326]">
                    <span className="h-2 w-2 rounded-full bg-[#8CE024]" /> Active in Reception Kiosk
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {plan.isActive ? 'Live' : 'Archived'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Plan Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Add New Membership Plan</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddPlan} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Plan Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Executive Wellness Pass"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold text-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Price (₦)</label>
                  <input
                    type="number"
                    min="0"
                    value={price}
                    onChange={e => setPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold text-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Duration (Days)</label>
                  <input
                    type="number"
                    min="1"
                    value={cycleDays}
                    onChange={e => setCycleDays(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Summary of plan coverage..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold text-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Features (comma separated)
                </label>
                <input
                  type="text"
                  value={features}
                  onChange={e => setFeatures(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold text-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white hover:bg-[#166534] cursor-pointer"
                >
                  Create Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
