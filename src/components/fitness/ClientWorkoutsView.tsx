import React from 'react';
import { useApp } from '../../context/AppContext';
import { Dumbbell, Calendar, Clock, CheckCircle2, Flame } from 'lucide-react';

export const ClientWorkoutsView: React.FC = () => {
  const { currentUser, members, workouts, setActiveView } = useApp();

  const member =
    members.find(
      m =>
        (currentUser.memberId && m.memberNumber === currentUser.memberId) ||
        m.email.toLowerCase() === currentUser.email.toLowerCase()
    ) || members[0];

  if (!member) {
    return (
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
        <h2 className="text-lg font-black text-slate-900 dark:text-white">No Client Profile Active</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your workout sessions will appear here once your coach onboards your client account.
        </p>
      </div>
    );
  }

  const myWorkouts = workouts.filter(
    w =>
      w.memberId === member.id ||
      w.memberName.toLowerCase() === member.fullName.toLowerCase()
  );

  const displayWorkouts = myWorkouts;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            My Workout Program
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Personal training splits &amp; completed routines assigned to {member.fullName}
          </p>
        </div>

        <button
          onClick={() => setActiveView('client-portal')}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#82C326] transition-all cursor-pointer"
        >
          ← Back to My Portal
        </button>
      </div>

      {displayWorkouts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500 dark:text-slate-400">
          No workouts assigned yet. Sessions logged by {member.trainerName || 'your coach'} will sync here automatically.
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {displayWorkouts.map(w => (
          <div
            key={w.id}
            className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-emerald-100 dark:bg-emerald-950 p-3 text-[#086938] dark:text-[#82C326]">
                  <Dumbbell className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">{w.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {w.type} • Coach: {member.trainerName || w.trainerName}
                  </p>
                </div>
              </div>

              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                  w.completed
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                    : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                }`}
              >
                {w.completed ? 'Completed' : 'Scheduled'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[#086938] dark:text-[#82C326]" />
                {w.date}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#086938] dark:text-[#82C326]" />
                {w.time} ({w.durationMinutes} mins)
              </span>
              <span className="flex items-center gap-1">
                <Flame className="h-3.5 w-3.5 text-orange-500" />
                Goal: {member.fitnessGoal}
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 px-4">
              {w.exercises.map((ex, i) => (
                <div key={i} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#086938] dark:text-[#82C326]" />
                    {ex.name}
                  </span>
                  <span className="font-mono font-bold text-slate-600 dark:text-slate-300">
                    {ex.sets} × {ex.reps} {ex.weight ? `@ ${ex.weight}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
};
