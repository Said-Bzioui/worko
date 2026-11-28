import { Activity, ArrowDownToLine, ArrowRight, Building2, Command, LayoutDashboard, LogOut, Plus, Search, Sparkles, Users, Layers3 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { organizationService, type Organization } from '@/services/organization.service';
import { workspaceService, type Workspace } from '@/services/workspace.service';

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'W';
}

function formatDate() {
  return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
}

export function DashboardPage() {
  const { session, isLoading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [workspaceData, setWorkspaceData] = useState<{ orgRef: string; items: Workspace[] }>({ orgRef: '', items: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const selectedRef = searchParams.get('org');

  useEffect(() => {
    if (authLoading) return;
    if (!session?.user) {
      navigate('/sign-in', { replace: true });
      return;
    }
    let active = true;
    void organizationService.listMine().then((items) => {
      if (!active) return;
      if (!items.length) {
        navigate('/onboarding', { replace: true });
        return;
      }
      setOrganizations(items);
      setError('');
    }).catch((loadError) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'We could not load your organizations.');
    }).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [authLoading, navigate, session?.user]);

  useEffect(() => {
    if (!organizations.length) return;
    if (!selectedRef || !organizations.some((item) => item.ref === selectedRef)) {
      setSearchParams({ org: organizations[0]!.ref }, { replace: true });
    }
  }, [organizations, selectedRef, setSearchParams]);

  const organization = useMemo(
    () => organizations.find((item) => item.ref === selectedRef) ?? organizations[0] ?? null,
    [organizations, selectedRef],
  );

  useEffect(() => {
    if (!organization) return;
    let active = true;
    void workspaceService.listForOrganization(organization.ref).then((items) => {
      if (active) setWorkspaceData({ orgRef: organization.ref, items });
    }).catch((loadError) => {
      if (!active) return;
      setWorkspaceData({ orgRef: organization.ref, items: [] });
      setError(loadError instanceof Error ? loadError.message : 'We could not load your workspaces.');
    });
    return () => { active = false; };
  }, [organization]);

  const isLoadingWorkspaces = Boolean(organization && workspaceData.orgRef !== organization.ref);
  const workspaces = workspaceData.orgRef === organization?.ref ? workspaceData.items : [];

  const isAdmin = organization?.roleKeys.includes('org_admin') ?? false;

  async function handleSignOut() {
    await signOut();
    navigate('/', { replace: true });
  }

  if (authLoading || isLoading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f5f7f3] text-[#4F46E5]"><div className="size-7 animate-spin rounded-full border-2 border-[#dfe8dc] border-t-[#4F46E5]" /></div>;
  }

  return (
    <div className="min-h-screen bg-[#f5f7f3] text-[#202820]">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col border-r border-[#e8ece5] bg-white px-4 py-5 lg:flex">
        <Link to="/dashboard" className="mb-8 flex items-center px-2"><img src="/worko-logo.svg" alt="Worko" className="h-7 w-auto" /></Link>
        <label className="flex items-center gap-3 rounded-xl border border-[#e8ece5] p-2.5 transition hover:bg-[#f8f9f6]"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]"><Building2 className="size-4" /></span><span className="min-w-0 flex-1"><span className="mb-1 block text-[9px] text-[#8f968d]">Organization</span><select aria-label="Select organization" value={organization?.ref ?? ''} onChange={(event) => setSearchParams({ org: event.target.value })} className="w-full truncate bg-transparent text-xs font-semibold outline-none">{organizations.map((item) => <option key={item.ref} value={item.ref}>{item.name} · {item.roleKeys.includes('org_admin') ? 'Admin' : 'Member'}</option>)}</select></span></label>
        <div className="mt-7 px-3 text-[10px] font-semibold tracking-[0.14em] text-[#a0a69d] uppercase">Workspace</div>
        <nav className="mt-2 space-y-1">
          <Link to={`/dashboard?org=${organization?.ref ?? ''}`} className="flex items-center gap-3 rounded-xl bg-[#EEF2FF] px-3 py-2.5 text-xs font-semibold text-[#4338CA]"><LayoutDashboard className="size-4" /> Overview</Link>
          <a href="#your-workspaces" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium text-[#697267] transition hover:bg-[#F8F8FF]"><Layers3 className="size-4" /> Workspaces</a>
          {isAdmin && <a href="#team-access" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium text-[#697267] transition hover:bg-[#F8F8FF]"><Users className="size-4" /> Team access</a>}
        </nav>
        <div className="mt-auto space-y-1 border-t border-[#edf0eb] pt-4">
          <button type="button" onClick={() => void handleSignOut()} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs text-[#737b70] hover:bg-[#F8F8FF]"><LogOut className="size-4" /> Sign out</button>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-10 flex h-[68px] items-center justify-between border-b border-[#e8ece5] bg-white/90 px-5 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3 lg:hidden"><img src="/worko-mark.svg" alt="Worko" className="size-8 rounded-lg" /><span className="text-sm font-semibold">Worko</span></div>
          <div className="hidden items-center gap-2 text-xs text-[#92998f] lg:flex"><span>Workspace</span><span>/</span><span className="font-medium text-[#4338CA]">Overview</span></div>
          <div className="flex flex-1 justify-center px-4 lg:justify-end"><div aria-label="Search coming soon" className="hidden h-9 w-full max-w-[340px] items-center gap-2 rounded-xl border border-[#e8ece5] bg-[#fafbf9] px-3 text-xs text-[#9aa096] sm:flex"><Search className="size-3.5" /> Search anything <span className="ml-auto inline-flex items-center gap-1 rounded border border-[#e2e6df] px-1.5 py-0.5 text-[9px]"><Command className="size-3" /> K</span></div></div>
          <div className="flex items-center gap-3"><span className="hidden h-7 w-px bg-[#e9ece6] sm:block" /><button onClick={() => void handleSignOut()} className="flex items-center gap-2 rounded-full hover:bg-[#F8F8FF] sm:px-1.5 sm:py-1"><span className="flex size-8 items-center justify-center rounded-full bg-[#EEF2FF] text-[10px] font-bold text-[#4338CA]">{initials(session?.user.name ?? '')}</span><span className="hidden text-left sm:block"><span className="block max-w-28 truncate text-[11px] font-semibold">{session?.user.name}</span><span className="block text-[9px] text-[#91988e]">{isAdmin ? 'Admin' : 'Member'}</span></span></button></div>
        </header>

        <main className="mx-auto max-w-7xl px-5 py-7 sm:px-8 sm:py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-medium text-[#8b9388]">{formatDate()}</p><h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Good morning, {session?.user.name.split(' ')[0]} <span aria-hidden="true">✳</span></h1><p className="mt-2 text-sm text-[#7c8579]">Here’s your organization at a glance.</p></div>
            {isAdmin && organization && <Link to={`/onboarding?orgRef=${encodeURIComponent(organization.ref)}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#4F46E5] px-4 text-xs font-semibold text-white transition hover:bg-[#4338CA]"><Plus className="size-4" /> Add workspace</Link>}
          </div>

          {error && <p role="alert" className="mt-6 rounded-xl border border-[#f0d4cf] bg-[#fff4f1] px-4 py-3 text-sm text-[#a24f42]">{error}</p>}

          <section className="mt-8 grid gap-4 sm:grid-cols-3">
            <article className="rounded-2xl border border-[#e6eae3] bg-white p-5"><div className="flex items-center justify-between"><span className="text-xs font-medium text-[#7e877b]">Your role</span><span className="flex size-8 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]"><Users className="size-4" /></span></div><p className="mt-4 text-xl font-semibold">{isAdmin ? 'Organization admin' : 'Team member'}</p><p className="mt-1 text-[11px] text-[#92998f]">Access is based on your assigned role</p></article>
            <article className="rounded-2xl border border-[#e6eae3] bg-white p-5"><div className="flex items-center justify-between"><span className="text-xs font-medium text-[#7e877b]">Workspaces</span><span className="flex size-8 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#A16207]"><Layers3 className="size-4" /></span></div><p className="mt-4 text-xl font-semibold">{isLoadingWorkspaces ? '…' : workspaces.length}</p><p className="mt-1 text-[11px] text-[#92998f]">Inside {organization?.name}</p></article>
            <article className="rounded-2xl border border-[#e6eae3] bg-white p-5"><div className="flex items-center justify-between"><span className="text-xs font-medium text-[#7e877b]">Projects</span><span className="flex size-8 items-center justify-center rounded-xl bg-[#edf0f6] text-[#697898]"><Activity className="size-4" /></span></div><p className="mt-4 text-xl font-semibold">{workspaces.reduce((total, workspace) => total + workspace._count.projects, 0)}</p><p className="mt-1 text-[11px] text-[#92998f]">Across your accessible workspaces</p></article>
          </section>

          <section id="your-workspaces" className="mt-9">
            <div className="mb-4 flex items-center justify-between"><div><h2 className="text-base font-semibold">Your workspaces</h2><p className="mt-1 text-xs text-[#8a9287]">Places where your team plans and delivers work.</p></div><span className="rounded-full border border-[#e4e9e1] bg-white px-3 py-1 text-[10px] font-medium text-[#737c70]">{workspaces.length} total</span></div>
            {isLoadingWorkspaces ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><div className="h-36 animate-pulse rounded-2xl bg-[#e9ede6]" /><div className="h-36 animate-pulse rounded-2xl bg-[#e9ede6]" /></div> : workspaces.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{workspaces.map((workspace, index) => <article key={workspace.ref} className="group rounded-2xl border border-[#e6eae3] bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#c7d2fe] hover:shadow-[0_18px_40px_-30px_rgba(37,60,41,.28)]"><div className="flex items-start justify-between"><span className={`flex size-10 items-center justify-center rounded-xl ${index % 3 === 0 ? 'bg-[#EEF2FF] text-[#4F46E5]' : index % 3 === 1 ? 'bg-[#f3efe5] text-[#8a7651]' : 'bg-[#eceef5] text-[#687493]'}`}><Layers3 className="size-4" /></span></div><h3 className="mt-4 text-sm font-semibold">{workspace.name}</h3><p className="mt-1 text-[11px] text-[#90978d]">{workspace._count.projects} projects · {workspace._count.members} members</p><div className="mt-5 flex items-center justify-between border-t border-[#f0f2ee] pt-3"><span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[#4F46E5]"><span className="size-1.5 rounded-full bg-[#6366F1]" /> Active</span><span className="text-[10px] font-medium text-[#92998f]">Workspace</span></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-[#d8dfd4] bg-white/60 p-8 text-center"><span className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4338CA]"><Layers3 className="size-5" /></span><h3 className="mt-3 text-sm font-semibold">A clean slate for your team</h3><p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-[#879084]">{isAdmin ? 'Create your first workspace so everyone has a clear place to collaborate.' : 'Your organization does not have a workspace yet. Ask an admin to create one.'}</p>{isAdmin && organization && <Link to={`/onboarding?orgRef=${encodeURIComponent(organization.ref)}`} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white">Create workspace <ArrowRight className="size-3.5" /></Link>}</div>}
          </section>

          {isAdmin && <section id="team-access" className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e6eae3] bg-[#EEF2FF] p-5 sm:p-6"><div className="flex items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#4338CA]"><Sparkles className="size-4" /></span><div><h2 className="text-sm font-semibold">Your organization is ready</h2><p className="mt-1 max-w-xl text-xs leading-5 text-[#758172]">Create a workspace for each team’s work. Membership and permissions stay scoped to your organization.</p></div></div>{organization && <Link to={`/onboarding?orgRef=${encodeURIComponent(organization.ref)}`} className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#d8e2d5] bg-white px-3 text-xs font-semibold text-[#4F46E5]">Create workspace <ArrowRight className="size-3.5" /></Link>}</section>}

          <div className="mt-9 flex items-center justify-between border-t border-[#e7ebe4] pt-5 text-[10px] text-[#9aa096]"><span>WORKO · Keep the work moving.</span><button onClick={() => void handleSignOut()} className="inline-flex items-center gap-1.5 hover:text-[#475c49]"><ArrowDownToLine className="size-3.5 rotate-180" /> Sign out</button></div>
        </main>
      </div>
    </div>
  );
}
