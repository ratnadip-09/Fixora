import { ChevronDown, Mail } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { faqs } from '@/features/faqs';
import { buttonStyles } from '@/components/ui/Button';

const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL ?? 'support@fixora.local';

function Page({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="container-page max-w-3xl py-14">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
      {intro && <p className="mt-3 text-lg text-ink-soft">{intro}</p>}
      <div className="mt-8 space-y-8 text-ink-soft [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink">{children}</div>
    </div>
  );
}

export function About() {
  return (
    <Page title="About Fixora" intro="Fixora makes it simple to find and book reliable local service professionals.">
      <section><h2>What we do</h2><p>Customers discover nearby plumbers, electricians, cleaners, technicians and more, compare prices and ratings, and book a time that suits them. Providers get a professional profile, control over their hours and prices, and a clear view of their bookings and earnings.</p></section>
      <section><h2>How we keep it trustworthy</h2><p>Providers are reviewed by our team before they are verified. Each time slot can only be reserved once, every booking is tracked from request to completion, and only customers with a completed job can leave a review.</p></section>
      <div className="flex gap-3"><Link to="/services" className={buttonStyles('primary')}>Find a service</Link><Link to="/register?role=provider" className={buttonStyles('secondary')}>Become a provider</Link></div>
    </Page>
  );
}

export function Contact() {
  const subject = encodeURIComponent('Question about Fixora');
  return (
    <Page title="Contact us" intro="Questions, feedback or a problem with a booking? We’re happy to help.">
      <section>
        <h2>Email support</h2>
        <p>Write to us and include your account email and, if it’s about a booking, what happened and when.</p>
        <a href={`mailto:${SUPPORT_EMAIL}?subject=${subject}`} className={buttonStyles('primary', 'md', 'mt-4')}><Mail className="h-4 w-4" aria-hidden />{SUPPORT_EMAIL}</a>
      </section>
      <section><h2>Problem with a booking?</h2><p>Sign in, open the booking and choose <strong>Report a problem</strong>. It goes straight to our administrators, who will follow up with you in your notifications.</p></section>
    </Page>
  );
}

export function Faq() {
  return (
    <Page title="Frequently asked questions">
      <div className="divide-y divide-line border-y border-line">
        {faqs.map((f) => (
          <details key={f.q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink">{f.q}<ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden /></summary>
            <p className="mt-2">{f.a}</p>
          </details>
        ))}
      </div>
    </Page>
  );
}

const notice = 'This is a starting template. Have it reviewed by a qualified professional and adapted to your jurisdiction before launching commercially.';

export function Terms() {
  return (
    <Page title="Terms and conditions" intro="By creating an account or booking a service you agree to these terms.">
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>
      <section><h2>The service</h2><p>Fixora is a marketplace that connects customers with independent service providers. Providers are not employees of Fixora, and the service contract for each job is between the customer and the provider.</p></section>
      <section><h2>Accounts</h2><p>You must provide accurate information and keep your password secure. We may suspend accounts that break these terms or harm other users.</p></section>
      <section><h2>Bookings and cancellations</h2><p>A booking is confirmed when the provider accepts it. Customers may cancel pending bookings at any time and accepted bookings until the cut-off shown in the app. Providers must give a reason when cancelling an accepted booking.</p></section>
      <section><h2>Prices</h2><p>Prices are set by providers. The final price may differ from the estimate when the provider confirms the completed job.</p></section>
      <section><h2>Reviews</h2><p>Reviews must be honest and relate to a completed job. We may hide reviews that are abusive, misleading or unrelated to the service.</p></section>
      <section><h2>Contact</h2><p>Questions about these terms can be sent from our <Link to="/contact" className="font-semibold text-primary hover:underline">contact page</Link>.</p></section>
    </Page>
  );
}

export function Privacy() {
  return (
    <Page title="Privacy policy" intro="How Fixora handles your personal information.">
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>
      <section><h2>What we collect</h2><p>Your name, email, optional phone number, the addresses you enter for bookings, your booking and review history, and, for providers, business and location details.</p></section>
      <section><h2>How we use it</h2><p>To run your account, match you with providers, process bookings, send booking notifications, keep the platform safe and improve the service.</p></section>
      <section><h2>Who sees your details</h2><p>Providers see your first name and city until they accept your booking, and your full address and phone number afterwards. Public pages show reviewers only as a first name and last initial. We do not sell personal information.</p></section>
      <section><h2>Security</h2><p>Passwords are stored only as salted hashes. Sessions use short-lived tokens and a protected cookie, and you can sign out of all devices by changing your password.</p></section>
      <section><h2>Your choices</h2><p>You can edit your details in your profile settings. To request deletion of your account, contact us from the <Link to="/contact" className="font-semibold text-primary hover:underline">contact page</Link>.</p></section>
    </Page>
  );
}
