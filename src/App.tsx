import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Loader2 } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { Lc1UpdatesView } from './components/Lc1UpdatesView';
import { LoginView } from './components/LoginView';
import { ResidentFormView } from './components/ResidentFormView';
import { SearchResidentsView } from './components/SearchResidentsView';
import { TopBar, type AppRoute } from './components/TopBar';
import { supabase } from './lib/supabase';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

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
        setCurrentRoute('dashboard');
        setTotalResidents(null);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const fetchResidentCount = useCallback(async () => {
    if (!session) return;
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
  }, [session]);

  useEffect(() => {
    if (session) {
      fetchResidentCount();
    }
  }, [session, fetchResidentCount]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
      setSession(null);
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
        />
      )}

      {currentRoute === 'register' && (
        <ResidentFormView
          onSaved={() => {
            fetchResidentCount();
          }}
          onBack={() => handleNavigate('dashboard')}
        />
      )}

      {currentRoute === 'search' && (
        <SearchResidentsView
          onBack={() => handleNavigate('dashboard')}
          onDataChanged={fetchResidentCount}
        />
      )}

      {currentRoute === 'lc_updates' && (
        <Lc1UpdatesView onBack={() => handleNavigate('dashboard')} />
      )}
    </div>
  );
}
