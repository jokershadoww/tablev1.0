# 🗺️ خريطة موقع الممالك (Kingdoms Standings)

> منصة إدارة ترتيب ونقاط حروب الممالك بين السيرفرات مبنية بـ **Next.js 14 + Firebase**

---

## 🔗 خريطة الصفحات والمسارات (Routing)

| المسار | الصفحة | الدور المسموح | الوصف |
|---|---|---|---|
| `/` | [page.js](file:///f:/مشروع/kingdoms-app/kingdoms-app/app/page.js) | الجميع (زوار + مسجلين) | **الصفحة الرئيسية** — عرض جدول الترتيب العام للممالك لكل سيرفر |
| `/login` | [login/page.js](file:///f:/مشروع/kingdoms-app/kingdoms-app/app/login/page.js) | الضيوف فقط | **تسجيل الدخول** — باستخدام الإيميل وكلمة المرور عبر Firebase Auth |
| `/kingdom` | [kingdom/page.js](file:///f:/مشروع/kingdoms-app/kingdoms-app/app/kingdom/page.js) | `role: kingdom` فقط | **لوحة المملكة** — تسجيل نتيجة الحرب في الجولة المفتوحة |
| `/admin` | [admin/page.js](file:///f:/مشروع/kingdoms-app/kingdoms-app/app/admin/page.js) | `role: admin` فقط | **لوحة تحكم الأدمن** — 6 تبويبات لإدارة كل شيء |
| `/api/admin/create-kingdom` | [api/admin/create-kingdom/route.js](file:///f:/مشروع/kingdoms-app/kingdoms-app/app/api/admin/create-kingdom/route.js) | `role: admin` فقط (Bearer Token) | **API endpoint** — إنشاء حساب المملكة في Firebase Auth + Firestore باستخدام Admin SDK |

---

## 🏗️ هيكل المجلدات

```
kingdoms-app/
├── app/                              # صفحات Next.js (App Router)
│   ├── layout.js                     # ✅ التصميم العام (AuthProvider + Nav + RTL)
│   ├── globals.css                   # الأنماط الأساسية + Tailwind + الخطوط
│   ├── page.js                       # 🏠 الصفحة الرئيسية (الترتيب العام)
│   ├── login/page.js                 # 🔐 صفحة تسجيل الدخول
│   ├── kingdom/page.js               # 👑 لوحة المملكة (تسجيل النتائج)
│   ├── admin/page.js                 # 🛠️ لوحة الأدمن (6 تبويبات)
│   └── api/admin/create-kingdom/     # 🔌 API إنشاء حساب المملكة (Admin SDK)
│
├── components/                       # مكونات React قابلة لإعادة الاستخدام
│   ├── Nav.js                        # 🧭 شريط التنقل العلوي
│   ├── StandingsTable.js             # 📊 جدول الترتيب التفصيلي (مستخدم في الرئيسية والأدمن)
│   └── admin/                        # 🛠️ تبويبات لوحة الأدمن
│       ├── ServersTab.js             # إدارة السيرفرات (إضافة/حذف)
│       ├── KingdomsTab.js            # إدارة الممالك لكل سيرفر
│       ├── UsersTab.js               # إنشاء حسابات المماليك (يستدعي API)
│       ├── RoundsTab.js              # إنشاء الجولات + فتح/إغلاقها
│       ├── RulesTab.js               # تخصيص نظام النقاط لكل سيرفر
│       └── StandingsAdminTab.js      # إدارة النتائج يدوياً + جدول الترتيب
│
└── lib/                              # المكتبات والمنطق الأساسي
    ├── firebase.js                   # 🔥 تهيئة Firebase Client SDK
    ├── firebaseAdmin.js              # 🔑 تهيئة Firebase Admin SDK (كسول)
    ├── AuthContext.js                # 🔐 سياق المصادقة (user, profile, role)
    └── pointsRules.js                # 📋 قواعد النقاط الافتراضية + ألوان النص
```

---

## 🗄️ قاعدة البيانات (Firestore Collections)

### `servers` — السيرفرات/الأقاليم
| الحقل | النوع | الوصف |
|---|---|---|
| `id` | string | مُنشأ تلقائياً |
| `name` | string | اسم السيرفر (مثل: إقليم 401-600) |
| `createdAt` | ISO string | وقت الإنشاء |

### `kingdoms` — الممالك
| الحقل | النوع | الوصف |
|---|---|---|
| `id` | string | مُنشأ تلقائياً |
| `serverId` | string | 🔗 FK → servers.id |
| `number` | string | رقم المملكة (مثل: 489) |
| `name` | string | اسم المملكة (اختياري) |
| `createdAt` | ISO string | وقت الإنشاء |

### `users` — صلاحيات المستخدمين (1 إلى 1 مع Firebase Auth UID)
| الحقل | النوع | الوصف |
|---|---|---|
| `id` | string | **يساوي Firebase Auth UID** |
| `role` | `admin` \| `kingdom` | الدور |
| `email` | string | البريد الإلكتروني |
| `serverId` | string | 🔗 FK → servers.id (للدور kingdom) |
| `kingdomId` | string | 🔗 FK → kingdoms.id (للدور kingdom) |
| `createdAt` | ISO string | وقت الإنشاء |

### `rounds` — الجولات
| الحقل | النوع | الوصف |
|---|---|---|
| `id` | string | مُنشأ تلقائياً |
| `serverId` | string | 🔗 FK → servers.id |
| `roundNumber` | number | رقم الجولة (للترتيب) |
| `name` | string | اسم الجولة (اختياري) |
| `openAt` | ISO string \| null | وقت فتح التسجيل |
| `closeAt` | ISO string \| null | وقت إغلاق التسجيل |
| `status` | `scheduled` \| `open` \| `closed` | حالة الجولة |
| `createdAt` | ISO string | وقت الإنشاء |

### `pointsRules` — نظام النقاط لكل سيرفر
| الحقل | النوع | الوصف |
|---|---|---|
| `id` | string | مُنشأ تلقائياً |
| `serverId` | string | 🔗 FK → servers.id |
| `rules` | Rule[] | مصفوفة قواعد النقاط: `{ id, label, points, color }` |

### `matches` — نتائج المباريات
| الحقل | النوع | الوصف |
|---|---|---|
| `id` | string | **صيغة ثابتة:** `${roundId}_${kingdomId}` |
| `serverId` | string | 🔗 FK → servers.id |
| `roundId` | string | 🔗 FK → rounds.id |
| `kingdomId` | string | 🔗 FK → kingdoms.id |
| `opponentNumber` | string | رقم مملكة الخصم |
| `ruleId` | string | 🔗 FK → pointsRules.rules[].id |
| `points` | number | النقاط (مأخوذة من القاعدة وقت الحفظ) |
| `submittedBy` | string | `admin` أو UID صاحب المملكة |
| `createdAt` | ISO string | وقت التسجيل |
| `updatedAt` | ISO string | وقت آخر تعديل |

> 🔔 **ملاحظة مهمة:** المستند في `matches` له ID ثابت (`${roundId}_${kingdomId}`) لضمان عدم تكرار التسجيل لنفس المملكة في نفس الجولة.

---

## 🔐 صلاحيات وقواعد الأمان (Firestore Rules)

الملف: [firestore.rules](file:///f:/مشروع/kingdoms-app/kingdoms-app/firestore.rules)

```
القراءة العامة للجميع:   servers, kingdoms, rounds, pointsRules, matches
الكتابة للأدمن فقط:      servers, kingdoms, rounds, pointsRules, users
الكتابة لصاحب المملكة:   matches → الشرط: kingdomId == myProfile().kingdomId
قراءة users:             المالك فقط أو الأدمن
```

---

## 🔄 تدفق العمل الكامل (User Flow)

### 🎯 دور الأدمن — ترتيب الخطوات الصحيح:
```
1. تبويب السيرفرات → إضافة سيرفر/إقليم جديد
     ↓
2. تبويب الممالك  → إضافة الممالك (رقم + اسم) المرتبطة بهذا السيرفر
     ↓
3. تبويب حسابات المماليك → إنشاء حساب (إيميل+كلمة مرور) لكل مملكة
   └─ يتم إنشاء: مستخدم في Firebase Auth + مستند kingdoms (إذا لم يكن موجود) + مستند users
     ↓
4. تبويب نظام النقاط → ضبط قواعد النقاط والألوان لهذا السيرفر (يوجد قواعد افتراضية)
     ↓
5. تبويب الجولات → إنشاء الجولات (رقم + اسم + مواعيد فتح/إغلاق)
     ↓
6. فتح الجولة (زر فتح) → تصبح الجولة متاحة للمماليك لتسجيل النتائج
     ↓
7. تبويب الترتيب والنتائج → (اختياري) تعديل يدوي أو حذف لنتيجة ما + عرض جدول الترتيب
```

### 👑 دور صاحب المملكة:
```
تسجيل الدخول ← (/login) → بيانات من الأدمن
     ↓
الانتقال إلى لوحة المملكة ← (/kingdom)
     ↓
التحقق من وجود جولة "مفتوحة الآن"
     ↓
إدخال: رقم الخصم + نتيجة الحرب (فوز/خسارة + نقاط/تفقيل إلخ)
     ↓
ضغط تسجيل النتيجة → يتم إنشاء مستند matches
     ↓
⚠️  لا يمكن التعديل بعد الحفظ (للتعديل: تواصل مع الأدمن)
```

### 👥 دور الزائر (الجمهور):
```
زيارة الصفحة الرئيسية ← (/)
     ↓
اختيار السيرفر من القائمة المنسدلة
     ↓
عرض جدول الترتيب الكامل:
  • ترتيب الممالك حسب مجموع النقاط
  • نتيجة كل جولة لكل مملكة (بطاقة مرقمة VS)
  • إذا لم تسجل المملكة نتيجة لكن الخصم سجل → تظهر "بالعكس" بخلفية داكنة
```

---

## ⚙️ الأنماط والتقنيات المستخدمة

### تقنيات البناء:
| التقنية | النسخة | الاستخدام |
|---|---|---|
| Next.js | 14.2.35 | App Router + API Routes |
| React | 18.3.1 | Hooks: useState, useEffect, useMemo, useContext |
| Firebase Client SDK | 10.12.0 | Auth + Firestore (onSnapshot مباشر) |
| Firebase Admin SDK | 12.1.0 | إنشاء المستخدمين + التحقق من صلاحيات API |
| Tailwind CSS | 3.4.4 | التنسيق + ألوان مخصصة (ink, gold, blood, panel) |
| خطوط Google | Cairo + Amiri | الخط العربي الرئيسي والعرض |

### الألوان المخصصة في Tailwind:
```js
ink:    "#0f1720"   // لون الخلفية العام
panel:  "#151f2b"   // بطاقات خفيفة
panel2: "#1c2836"   // بطاقات أغمق (رؤوس الجداول)
gold:   "#e0a83e"   // الذهبي الأساسي (أزرار، عناوين)
gold2:  "#f3c969"   // ذهبي فاتح (hover)
blood:  "#b3432f"   // أحمر دموي (زر الخروج)
```

### أنماط CSS مخصصة (utility classes):
- `.card` — بطاقات بخط ذهبي وتدرج خلفي
- `.input` — حقول إدخال مع تركيز ذهبي
- `.btn-gold` / `.btn-outline` / `.btn-danger` — أنماط الأزرار

---

## 🔗 علاقات البيانات المرئية

```
┌───────────┐       ┌──────────────┐       ┌──────────────┐
│  servers  │1─────*│   kingdoms   │       │    users     │
│ (id,name) │       │(number,name) │       │(role,email)  │
└─────┬─────┘       └──────┬───────┘       └──┬───────┬───┘
      │                    │                   │       │
      │                    │                   │       │ kingdomId
      │                    │ serverId          │       │
      │      ┌─────────────┘                   │       ▼
      │      ▼                                 │  ┌──────────────┐
      │   ┌──────────────┐                     │  │   kingdoms   │
      │   │    rounds    │                     │  └──────────────┘
      │   │(number,status│◄── serverId ────────┘
      │   │ openAt/close)│
      │   └──────┬───────┘
      │          │
      │          │
      ▼          ▼
   ┌─────────────────────────┐
   │         matches         │
   │  id = roundId_kingdomId │
   │  opponentNumber + ruleId│
   │  points + submittedBy   │
   └─────────────────────────┘
               │
               │ ruleId
               ▼
   ┌─────────────────────────┐
   │      pointsRules        │
   │  rules[]: {label,points,│
   │           color}        │
   └─────────────────────────┘
```

---

## ⚠️ قيود وملاحظات تشغيلية هامة

1. **الفهارس المركبة (Composite Indexes):**
   - استعلام `rounds` يجمع بين `where(serverId)` + `orderBy(roundNumber)` يحتاج فهرساً مركباً
   - عند ظهور رسالة خطأ "index" → اضغط الرابط لتشغيل الإنشاء تلقائياً

2. **التبعية التسلسلية للبيانات:**
   - لا يمكن إنشاء مملكة بدون سيرفر موجود
   - لا يمكن إنشاء جولة بدون سيرفر موجود
   - لا يمكن لحساب المملكة العمل بدون `serverId` و `kingdomId` صالحين في مستند `users`

3. **قفل النتائج:**
   - صاحب المملكة لا يمكنه تعديل نتيجة بعد التسجيل
   - الأدمن فقط يستطيع التعديل من تبويب "الترتيب والنتائج" أو الحذف

4. **العكس (Mirrored Matches):**
   - إذا سجلت المملكة 489 مواجهتها مع 512 ولم تسجل 512 → تظهر نتيجة المملكة 512 تلقائياً بخلفية داكنة (mirrored) حتى لو لم تسجل بنفسها

5. **توقيت الجولات:**
   - الجولة تُعتبر "مفتوحة فعلياً" إذا:
     - `status == "open"` **و**
     - الوقت الحالي ≥ `openAt` (إذا كانت محددة) **و**
     - الوقت الحالي ≤ `closeAt` (إذا كانت محددة)

---

## 🧪 تشغيل المشروع محلياً

```powershell
# 1. نسخ ملف البيئة وتعبئة القيم
copy .env.local.example .env.local

# 2. تثبيت التبعيات
npm.cmd install

# 3. تشغيل السيرفر التطويري (المنفذ الافتراضي 3000 أو 3001)
npm.cmd run dev

# 4. البناء للإنتاج
npm.cmd run build
npm.cmd start
```

---

## 📚 مراجع سريعة للملفات الأساسية

| المهمة | الملف |
|---|---|
| التحكم في الصلاحيات عند تسجيل الدخول | [AuthContext.js](file:///f:/مشروع/kingdoms-app/kingdoms-app/lib/AuthContext.js) |
| إضافة فهرس جديد لاستعلام | رسائل الخطأ في الصفحة الرئيسية أو كونسول المتصفح |
| تغيير نقاط الفوز الافتراضية | [pointsRules.js](file:///f:/مشروع/kingdoms-app/kingdoms-app/lib/pointsRules.js#L3-L12) |
| إضافة دور جديد (مثل moderator) | [firestore.rules](file:///f:/مشروع/kingdoms-app/kingdoms-app/firestore.rules#L14-L16) + تبويبات الأدمن |
| تغيير الألوان العامة | [tailwind.config.js](file:///f:/مشروع/kingdoms-app/kingdoms-app/tailwind.config.js#L9-L16) |
| كيف يتم إنشاء حسابات المماليك برمجياً | [create-kingdom/route.js](file:///f:/مشروع/kingdoms-app/kingdoms-app/app/api/admin/create-kingdom/route.js#L38-L64) |
