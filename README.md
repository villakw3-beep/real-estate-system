# فيلا — نظام إدارة السمسرة العقارية

نظام متكامل لإدارة مكتب السمسرة العقارية مبني بـ **React + TypeScript** (الواجهة الأمامية) و **Express + Supabase** (الواجهة الخلفية) ومرفوع على **Vercel**.

## الوحدات 포함
- **إدارة العقارات**: إضافة وتعديل وحذف العقارات مع فلترة وتقسيم صفحات
- **طلبات العملاء**: تسجيل ومتابعة طلبات العملاء للبحث عن عقارات
- **المطابقة**: اقتراح العقارات الأنسب لكل طلب بناءً على الموقع والسعر والنوع
- **المواعيد**: تحديد مواعيد عرض العقارات ومتابعة حالتها
- **الصفقات**: إدارة صفقات البيع والإيجار وحساب العمولات
- **التجديدات الحكومية**: متابعة تجديدات الإقامات والسجلات التجارية والرخص البلدية مع تنبيه بالاستحقاقات
- **التقارير**: لوحة قيادة بإحصائيات العقارات والطلبات والصفقات والتجديدات المتأخرة

## هيكل المشروع
```
real-estate-system/
├── package.json              # سكربتات الجذر والعمل spaces
├── vercel.json               # إعدادات نشر فيرسيل
├── .gitignore
├── client/                   # واجهة أمامية (React + TypeScript + Vite + Tailwind)
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   ├── index.html
│   ├── .env.example
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── types.ts
│       ├── lib/supabase.ts
│       ├── lib/api.ts
│       ├── contexts/AuthContext.tsx
│       ├── components/layout/{Layout,Navbar,Sidebar}.tsx
│       ├── components/ui/{Button,Input,Card,Badge,Table}.tsx
│       └── pages/{Login,Dashboard,Properties,PropertyForm,Requests,RequestForm,Matching,Appointments,Deals,Renewals,Reports,Settings}.tsx
├── server/                   # واجهة خلفية (Express + Supabase)
│   ├── package.json
│   ├── tsconfig.json
│   ├── index.ts              # نقطة دخول فيرسيل (serverless)
│   └── src/
│       ├── index.ts          # تطبيق إكسبريس ومسارات API
│       ├── lib/supabase.ts   # عميل Supabase (anon + service_role)
│       ├── middleware/auth.ts
│       ├── types/index.ts
│       └── routes/{auth,properties,requests,matching,appointments,deals,renewals,reports}.ts
└── supabase/migrations/
    ├── 20261203_villa_multi_user_sync.sql   # المخطط الحالي (موظفين، عقارات، طلبات، شركاء، إشعارات، وسائط، سجل تدقيق، RLS)
    └── 002_matching_appointments_deals_renewals.sql  # جداول الوحدات الجديدة (مطابقة، مواعيد، صفقات، تجديدات حكومية)
```

## المتطلبات
- **Node.js ≥ 18** و **npm** (غير متوفرة في بيئة الإنشاء الحالية، يجب تثبيتها محلياً)
- حساب **Supabase** مع تفعيل Realtime و Storage
- حساب **Vercel** للنشر

## التشغيل محلياً

```bash
# 1. انتقل إلى مجلد المشروع
cd ~/real-estate-system

# 2. ثبت التبعيات (الجذر + العميل + الخادم)
npm install

# 3. prepared متغيرات البيئة
cp client/.env.example client/.env.local
cp server/.env.example server/.env.local
# عدل القيم في الملفين وفقًا لمشروع Supabase الخاص بك

# 4. شغّل مخططات قاعدة بيانات Supabase
# نفذ الملفين في محرر SQL في Supabase:
#   supabase/migrations/20261203_villa_multi_user_sync.sql
#   supabase/migrations/002_matching_appointments_deals_renewals.sql

# 5. شغّل الخادم والواجهة الأمامية في وضع التطوير
npm run dev
# الخادم: http://localhost:3000
# الواجهة: http://localhost:5173

# بيانات دخول تجريبية: admin@villa.com / admin123
```

## النشر على Vercel

1. ارفع المشروع إلى مستودع **GitHub**.
2. في لوحة تحكم Vercel، أضف المشروع واختر إطار عمل **Vite** للواجهة الأمامية.
3. أضف متغيرات البيئة في Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE` (= `/api`)
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. اربط المستودع وسيقوم Vercel ببناء الواجهة الأمامية (`vite build`) ونشر دوال API(serverless) من `server/index.ts`.
5. نفذ الترحيلين SQL في Supabase قبل النشر.

## ملاحظات تقنية
- المصادقة عبر **Supabase Auth**; يخزن الخادم التوكن في head `Authorization: Bearer <token>`.
- جميع مسارات API محمية بم middleware `authenticate` الذي يتحقق من التوكن عبر Supabase.
- تستخدم الطبقة الخلفية عميل `service_role` داخل المسارات المحمية (يثق في المصادقة على مستوى المسار).
- قاعدة البيانات مطبقة عليها **Row Level Security (RLS)** وسياسات وصول دقيقة لكل جدول.
- الاتجاه UIText RTL (العربية) مع خط Tajawal/Cairo وسمات ألوان فيلا (أزرق داكن + ذهبي).

## الترخيص
خاص بمكتب فيلا للسمسرة العقارية.
