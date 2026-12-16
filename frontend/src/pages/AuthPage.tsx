import React, { useEffect, useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User as UserIcon,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { BrandMark } from '../components/ui/Navbar';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextUrl = searchParams.get('next') || '/';
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } = useAuthStore();
  const { addToast } = useToastStore();

  const paramMode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';
  const [mode, setMode] = useState<'signin' | 'signup'>(paramMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setMode(paramMode), 0);
    return () => window.clearTimeout(id);
  }, [paramMode]);

  useEffect(() => {
    if (!forgotPasswordOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setForgotPasswordOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [forgotPasswordOpen]);

  const handleGoogleSignIn = async () => {
    try {
      setIsSubmitting(true);
      await signInWithGoogle();
      addToast({
        type: 'success',
        title: 'Signed In',
        message: 'Successfully authenticated with Google (30-minute session)',
      });
      navigate(nextUrl);
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Authentication Failed',
        message: err.message || 'Could not sign in with Google',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    try {
      setIsSubmitting(true);
      if (mode === 'signin') {
        await signInWithEmail(email, password);
        addToast({
          type: 'success',
          title: 'Welcome Back',
          message: 'Signed in successfully (30-minute session)',
        });
      } else {
        await signUpWithEmail(email, password, displayName);
        addToast({
          type: 'success',
          title: 'Account Created',
          message: 'Your WindowsDrop account is ready (30-minute session)',
        });
      }
      navigate(nextUrl);
    } catch (err: any) {
      addToast({
        type: 'error',
        title: mode === 'signin' ? 'Sign In Failed' : 'Registration Failed',
        message: err.message || 'Authentication error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    try {
      setIsSubmitting(true);
      await resetPassword(email);
      setForgotPasswordOpen(false);
      addToast({
        type: 'info',
        title: 'Reset Link Sent',
        message: `Password reset instructions sent to ${email}`,
      });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Reset Failed',
        message: err.message || 'Could not send reset email',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[75vh] py-12 px-4">
      {/* Brand Header */}
      <div className="text-center mb-8 space-y-2">
        <div className="transfer-mark w-12 h-12 rounded-[14px] mx-auto mb-4">
          <BrandMark size={24} />
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#182238] dark:text-[#F1F4FA]">
          {mode === 'signin' ? 'Sign in to WindowsDrop' : 'Create your account'}
        </h1>
        <p className="text-sm sm:text-base text-[#526079] dark:text-[#A4B0C8] max-w-sm mx-auto">
          Sign in to manage your profile and view your sent and received transfer history.
        </p>
      </div>

      {/* Main Glass Card */}
      <Card variant="glass" className="w-full max-w-[420px] p-6 sm:p-8">
        {/* Apple Segmented Switch */}
        <div className="grid grid-cols-2 p-1 bg-black/[0.05] dark:bg-white/[0.08] rounded-full mb-6">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`py-2 text-xs sm:text-sm font-medium rounded-full transition-all ${
              mode === 'signin'
                ? 'bg-white dark:bg-[#202A40] shadow-sm text-[#182238] dark:text-[#F1F4FA]'
                : 'text-[#526079] dark:text-[#A4B0C8]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`py-2 text-xs sm:text-sm font-medium rounded-full transition-all ${
              mode === 'signup'
                ? 'bg-white dark:bg-[#202A40] shadow-sm text-[#182238] dark:text-[#F1F4FA]'
                : 'text-[#526079] dark:text-[#A4B0C8]'
            }`}
          >
            New Account
          </button>
        </div>

        {/* Google One-Tap Sign In */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isSubmitting}
          className="w-full h-12 flex items-center justify-center gap-3 rounded-[14px] border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#202A40] hover:bg-black/[0.02] dark:hover:bg-[#29354D] transition-all text-sm font-medium shadow-sm"
        >
          {/* Vector Google Logo */}
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        {/* Divider */}
        <div className="relative my-6 text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-black/[0.08] dark:border-white/[0.1]" />
          </div>
          <span className="relative px-3 bg-white dark:bg-[#151C2D] text-xs uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8]">
            or with email
          </span>
        </div>

        {/* Email Form */}
        <form onSubmit={handleEmailAuth} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-fullname"
                className="block text-xs font-semibold text-[#526079] dark:text-[#A4B0C8] uppercase tracking-wider mb-1.5"
              >
                Full Name
              </label>
              <div className="relative">
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Rivers"
                  className="w-full h-11 pl-10 pr-3 rounded-[14px] bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.12] text-sm focus:border-[#4858C9] dark:focus:border-[#6375E8] outline-none"
                />
                <UserIcon className="w-4 h-4 text-[#526079] absolute left-3.5 top-3.5 pointer-events-none" />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-[#526079] dark:text-[#A4B0C8] uppercase tracking-wider mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 pl-10 pr-3 rounded-[14px] bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.12] text-sm focus:border-[#4858C9] dark:focus:border-[#6375E8] outline-none"
              />
              <Mail className="w-4 h-4 text-[#526079] absolute left-3.5 top-3.5 pointer-events-none" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="auth-password"
                className="text-xs font-semibold text-[#526079] dark:text-[#A4B0C8] uppercase tracking-wider"
              >
                Password
              </label>
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => setForgotPasswordOpen(true)}
                  className="text-xs text-[#4858C9] dark:text-[#6375E8] hover:underline"
                >
                  Forgot?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 pl-10 pr-10 rounded-[14px] bg-[#EDF1F9]/60 dark:bg-[#202A40] border border-[#DCE3EF] dark:border-[#2A354C] text-sm focus:border-[#4858C9] dark:focus:border-[#6375E8] outline-none"
              />
              <Lock className="w-4 h-4 text-[#526079] dark:text-[#A4B0C8] absolute left-3.5 top-3.5 pointer-events-none" />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-2 p-1.5 rounded-lg text-[#526079] dark:text-[#A4B0C8] hover:text-[#182238] dark:hover:text-[#F1F4FA] transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            className="w-full mt-2"
            rightIcon={<ArrowRight className="w-4 h-4" />}
          >
            {mode === 'signin' ? 'Sign In' : 'Create Account'}
          </Button>
        </form>

        {/* Security badge */}
        <div className="mt-6 pt-5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-xs text-[#526079] dark:text-[#A4B0C8]">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#16845C]" />
            Firebase Protected
          </span>
          <Link to="/" className="text-[#4858C9] dark:text-[#6375E8] hover:underline">
            Back to Transfer
          </Link>
        </div>
      </Card>

      {/* Forgot Password Modal */}
      {forgotPasswordOpen && (
        <dialog
          open
          aria-labelledby="reset-password-title"
          className="fixed inset-0 z-50 m-0 w-screen h-screen max-w-none max-h-none border-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm rounded-[24px] bg-white dark:bg-[#151C2D] p-6 shadow-apple-card border border-[#DCE3EF] dark:border-[#2A354C] text-[#182238] dark:text-[#F1F4FA]"
          >
            <h3 id="reset-password-title" className="text-lg font-semibold mb-2">
              Reset Password
            </h3>
            <p className="text-xs text-[#526079] dark:text-[#A4B0C8] mb-4">
              Enter your email and we'll send you a password recovery link.
            </p>
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8] mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-11 px-3.5 rounded-[14px] bg-[#EDF1F9]/60 dark:bg-[#202A40] border border-[#DCE3EF] dark:border-[#2A354C] text-sm outline-none focus:border-[#4858C9] dark:focus:border-[#6375E8]"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  onClick={() => setForgotPasswordOpen(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={isSubmitting}
                  className="flex-1"
                >
                  Send Link
                </Button>
              </div>
            </form>
          </motion.div>
        </dialog>
      )}
    </div>
  );
};
