import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { organizationService } from '@/services/organization.service';

function AuthFrame({ children, mode }: { children: ReactNode; mode: 'sign-in' | 'sign-up' }) {
  return (
    <main className="worko-scrollbar grid min-h-dvh max-h-dvh overflow-x-hidden overflow-y-auto bg-[#f6f7f4] lg:grid-cols-[1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#14142B] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="absolute -top-40 -right-36 size-[34rem] rounded-full border border-white/10" />
        <div className="absolute top-20 -right-14 size-[25rem] rounded-full border border-white/10" />
        <div className="absolute -bottom-48 -left-40 size-[34rem] rounded-full bg-[#312E81]/50 blur-3xl" />
        <Link to="/" aria-label="Worko home" className="relative inline-flex w-fit rounded-lg bg-white px-3 py-2"><img src="/worko-logo.svg" alt="Worko" className="h-7 w-auto" /></Link>
        <div className="relative max-w-lg pb-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/80"><Sparkles className="size-3.5" /> A clearer way to work together</div>
          <h1 className="text-4xl leading-[1.08] font-semibold tracking-[-0.04em] xl:text-5xl">Good work starts with a place to bring it together.</h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-white/65">Set up your team once. Then keep projects, people, and progress moving in the same direction.</p>
          <div className="mt-8 flex items-center gap-3 text-xs text-white/75"><ShieldCheck className="size-4 text-[#FBBF24]" /> Secure sign-in with Better Auth sessions</div>
        </div>
        <p className="relative text-xs text-white/45">WORKO · Thoughtful work, in one place</p>
      </section>

      <section className="flex h-full min-h-0 flex-col px-5 py-3 sm:px-8 sm:py-5 lg:px-12 xl:px-20">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-medium text-[#747c72] transition hover:text-[#312E81] lg:hidden"><ArrowLeft className="size-3.5" /> Home</Link>
          <p className="text-xs text-[#858b82]">{mode === 'sign-in' ? 'New to Worko?' : 'Already have an account?'} <Link className="ml-1 font-semibold text-[#4F46E5] hover:underline" to={mode === 'sign-in' ? '/sign-up' : '/sign-in'}>{mode === 'sign-in' ? 'Create an account' : 'Log in'}</Link></p>
        </div>
        <div className="mx-auto flex min-h-0 w-full max-w-[420px] flex-1 flex-col justify-center py-3 sm:py-5">
          <div className="mb-3 lg:hidden"><img src="/worko-logo.svg" alt="Worko" className="h-7 w-auto" /></div>
          {children}
        </div>
        <footer className="mx-auto flex w-full max-w-[420px] items-center justify-between text-[10px] text-[#a0a59d]"><span>© 2026 Worko</span><span>Privacy · Terms</span></footer>
      </section>
    </main>
  );
}

function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const { signIn, signUp, refreshSession, session, isLoading } = useAuth();
  const navigate = useNavigate();
  const isSignUp = mode === 'sign-up';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session?.user || isLoading) return;
    let active = true;
    void organizationService.listMine().then((organizations) => {
      if (active) navigate(organizations.length ? '/dashboard' : '/onboarding', { replace: true });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [isLoading, navigate, session?.user]);

  async function continueAfterSignIn() {
    const organizations = await organizationService.listMine();
    navigate(organizations.length ? '/dashboard' : '/onboarding', { replace: true });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      if (isSignUp) {
        await signUp(name.trim(), email.trim(), password);
        const session = await refreshSession();
        if (!session?.user) {
          setError('Your account is ready. Please log in to continue.');
          return;
        }
        navigate('/onboarding', { replace: true });
      } else {
        await signIn(email.trim(), password);
        await continueAfterSignIn();
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame mode={mode}>
      <div>
        <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]"><LockKeyhole className="size-5" /></span>
        <p className="mt-6 text-xs font-semibold tracking-[0.15em] text-[#778176] uppercase">{isSignUp ? 'Your team starts here' : 'Welcome back'}</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-[#14142B]">{isSignUp ? 'Create your account' : 'Sign in to Worko'}</h2>
        <p className="mt-2 text-sm leading-6 text-[#7b8279]">{isSignUp ? 'Set up your profile, then create your organization.' : 'Pick up where your team left off.'}</p>
      </div>

      <form onSubmit={(event) => void submit(event)} className="mt-8 space-y-4">
        {isSignUp && <label className="block space-y-1.5"><span className="text-xs font-semibold text-[#515a50]">Your name</span><Input autoComplete="name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} placeholder="Alex Morgan" className="h-12 w-full rounded-xl border border-[#dfe4dc] bg-white px-4 text-sm outline-none transition placeholder:text-[#b0b5ad] focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /></label>}
        <label className="block space-y-1.5"><span className="text-xs font-semibold text-[#515a50]">Email address</span><span className="relative block"><Mail className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#a1a89f]" /><Input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="h-12 w-full rounded-xl border border-[#dfe4dc] bg-white pr-4 pl-11 text-sm outline-none transition placeholder:text-[#b0b5ad] focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /></span></label>
        <label className="block space-y-1.5"><span className="text-xs font-semibold text-[#515a50]">Password</span><span className="relative block"><LockKeyhole className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#a1a89f]" /><Input autoComplete={isSignUp ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'} required minLength={isSignUp ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isSignUp ? 'At least 8 characters' : 'Your password'} className="h-12 w-full rounded-xl border border-[#dfe4dc] bg-white pr-11 pl-11 text-sm outline-none transition placeholder:text-[#b0b5ad] focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)} className="absolute top-1/2 right-4 -translate-y-1/2 text-[#9ca399] hover:text-[#4F46E5]">{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></span></label>
        {error && <p role="alert" className="rounded-xl border border-[#f0d4cf] bg-[#fff4f1] px-3 py-2.5 text-xs leading-5 text-[#a24f42]">{error}</p>}
        <Button type="submit" disabled={isSubmitting} className="mt-2 h-12 w-full rounded-xl bg-[#4F46E5] text-sm font-semibold text-white shadow-sm hover:bg-[#4338CA]">{isSubmitting ? 'Please wait…' : isSignUp ? 'Create account' : 'Log in'} {!isSubmitting && <ArrowRight className="size-4" />}</Button>
      </form>
      <p className="mt-5 text-center text-[11px] leading-5 text-[#969c93]">By continuing, you agree to Worko’s Terms of Service and Privacy Policy.</p>
    </AuthFrame>
  );
}

export function SignInPage() { return <AuthForm mode="sign-in" />; }
export function SignUpPage() { return <AuthForm mode="sign-up" />; }
