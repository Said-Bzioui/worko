import { ArrowRight, Building2, Check, CircleUserRound, Layers3, LoaderCircle, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { organizationService } from '@/services/organization.service';
import { userService } from '@/services/user.service';
import { workspaceService } from '@/services/workspace.service';
import { displayNameSchema, organizationSchema, workspaceSchema } from '@/schemas/onboarding.schema';

type OnboardingStep = 'account' | 'organization' | 'workspace';
const steps: Array<{ id: OnboardingStep; label: string; icon: typeof CircleUserRound }> = [
  { id: 'account', label: 'Your account', icon: CircleUserRound },
  { id: 'organization', label: 'Organization', icon: Building2 },
  { id: 'workspace', label: 'Workspace', icon: Layers3 },
];

function toSlug(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}

export function OnboardingPage() {
  const { session, isLoading, refreshSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { orgRef } = useParams<{ orgRef: string }>();
  const [step, setStep] = useState<OnboardingStep>(orgRef ? 'workspace' : 'account');
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [organizationName, setOrganizationName] = useState('');
  const [workspaceName, setWorkspaceName] = useState(
    () => (location.state as { workspaceName?: string } | null)?.workspaceName ?? '',
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isLoading && !session?.user) navigate('/sign-in', { replace: true });
  }, [isLoading, navigate, session?.user]);

  const stepIndex = steps.findIndex((item) => item.id === step);
  const currentDisplayName = displayName ?? session?.user.name ?? '';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      if (step === 'account') {
        const result = displayNameSchema.safeParse({ displayName: currentDisplayName });
        if (!result.success) {
          setFieldErrors({ displayName: result.error.issues[0]?.message ?? 'Check your display name.' });
          return;
        }
        setFieldErrors({});
        if (result.data.displayName !== session?.user.name) {
          await userService.updateName(result.data.displayName);
        }
        await refreshSession();
        setStep('organization');
        return;
      }
      if (step === 'organization') {
        const result = organizationSchema.safeParse({ organizationName });
        if (!result.success) {
          setFieldErrors({ organizationName: result.error.issues[0]?.message ?? 'Check your organization name.' });
          return;
        }
        setFieldErrors({});
        const organization = await organizationService.create(result.data.organizationName, toSlug(result.data.organizationName));
        const defaultWorkspaceName = `${result.data.organizationName} workspace`;
        setWorkspaceName(defaultWorkspaceName);
        navigate(`/orgs/${encodeURIComponent(organization.ref)}/onboarding`, {
          replace: true,
          state: { workspaceName: defaultWorkspaceName },
        });
        return;
      }
      const result = workspaceSchema.safeParse({ workspaceName });
      if (!result.success) {
        setFieldErrors({ workspaceName: result.error.issues[0]?.message ?? 'Check your workspace name.' });
        return;
      }
      setFieldErrors({});
      if (!orgRef) throw new Error('Organization reference is missing. Please start again.');
      await workspaceService.create(orgRef, result.data.workspaceName, toSlug(result.data.workspaceName));
      navigate(`/orgs/${encodeURIComponent(orgRef)}/dashboard`, { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'We could not save this step. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading || !session?.user) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f6f7f4] text-[#71806f]"><LoaderCircle className="size-5 animate-spin" /></div>;
  }

  const currentStep = steps[stepIndex]!;
  const CurrentIcon = currentStep.icon;
  const isLastStep = step === 'workspace';

  return (
    <main className="worko-scrollbar h-dvh max-h-dvh overflow-y-auto bg-[#f6f7f4] px-4 py-6 text-[#14142B] sm:px-8 sm:py-9">
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <Link to="/" className="inline-flex items-center"><img src="/worko-logo.svg" alt="Worko" className="h-7 w-auto" /></Link>
        <div className="flex items-center gap-2 rounded-full border border-[#e1e5dd] bg-white px-3 py-1.5"><span className="flex size-6 items-center justify-center rounded-full bg-[#EEF2FF] text-[10px] font-bold text-[#4F46E5]">{session.user.name.slice(0, 1).toUpperCase()}</span><span className="max-w-36 truncate text-xs font-medium text-[#656e63]">{session.user.name}</span></div>
      </div>

      <div className="mx-auto mt-8 grid max-w-6xl overflow-hidden rounded-[2rem] border border-[#e2e6df] bg-white shadow-[0_28px_80px_-48px_rgba(35,55,39,.25)] lg:mt-12 lg:min-h-[640px] lg:grid-cols-[310px_1fr]">
        <aside className="relative overflow-hidden bg-[#14142B] p-7 text-white sm:p-9 lg:p-10">
          <div className="absolute -right-28 -bottom-24 size-72 rounded-full border border-white/10" />
          <div className="absolute -right-14 -bottom-10 size-48 rounded-full border border-white/10" />
          <div className="relative flex items-center gap-2 text-xs font-semibold text-[#E0E7FF]"><Sparkles className="size-4" /> SET UP YOUR WORKSPACE</div>
          <h1 className="relative mt-8 max-w-[15rem] text-3xl leading-tight font-semibold tracking-[-0.04em]">A great start makes work feel lighter.</h1>
          <p className="relative mt-4 max-w-[15rem] text-sm leading-6 text-white/65">A few details now, then you’ll land in your team’s home base.</p>
          <ol className="relative mt-9 space-y-3">
            {steps.map(({ id, label, icon: Icon }, index) => {
              const complete = index < stepIndex;
              const active = id === step;
              return <li key={id} className={`flex items-center gap-3 rounded-xl px-3 py-3 ${active ? 'bg-white/10' : ''}`}><span className={`flex size-8 items-center justify-center rounded-lg ${complete || active ? 'bg-[#C7D2FE] text-[#312E81]' : 'bg-white/10 text-white/60'}`}>{complete ? <Check className="size-4" /> : <Icon className="size-4" />}</span><span className={`text-xs font-medium ${active ? 'text-white' : 'text-white/60'}`}>0{index + 1} <span className="ml-1.5">{label}</span></span></li>;
            })}
          </ol>
          <p className="relative mt-10 text-[11px] leading-5 text-white/45">Your profile stays yours. Organization and workspace access follows the roles your team assigns.</p>
        </aside>

        <section className="flex flex-col p-6 sm:p-10 lg:p-14">
          <div className="mb-9 flex items-center justify-between">
            <div><p className="text-xs font-semibold tracking-[0.15em] text-[#899186] uppercase">Step 0{stepIndex + 1} of 03</p><div className="mt-3 h-1 w-44 overflow-hidden rounded-full bg-[#edf0eb]"><div className="h-full rounded-full bg-[#4F46E5] transition-all" style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} /></div></div>
            {step === 'workspace' && orgRef && <Link to={`/orgs/${encodeURIComponent(orgRef)}/dashboard`} className="text-xs font-medium text-[#7d867a] hover:text-[#4F46E5]">Skip for now</Link>}
          </div>

          <div className="max-w-xl">
            <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]"><CurrentIcon className="size-5" /></span>
            <h2 className="mt-5 text-3xl font-semibold tracking-[-0.04em]">{step === 'account' ? 'Make it yours.' : step === 'organization' ? 'Who are you building with?' : 'Give your work a home.'}</h2>
            <p className="mt-2 text-sm leading-6 text-[#7d857a]">{step === 'account' ? 'Confirm how your teammates will see you.' : step === 'organization' ? 'This is your company or group. You’ll be its first organization admin.' : 'Start with one workspace. You can add more as your team grows.'}</p>
          </div>

          <form onSubmit={(event) => void submit(event)} className="mt-8 max-w-xl">
            <FieldGroup>
            {step === 'account' && <>
              <Field data-invalid={Boolean(fieldErrors.displayName)}><FieldLabel htmlFor="display-name">Display name</FieldLabel><Input id="display-name" autoComplete="name" maxLength={100} value={currentDisplayName} onChange={(event) => setDisplayName(event.target.value)} aria-invalid={Boolean(fieldErrors.displayName)} />{fieldErrors.displayName && <FieldError>{fieldErrors.displayName}</FieldError>}</Field>
              <Card size="sm" className="bg-muted/40"><CardHeader><CardTitle className="text-xs font-medium text-muted-foreground">Signed in as</CardTitle><CardDescription className="font-medium text-foreground">{session.user.email}</CardDescription></CardHeader></Card>
            </>}
            {step === 'organization' && <>
              <Field data-invalid={Boolean(fieldErrors.organizationName)}><FieldLabel htmlFor="organization-name">Organization name</FieldLabel><Input id="organization-name" autoFocus maxLength={120} value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder="Acme Studio" aria-invalid={Boolean(fieldErrors.organizationName)} />{fieldErrors.organizationName && <FieldError>{fieldErrors.organizationName}</FieldError>}</Field>
              <Card size="sm" className="bg-muted/40"><CardHeader><CardTitle className="text-xs font-medium text-muted-foreground">Organization address</CardTitle><CardDescription>worko.app/<span className="font-medium text-foreground">{toSlug(organizationName) || 'your-company'}</span></CardDescription></CardHeader></Card>
              <p className="text-sm leading-6 text-muted-foreground">You’ll start as an <Badge variant="secondary">Organization Admin</Badge> and can invite teammates after setup.</p>
            </>}
            {step === 'workspace' && <>
              <Field data-invalid={Boolean(fieldErrors.workspaceName)}><FieldLabel htmlFor="workspace-name">Workspace name</FieldLabel><Input id="workspace-name" autoFocus maxLength={120} value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} placeholder="Product and Engineering" aria-invalid={Boolean(fieldErrors.workspaceName)} />{fieldErrors.workspaceName && <FieldError>{fieldErrors.workspaceName}</FieldError>}</Field>
              <Field><FieldLabel htmlFor="workspace-address">Workspace address</FieldLabel><Input id="workspace-address" readOnly value={`worko.app/${toSlug(workspaceName) || 'your-workspace'}`} /></Field>
              <p className="text-sm leading-6 text-muted-foreground">Workspaces keep different teams and ways of working organized inside your organization.</p>
            </>}

            {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
            <Button type="submit" size="lg" disabled={isSubmitting} className="h-12 min-w-44 rounded-xl">{isSubmitting ? <><LoaderCircle data-icon="inline-start" className="animate-spin" /> Saving…</> : <>{isLastStep ? 'Open my dashboard' : 'Continue'} <ArrowRight data-icon="inline-end" /></>}</Button>
            </FieldGroup>
          </form>
        </section>
      </div>
    </main>
  );
}
