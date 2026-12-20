import { Link } from 'react-router-dom';
import { Logo } from '@/components/ui/Logo';

export function Footer() {
  return (
    <footer className="bg-ink text-slate-300">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm text-slate-400">Reliable Local Services, Just a Click Away.</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Explore</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-white" to="/services">Browse services</Link></li>
            <li><Link className="hover:text-white" to="/#how-it-works">How it works</Link></li>
            <li><Link className="hover:text-white" to="/faq">FAQ</Link></li>
            <li><Link className="hover:text-white" to="/about">About us</Link></li>
            <li><Link className="hover:text-white" to="/contact">Contact us</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Join Fixora</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-white" to="/register">Book a service</Link></li>
            <li><Link className="hover:text-white" to="/register?role=provider">Become a provider</Link></li>
            <li><Link className="hover:text-white" to="/login">Sign in</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-slate-500">
        <Link className="hover:text-white" to="/terms">Terms</Link> · <Link className="hover:text-white" to="/privacy">Privacy</Link> · © {new Date().getFullYear()} Fixora. All rights reserved.
      </div>
    </footer>
  );
}
