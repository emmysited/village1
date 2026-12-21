import { AlertCircle, Building2, RefreshCw, Search, UserPlus, Users } from 'lucide-react';
import type { VillageProfile } from '../types/register';
import type { AppRoute } from './TopBar';

interface DashboardViewProps {
  totalResidents: number | null;
  loadingCount: boolean;
  countError: string | null;
  onRefreshCount: () => void;
  onNavigate: (route: AppRoute) => void;
  userEmail?: string;
  villageProfile: VillageProfile;
}

export function DashboardView({
  totalResidents,
  loadingCount,
  countError,
  onRefreshCount,
  onNavigate,
  userEmail,
  villageProfile,
}: DashboardViewProps) {
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6 sm:space-y-8">
      {/* Summary Header & Total Residents */}
      <section className="bg-white border border-[#E2DFD7] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div>
          <p className="text-sm text-[#55605B]">
            {[
              villageProfile.village,
              villageProfile.parish,
              villageProfile.area_name,
              villageProfile.district,
            ]
              .filter(Boolean)
              .join(' · ')}
            {userEmail ? ` · ${userEmail}` : ''}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#18201D] mt-1">
            Dashboard
          </h1>
          <p className="text-sm sm:text-base text-[#55605B] mt-1">
            Choose an action below to register a person, look up records, or edit your village profile.
          </p>
        </div>

        <div className="bg-[#F4F6F3] border border-[#DCE3DB] rounded-2xl px-6 py-5 flex items-center gap-4 shrink-0">
          <div className="w-12 h-12 rounded-xl bg-[#14532D] text-white flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#55605B]">Total Number of Residents</p>
            {loadingCount ? (
              <p className="text-2xl sm:text-3xl font-bold font-mono text-[#18201D] mt-0.5">
                ...
              </p>
            ) : (
              <p className="text-3xl sm:text-4xl font-bold font-mono text-[#14532D] mt-0.5">
                {totalResidents !== null ? totalResidents.toLocaleString() : '--'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onRefreshCount}
            aria-label="Refresh resident count"
            className="min-h-[44px] min-w-[44px] ml-auto flex items-center justify-center rounded-xl text-[#55605B] hover:text-[#18201D] hover:bg-white transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-5 h-5 ${loadingCount ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </section>

      {countError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 text-sm text-[#991B1B]"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>Could not load total residents: {countError}</span>
        </div>
      )}

      {/* Three Big Action Buttons */}
      <section aria-label="Main actions" className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="group text-left bg-[#14532D] hover:bg-[#166534] active:scale-[0.99] text-white rounded-2xl p-6 sm:p-8 min-h-[152px] flex flex-col justify-between transition-all cursor-pointer shadow-sm"
        >
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center">
            <UserPlus className="w-6 h-6 text-white" />
          </div>
          <div className="mt-6">
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Register Resident
            </h2>
            <p className="text-sm text-white/85 mt-1.5">
              Add a new resident with photo, National ID, and household details.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('search')}
          className="group text-left bg-white hover:bg-[#F5F3EE] active:scale-[0.99] border border-[#D4D0C5] text-[#18201D] rounded-2xl p-6 sm:p-8 min-h-[152px] flex flex-col justify-between transition-all cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-[#EEF2ED] text-[#14532D] flex items-center justify-center">
            <Search className="w-6 h-6" />
          </div>
          <div className="mt-6">
            <h2 className="text-xl sm:text-2xl font-bold text-[#18201D]">
              Search Residents
            </h2>
            <p className="text-sm text-[#55605B] mt-1.5">
              Find by name, NIN, VLG card number, or village. View, edit, update, or print.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="group text-left bg-white hover:bg-[#F5F3EE] active:scale-[0.99] border border-[#D4D0C5] text-[#18201D] rounded-2xl p-6 sm:p-8 min-h-[152px] flex flex-col justify-between transition-all cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-[#EEF2ED] text-[#14532D] flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="mt-6">
            <h2 className="text-xl sm:text-2xl font-bold text-[#18201D]">
              My Village Profile
            </h2>
            <p className="text-sm text-[#55605B] mt-1.5">
              View or edit your village location and all 11 executive members.
            </p>
          </div>
        </button>
      </section>
    </main>
  );
}
