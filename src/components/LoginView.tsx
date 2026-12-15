import { useState, type FormEvent } from 'react';
import { AlertCircle, BookOpenCheck, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { supabase } from '../lib/supabase';

export function LoginView() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your email and password.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setErrorMessage(error.message || 'Sign in failed. Please check your email and password.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sign in right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-[#E2DFD7] rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#14532D] text-white flex items-center justify-center shrink-0">
            <BookOpenCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#55605B]">Official Village Registry</p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#18201D] leading-tight">
              National Village Residents&apos; Data Register
            </h1>
          </div>
        </div>

        <p className="text-sm text-[#55605B] mb-6">
          Sign in with your authorized officer email and password to open the register.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 text-sm text-[#991B1B]"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-semibold text-[#18201D] mb-1.5">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@village.go.ug"
              className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-semibold text-[#18201D] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full min-h-[48px] pl-4 pr-12 py-3 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#55605B] hover:text-[#18201D] rounded-lg"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[52px] mt-2 px-6 py-3.5 rounded-xl bg-[#14532D] hover:bg-[#166534] active:scale-[0.99] disabled:opacity-60 text-white font-semibold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              <>
                <LogIn className="w-5 h-5" />
                <span>Log In</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
