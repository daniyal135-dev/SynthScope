'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, AtSign, CheckCircle2, Lock, User } from 'lucide-react';
import { register } from '@/lib/api';
import AuthLayout from '@/app/components/auth/AuthLayout';
import { ErrorNote } from '@/app/components/analyze/AnalyzerShell';

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s; // 0..4
}

const STRENGTH = [
  { label: 'Too weak', color: 'var(--app-accent)' },
  { label: 'Weak', color: 'var(--app-accent)' },
  { label: 'Fair', color: 'var(--app-warn)' },
  { label: 'Good', color: 'var(--app-real)' },
  { label: 'Strong', color: 'var(--app-real)' },
];

export default function SignUp() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    agreeToTerms: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const s = strength(formData.password);
  const mismatch = formData.confirmPassword.length > 0 && formData.password !== formData.confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (!formData.agreeToTerms) {
      setError('Please agree to the terms and privacy policy.');
      return;
    }

    setIsLoading(true);
    try {
      await register(formData.username, formData.email, formData.password);
      setDone(true);
      setTimeout(() => router.push('/auth/signin'), 1400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setFormData({
      ...formData,
      [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
    });

  return (
    <AuthLayout
      title={
        <>
          Create your <span className="text-gradient">account</span>
        </>
      }
      subtitle="Free access to image, video and AI-text detection."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/auth/signin" className="font-semibold text-app-accent hover:text-app-accent-hover">
            Sign in
          </Link>
        </>
      }
    >
      {done ? (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="py-8 text-center">
          <motion.span
            initial={{ scale: 0, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 16 }}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-app-real-soft text-app-real"
          >
            <CheckCircle2 className="h-8 w-8" aria-hidden />
          </motion.span>
          <h2 className="font-display mt-5 text-xl font-bold text-app-text">Account created</h2>
          <p className="mt-1 text-sm text-app-muted">Taking you to sign in…</p>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-2 block text-sm font-medium text-app-text">
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted" aria-hidden />
              <input id="username" name="username" type="text" autoComplete="username" value={formData.username} onChange={handleChange} required className="field !pl-10" placeholder="johndoe" />
            </div>
          </div>

          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium text-app-text">
              Email
            </label>
            <div className="relative">
              <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted" aria-hidden />
              <input id="email" name="email" type="email" autoComplete="email" value={formData.email} onChange={handleChange} required className="field !pl-10" placeholder="john@example.com" />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-medium text-app-text">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted" aria-hidden />
              <input id="password" name="password" type="password" autoComplete="new-password" value={formData.password} onChange={handleChange} required className="field !pl-10" placeholder="At least 8 characters" />
            </div>
            {formData.password ? (
              <div className="mt-2">
                <div className="flex gap-1">
                  {[0, 1, 2, 3].map((i) => (
                    <motion.span
                      key={i}
                      className="h-1 flex-1 rounded-full"
                      animate={{ backgroundColor: i < s ? STRENGTH[s].color : 'var(--app-border)' }}
                    />
                  ))}
                </div>
                <div className="mt-1 text-right font-mono text-[11px]" style={{ color: STRENGTH[s].color }}>
                  {STRENGTH[s].label}
                </div>
              </div>
            ) : null}
          </div>

          <div>
            <label htmlFor="confirmPassword" className="mb-2 block text-sm font-medium text-app-text">
              Confirm password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted" aria-hidden />
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                aria-invalid={mismatch}
                className={`field !pl-10 ${mismatch ? '!border-app-accent' : ''}`}
                placeholder="Repeat password"
              />
            </div>
          </div>

          <label htmlFor="agreeToTerms" className="flex cursor-pointer items-start gap-2.5 pt-1 text-sm text-app-muted">
            <input
              type="checkbox"
              id="agreeToTerms"
              name="agreeToTerms"
              checked={formData.agreeToTerms}
              onChange={handleChange}
              className="mt-0.5 h-4 w-4 rounded accent-[var(--app-accent)]"
            />
            <span>
              I agree to the{' '}
              <Link href="/terms" className="text-app-accent hover:text-app-accent-hover">Terms</Link> and{' '}
              <Link href="/privacy" className="text-app-accent hover:text-app-accent-hover">Privacy Policy</Link>
            </span>
          </label>

          <ErrorNote message={error} />

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary-glow group mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white disabled:cursor-wait disabled:bg-app-muted/40"
          >
            {isLoading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Creating account…
              </>
            ) : (
              <>
                Create account
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
