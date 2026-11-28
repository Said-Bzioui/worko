import { ArrowRight, Building2, Check, CircleUserRound, Layers3, LoaderCircle, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { organizationService } from '@/services/organization.service';
import { userService } from '@/services/user.service';
import { workspaceService } from '@/services/workspace.service';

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
  const [searchParams, setSearchParams] = useSearchParams();
  const orgRef = searchParams.get('orgRef');
  const [step, setStep] = useState<OnboardingStep>(orgRef ? 'workspace' : 'account');
  const [displayName, setDisplayName] = useState(session?.user.name ?? '');
  const [organizationName, setOrganizationName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLoading && !session?.user) navigate('/sign-in', { replace: true });
  }, [isLoading, navigate, session?.user]);

  const stepIndex = steps.findIndex((item) => item.id === step);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      if (step === 'account') {
        await userService.updateName(displayName.trim());
        await refreshSession();
        setStep('organization');
        return;
      }
      if (step === 'organization') {
        const organization = await organizationService.create(organizationName.trim(), toSlug(organizationName));
        setSearchParams({ orgRef: organization.ref }, { replace: true });
        setWorkspaceName(`${organizationName.trim()} workspace`);
        setStep('workspace');
        return;
      }
      if (!orgRef) throw new Error('Organization reference is missing. Please start again.');
      await workspaceService.create(orgRef, workspaceName.trim(), toSlug(workspaceName));
      navigate(`/dashboard?org=${encodeURIComponent(orgRef)}`, { replace: true });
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
            {step === 'workspace' && <Link to={`/dashboard${orgRef ? `?org=${encodeURIComponent(orgRef)}` : ''}`} className="text-xs font-medium text-[#7d867a] hover:text-[#4F46E5]">Skip for now</Link>}
          </div>

          <div className="max-w-xl">
            <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]"><CurrentIcon className="size-5" /></span>
            <h2 className="mt-5 text-3xl font-semibold tracking-[-0.04em]">{step === 'account' ? 'Make it yours.' : step === 'organization' ? 'Who are you building with?' : 'Give your work a home.'}</h2>
            <p className="mt-2 text-sm leading-6 text-[#7d857a]">{step === 'account' ? 'Confirm how your teammates will see you.' : step === 'organization' ? 'This is your company or group. You’ll be its first organization admin.' : 'Start with one workspace. You can add more as your team grows.'}</p>
          </div>

          <form onSubmit={(event) => void submit(event)} className="mt-8 max-w-xl space-y-5">
            {step === 'account' && <>
              <label className="block space-y-2"><span className="text-xs font-semibold text-[#515a50]">Display name</span><Input required minLength={2} maxLength={100} autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="h-12 w-full rounded-xl border border-[#dfe4dc] bg-white px-4 text-sm outline-none focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /></label>
              <div className="rounded-xl bg-[#F8F8FF] px-4 py-3"><p className="text-[10px] font-semibold tracking-wide text-[#8d958a] uppercase">Signed in as</p><p className="mt-1 text-sm font-medium text-[#485247]">{session.user.email}</p></div>
            </>}
            {step === 'organization' && <>
              <label className="block space-y-2"><span className="text-xs font-semibold text-[#515a50]">Organization name</span><Input autoFocus required minLength={2} maxLength={120} value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder="Acme Studio" className="h-12 w-full rounded-xl border border-[#dfe4dc] bg-white px-4 text-sm outline-none focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /></label>
              <div className="rounded-xl border border-[#e8ece5] px-4 py-3"><p className="text-[10px] font-semibold tracking-wide text-[#8d958a] uppercase">Organization address</p><p className="mt-1 text-sm text-[#626b60]">worko.app/<span className="font-semibold text-[#4338CA]">{toSlug(organizationName) || 'your-company'}</span></p></div>
              <div className="rounded-xl bg-[#F5F5FF] p-4 text-xs leading-5 text-[#647063]">You’ll start as an <strong className="font-semibold text-[#4F46E5]">Organization Admin</strong> and can invite teammates after setup.</div>
            </>}
            {step === 'workspace' && <>
              <label className="block space-y-2"><span className="text-xs font-semibold text-[#515a50]">Workspace name</span><Input autoFocus required minLength={2} maxLength={120} value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} placeholder="Product and Engineering" className="h-12 w-full rounded-xl border border-[#dfe4dc] bg-white px-4 text-sm outline-none focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /></label>
              <label className="block space-y-2"><span className="text-xs font-semibold text-[#515a50]">Workspace address</span><div className="flex h-12 items-center rounded-xl border border-[#dfe4dc] bg-white px-4 text-sm text-[#9aa096]">worko.app/{toSlug(workspaceName) || 'your-workspace'}</div></label>
              <div className="rounded-xl bg-[#F8F8FF] px-4 py-3 text-xs leading-5 text-[#737c70]">Workspaces keep different teams and ways of working organized inside your organization.</div>
            </>}

            {error && <p role="alert" className="rounded-xl border border-[#f0d4cf] bg-[#fff4f1] px-3 py-2.5 text-xs leading-5 text-[#a24f42]">{error}</p>}
            <Button type="submit" disabled={isSubmitting} className="h-12 min-w-44 rounded-xl bg-[#4F46E5] px-5 text-sm font-semibold text-white hover:bg-[#4338CA]">{isSubmitting ? <><LoaderCircle className="size-4 animate-spin" /> Saving…</> : <>{isLastStep ? 'Open my dashboard' : 'Continue'} <ArrowRight className="size-4" /></>}</Button>
          </form>
        </section>
      </div>
    </main>
  );
}
