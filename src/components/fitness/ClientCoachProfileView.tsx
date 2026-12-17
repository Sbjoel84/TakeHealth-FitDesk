import React from 'react';
import { useApp } from '../../context/AppContext';
import { UserAvatar } from '../common/UserAvatar';
import {
  Award,
  CheckCircle2,
  Clock,
  Dumbbell,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  Calendar
} from 'lucide-react';

export const ClientCoachProfileView: React.FC = () => {
  const { currentUser, members, users, coachProfiles, setActiveView } = useApp();

  // Resolve active client profile
  const activeClient =
    members.find(
      m =>
        (currentUser.memberId && m.memberNumber === currentUser.memberId) ||
        m.email.toLowerCase() === currentUser.email.toLowerCase()
    ) || members[0];

  // Resolve assigned coach from coachProfiles (readable by members) or workspaceUsers
  const matchedCoach =
    coachProfiles.find(
      c =>
        c.id === activeClient?.trainerId ||
        (activeClient?.trainerName && c.name.toLowerCase() === activeClient.trainerName.toLowerCase())
    ) ||
    users.find(
      u =>
        u.id === activeClient?.trainerId ||
        (activeClient?.trainerName && u.name.toLowerCase() === activeClient.trainerName.toLowerCase())
    ) ||
    coachProfiles[0] ||
    users.find(u => u.role === 'trainer');

  if (!matchedCoach) {
    return (
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
        <h2 className="text-xl font-black text-slate-900 dark:text-white">No Assigned Coach Yet</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your coach profile will appear here once the Super Admin registers and assigns a Coach to your account.
        </p>
        <button
          onClick={() => setActiveView('client-portal')}
          className="rounded-xl bg-[#086938] px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          ← Back to My Portal
        </button>
      </div>
    );
  }

  const coachTitle = matchedCoach.coachTitle || 'Certified Personal Trainer & Wellness Coach';
  const experienceYears = matchedCoach.experienceYears;
  const bioText =
    matchedCoach.bio ||
    `${matchedCoach.name} is your assigned TakeHealth FitDesk coach, supporting your training program, movement mechanics, and body composition tracking.`;
  const philosophy = matchedCoach.philosophy || '';
  const certifications = matchedCoach.certifications || [];
  const specialties = matchedCoach.specialties || (activeClient?.fitnessGoal ? [activeClient.fitnessGoal] : []);
  const studioLocation =
    matchedCoach.studioLocation || 'TakeHealth Global Ltd • B02-B09 Premium Plaza, FCT Nigeria';
  const availableHours = matchedCoach.availableHours || 'By scheduled studio appointment';
  const languages = matchedCoach.languages && matchedCoach.languages.length > 0 ? matchedCoach.languages : ['English'];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            My Assigned Coach
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Official coach biography, qualifications, and training focus for your program
          </p>
        </div>

        <button
          onClick={() => setActiveView('client-portal')}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#82C326] transition-all cursor-pointer"
        >
          ← Back to My Portal
        </button>
      </div>

      {/* Hero Bio Card */}
      <div className="overflow-hidden rounded-3xl border border-emerald-200 dark:border-emerald-800/70 bg-gradient-to-br from-[#0B2A20] via-[#0E3D2E] to-[#086938] p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          <UserAvatar
            name={matchedCoach.name}
            src={matchedCoach.avatarUrl}
            sizeClass="h-28 w-28 sm:h-32 sm:w-32 text-3xl rounded-3xl"
            className="ring-4 ring-[#82C326] shadow-2xl"
          />

          <div className="flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#82C326] px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#086938]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Your Assigned Coach
              </span>
              {experienceYears !== undefined && experienceYears > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold text-emerald-100">
                  {experienceYears}+ Years Experience
                </span>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-white">
              {matchedCoach.name}
            </h2>
            <p className="text-sm font-semibold text-emerald-100/90">
              {coachTitle} • {matchedCoach.departmentName || 'Fitness & Wellness'}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-emerald-100/85">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#82C326]" />
                {studioLocation}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#82C326]" />
                {availableHours}
              </span>
              {matchedCoach.email && (
                <span className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#82C326]" />
                  {matchedCoach.email}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bio Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-3">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-4.5 w-4.5 text-[#086938] dark:text-[#82C326]" />
              <span>Coach Biography</span>
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {bioText}
            </p>

            {philosophy && (
              <div className="mt-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/30 p-4">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#086938] dark:text-[#82C326]">
                  Coaching Philosophy
                </p>
                <p className="mt-1 text-xs sm:text-sm italic font-medium text-slate-800 dark:text-slate-200">
                  "{philosophy}"
                </p>
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Dumbbell className="h-4.5 w-4.5 text-[#086938] dark:text-[#82C326]" />
              <span>Training Specialties</span>
            </h3>
            {specialties.length === 0 ? (
              <p className="text-xs text-slate-400">No training specialties listed yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {specialties.map(spec => (
                  <div
                    key={spec}
                    className="flex items-center gap-2.5 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 text-xs font-bold text-slate-800 dark:text-slate-200"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#086938] dark:text-[#82C326] shrink-0" />
                    <span>{spec}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="h-4.5 w-4.5 text-amber-500" />
              <span>Certifications & Accreditations</span>
            </h3>
            {certifications.length === 0 ? (
              <p className="text-xs text-slate-400">No certifications added to this coach profile yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {certifications.map(cert => (
                  <li
                    key={cert}
                    className="flex items-start gap-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-100 dark:border-slate-800"
                  >
                    <Award className="h-4 w-4 text-[#086938] dark:text-[#82C326] shrink-0 mt-0.5" />
                    <span>{cert}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-3">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="h-4.5 w-4.5 text-[#086938] dark:text-[#82C326]" />
              <span>Your Program Alignment</span>
            </h3>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Your Fitness Goal:</span>
                <strong className="text-slate-900 dark:text-white">{activeClient?.fitnessGoal || '—'}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Active Plan:</span>
                <strong className="text-[#086938] dark:text-[#82C326]">{activeClient?.currentPlanName || '—'}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Languages:</span>
                <strong className="text-slate-800 dark:text-slate-200">{languages.join(', ')}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
