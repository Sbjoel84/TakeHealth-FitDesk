import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  Building2,
  Users,
  Briefcase,
  DollarSign,
  Layers,
  ChevronRight
} from 'lucide-react';

export const DepartmentsView: React.FC = () => {
  const { departments, setActiveView } = useApp();

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Departments & Shared Services
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Service departments (Fitness, Spa, Dental, Nutrition) and shared operational functions
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {departments.map(dept => (
          <div
            key={dept.id}
            className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all"
          >
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#15803D] uppercase">
                    {dept.isSharedService ? 'Shared Service' : 'Service Department'}
                  </span>
                  <h3 className="mt-2 text-lg font-black text-slate-900">{dept.name}</h3>
                </div>
                <div className="rounded-2xl bg-slate-100 p-2.5 text-slate-600">
                  <Building2 className="h-5 w-5" />
                </div>
              </div>

              <p className="mt-2 text-xs text-slate-600 leading-relaxed">{dept.description}</p>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Department Lead</span>
                  <p className="font-extrabold text-slate-900">{dept.leadName}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Staff Count</span>
                  <p className="font-extrabold text-slate-900">{dept.staffCount} Team Members</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Monthly Budget</span>
                  <p className="font-extrabold text-slate-900">₦{dept.monthlyBudget.toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Active Requests</span>
                  <p className="font-extrabold text-[#15803D]">{dept.openRequestsCount} Open</p>
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3 flex justify-between items-center text-xs">
              <span className="text-slate-400 font-mono text-[11px]">{dept.id}</span>
              <button
                onClick={() => setActiveView('requests')}
                className="font-bold text-[#15803D] hover:underline"
              >
                View Department Requisitions →
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
