import Link from 'next/link';
import { AppBackground, SiteHeader } from '@/app/components/AppChrome';

export default function TermsPage() {
  return (
    <AppBackground>
      <SiteHeader />
      <div className="glass relative z-10 mx-auto mt-12 max-w-2xl rounded-3xl px-8 py-12">
        <Link href="/" className="text-sm text-app-accent hover:text-app-accent-hover">
          ← Back to home
        </Link>
        <h1 className="font-display mt-8 text-3xl font-bold text-app-text">Terms of service</h1>
        <p className="mt-6 leading-relaxed text-app-muted">
          This is a placeholder page for your demo deployment. Replace this content with your real terms,
          privacy policy links, and legal review before production use.
        </p>
      </div>
    </AppBackground>
  );
}
