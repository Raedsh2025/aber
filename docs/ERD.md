# عابر | مخطط الكيانات والعلاقات

يعرض كل ملف النموذج كاملًا على صفحة واحدة. استخدم **Crow’s Foot** لمراجعة حقول PostgreSQL وقيود الربط، و**Chen** لشرح الكيانات وخصائصها والعلاقات بينها.

| الأسلوب | المصدر القابل للتعديل | للطباعة | صورة كاملة |
| --- | --- | --- | --- |
| Crow’s Foot | [Draw.io](diagrams/Aber-Crow-Foot.drawio) | [PDF](diagrams/Aber-Crow-Foot.pdf) | [PNG](diagrams/Aber-Crow-Foot.png) |
| Chen | [Draw.io](diagrams/Aber-Chen.drawio) | [PDF](diagrams/Aber-Chen.pdf) | [PNG](diagrams/Aber-Chen.png) |

## Crow’s Foot

![مخطط عابر بأسلوب قدم الغراب](diagrams/Aber-Crow-Foot.png)

تضم اللوحة 15 جدولًا و131 حقلًا و37 علاقة. يبيّن كل صف نوع المفتاح واسم الحقل ونوع البيانات. يلتقي الخط بالجدول التابع عند صف المفتاح الخارجي. يمثّل الطرف الآخر الجدول المرجعي، ويكشف تمرير المؤشر على الخط في Draw.io اسم العمود المرجعي.

**قراءة العلاقة** لمعرفة عدد الشحنات التي قد تحملها رحلة واحدة، اقرأ الرمز عند طرف `shipments`. الدائرة مع قدم الغراب تعني صفرًا أو أكثر. وعند طرف `trips` تعني الدائرة مع الخط العمودي أن للشحنة صفرًا أو رحلة واحدة. يشير الخطان العموديان إلى واحد إلزامي.

- يدل الخط المتصل على أن المفتاح الخارجي جزء من المفتاح الأساسي للتابع، كما في `route_prices`. يظهر الخط متقطّعًا في باقي العلاقات. الأقواس الصغيرة عند التقاطعات تعني مرور خط فوق آخر.
- يدل `PK` على المفتاح الأساسي و`FK` على المفتاح الخارجي. تعني علامة `?` بجانب النوع قبول `NULL`، ويختصر `timestamptz` النوع `timestamp with time zone`.
- يميّز `UQ` الحقل الفريد بمفرده. تشكّل الحقول الموسومة بـ`U1` في الجدول نفسه قيد تفرّد مركّبًا. مثلًا، تتفرّد توليفة الرحلة والشحنة ونوع المسح في `manifest_scans`.
- يميّز `UX` فهارس التفرّد التي تتجاهل حالة الأحرف في `users`. يشمل فهرس رقم الرخصة القيم الموجودة فقط.

