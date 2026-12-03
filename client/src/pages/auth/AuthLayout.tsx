import type { ReactNode } from 'react';
import { Activity, CalendarCheck, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { ThemeToggle } from '@/components/common/ThemeToggle';

const highlights = [
  { icon: CalendarCheck, title: 'Smart attendance', text: 'Check members in with a code in seconds.' },
  { icon: Activity, title: 'Live business insights', text: 'Revenue, retention and renewals at a glance.' },
  { icon: ShieldCheck, title: 'Secure by design', text: 'Role-based access with audited actions.' },
];

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="bg-hero relative hidden overflow-hidden p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo light />
        <div className="max-w-md">
          <h2 className="text-4xl leading-tight font-extrabold">Run your gym like the best-coached team in town.</h2>
          <p className="mt-4 text-white/70">Memberships, attendance, trainers and revenue, all in one calm dashboard built for owners, staff and members.</p>
          <ul className="mt-10 grid gap-5">
            {highlights.map((h) => (
              <li key={h.title} className="flex items-start gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <h.icon className="size-5 text-primary" />
                </span>
                <div>
                  <p className="font-semibold">{h.title}</p>
                  <p className="text-sm text-white/60">{h.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-white/40">&copy; {new Date().getFullYear()} GymFlow. Train hard, manage smart.</p>
      </aside>

      <main className="flex flex-col">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-8">
          <div className="w-full max-w-[420px]">
            <h1 className="text-3xl font-extrabold">{title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
          </div>
        </div>
      </main>
    </div>
  );
}
