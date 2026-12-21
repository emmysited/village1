import { ArrowLeft, LogOut } from 'lucide-react';

export type AppRoute = 'dashboard' | 'register' | 'search' | 'profile';

interface TopBarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
  loggingOut: boolean;
  isReadOnly?: boolean;
}

export function TopBar({
  currentRoute,
  onNavigate,
  onLogout,
  loggingOut,
  isReadOnly = false,
}: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-[#E2DFD7]">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand or Mobile Back */}
        <div className="flex items-center gap-2 min-w-0">
          {currentRoute !== 'dashboard' && (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              aria-label="Back to Dashboard"
              className="md:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#18201D] hover:bg-[#F1EFE9] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-left font-display font-bold text-base sm:text-lg text-[#18201D] truncate whitespace-nowrap cursor-pointer"
          >
            National Village Residents&apos; Data Register
          </button>
        </div>

        {/* Zone 2: Desktop concise nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#55605B]">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              currentRoute === 'dashboard'
                ? 'border-[#14532D] text-[#18201D] font-semibold'
                : 'border-transparent hover:text-[#18201D]'
            }`}
          >
            Dashboard
          </button>
          {!isReadOnly && (
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentRoute === 'register'
                  ? 'border-[#14532D] text-[#18201D] font-semibold'
                  : 'border-transparent hover:text-[#18201D]'
              }`}
            >
              Register Resident
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              currentRoute === 'search'
                ? 'border-[#14532D] text-[#18201D] font-semibold'
                : 'border-transparent hover:text-[#18201D]'
            }`}
          >
            Search Residents
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              currentRoute === 'profile'
                ? 'border-[#14532D] text-[#18201D] font-semibold'
                : 'border-transparent hover:text-[#18201D]'
            }`}
          >
            My Village Profile
          </button>
        </nav>

        {/* Zone 3: Single Logout action */}
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60"
        >
          <LogOut className="w-4 h-4" />
          <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
        </button>
      </div>
    </header>
  );
}