**التعديل** افتح [المصدر](diagrams/Aber-Crow-Foot.drawio) من **File → Open From → Device** في [Draw.io](https://app.diagrams.net/). اسحب الجدول من رأسه لتحريكه مع حقوله، وانقر مرتين على النص لتعديله. يمكنك إخفاء طبقة **Relationships** من **View → Layers** عند مراجعة الحقول. عند إعادة ترتيب الصفوف، راجع مواضع اتصال المفاتيح الخارجية.

## Chen

[المصدر القابل للتعديل في Draw.io](diagrams/Aber-Chen.drawio) · [عرض PDF على صفحة واحدة](diagrams/Aber-Chen.pdf) · [الصورة بالدقة الكاملة](diagrams/Aber-Chen.png) · [حالات الاستخدام](USE_CASES.md)

يجمع المخطط 15 كيانًا و37 علاقة على لوحة واحدة. تتطابق الأسماء الإنجليزية مع قاعدة PostgreSQL بعد [الترحيلات 001 إلى 011](../aber-api/db/migrations). تصف الأسماء العربية دور كل علاقة، بما في ذلك العلاقات المتعددة بين الكيانين نفسيهما.

![مخطط عابر الكامل بأسلوب Chen](diagrams/Aber-Chen.png)

### قراءة مخطط Chen

- **المستطيل الأزرق** كيان. **الشكل البيضاوي الأخضر** خاصية. يميّز الخط تحت الاسم المفتاح الأساسي. يظهر الخط تحت جزأي المفتاح المركّب في كل من `route_prices` و`event_reads`.
- **المعيّن الذهبي** علاقة. تمثّل الوصلات المقوّسة عند التقاطع مرور خط فوق آخر دون ربطهما.
- تُقرأ حدود المشاركة عند الكيان نفسه. تعني `(1, 1)` مشاركة واحدة إلزامية، و`(0, 1)` مشاركة اختيارية واحدة على الأكثر، و`(0, N)` من صفر إلى عدة مشاركات.
- مثال على علاقة «تحمل» بين `trips` و`shipments`، تظهر `(0, N)` عند الرحلة لأنها قد تحمل عدة شحنات، وتظهر `(0, 1)` عند الشحنة لأن إسنادها إلى رحلة واحدة يمكن أن يتم لاحقًا.

### تعديل مخطط Chen في Draw.io

1. نزّل ملف `.drawio` وافتحه في [diagrams.net](https://app.diagrams.net/) من **File → Open From → Device**.
2. انقر مرتين على أي اسم لتعديله. يمكنك تحريك الأشكال وتعديل مسار كل وصلة. يعرض تمرير المؤشر فوق المعيّن اسم المفتاح الخارجي والعمود المرجعي.
3. من **View → Layers** أخفِ طبقة **Attributes** لعرض الكيانات والعلاقات فقط. أظهرها مجددًا للاطلاع على الخصائص.
4. احتفظ بنسخة المصدر عند التصدير. صُمّمت اللوحة للتكبير أو الطباعة بمقاس كبير.

### مطابقة نموذج Chen مع قاعدة البيانات

من بين 131 حقلًا تظهر 97 خاصية بيضاوية، تشمل ثلاثة حقول تدخل في مفاتيح أساسية مركّبة وتشير أيضًا إلى جداول أخرى. تظهر الحقول المرجعية الـ34 الباقية في العلاقات دون تكرارها كخصائص. يضم [دليل الحقول](diagrams/erd.svg) جميع الأسماء والأنواع والقيود.

## كيف تقرأ الجداول؟

| المجال | الجداول | القاعدة التي تهم القارئ |
| --- | --- | --- |
| الشبكة | `companies`، `branches`، `governorates` | تعمل عابر بشركة واحدة. يتبع كل فرع شركة ومحافظة. |
| التسعير | `route_prices` | المفتاح المركّب يضم محافظة الانطلاق ثم الوصول. تسعير حلب إلى دمشق مستقل عن الاتجاه العكسي. |
| الحسابات | `users`، `event_reads` | الدور يحدّد الصلاحية. يجمع مفتاح القراءة المستخدم ومفتاح الحدث. تنشئ الخدمة الإشعارات من بيانات التشغيل. |
| الأسطول | `vehicles`، `trips`، `trip_dispatch_events` | تربط الرحلة فرعين، ويسجل كل حدث الفاعل والإجراء والوقت. قد يخلو سجل الرحلة من سائق أو مركبة. |
| الطلبات | `shipping_requests` | يحفظ الطلب بيانات الطرد في `payload`، ويضم الشكوى والرد والتقييم. يرتبط ببوليصة واحدة عند الاعتماد فقط. |
| الشحنات | `shipments`، `shipment_status_log` | رقم البوليصة فريد. يجوز إنشاء شحنة مباشرة في الفرع، وإسنادها إلى رحلة لاحقًا. يحتفظ السجل بتغيّر الحالة. |
| المطابقة | `manifest_scans` | يُسمح بمسح واحد لكل توليفة من الرحلة والشحنة ونوع المسح، سواء كان تحميلًا أو وصولًا. |
| المالية | `collections`، `branch_expenses` | لكل شحنة تحصيل واحد على الأكثر. رقم سند المصروف فريد داخل الفرع. |

## مفاتيح وقيود مهمة

- تعني `PK` مفتاحًا أساسيًا و`FK` مفتاحًا خارجيًا و`U` مشاركة في قيد فريد. يعبّر `?` عن قبول `NULL`. يعرض الدليل أنواع التخزين الفعلية، لذلك يظهر `bigserial` بنوع `bigint`.
- تضم القيود الفريدة المركّبة أيضًا اسم الفرع مع الشركة والمحافظة، ولوحة المركبة مع الشركة. تفرض فهارس إضافية تفرّد البريد الإلكتروني ورقم الرخصة عند وجوده دون تمييز حالة الأحرف.
- يربط `shipping_requests.customer_id` الطلب بصاحبه. يشير `shipments.created_by` إلى مُصدر البوليصة. لا يمنح تطابق الهاتف حق الوصول إلى سجل العميل.
- تحدد `accepted_at` في الشحنة وقت انتقال العهدة إلى فرع الوجهة. يختلف هذا عن قبول طلب الشحن وعن قبول السائق للتكليف في `trips.driver_accepted_at`.
- تحفظ الشحنة بصمة رمز التسليم في `delivery_otp_hash`. يتطلب التسليم وصول الشحنة وتأكيد العهدة والتحقق من الرمز.
- بقيت قيمة `company_admin` في نوع PostgreSQL للتوافق مع النسخ القديمة. يمنع قيد [الإدارة العامة](../aber-api/db/migrations/006_head_office.sql) استخدامها في الحسابات.

## عروض SQL

لا تدخل العروض الأربعة في عدد الجداول. يعرض `v_trip_load` حمولة الرحلة، و`v_trip_missing` نواقص المطابقة، و`v_branch_daily_report` بيانات التقرير اليومي، و`v_dispatch_commitments` ارتباطات السائقين والمركبات.

عند إضافة ترحيل جديد، راجع القيود والفهارس في PostgreSQL، ثم حدّث مخططَي Draw.io ونسخ PDF وPNG ودليل الحقول ومصدر Mermaid. راجع [حالات الاستخدام](USE_CASES.md) لتحديد أثر التغيير على المستخدمين.

## مراجع قاعدة البيانات

<details>
<summary>عرض مفاتيح الجداول حسب المجال للتدقيق التقني</summary>

[فهرس المفاتيح PDF](diagrams/Aber-ERD.pdf) · [خريطة الجداول](diagrams/models/overview.svg)

| المخطط | الجداول التابعة | عدد العلاقات |
| --- | --- | ---: |
| [01 · الشبكة والتسعير](diagrams/models/network.svg) | `route_prices`، `branches`، `vehicles` | 5 |
| [02 · الحسابات والإشعارات](diagrams/models/accounts.svg) | `users`، `event_reads` | 3 |
| [03 · الطلبات وخدمة العميل](diagrams/models/requests.svg) | `shipping_requests` | 5 |
| [04 · الرحلات وتكليف الموارد](diagrams/models/trips.svg) | `trips`، `trip_dispatch_events` | 7 |
| [05 · الشحنات وانتقال العهدة](diagrams/models/shipments.svg) | `shipments` | 6 |
| [06 · المسح وسجل الحركة](diagrams/models/trace.svg) | `manifest_scans`، `shipment_status_log` | 5 |
| [07 · التحصيلات والمصروفات](diagrams/models/finance.svg) | `collections`، `branch_expenses` | 6 |

تستخدم هذه المراجع التقنية تعدّد الطرف المقابل. مثلًا، يشير `0..1` بجانب الرحلة إلى عدد الرحلات الممكنة للشحنة الواحدة. في مخطط Chen أعلاه يُقرأ عدد مشاركات الشحنة عند الشحنة نفسها.

</details>

<details>
<summary>عرض المصدر الكامل للعلاقات بصيغة Mermaid</summary>

يمثل كل خط مفتاحًا خارجيًا واحدًا. الاسم فوق الخط هو حقل الجدول التابع. الطرف ذو الدائرة اختياري، والخط العمودي يعني واحدًا، والتفرّع يعني عدة صفوف. يشير الخط المتصل إلى مشاركة المفتاح الخارجي في المفتاح الأساسي للتابع، والمتقطّع إلى بقية العلاقات. تظهر الجداول من دون حقول هنا لتسهيل قراءة العلاقات.

~~~mermaid
erDiagram
    direction LR
    governorates ||--o{ route_prices : from_governorate
    governorates ||--o{ route_prices : to_governorate
    companies ||..o{ branches : company_id
    governorates ||..o{ branches : governorate_code
    companies |o..o{ users : company_id
    branches |o..o{ users : branch_id
    companies ||..o{ vehicles : company_id
    companies ||..o{ trips : company_id
    branches ||..o{ trips : from_branch_id
    branches ||..o{ trips : to_branch_id
    users |o..o{ trips : driver_id
    vehicles |o..o{ trips : vehicle_id
    trips ||..o{ trip_dispatch_events : trip_id
    users ||..o{ trip_dispatch_events : actor_id
    trips ||..o{ manifest_scans : trip_id
    shipments ||..o{ manifest_scans : shipment_id
    users |o..o{ manifest_scans : scanned_by
    companies ||..o{ shipments : company_id
    branches ||..o{ shipments : origin_branch_id
    branches ||..o{ shipments : dest_branch_id
    trips |o..o{ shipments : trip_id
    users |o..o{ shipments : created_by
    users |o..o{ shipments : accepted_by
    shipments ||..o{ shipment_status_log : shipment_id
    users |o..o{ shipment_status_log : changed_by
    users ||--o{ event_reads : user_id
    users ||..o{ shipping_requests : customer_id
    branches ||..o{ shipping_requests : branch_id
    branches ||..o{ shipping_requests : destination_id
    shipments |o..o| shipping_requests : shipment_id
    users |o..o{ shipping_requests : replied_by
    shipments ||..o| collections : shipment_id
    branches ||..o{ collections : branch_id
    users |o..o{ collections : collected_by
    users |o..o{ collections : settled_by
    branches ||..o{ branch_expenses : branch_id
    users ||..o{ branch_expenses : recorded_by
~~~

[افتح صورة العلاقات مباشرة](diagrams/relationships.png) إذا لم يعرض المحرر مخططات Mermaid.

</details>
