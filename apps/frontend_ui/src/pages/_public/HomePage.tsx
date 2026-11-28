import { ArrowRight, Check, ChevronRight, CircleDot, Layers3, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { organizationService } from '@/services/organization.service';

const capabilities = [
  { icon: ShieldCheck, label: 'Roles that make sense' },
  { icon: Layers3, label: 'One home for every project' },
  { icon: Users, label: 'Teams stay in sync' },
];

export function HomePage() {
  const { session, isLoading } = useAuth();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!session || isLoading) return;
    let active = true;
    void organizationService.listMine().then((organizations) => {
      if (!active) return;
      const firstOrganization = organizations[0];
      navigate(firstOrganization ? `/orgs/${encodeURIComponent(firstOrganization.ref)}/dashboard` : '/onboarding', { replace: true });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [isLoading, navigate, session]);

  async function start() {
    setOpening(true);
    if (!session) {
      navigate('/sign-up');
      return;
    }
    try {
      const organizations = await organizationService.listMine();
      const firstOrganization = organizations[0];
      navigate(firstOrganization ? `/orgs/${encodeURIComponent(firstOrganization.ref)}/dashboard` : '/onboarding');
    } catch {
      navigate('/onboarding');
    }
  }

  return (
    <div className="worko-scrollbar h-dvh max-h-dvh overflow-x-hidden overflow-y-auto bg-[#f7f7f4] text-[#14142B]">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-6 lg:px-10">
          <Link to="/" aria-label="Worko home" className="inline-flex items-center gap-3"><img src="/worko-logo.svg" alt="Worko" className="h-8 w-auto" /><span className="hidden border-l border-border pl-3 text-xs font-medium text-muted-foreground sm:inline">Work, organized.</span></Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Button variant="ghost" render={<Link to="/sign-in" />}>Log in</Button>
            <Button render={<Link to="/sign-up" />} className="rounded-xl">Get started <ArrowRight data-icon="inline-end" /></Button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto grid min-h-[calc(100dvh-72px)] max-w-7xl items-center gap-6 px-6 py-5 sm:gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:px-10 lg:py-4">
        <div className="pointer-events-none absolute -left-40 top-20 size-[30rem] rounded-full bg-[#EEF2FF] blur-3xl" />
        <section className="relative max-w-xl">
          <Badge variant="secondary" className="h-auto gap-2 rounded-full px-3 py-1.5"><Sparkles data-icon="inline-start" /> A calmer way to move work forward</Badge>
          <h1 className="mt-7 max-w-xl text-5xl leading-[1.04] font-semibold tracking-[-0.055em] sm:text-6xl lg:text-[4.5rem]">
            Make room for <span className="text-[#4F46E5]">great work.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-[#656b62] sm:text-lg sm:leading-8">
            Worko brings your organization, teams, and projects into one clear structure. Give people the right space to collaborate, and make access easy to manage.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button type="button" size="lg" onClick={() => void start()} disabled={opening} className="h-12 rounded-full px-6 shadow-lg shadow-primary/20 transition hover:-translate-y-0.5">
              {opening ? 'Opening…' : 'Create your workspace'} <ArrowRight data-icon="inline-end" />
            </Button>
            <span className="text-sm text-[#7b8078]">Free to get started</span>
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
            {capabilities.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-2 text-xs font-medium text-[#687067] sm:text-sm">
                <Icon className="size-4 text-[#6366F1]" /> {label}
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Worko dashboard preview" className="relative mx-auto hidden w-full max-w-[650px] lg:block">
          <div className="absolute -right-5 -bottom-8 size-44 rounded-full bg-[#FFFBEB] blur-3xl" />
          <div className="relative rotate-[1deg] rounded-[2rem] border border-[#e1e4dc] bg-white p-3 shadow-[0_35px_100px_-40px_rgba(38,48,38,.32)] sm:p-5">
            <div className="flex items-center justify-between border-b border-[#edf0eb] px-2 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]"><Layers3 className="size-4" /></div>
                <div><p className="text-sm font-semibold">Northstar Studio</p><p className="text-[11px] text-[#92978f]">Product organization</p></div>
              </div>
              <div className="flex -space-x-2">
                {['#d7a988', '#6366F1', '#8b8ba6'].map((color, index) => <span key={color} className="flex size-8 items-center justify-center rounded-full border-2 border-white text-[9px] font-bold text-white" style={{ backgroundColor: color }}>{['AM', 'JL', 'SK'][index]}</span>)}
                <span className="flex size-8 items-center justify-center rounded-full border-2 border-white bg-[#f2f3ef] text-[9px] font-semibold text-[#626a60]">+4</span>
              </div>
            </div>
            <div className="grid gap-4 p-2 pt-5 sm:grid-cols-[1.1fr_.9fr] sm:p-3 sm:pt-5">
              <div>
                <div className="mb-4 flex items-center justify-between"><div><p className="text-xs text-[#8a9086]">MONDAY, OCTOBER 21</p><h2 className="mt-1 text-lg font-semibold tracking-tight">Good morning, Alex</h2></div><span className="rounded-full bg-[#EEF2FF] px-2.5 py-1 text-[10px] font-semibold text-[#4F46E5]">On track</span></div>
                <div className="rounded-2xl bg-[#F8F8FF] p-4">
                  <div className="flex items-center justify-between"><p className="text-xs font-semibold">This week</p><span className="text-[10px] text-[#969b93]">3 of 5 complete</span></div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e5e9e2]"><div className="h-full w-[62%] rounded-full bg-[#6366F1]" /></div>
                  <div className="mt-4 space-y-2.5">
                    {[
                      ['Review onboarding flow', 'Design · Today', true],
                      ['Plan Q4 launch', 'Product · Tomorrow', false],
                      ['Share prototype', 'Design · Oct 24', false],
                    ].map(([title, meta, done]) => <div key={title as string} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5"><span className={`flex size-5 items-center justify-center rounded-md ${done ? 'bg-[#4F46E5] text-white' : 'border border-[#dfe3dc] text-transparent'}`}><Check className="size-3" /></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{title}</p><p className="mt-0.5 text-[10px] text-[#969b93]">{meta}</p></div><ChevronRight className="size-3.5 text-[#b6bbb3]" /></div>)}
                  </div>
                </div>
              </div>
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#edf0eb] p-4"><div className="flex items-center gap-2"><CircleDot className="size-4 text-[#829986]" /><p className="text-xs font-semibold">Workspace pulse</p></div><p className="mt-4 text-3xl font-semibold tracking-tight">86<span className="ml-1 text-sm font-medium text-[#8d948b]">%</span></p><p className="mt-1 text-[10px] text-[#8d948b]">A good week for the team</p><div className="mt-4 flex h-12 items-end gap-1.5">{[40, 56, 45, 70, 64, 88, 76, 96, 70, 84, 100, 90].map((height, i) => <span key={i} className={`flex-1 rounded-t-sm ${i === 11 ? 'bg-[#6366F1]' : 'bg-[#E0E7FF]'}`} style={{ height: `${height}%` }} />)}</div></div>
                <div className="rounded-2xl bg-[#4F46E5] p-4 text-white"><div className="flex items-center justify-between"><p className="text-xs font-medium text-white/75">Project spotlight</p><ArrowRight className="size-3.5 text-white/70" /></div><p className="mt-3 text-sm font-semibold">A simpler first run</p><p className="mt-1 text-[10px] leading-4 text-white/65">Make the first ten minutes feel effortless.</p><div className="mt-4 flex items-center gap-2"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20"><span className="block h-full w-2/3 rounded-full bg-[#FBBF24]" /></span><span className="text-[9px] text-white/70">4 / 6</span></div></div>
              </div>
            </div>
            <div className="flex items-center justify-between px-2 pt-3 text-[10px] text-[#a0a59d]"><span>Built for focused teams</span><span>Northstar / Product</span></div>
          </div>
          <div className="absolute -bottom-6 -left-7 hidden items-center gap-3 rounded-2xl border border-[#e2e6df] bg-white px-4 py-3 shadow-lg sm:flex"><span className="flex size-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]"><Check className="size-4" /></span><span><span className="block text-xs font-semibold">Everything in its place</span><span className="mt-0.5 block text-[10px] text-[#8b9188]">Roles, workspaces, and projects</span></span></div>
        </section>
      </main>
    </div>
  );
}
