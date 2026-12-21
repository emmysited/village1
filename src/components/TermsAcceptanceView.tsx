import { useState } from 'react';
import { AlertCircle, Check, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  PrivacyPolicyContent,
  TERMS_VERSION,
  TermsOfUseContent,
} from './LegalContent';

interface TermsAcceptanceViewProps {
  onAccepted: () => void;
  onLogout: () => void;
  loggingOut: boolean;
}

export function TermsAcceptanceView({
  onAccepted,
  onLogout,
  loggingOut,
}: TermsAcceptanceViewProps) {
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleAccept() {
    if (!agreed || submitting) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('terms_acceptance')
        .insert({ terms_version: TERMS_VERSION });

      if (error) {
        throw new Error(error.message);
      }

      onAccepted();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not save your acceptance. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex-1 bg-[#F8F7F4] flex flex-col">
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-[#E2DFD7]">
        <div className="max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <span className="font-display font-bold text-base sm:text-lg text-[#18201D] truncate">
            National Village Residents&apos; Data Register
          </span>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" />
            <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#14532D] text-white flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#18201D]">
              Terms of Use and Privacy Policy
            </h1>
            <p className="text-sm sm:text-base text-[#55605B] mt-1">
              Please read both documents carefully and tick the box below to continue using the register.
            </p>
          </div>
        </div>

        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-6 sm:p-8 shadow-sm space-y-8">
          <TermsOfUseContent />
          <div className="border-t-2 border-[#E2DFD7]" />
          <PrivacyPolicyContent />
        </section>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-4 text-sm text-[#991B1B]"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <section className="bg-white border border-[#D4D0C5] rounded-2xl p-5 sm:p-6 space-y-4">
          <button
            type="button"
            role="checkbox"
            aria-checked={agreed}
            onClick={() => setAgreed((prev) => !prev)}
            className={`w-full min-h-[60px] px-4 py-3.5 rounded-xl border text-left font-semibold text-base flex items-center gap-3.5 transition-colors cursor-pointer ${
              agreed
                ? 'bg-[#EEF5F0] border-[#14532D] text-[#14532D]'
                : 'bg-[#FAF9F6] border-[#D4D0C5] text-[#18201D] hover:bg-[#F1EFE9]'
            }`}
          >
            <span
              className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${
                agreed
                  ? 'bg-[#14532D] border-[#14532D] text-white'
                  : 'bg-white border-[#9CA3AF]'
              }`}
            >
              {agreed && <Check className="w-5 h-5 stroke-[3]" />}
            </span>
            <span>I have read and agree to the Terms of Use and Privacy Policy</span>
          </button>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleAccept}
              disabled={!agreed || submitting}
              className="flex-1 min-h-[54px] px-6 py-3.5 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:bg-[#9CA3AF] disabled:cursor-not-allowed text-white font-bold text-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Accept and Continue</span>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              className="min-h-[54px] px-6 py-3.5 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-base cursor-pointer disabled:opacity-60"
            >
              Logout
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
