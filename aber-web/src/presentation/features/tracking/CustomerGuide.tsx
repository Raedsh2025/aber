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
    <section ref={guide} id="guide" className="mx-auto max-w-[1240px] scroll-mt-10 px-5 py-10 lg:px-10">
      <h2 className="text-2xl font-extrabold text-navy-900">كيف تشحن مع عابر؟</h2>
      <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(([Icon, title, body], index) => (
          <li
            className="guide-step flex gap-3 rounded-xl border border-white bg-white/80 p-4 shadow-card"
            key={title}
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gold-100 text-[#936421]">
              <Icon size={24} />
            </span>
            <div>
              <h3 className="font-bold text-navy-900">
                {index + 1}. {title}
              </h3>
              <p className="mt-1 text-sm leading-6 text-muted">{body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div id="faq" className="scroll-mt-10 mt-10 grid gap-5 border-t border-line pt-9 lg:grid-cols-[1fr_2fr]">
        <h2 className="text-2xl font-extrabold text-navy-900">أسئلة شائعة</h2>
        <div>
          {questions.map(([question, answer]) => (
            <details
              key={question}
              className="group mb-2 rounded-lg border border-white bg-white/80 px-5 shadow-card"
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
