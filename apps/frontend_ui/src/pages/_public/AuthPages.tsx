import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { organizationService } from '@/services/organization.service';
import { signInSchema, signUpSchema } from '@/schemas/auth.schema';

type AuthMode = 'sign-in' | 'sign-up';
type AuthField = 'name' | 'email' | 'password';

function AuthFrame({ children, mode }: { children: ReactNode; mode: AuthMode }) {
  const isSignIn = mode === 'sign-in';
  return (
    <main className="worko-scrollbar grid min-h-dvh max-h-dvh overflow-x-hidden overflow-y-auto bg-background text-foreground lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[#14142B] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div aria-hidden="true" className="absolute -top-40 -right-36 size-[34rem] rounded-full border border-white/10" />
        <div aria-hidden="true" className="absolute top-20 -right-14 size-[25rem] rounded-full border border-white/10" />
        <div aria-hidden="true" className="absolute -bottom-48 -left-40 size-[34rem] rounded-full bg-[#312E81]/50 blur-3xl" />
        <Link to="/" aria-label="Worko home" className="relative inline-flex w-fit rounded-lg bg-white px-3 py-2"><img src="/worko-logo.svg" alt="Worko" className="h-7 w-auto" /></Link>
        <div className="relative max-w-lg pb-12">
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/80"><Sparkles className="size-3.5" /> A clearer way to work together</span>
          <h1 className="text-4xl leading-[1.08] font-semibold tracking-[-0.04em] xl:text-5xl">Good work starts with a place to bring it together.</h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-white/65">Set up your team once. Then keep projects, people, and progress moving in the same direction.</p>
          <div className="mt-8 flex items-center gap-3 text-xs text-white/75"><ShieldCheck className="size-4 text-[#FBBF24]" /> Secure sign-in with Better Auth sessions</div>
        </div>
        <p className="relative text-xs text-white/45">WORKO · Thoughtful work, in one place</p>
      </section>

      <section className="flex min-h-dvh flex-col px-5 py-5 sm:px-8 lg:min-h-0 lg:px-12 xl:px-20">
        <header className="mx-auto flex w-full max-w-[460px] items-center justify-between gap-3">
          <Link to="/" aria-label="Worko home" className="inline-flex items-center"><img src="/worko-logo.svg" alt="Worko" className="h-7 w-auto" /></Link>
          <p className="text-xs text-muted-foreground">{isSignIn ? 'New to Worko?' : 'Already have an account?'} <Link className="ml-1 font-semibold text-primary hover:underline" to={isSignIn ? '/sign-up' : '/sign-in'}>{isSignIn ? 'Create account' : 'Log in'}</Link></p>
        </header>
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-6">
          {children}
        </div>
        <footer className="mx-auto flex w-full max-w-[460px] items-center justify-between text-[10px] text-muted-foreground"><span>© 2026 Worko</span><span>Privacy · Terms</span></footer>
      </section>
    </main>
  );
}

function AuthForm({ mode }: { mode: AuthMode }) {
  const { signIn, signUp, refreshSession, session, isLoading } = useAuth();
  const navigate = useNavigate();
  const isSignUp = mode === 'sign-up';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AuthField, string>>>({});

  useEffect(() => {
    if (!session?.user || isLoading) return;
    let active = true;
    void organizationService.listMine().then((organizations) => {
      if (!active) return;
      const firstOrganization = organizations[0];
      navigate(firstOrganization ? `/orgs/${encodeURIComponent(firstOrganization.ref)}/dashboard` : '/onboarding', { replace: true });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [isLoading, navigate, session?.user]);

  function updateField(field: AuthField, update: () => void) {
    update();
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const result = (isSignUp ? signUpSchema : signInSchema).safeParse(isSignUp ? { name, email, password } : { email, password });
    if (!result.success) {
      setFieldErrors(Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message])) as Partial<Record<AuthField, string>>);
      return;
    }
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      if (isSignUp) {
        const values = result.data as { name: string; email: string; password: string };
        await signUp(values.name, values.email, values.password);
        const nextSession = await refreshSession();
        if (!nextSession?.user) {
          setError('Your account is ready. Please log in to continue.');
          return;
        }
        navigate('/onboarding', { replace: true });
      } else {
        const values = result.data as { email: string; password: string };
        await signIn(values.email, values.password);
        const organizations = await organizationService.listMine();
        const firstOrganization = organizations[0];
        navigate(firstOrganization ? `/orgs/${encodeURIComponent(firstOrganization.ref)}/dashboard` : '/onboarding', { replace: true });
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame mode={mode}>
      <Card className="border-border/70 shadow-xl shadow-primary/5">
        <CardHeader className="gap-0.5 px-6 pt-7 sm:px-8 sm:pt-8">
          <span className="mb-4 inline-flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ShieldCheck className="size-5" /></span>
          <p className="text-xs font-semibold tracking-[0.15em] text-muted-foreground uppercase">{isSignUp ? 'Your team starts here' : 'Welcome back'}</p>
          <CardTitle className="mt-1 text-3xl tracking-[-0.04em]">{isSignUp ? 'Create your account' : 'Sign in to Worko'}</CardTitle>
          <CardDescription className="mt-1 leading-6">{isSignUp ? 'Set up your profile, then create your organization.' : 'Pick up where your team left off.'}</CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-7 sm:px-8 sm:pb-8">
          <form onSubmit={(event) => void submit(event)} noValidate>
            <FieldGroup>
              {isSignUp && <Field data-invalid={Boolean(fieldErrors.name)}><FieldLabel htmlFor="name">Your name</FieldLabel><Input id="name" autoComplete="name" value={name} onChange={(event) => updateField('name', () => setName(event.target.value))} aria-invalid={Boolean(fieldErrors.name)} />{fieldErrors.name && <FieldError>{fieldErrors.name}</FieldError>}</Field>}
              <Field data-invalid={Boolean(fieldErrors.email)}><FieldLabel htmlFor="email">Email address</FieldLabel><Input id="email" autoComplete="email" type="email" value={email} onChange={(event) => updateField('email', () => setEmail(event.target.value))} aria-invalid={Boolean(fieldErrors.email)} placeholder="you@company.com" />{fieldErrors.email && <FieldError>{fieldErrors.email}</FieldError>}</Field>
              <Field data-invalid={Boolean(fieldErrors.password)}><FieldLabel htmlFor="password">Password</FieldLabel><Input id="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} type="password" value={password} onChange={(event) => updateField('password', () => setPassword(event.target.value))} aria-invalid={Boolean(fieldErrors.password)} placeholder={isSignUp ? 'At least 8 characters' : 'Your password'} />{fieldErrors.password && <FieldError>{fieldErrors.password}</FieldError>}</Field>
              {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
              <Button type="submit" size="lg" disabled={isSubmitting} className="mt-1 h-12 w-full rounded-xl">{isSubmitting ? 'Please wait…' : isSignUp ? 'Create account' : 'Log in'} {!isSubmitting && <ArrowRight data-icon="inline-end" />}</Button>
            </FieldGroup>
          </form>
          <p className="mt-5 text-center text-[11px] leading-5 text-muted-foreground">By continuing, you agree to Worko’s Terms of Service and Privacy Policy.</p>
        </CardContent>
      </Card>
    </AuthFrame>
  );
}

export function SignInPage() { return <AuthForm mode="sign-in" />; }
export function SignUpPage() { return <AuthForm mode="sign-up" />; }
