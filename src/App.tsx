import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AlertCircle, Loader2, LogOut, RefreshCw } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { InstallAppView } from './components/InstallAppView';
import { TERMS_VERSION } from './components/LegalContent';
import { LegalFooter, type LegalDoc } from './components/LegalFooter';
import { LegalPageView } from './components/LegalPageView';
import { LoginView } from './components/LoginView';
import { ResidentFormView } from './components/ResidentFormView';
import { SearchResidentsView } from './components/SearchResidentsView';
import { SubscriptionModal } from './components/SubscriptionModal';
import { TermsAcceptanceView } from './components/TermsAcceptanceView';
import { TopBar, type AppRoute } from './components/TopBar';
import { VillageProfileView } from './components/VillageProfileView';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  evaluateSubscription,
  type SubscriptionRecord,
  type SubscriptionStatus,
} from './lib/subscription';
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

  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDoc | null>(null);

  // Terms acceptance gate state (checked immediately after login, before anything else)
  const [checkingTerms, setCheckingTerms] = useState(false);
  const [termsChecked, setTermsChecked] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const termsCacheRef = useRef<{ userId: string | null; accepted: boolean }>({
    userId: null,
    accepted: false,
  });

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

  // Subscription state (read-only from table `subscription`, checked on every login & app open)
  const [checkingSubscription, setCheckingSubscription] = useState(false);
  const [subscriptionChecked, setSubscriptionChecked] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus>(() =>
    evaluateSubscription(null)
  );
  const [expiredPopupDismissed, setExpiredPopupDismissed] = useState(false);
  const [reminderPopupDismissed, setReminderPopupDismissed] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [paymentNotConfirmed, setPaymentNotConfirmed] = useState(false);
  const [paymentCheckError, setPaymentCheckError] = useState<string | null>(null);
  const subscriptionFetchedForUserRef = useRef<string | null>(null);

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
        termsCacheRef.current = { userId: null, accepted: false };
        profileCacheRef.current = { loaded: false, profile: null, executives: [] };
        subscriptionFetchedForUserRef.current = null;
        setTermsChecked(false);
        setTermsAccepted(false);
        setCheckingTerms(false);
        setTermsError(null);
        setInstallStepDismissed(false);
        setCurrentRoute('dashboard');
        setTotalResidents(null);
        setVillageProfile(null);
        setVillageExecutives([]);
        setProfileChecked(false);
        setCheckingProfile(false);
        setProfileError(null);
        setCheckingSubscription(false);
        setSubscriptionChecked(false);
        setSubscriptionStatus(evaluateSubscription(null));
        setExpiredPopupDismissed(false);
        setReminderPopupDismissed(false);
        setCheckingPayment(false);
        setPaymentNotConfirmed(false);
        setPaymentCheckError(null);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id ?? null;

  const fetchTermsAcceptance = useCallback(async (forceRefresh = false) => {
    if (!userId) return;

    if (!forceRefresh && termsCacheRef.current.userId === userId && termsCacheRef.current.accepted) {
      setTermsAccepted(true);
      setTermsChecked(true);
      setCheckingTerms(false);
      return;
    }

    setCheckingTerms(true);
    setTermsError(null);
    try {
      const { data, error } = await supabase
        .from('terms_acceptance')
        .select('terms_version')
        .eq('user_id', userId)
        .eq('terms_version', TERMS_VERSION)
        .limit(1);

      if (error) {
        throw new Error(error.message);
      }

      const accepted = Boolean(data && data.length > 0);
      termsCacheRef.current = { userId, accepted };
      setTermsAccepted(accepted);
      setTermsChecked(true);
    } catch (err) {
      setTermsError(
        err instanceof Error ? err.message : 'Unable to check terms acceptance.'
      );
      setTermsChecked(true);
    } finally {
      setCheckingTerms(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      if (termsCacheRef.current.userId !== userId || !termsCacheRef.current.accepted) {
        fetchTermsAcceptance(false);
      }
    }
  }, [userId, fetchTermsAcceptance]);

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

  const fetchSubscription = useCallback(async (reopenPopupIfExpired = false) => {
    setCheckingSubscription(true);
    try {
      const { data, error } = await supabase
        .from('subscription')
        .select('monthly_fee_ugx, paid_until')
        .limit(1);

      if (error) {
        throw new Error(error.message);
      }

      const row =
        data && data.length > 0 ? (data[0] as SubscriptionRecord) : null;
      const nextStatus = evaluateSubscription(row);
      setSubscriptionStatus(nextStatus);
      if (reopenPopupIfExpired && nextStatus.isExpired) {
        setExpiredPopupDismissed(false);
        setPaymentNotConfirmed(false);
        setPaymentCheckError(null);
      }
      if (!nextStatus.isExpired) {
        setPaymentNotConfirmed(false);
        setPaymentCheckError(null);
      }
      setSubscriptionChecked(true);
      return nextStatus;
    } catch {
      // Never write to subscription; gracefully keep app viewable if read fails
      setSubscriptionChecked(true);
      return null;
    } finally {
      setCheckingSubscription(false);
    }
  }, []);

  useEffect(() => {
    if (userId && subscriptionFetchedForUserRef.current !== userId) {
      subscriptionFetchedForUserRef.current = userId;
      fetchSubscription(false);
    }
  }, [userId, fetchSubscription]);

  const handleCheckPayment = useCallback(async () => {
    const previousPaidUntil = subscriptionStatus.paidUntilDate;
    setCheckingPayment(true);
    setPaymentNotConfirmed(false);
    setPaymentCheckError(null);

    try {
      const { data, error } = await supabase
        .from('subscription')
        .select('monthly_fee_ugx, paid_until')
        .limit(1);

      if (error) {
        throw new Error(error.message);
      }

      const row =
        data && data.length > 0 ? (data[0] as SubscriptionRecord) : null;
      const nextStatus = evaluateSubscription(row);
      setSubscriptionStatus(nextStatus);

      const movedForward =
        Boolean(nextStatus.paidUntilDate) &&
        (!previousPaidUntil || nextStatus.paidUntilDate! > previousPaidUntil);

      if (movedForward || !nextStatus.isExpired) {
        setPaymentNotConfirmed(false);
        setExpiredPopupDismissed(true);
        setReminderPopupDismissed(true);
      } else {
        setPaymentNotConfirmed(true);
      }
    } catch (err) {
      setPaymentCheckError(
        err instanceof Error
          ? err.message
          : 'Could not check payment status. Please try again.'
      );
    } finally {
      setCheckingPayment(false);
    }
  }, [subscriptionStatus.paidUntilDate]);

  const hasSession = Boolean(session);

  useEffect(() => {
    if (hasSession && termsAccepted && !profileCacheRef.current.loaded) {
      fetchVillageProfile(false);
    }
  }, [hasSession, termsAccepted, fetchVillageProfile]);

  const fetchResidentCount = useCallback(async () => {
    if (!session || !termsAccepted || !villageProfile) return;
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
  }, [session, termsAccepted, villageProfile]);

  useEffect(() => {
    if (session && termsAccepted && villageProfile) {
      fetchResidentCount();
    }
  }, [session, termsAccepted, villageProfile, fetchResidentCount]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
      termsCacheRef.current = { userId: null, accepted: false };
      profileCacheRef.current = { loaded: false, profile: null, executives: [] };
      subscriptionFetchedForUserRef.current = null;
      setSession(null);
      setActiveLegalDoc(null);
      setTermsChecked(false);
      setTermsAccepted(false);
      setCheckingTerms(false);
      setTermsError(null);
      setInstallStepDismissed(false);
      setVillageProfile(null);
      setVillageExecutives([]);
      setProfileChecked(false);
      setCheckingProfile(false);
      setProfileError(null);
      setCheckingSubscription(false);
      setSubscriptionChecked(false);
      setSubscriptionStatus(evaluateSubscription(null));
      setExpiredPopupDismissed(false);
      setReminderPopupDismissed(false);
      setCheckingPayment(false);
      setPaymentNotConfirmed(false);
      setPaymentCheckError(null);
      setCurrentRoute('dashboard');
    } finally {
      setLoggingOut(false);
    }
  }

  function handleNavigate(route: AppRoute) {
    if (route === 'register' && subscriptionStatus.isExpired) {
      setExpiredPopupDismissed(false);
      return;
    }
    setCurrentRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenLegal(doc: LegalDoc) {
    setActiveLegalDoc(doc);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Standalone Terms of Use / Privacy Policy pages (reachable from footer of every page)
  if (activeLegalDoc) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8F7F4]">
        <LegalPageView
          doc={activeLegalDoc}
          onBack={() => setActiveLegalDoc(null)}
        />
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[#55605B]">
          <Loader2 className="w-8 h-8 animate-spin text-[#14532D]" />
          <p className="text-sm font-medium">Checking session...</p>
        </div>
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  // Nothing else shows until logged in
  if (!session) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <div className="flex-1 flex flex-col">
          <LoginView />
        </div>
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  // Check terms acceptance right after login, before anything else
  if (!termsChecked || checkingTerms) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[#55605B]">
          <Loader2 className="w-8 h-8 animate-spin text-[#14532D]" />
          <p className="text-sm font-medium">Checking Terms of Use...</p>
        </div>
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  if (termsError && !termsAccepted) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center px-4 py-10">
          <div className="w-full max-w-md bg-white border border-[#E2DFD7] rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-3 text-[#991B1B]">
              <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
              <div>
                <h1 className="text-lg font-bold text-[#18201D]">
                  Could not check Terms acceptance
                </h1>
                <p className="text-sm text-[#991B1B] mt-1">{termsError}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => fetchTermsAcceptance(true)}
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
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  // Block everything until Terms of Use and Privacy Policy (version 1.0) are accepted
  if (!termsAccepted) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <div className="flex-1 flex flex-col">
          <TermsAcceptanceView
            onAccepted={() => {
              termsCacheRef.current = { userId, accepted: true };
              setTermsAccepted(true);
              setTermsChecked(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onLogout={handleLogout}
            loggingOut={loggingOut}
          />
        </div>
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  // Show full-screen install prompt after terms acceptance (skipped when already installed / standalone mode)
  if (!isInstalled && !installStepDismissed) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <div className="flex-1 flex flex-col">
          <InstallAppView
            isIOS={isIOS}
            isInstallable={isInstallable}
            onInstall={install}
            onContinue={() => setInstallStepDismissed(true)}
          />
        </div>
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  // Wait for initial shared village profile and subscription check before entering main app
  if (!profileChecked || checkingProfile || !subscriptionChecked) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[#55605B]">
          <Loader2 className="w-8 h-8 animate-spin text-[#14532D]" />
          <p className="text-sm font-medium">
            {!subscriptionChecked
              ? 'Checking subscription...'
              : 'Loading village profile...'}
          </p>
        </div>
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  // Show error with retry if profile check failed
  if (profileError && !villageProfile) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center px-4">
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
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  // Profile gate: block everything else until the shared village profile row exists
  if (!villageProfile) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <div className="flex-1 flex flex-col">
          <VillageProfileView
            existingProfile={null}
            existingExecutives={[]}
            isGateMode
            isReadOnly={subscriptionStatus.isExpired}
            onSubscriptionExpired={() => {
              fetchSubscription(true);
            }}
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
        </div>
        <LegalFooter onOpenLegal={handleOpenLegal} />
      </div>
    );
  }

  const isReadOnly = subscriptionStatus.isExpired;
  const showExpiredPopup = isReadOnly && !expiredPopupDismissed;
  const showReminderPopup =
    !isReadOnly && subscriptionStatus.isExpiringSoon && !reminderPopupDismissed;

  const activeRoute: AppRoute =
    isReadOnly && currentRoute === 'register' ? 'dashboard' : currentRoute;

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#18201D] flex flex-col">
      <TopBar
        currentRoute={activeRoute}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        isReadOnly={isReadOnly}
      />

      <div className="flex-1">
        {activeRoute === 'dashboard' && (
          <DashboardView
            totalResidents={totalResidents}
            loadingCount={loadingCount}
            countError={countError}
            onRefreshCount={fetchResidentCount}
            onNavigate={handleNavigate}
            userEmail={session.user?.email}
            villageProfile={villageProfile}
            subscriptionStatus={subscriptionStatus}
            onOpenPaymentPopup={() => {
              setPaymentNotConfirmed(false);
              setPaymentCheckError(null);
              setExpiredPopupDismissed(false);
            }}
          />
        )}

        {activeRoute === 'register' && (
          <ResidentFormView
            villageProfile={villageProfile}
            isReadOnly={isReadOnly}
            onSubscriptionExpired={() => {
              fetchSubscription(true);
            }}
            onSaved={() => {
              fetchResidentCount();
            }}
            onBack={() => handleNavigate('dashboard')}
          />
        )}

        {activeRoute === 'search' && (
          <SearchResidentsView
            villageProfile={villageProfile}
            villageExecutives={villageExecutives}
            isReadOnly={isReadOnly}
            onSubscriptionExpired={() => {
              fetchSubscription(true);
            }}
            onBack={() => handleNavigate('dashboard')}
            onDataChanged={fetchResidentCount}
          />
        )}

        {activeRoute === 'profile' && (
          <VillageProfileView
            existingProfile={villageProfile}
            existingExecutives={villageExecutives}
            isGateMode={false}
            isReadOnly={isReadOnly}
            onSubscriptionExpired={() => {
              fetchSubscription(true);
            }}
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

      <LegalFooter onOpenLegal={handleOpenLegal} />

      {showExpiredPopup && (
        <SubscriptionModal
          status={subscriptionStatus}
          mode="expired"
          checkingPayment={checkingPayment}
          paymentNotConfirmed={paymentNotConfirmed}
          checkError={paymentCheckError}
          onCheckPayment={handleCheckPayment}
          onContinueReadOnly={() => setExpiredPopupDismissed(true)}
          onDismissReminder={() => setReminderPopupDismissed(true)}
          onLogout={handleLogout}
          loggingOut={loggingOut}
        />
      )}

      {showReminderPopup && (
        <SubscriptionModal
          status={subscriptionStatus}
          mode="reminder"
          checkingPayment={false}
          paymentNotConfirmed={false}
          checkError={null}
          onCheckPayment={handleCheckPayment}
          onContinueReadOnly={() => setExpiredPopupDismissed(true)}
          onDismissReminder={() => setReminderPopupDismissed(true)}
        />
      )}
    </div>
  );
}
