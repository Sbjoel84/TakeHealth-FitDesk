import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  UserPlus,
  Briefcase,
  Receipt,
  X
} from 'lucide-react';
import { RequestType } from '../../types';
import {
  ClientOnboardingAssessmentForm,
  ClientOnboardingSubmission
} from '../fitness/ClientOnboardingAssessmentForm';

interface QuickActionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({ isOpen, onClose }) => {
  const {
    plans,
    members,
    departments,
    registerMember,
    createRequest,
    submitExpense,
    currentUser
  } = useApp();

  const [activeTab, setActiveTab] = useState<'member' | 'request' | 'expense'>('member');

  // Form states - Request
  const [reqTitle, setReqTitle] = useState('');
  const [reqDept, setReqDept] = useState(departments[0]?.id || '');
  const [reqType, setReqType] = useState<RequestType>('Equipment');
  const [reqPriority, setReqPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('Medium');
  const [reqReason, setReqReason] = useState('');
  const [reqCost, setReqCost] = useState(50000);
  const [reqService, setReqService] = useState<'Procurement' | 'Facilities' | 'Finance' | 'Administration'>('Procurement');

  // Form states - Expense
  const [expPurpose, setExpPurpose] = useState('');
  const [expAmount, setExpAmount] = useState(25000);
  const [expCategory, setExpCategory] = useState<'Equipment' | 'Supplies' | 'Maintenance' | 'Utilities' | 'Staff' | 'Marketing'>('Supplies');
  const [expSupplier, setExpSupplier] = useState('');

  if (!isOpen) return null;

  const handleCreateMember = ({ memberData }: ClientOnboardingSubmission) => {
    registerMember(memberData);
    onClose();
  };

  const handleCreateRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqTitle) return;
    const dept = departments.find(d => d.id === reqDept) || departments[0];
    createRequest({
      title: reqTitle,
      departmentId: dept.id,
      departmentName: dept.name,
      requesterName: currentUser.name,
      requesterEmail: currentUser.email,
      ownerName: currentUser.name,
      type: reqType,
      businessReason: reqReason || 'Operational necessity for department productivity.',
      priority: reqPriority,
      desiredDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      estimatedCost: Number(reqCost),
      specification: reqTitle,
      assignedSharedService: reqService
    });
    onClose();
  };

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expPurpose) return;
    const dept = departments[0];
    submitExpense({
      departmentId: dept.id,
      departmentName: dept.name,
      amount: Number(expAmount),
      currency: 'NGN',
      category: expCategory,
      date: new Date().toISOString().split('T')[0],
      purpose: expPurpose,
      supplier: expSupplier || 'Local Vendor Nigeria'
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className={`relative w-full overflow-hidden rounded-2xl bg-white dark:bg-slate-900 shadow-2xl transition-all ${
          activeTab === 'member' ? 'max-w-5xl max-h-[94vh] flex flex-col' : 'max-w-xl'
        }`}
      >
        {/* Header Tabs */}
        <div className="border-b border-slate-200 bg-slate-50 px-6 pt-4 pb-3">
          <div className="flex items-center justify-between pb-3">
            <h3 className="text-base font-bold text-slate-800">Quick Action Center</h3>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('member')}
              className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                activeTab === 'member'
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Register Member</span>
            </button>

            <button
              onClick={() => setActiveTab('request')}
              className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                activeTab === 'request'
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>Service Request</span>
            </button>

            <button
              onClick={() => setActiveTab('expense')}
              className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                activeTab === 'expense'
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              <span>Log Expense</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Member Onboarding & 12-Section TakeHealth Fitness Assessment Form */}
        {activeTab === 'member' && (
          <div className="overflow-y-auto p-6">
            <ClientOnboardingAssessmentForm
              plans={plans}
              assessorName={currentUser.name}
              assessorId={currentUser.role === 'trainer' ? currentUser.id : undefined}
              existingMemberCount={members.length}
              submitLabel="Register Client, Save Assessment & Issue QR Pass"
              onCancel={onClose}
              onSubmit={handleCreateMember}
            />
          </div>
        )}

        {/* Tab 2: Service Request */}
        {activeTab === 'request' && (
          <form onSubmit={handleCreateRequest} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Request Title *</label>
              <input
                type="text"
                required
                placeholder="e.g. 5x Hex Dumbbell Sets 15kg - 25kg"
                value={reqTitle}
                onChange={e => setReqTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Department</label>
                <select
                  value={reqDept}
                  onChange={e => setReqDept(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                >
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={reqType}
                  onChange={e => setReqType(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                >
                  <option value="Equipment">Equipment</option>
                  <option value="Consumables">Consumables</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Service">Service</option>
                  <option value="Facility">Facility</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Route to Shared Service</label>
                <select
                  value={reqService}
                  onChange={e => setReqService(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                >
                  <option value="Procurement">Procurement</option>
                  <option value="Facilities">Facilities</option>
                  <option value="Finance">Finance</option>
                  <option value="Administration">Administration</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Estimated Budget (₦)</label>
                <input
                  type="number"
                  value={reqCost}
                  onChange={e => setReqCost(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Business Reason</label>
              <textarea
                rows={2}
                value={reqReason}
                onChange={e => setReqReason(e.target.value)}
                placeholder="Explain why this request is required for operations..."
                className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white hover:bg-[#166534] shadow-sm"
              >
                Submit Request
              </button>
            </div>
          </form>
        )}

        {/* Tab 3: Expense */}
        {activeTab === 'expense' && (
          <form onSubmit={handleCreateExpense} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Expense Purpose *</label>
              <input
                type="text"
                required
                placeholder="e.g. Water dispenser refill bottles for member gym floor"
                value={expPurpose}
                onChange={e => setExpPurpose(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₦) *</label>
                <input
                  type="number"
                  required
                  value={expAmount}
                  onChange={e => setExpAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={expCategory}
                  onChange={e => setExpCategory(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                >
                  <option value="Equipment">Equipment</option>
                  <option value="Supplies">Supplies</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Staff">Staff</option>
                  <option value="Marketing">Marketing</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Vendor / Supplier</label>
              <input
                type="text"
                placeholder="e.g. Cway Water Bottling Services Lagos"
                value={expSupplier}
                onChange={e => setExpSupplier(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white hover:bg-[#166534] shadow-sm"
              >
                Submit Expense Claim
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
