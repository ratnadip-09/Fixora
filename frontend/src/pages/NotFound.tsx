import { Link } from 'react-router-dom';
import { buttonStyles } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="container-page py-28 text-center">
      <p className="font-display text-6xl font-extrabold text-primary">404</p>
      <h1 className="mt-4 text-2xl font-bold">That page doesn’t exist</h1>
      <p className="mt-2 text-ink-muted">The link may be broken or the page may have moved.</p>
      <Link to="/" className={buttonStyles('primary', 'md', 'mt-8')}>Back to home</Link>
    </div>
  );
}
