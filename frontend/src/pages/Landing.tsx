import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { BadgeCheck, CalendarX2, ChevronDown, ListChecks, Search, Wallet } from 'lucide-react';
import { iconForCategory } from '@/features/categoryIcons';
import { fetchCategories } from '@/services/endpoints';
import { buttonStyles } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/utils/cn';

// The same lifecycle the backend enforces with its BookingStatus enum.
const track = [
  { status: 'Requested', text: 'You pick a time and describe the job.' },
  { status: 'Accepted', text: 'The provider confirms and the slot is held for you.' },
  { status: 'In progress', text: 'The provider marks the work as started.' },
  { status: 'Completed', text: 'You review the work and leave a rating.' },
];

const steps = [
  { title: 'Find a professional', text: 'Search by service or location and compare prices and ratings.' },
  { title: 'Choose a time', text: 'Only slots the provider is actually free for are offered.' },
  { title: 'Confirm the booking', text: 'Add your address and notes. You see the estimated price first.' },
  { title: 'Get it done', text: 'Track the job from request to completion, then rate the work.' },
];

const reasons = [
  { icon: BadgeCheck, title: 'Verified by our team', text: 'Providers are reviewed by Fixora administrators before they are marked as verified.' },
  { icon: Wallet, title: 'Prices before you commit', text: 'Every service shows its price up front, so there are no surprises at the door.' },
  { icon: CalendarX2, title: 'No double-booking', text: 'A time slot can only be reserved once, even when two people book at the same moment.' },
  { icon: ListChecks, title: 'Every step tracked', text: 'Status updates and notifications keep you informed from request to completion.' },
];

const faqs = [
  { q: 'How do I book a service?', a: 'Create a free account, choose a service, pick an available date and time, enter your address and confirm. The provider then accepts or declines your request.' },
  { q: 'Does it cost anything to use Fixora?', a: 'Creating an account and browsing is free. The price of each job is set by the provider and shown before you confirm.' },
  { q: 'How are providers verified?', a: 'Providers submit a professional profile that Fixora administrators review. Only approved providers carry the verified badge.' },
  { q: 'Can I cancel a booking?', a: 'Yes. You can cancel a pending or accepted booking from your dashboard before the service starts.' },
  { q: 'How do I become a provider?', a: 'Register with a provider account, complete your profile and list your services. You can start receiving requests once an administrator verifies you.' },
];

export default function Landing() {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const { data: categories, isLoading } = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(term.trim() ? `/services?q=${encodeURIComponent(term.trim())}` : '/services');
  };

  return (
    <>
      {/* Hero */}
      <section className="border-b border-line bg-white">
        <div className="container-page grid items-center gap-12 py-16 lg:grid-cols-[1.15fr_1fr] lg:py-24">
          <div>
            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
              Reliable Local Services, Just a Click Away.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-ink-soft">
              Fixora connects you with plumbers, electricians, cleaners and other local professionals. Compare prices, book a time that works and track the job.
            </p>

            <form onSubmit={onSearch} role="search" className="mt-8 flex max-w-xl flex-col gap-2 rounded-xl border border-line bg-white p-2 shadow-lift sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" aria-hidden />
                <input
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  aria-label="What service do you need?"
                  placeholder="What do you need fixed?"
                  className="h-11 w-full rounded-lg pl-10 pr-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                />
              </div>
              <button type="submit" className={buttonStyles('primary', 'md')}>Find services</button>
            </form>

            <div className="mt-5 flex flex-wrap gap-2" aria-label="Popular searches">
              {isLoading
                ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-8 w-24 rounded-full" />)
                : categories?.slice(0, 5).map((c) => (
                    <Link key={c.id} to={`/services?q=${encodeURIComponent(c.name)}`} className="rounded-full border border-line px-3 py-1.5 text-sm text-ink-soft hover:border-primary hover:text-primary">
                      {c.name}
                    </Link>
                  ))}
            </div>
          </div>

          <aside aria-label="How a booking is tracked" className="rounded-2xl border border-line bg-canvas p-6">
            <h2 className="text-base font-bold">Every booking is tracked</h2>
            <ol className="mt-5">
              {track.map((t, i) => (
                <li key={t.status} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < track.length - 1 && <span className="absolute left-[11px] top-6 h-full w-px bg-primary-200" aria-hidden />}
                  <span className={cn('relative z-10 mt-0.5 h-6 w-6 shrink-0 rounded-full border-2 bg-white', i === track.length - 1 ? 'border-accent bg-accent' : 'border-primary')} aria-hidden />
                  <div>
                    <p className="text-sm font-bold">{t.status}</p>
                    <p className="text-sm text-ink-muted">{t.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </section>

      {/* Categories */}
      <section className="container-page py-16" aria-labelledby="cats">
        <div className="flex items-end justify-between gap-4">
          <h2 id="cats" className="text-3xl font-extrabold">Popular services</h2>
          <Link to="/services" className="text-sm font-semibold text-primary hover:underline">View all</Link>
        </div>
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
          {isLoading
            ? Array.from({ length: 10 }, (_, i) => <li key={i}><Skeleton className="h-28" /></li>)
            : categories?.map((c) => {
                const Icon = iconForCategory(c.slug);
                return (
                  <li key={c.id}>
                    <Link to={`/services?q=${encodeURIComponent(c.name)}`} className="group flex h-full flex-col gap-3 rounded-xl border border-line bg-white p-4 transition-colors hover:border-primary">
                      <Icon className="h-6 w-6 text-primary" aria-hidden />
                      <span className="text-sm font-semibold leading-snug">{c.name}</span>
                    </Link>
                  </li>
                );
              })}
        </ul>
        {!isLoading && !categories?.length && <p className="mt-6 text-sm text-ink-muted">Service categories will appear here once they are added.</p>}
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 border-y border-line bg-white py-16" aria-labelledby="how">
        <div className="container-page">
          <h2 id="how" className="text-3xl font-extrabold">How Fixora works</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{i + 1}</span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-ink-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Why Fixora */}
      <section className="container-page py-16" aria-labelledby="why">
        <h2 id="why" className="max-w-lg text-3xl font-extrabold">Why people book through Fixora</h2>
        <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {reasons.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <Icon className="mt-0.5 h-6 w-6 shrink-0 text-accent-700" aria-hidden />
              <div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-1 text-ink-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Become a provider */}
      <section className="bg-ink py-16 text-white" aria-labelledby="provider">
        <div className="container-page flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-xl">
            <h2 id="provider" className="text-3xl font-extrabold">Run a local service business?</h2>
            <p className="mt-3 text-slate-300">List your services, set your own hours and prices, and accept the jobs that suit you. Track your earnings in one place.</p>
          </div>
          <Link to="/register?role=provider" className={buttonStyles('primary', 'lg', 'bg-white !text-ink hover:!bg-primary-50')}>Become a provider</Link>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="container-page scroll-mt-20 py-16" aria-labelledby="faq-title">
        <h2 id="faq-title" className="text-3xl font-extrabold">Questions, answered</h2>
        <div className="mt-8 max-w-3xl divide-y divide-line border-y border-line">
          {faqs.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {f.q}
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="mt-2 max-w-2xl text-ink-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
