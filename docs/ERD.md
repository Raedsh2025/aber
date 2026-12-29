# نموذج البيانات | ERD

يعرض الرسم الأول الحقول وأنواعها، ويعرض الثاني العلاقات بين الجداول. للتكبير افتح [ملف الحقول بصيغة SVG](diagrams/erd.svg) في المتصفح. استُخرجت البنية من PostgreSQL بعد تطبيق [الترحيلات 001 إلى 011](../aber-api/db/migrations) على قاعدة فارغة.

![حقول جداول عابر ومفاتيحها](diagrams/erd.svg)

## العلاقات ومقدار التعدد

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

عند إضافة ترحيل جديد، راجع القيود والفهارس في PostgreSQL، ثم حدّث مصدر Mermaid أعلاه ودليل الحقول وصورة العلاقات. راجع [حالات الاستخدام](USE_CASES.md) لتحديد أثر التغيير على المستخدمين.
