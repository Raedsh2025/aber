import './guide.css';
import { useEffect, useRef } from 'react';
import { PackageCheck, Store, Truck, KeyRound, ChevronDown } from 'lucide-react';
const steps = [
  [Store, 'سلّم شحنتك', 'زُر فرع الإرسال مع بيانات المستلم.'],
  [PackageCheck, 'استلم البوليصة', 'احتفظ برقم التتبّع وشاركه مع المستلم.'],
  [Truck, 'تابع الرحلة', 'راجع آخر حالة مسجّلة حتى وصول الشحنة.'],
  [KeyRound, 'استلم بأمان', 'قدّم رمز التسليم لموظف فرع الوجهة.'],
] as const;
const questions = [
  [
    'أين أجد رقم البوليصة؟',
    'تجده على إيصال الشحن بجانب رمز QR. إذا فقدت الإيصال، تواصل مع فرع الإرسال.',
  ],
  [
    'هل أحتاج إلى حساب لشحن طرد؟',
    'يمكنك حساب التكلفة ومتابعة الشحنة دون حساب. يمكنك تسجيل طلب مسبق بحساب عميل اختياري. لإصدار البوليصة، خذ الطرد إلى فرع شركة الشحن للتحقق من وزنه وتسجيل بياناته.',
  ],
  [
    'هل يظهر موقع الشاحنة مباشرة؟',
    'يعرض التتبّع آخر إجراء سجّله الفريق ووقته. قد تبقى الحالة «في الطريق» حتى يسجّل السائق وصول الشحنة.',
  ],
  [
    'ماذا أفعل إذا فقدت رمز التسليم؟',
    'راجع فرع الوجهة للتحقق من هويتك وطلب رمز بديل من الإدارة العامة. لا تشارك الرمز إلا مع الموظف عند الاستلام.',
  ],
];
export function CustomerGuide() {
  const guide = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!guide.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('guide-visible');
        observer.unobserve(entry.target);
      }
    });
    guide.current.querySelectorAll('.guide-step, #faq').forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);
  return (
    <section
      ref={guide}
      id="guide"
      className="mx-auto max-w-[1240px] scroll-mt-28 px-5 pb-12 pt-5 lg:px-10"
    >
      <div className="shipping-guide bg-brand rounded-[28px] px-6 py-7 text-white shadow-lift sm:px-9 sm:py-9">
        <h2 className="text-2xl font-extrabold">كيف تشحن مع عابر؟</h2>
        <ol className="mt-6 grid gap-y-6 md:grid-cols-4">
          {steps.map(([Icon, title, body], index) => (
            <li className="guide-step relative flex gap-4 md:block md:pe-4" key={title}>
              <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl border border-[#ffe3a3]/40 bg-[#214365] text-[#ffce73] shadow-card">
                <Icon size={24} />
                <span
                  aria-hidden="true"
                  className="absolute -end-2 -top-2 grid size-5 place-items-center rounded-full bg-[#ffce73] text-xs font-extrabold text-navy-900"
                >
                  {index + 1}
                </span>
              </span>
              <div className="md:mt-4">
                <h3 className="font-bold text-lg">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-100">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div id="faq" className="scroll-mt-28 mt-8 grid gap-5 pt-5 lg:grid-cols-[1fr_2fr]">
        <h2 className="text-2xl font-extrabold text-navy-900">أسئلة شائعة</h2>
        <div>
          {questions.map(([question, answer]) => (
            <details
              key={question}
              className="group mb-3 rounded-lg border border-white bg-white/80 px-5 shadow-card transition-shadow hover:shadow-lift open:ring-1 open:ring-gold-500/50"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-bold text-navy-900">
                {question}
                <ChevronDown
                  size={18}
                  className="shrink-0 transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="pb-5 leading-8 text-muted">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
