import type { JSX } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/presentation/components/ui/Card';

export function ForbiddenPage(): JSX.Element {
  return (
    <main className="min-h-screen bg-page flex items-center justify-center p-6">
      <Card className="max-w-md text-center">
        <ShieldAlert className="mx-auto mb-4 text-gold-500" size={44} />
        <h1 className="text-navy-900 text-2xl font-extrabold">
          الوصول مقيّد <bdi className="text-sm text-muted">403</bdi>
        </h1>
        <p className="mt-2">لا تملك صلاحية الوصول إلى هذه الصفحة.</p>
        <Link
          to="/dashboard"
          className="mt-5 inline-block rounded-md bg-navy-900 px-6 py-3 font-bold text-white"
        >
          العودة إلى الصفحة الرئيسية
        </Link>
      </Card>
    </main>
  );
}
