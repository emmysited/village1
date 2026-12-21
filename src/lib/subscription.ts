export interface SubscriptionRecord {
  monthly_fee_ugx: number;
  paid_until: string;
}

export interface SubscriptionStatus {
  record: SubscriptionRecord | null;
  paidUntilDate: string | null; // YYYY-MM-DD
  formattedPaidUntil: string;
  feeUgx: number;
  formattedFee: string;
  daysRemaining: number | null;
  isExpired: boolean;
  isExpiringSoon: boolean; // true when 0 <= daysRemaining <= 5
}

// Payment details shown in the subscription popup — update these with your real Mobile Money details
export const PAYMENT_CONFIG = {
  method: '[MoMo or Airtel Money]',
  number: '[PAYMENT NUMBER]',
  name: '[PAYMENT NAME]',
  contactNumber: '[CONTACT NUMBER]',
  defaultFeeUgx: 5000,
};

export const SUBSCRIPTION_EXPIRED_SAVE_ERROR =
  'Your subscription has expired. Please renew to continue.';

export const PAYMENT_NOT_CONFIRMED_MESSAGE =
  'Payment not yet confirmed, please try again later';

export const REMINDER_DAYS_BEFORE = 5;

function parseDateOnly(raw: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;
  return { year, month, day };
}

export function getSubscriptionDateString(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const parsed = parseDateOnly(raw);
  if (!parsed) return null;
  const y = String(parsed.year).padStart(4, '0');
  const m = String(parsed.month).padStart(2, '0');
  const d = String(parsed.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatSubscriptionDate(raw: string | null | undefined): string {
  if (!raw) return '—';
  const parsed = parseDateOnly(raw);
  if (!parsed) return raw;
  const localDate = new Date(parsed.year, parsed.month - 1, parsed.day);
  return localDate.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatUgx(amount: number): string {
  return `UGX ${Math.round(amount).toLocaleString('en-UG')}`;
}

export function getDaysUntil(rawPaidUntil: string | null | undefined): number | null {
  if (!rawPaidUntil) return null;
  const parsed = parseDateOnly(rawPaidUntil);
  if (!parsed) return null;

  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetLocal = new Date(parsed.year, parsed.month - 1, parsed.day);

  const diffMs = targetLocal.getTime() - todayLocal.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function evaluateSubscription(record: SubscriptionRecord | null): SubscriptionStatus {
  const feeUgx =
    record && typeof record.monthly_fee_ugx === 'number' && !Number.isNaN(record.monthly_fee_ugx)
      ? record.monthly_fee_ugx
      : PAYMENT_CONFIG.defaultFeeUgx;

  if (!record || !record.paid_until) {
    return {
      record,
      paidUntilDate: null,
      formattedPaidUntil: '—',
      feeUgx,
      formattedFee: formatUgx(feeUgx),
      daysRemaining: null,
      isExpired: false,
      isExpiringSoon: false,
    };
  }

  const paidUntilDate = getSubscriptionDateString(record.paid_until);
  const daysRemaining = getDaysUntil(record.paid_until);
  const isExpired = daysRemaining !== null && daysRemaining < 0;
  const isExpiringSoon =
    daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= REMINDER_DAYS_BEFORE;

  return {
    record,
    paidUntilDate,
    formattedPaidUntil: formatSubscriptionDate(record.paid_until),
    feeUgx,
    formattedFee: formatUgx(feeUgx),
    daysRemaining,
    isExpired,
    isExpiringSoon,
  };
}

export function isSubscriptionRefusalError(error: {
  code?: string;
  message?: string;
  details?: string;
} | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '42501') return true;
  const combined = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return (
    combined.includes('row-level security') ||
    combined.includes('permission denied') ||
    combined.includes('subscription') ||
    combined.includes('paid_until') ||
    combined.includes('expired')
  );
}

export function getSaveErrorMessage(
  error: unknown,
  fallback: string
): { message: string; isSubscriptionError: boolean } {
  if (error && typeof error === 'object') {
    const errObj = error as { code?: string; message?: string; details?: string };
    if (isSubscriptionRefusalError(errObj)) {
      return { message: SUBSCRIPTION_EXPIRED_SAVE_ERROR, isSubscriptionError: true };
    }
    if (typeof errObj.message === 'string' && errObj.message.trim().length > 0) {
      return { message: errObj.message, isSubscriptionError: false };
    }
  }
  return { message: fallback, isSubscriptionError: false };
}
