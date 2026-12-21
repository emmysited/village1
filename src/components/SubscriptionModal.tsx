import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Eye,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import {
  PAYMENT_CONFIG,
  PAYMENT_NOT_CONFIRMED_MESSAGE,
  type SubscriptionStatus,
} from '../lib/subscription';

interface SubscriptionModalProps {
  status: SubscriptionStatus;
  mode: 'expired' | 'reminder';
  checkingPayment: boolean;
  paymentNotConfirmed: boolean;
  checkError: string | null;
  onCheckPayment: () => void;
  onContinueReadOnly: () => void;
  onDismissReminder: () => void;
  onLogout?: () => void;
  loggingOut?: boolean;
}

export function SubscriptionModal({
  status,
  mode,
  checkingPayment,
  paymentNotConfirmed,
  checkError,
  onCheckPayment,
  onContinueReadOnly,
  onDismissReminder,
  onLogout,
  loggingOut = false,
}: SubscriptionModalProps) {
  const feeText = status.formattedFee;
  const dateText = status.formattedPaidUntil;

  if (mode === 'reminder') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscription-reminder-title"
        className="no-print fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md bg-white border border-[#E2DFD7] rounded-2xl shadow-xl p-6 sm:p-7 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center shrink-0">
              <CalendarClock className="w-6 h-6" />
            </div>
            <div>
              <h2
                id="subscription-reminder-title"
                className="text-xl font-bold text-[#18201D]"
              >
                Subscription reminder
              </h2>
              <p className="text-sm sm:text-base text-[#37413D] mt-1.5 leading-relaxed">
                Your subscription ends on{' '}
                <strong className="font-semibold text-[#18201D]">{dateText}</strong>. Pay{' '}
                <strong className="font-semibold text-[#18201D]">{feeText}</strong> to avoid
                interruption.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF9F6] border border-[#E2DFD7] p-4 text-sm text-[#37413D] space-y-2 leading-relaxed">
            <p className="font-semibold text-[#18201D]">How to renew:</p>
            <p>
              1. Send {feeText} by {PAYMENT_CONFIG.method} to {PAYMENT_CONFIG.number} (
              {PAYMENT_CONFIG.name}).
            </p>
            <p>2. Send the reference to {PAYMENT_CONFIG.contactNumber}.</p>
          </div>

          <button
            type="button"
            onClick={onDismissReminder}
            className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#14532D] hover:bg-[#166534] active:scale-[0.99] text-white font-bold text-base transition-all cursor-pointer"
          >
            Remind me later
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscription-due-title"
      className="no-print fixed inset-0 z-50 bg-[#F8F7F4] overflow-y-auto flex flex-col"
    >
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-lg bg-white border border-[#E2DFD7] rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1
              id="subscription-due-title"
              className="text-2xl sm:text-3xl font-bold text-[#18201D]"
            >
              Monthly subscription due
            </h1>
            <p className="text-base text-[#37413D] leading-relaxed">
              Please pay <strong className="font-semibold text-[#18201D]">{feeText}</strong> to
              continue adding records. Your 30 days ended on{' '}
              <strong className="font-semibold text-[#18201D]">{dateText}</strong>.
            </p>
          </div>

          <div className="rounded-xl bg-[#FAF9F6] border border-[#DCE3DB] p-4 sm:p-5 space-y-2.5 text-sm sm:text-base text-[#18201D] leading-relaxed">
            <p className="text-xs font-bold uppercase tracking-wide text-[#14532D]">
              Payment Steps
            </p>
            <p>
              1. Send {feeText} by {PAYMENT_CONFIG.method} to {PAYMENT_CONFIG.number} (
              {PAYMENT_CONFIG.name}).
            </p>
            <p>2. Send the reference to {PAYMENT_CONFIG.contactNumber}.</p>
            <p>3. Tap I&apos;ve Paid below.</p>
          </div>

          {paymentNotConfirmed && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl bg-[#FEF3C7] border border-[#FCD34D] px-4 py-3.5 text-sm font-medium text-[#92400E]"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{PAYMENT_NOT_CONFIRMED_MESSAGE}</span>
            </div>
          )}

          {checkError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 text-sm font-medium text-[#991B1B]"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{checkError}</span>
            </div>
          )}

          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={onCheckPayment}
              disabled={checkingPayment}
              className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-[#14532D] hover:bg-[#166534] active:scale-[0.99] disabled:opacity-60 text-white font-bold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-sm"
            >
              {checkingPayment ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Checking payment...</span>
                </>
              ) : (
                <>
                  {paymentNotConfirmed ? (
                    <RefreshCw className="w-5 h-5" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5" />
                  )}
                  <span>I&apos;ve Paid</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onContinueReadOnly}
              disabled={checkingPayment}
              className="w-full min-h-[52px] px-6 py-3 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Eye className="w-5 h-5 text-[#55605B]" />
              <span>Continue to view records only</span>
            </button>
          </div>

          {onLogout && (
            <div className="pt-2 border-t border-[#EFECE4] flex justify-center">
              <button
                type="button"
                onClick={onLogout}
                disabled={loggingOut}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#55605B] hover:text-[#18201D] hover:bg-[#F3F1EC] flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-4 h-4" />
                <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
