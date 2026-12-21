import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AlertCircle, Loader2, LogOut, RefreshCw } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { InstallAppView } from './components/InstallAppView';
import { LoginView } from './components/LoginView';
import { ResidentFormView } from './components/ResidentFormView';
import { SearchResidentsView } from './components/SearchResidentsView';
import { TopBar, type AppRoute } from './components/TopBar';
import { VillageProfileView } from './components/VillageProfileView';
import { usePWAInstall } from './hooks/usePWAInstall';
import { supabase } from './lib/supabase';
import {
  EXECUTIVE_POSITIONS,
  type VillageExecutive,
  type VillageProfile,
} from './types/register';

export default function App() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [session, setSession] = useState<Session | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  // Remembered in memory for the current session only; resets on logout / next login
  const [installStepDismissed, setInstallStepDismissed] = useState(false);

  const [checkingProfile, setCheckingProfile] = useState(false);
  const [profileChecked, setProfileChecked] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [villageProfile, setVillageProfile] = useState<VillageProfile | null>(null);
  const [villageExecutives, setVillageExecutives] = useState<VillageExecutive[]>([]);

  // In-memory cache for the active session so token refreshes never re-check or flash the profile page
  const profileCacheRef = useRef<{
    loaded: boolean;
    profile: VillageProfile | null;
    executives: VillageExecutive[];
  }>({
    loaded: false,
    profile: null,
    executives: [],
  });

  const [currentRoute, setCurrentRoute] = useState<AppRoute>('dashboard');

  const [totalResidents, setTotalResidents] = useState<number | null>(null);
  const [loadingCount, setLoadingCount] = useState(false);
  const [countError, setCountError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setCheckingAuth(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        profileCacheRef.current = { loaded: false, profile: null, executives: [] };
        setInstallStepDismissed(false);
        setCurrentRoute('dashboard');
        setTotalResidents(null);
        setVillageProfile(null);
        setVillageExecutives([]);
        setProfileChecked(false);
        setCheckingProfile(false);
        setProfileError(null);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const fetchVillageProfile = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh && profileCacheRef.current.loaded) {
      setVillageProfile(profileCacheRef.current.profile);
      setVillageExecutives(profileCacheRef.current.executives);
      setProfileChecked(true);
      setCheckingProfile(false);
      return;
    }

    setCheckingProfile(true);
    setProfileError(null);
    try {
      const { data: profileRows, error: profileErr } = await supabase
        .from('village_profile')
        .select('*')
        .limit(1);

      if (profileErr) {
        throw new Error(profileErr.message);
      }

      const loadedProfile =
        profileRows && profileRows.length > 0
          ? (profileRows[0] as VillageProfile)
          : null;

      if (!loadedProfile) {
        profileCacheRef.current = { loaded: true, profile: null, executives: [] };
        setVillageProfile(null);
        setVillageExecutives([]);
        setProfileChecked(true);
        return;
      }

      let orderedExecs: VillageExecutive[] = [];
      if (loadedProfile.id) {
        const { data: execData, error: execErr } = await supabase
          .from('village_executives')
          .select('*')
          .eq('profile_id', loadedProfile.id);

        if (execErr) {
          throw new Error(execErr.message);
        }

        const rawExecs = (execData as VillageExecutive[]) || [];
        const ordered = EXECUTIVE_POSITIONS.map((pos) =>
          rawExecs.find((item) => item.position === pos)
        ).filter((item): item is VillageExecutive => Boolean(item));
        const extras = rawExecs.filter(
          (item) => !(EXECUTIVE_POSITIONS as readonly string[]).includes(item.position)
        );
        orderedExecs = [...ordered, ...extras];
      }

      profileCacheRef.current = {
        loaded: true,
        profile: loadedProfile,
        executives: orderedExecs,
      };
      setVillageProfile(loadedProfile);
      setVillageExecutives(orderedExecs);
      setProfileChecked(true);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Unable to check the village profile.'
      );
      setProfileChecked(true);
    } finally {
      setCheckingProfile(false);
    }
  }, []);

  const hasSession = Boolean(session);

  useEffect(() => {
    if (hasSession && !profileCacheRef.current.loaded) {
      fetchVillageProfile(false);
    }
  }, [hasSession, fetchVillageProfile]);

  const fetchResidentCount = useCallback(async () => {
    if (!session || !villageProfile) return;
    setLoadingCount(true);
    setCountError(null);
    try {
      const { count, error } = await supabase
        .from('residents')
        .select('*', { count: 'exact', head: true });

      if (error) {
        throw new Error(error.message);
      }

      setTotalResidents(count ?? 0);
    } catch (err) {
      setCountError(
        err instanceof Error ? err.message : 'Unable to fetch total number of residents.'
      );
    } finally {
      setLoadingCount(false);
    }
  }, [session, villageProfile]);

  useEffect(() => {
    if (session && villageProfile) {
      fetchResidentCount();
    }
  }, [session, villageProfile, fetchResidentCount]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
      profileCacheRef.current = { loaded: false, profile: null, executives: [] };
      setSession(null);
      setInstallStepDismissed(false);
      setVillageProfile(null);
      setVillageExecutives([]);
      setProfileChecked(false);
      setCheckingProfile(false);
      setProfileError(null);
      setCurrentRoute('dashboard');
    } finally {
      setLoggingOut(false);
    }
  }

  function handleNavigate(route: AppRoute) {
    setCurrentRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col items-center justify-center gap-3 text-[#55605B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#14532D]" />
        <p className="text-sm font-medium">Checking session...</p>
      </div>
    );
  }

  // Nothing else shows until logged in
  if (!session) {
    return <LoginView />;
  }

  // Show full-screen install prompt after login (skipped when already installed / standalone mode)
  if (!isInstalled && !installStepDismissed) {
    return (
      <InstallAppView
        isIOS={isIOS}
        isInstallable={isInstallable}
        onInstall={install}
        onContinue={() => setInstallStepDismissed(true)}
      />
    );
  }

  // Show loading spinner until the shared village profile check completes (prevents flashing the profile page)
  if (!profileChecked || checkingProfile) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col items-center justify-center gap-3 text-[#55605B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#14532D]" />
        <p className="text-sm font-medium">Loading village profile...</p>
      </div>
    );
  }

  // Show error with retry if profile check failed
  if (profileError && !villageProfile) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-md bg-white border border-[#E2DFD7] rounded-2xl p-6 space-y-4">
          <div className="flex items-start gap-3 text-[#991B1B]">
            <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
            <div>
              <h1 className="text-lg font-bold text-[#18201D]">Could not load village profile</h1>
              <p className="text-sm text-[#991B1B] mt-1">{profileError}</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => fetchVillageProfile(true)}
              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Profile gate: block everything else until the shared village profile row exists
  if (!villageProfile) {
    return (
      <VillageProfileView
        existingProfile={null}
        existingExecutives={[]}
        isGateMode
        onSaved={(savedProfile, savedExecs) => {
          profileCacheRef.current = {
            loaded: true,
            profile: savedProfile,
            executives: savedExecs,
          };
          setVillageProfile(savedProfile);
          setVillageExecutives(savedExecs);
          setProfileChecked(true);
          setCurrentRoute('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#18201D]">
      <TopBar
        currentRoute={currentRoute}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />

      {currentRoute === 'dashboard' && (
        <DashboardView
          totalResidents={totalResidents}
          loadingCount={loadingCount}
          countError={countError}
          onRefreshCount={fetchResidentCount}
          onNavigate={handleNavigate}
          userEmail={session.user?.email}
          villageProfile={villageProfile}
        />
      )}

      {currentRoute === 'register' && (
        <ResidentFormView
          villageProfile={villageProfile}
          onSaved={() => {
            fetchResidentCount();
          }}
          onBack={() => handleNavigate('dashboard')}
        />
      )}

      {currentRoute === 'search' && (
        <SearchResidentsView
          villageProfile={villageProfile}
          villageExecutives={villageExecutives}
          onBack={() => handleNavigate('dashboard')}
          onDataChanged={fetchResidentCount}
        />
      )}

      {currentRoute === 'profile' && (
        <VillageProfileView
          existingProfile={villageProfile}
          existingExecutives={villageExecutives}
          isGateMode={false}
          onSaved={(savedProfile, savedExecs) => {
            profileCacheRef.current = {
              loaded: true,
              profile: savedProfile,
              executives: savedExecs,
            };
            setVillageProfile(savedProfile);
            setVillageExecutives(savedExecs);
          }}
          onBack={() => handleNavigate('dashboard')}
        />
      )}
    </div>
  );
}
