# مراجع تنفيذ Supabase

المراجع أدناه هي الوثائق الرسمية التي راجعتها لتصميم تكامل محلي آمن. لا يعني وجود هذه الملفات أن المشروع الخارجي قد أُنشئ أو اتصل.

## Auth ومفاتيح المتصفح

- [Supabase JS installation](https://supabase.com/docs/reference/javascript/installing) — تثبيت `@supabase/supabase-js`.
- [Supabase JS initialization](https://supabase.com/docs/reference/javascript/initializing) — إنشاء عميل المتصفح بعنوان المشروع والمفتاح العام.
- [Sign in with password](https://supabase.com/docs/reference/javascript/auth-signinwithpassword) — طريقة دخول المدير بالبريد وكلمة المرور.
- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys) — المفتاح publishable/anon عام ومصمم للعميل، بينما secret/service_role يتجاوز RLS ويجب ألا يصل للمتصفح.
- [Supabase Auth users](https://supabase.com/docs/guides/auth/users) — لا يُستخدم `user_metadata` القابل للتعديل من المستخدم كإثبات صلاحية مدير.
- [Supabase sessions](https://supabase.com/docs/guides/auth/sessions) — توثيق الجلسة وتجديدها وسلوك الرموز.

## PostgreSQL وRLS

- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) — تفعيل RLS على جداول API المكشوفة، وسياسات القراءة والكتابة، وأن السياسات لا تلغي الامتيازات الممنوحة.
- [RLS performance](https://supabase.com/docs/guides/database/postgres/row-level-security-performance) — فهرسة وفحص تكلفة السياسات.
- [Database functions](https://supabase.com/docs/guides/database/functions) — صلاحيات الدوال ومخاطر `SECURITY DEFINER` وإعداد `search_path`.
- [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) و[GRANT](https://www.postgresql.org/docs/current/sql-grant.html) — سلوك الصفوف والامتيازات.
- [PostgreSQL date/time functions](https://www.postgresql.org/docs/current/functions-datetime.html) — تحديد منطقة زمنية مصرية عند تجميع التقارير اليومية.

## التخزين والتحليلات

- [Storage access control](https://supabase.com/docs/guides/storage/security/access-control) — سياسات RLS لرفع الصور وتعديلها وحذفها.
- [Storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals) و[Serving assets](https://supabase.com/docs/guides/storage/serving/downloads) — إظهار الصور العامة التي يختار المعرض نشرها.
- [Deleting objects](https://supabase.com/docs/guides/storage/management/delete-objects) — حذف ملفات التخزين من خلال Storage API، لا بحذف سجلات `storage.objects` يدويًا.
- [Securing Edge Functions](https://supabase.com/docs/guides/functions/auth) — خيارات تحقق بديلة لو أضيفت لاحقًا طبقة لتقييد إدخال أحداث التحليلات.

## قرارات خاصة بالمشروع

- صور المركبات إعلانات عامة، لذلك يكون الوصول للقراءة عامًا لكن عمليات التغيير للمسؤول الموثق فقط.
- الأحداث العامة تُدرج فقط؛ لا يملك دور `anon` صلاحية قراءتها أو تعديلها. تبقى مشاهدات الزوار تقريبية لأن نقاط الإدخال العامة يمكن إساءة استخدامها من متصفح معدل.
- المصادر تحفظ كفئة/اسم مضيف محدود الطول؛ لا تحفظ الصفحة المُحيلة كاملة أو سلسلة الاستعلام.
- لا يُرسل أو يحفظ IP أو اسم أو بريد في جدول التحليلات.
