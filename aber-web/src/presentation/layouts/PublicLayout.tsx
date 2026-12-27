import type { ReactNode } from 'react';
import { PublicHeader } from './PublicHeader';
export function PublicLayout({
  login,
  title,
  description,
  children,
}: {
  login?: boolean;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-page pt-3 lg:pt-5">
      <PublicHeader login={login} />
      <main className="mx-auto grid max-w-6xl items-center gap-6 p-5 lg:grid-cols-[1fr_1.1fr] lg:gap-12 lg:py-12">
        <section className="overflow-hidden rounded-xl bg-navy-900 text-white shadow-card">
          <img
            src="/journey.svg"
            alt=""
            className="hidden w-[122%] max-w-none lg:block"
            dir="ltr"
            style={{ marginRight: '-22%' }}
          />
          <div className="p-6 lg:p-8">
            <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
            <p className="mt-3 leading-7 text-slate-200">{description}</p>
          </div>
        </section>
        <div className="grid min-w-0 gap-4">{children}</div>
      </main>
    </div>
  );
}
