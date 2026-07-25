# جدول ترتيب الممالك — Next.js + Firebase

منصة لعرض وإدارة جدول ترتيب الممالك ونظام نقاط الحروب بين السيرفرات، بنفس فكرة
الجدول المرفق (Joseph Rostats) لكن قابلة للتخصيص بالكامل من لوحة أدمن.

## المزايا
- صفحة عامة تعرض جدول الترتيب لأي سيرفر (رقم المملكة، النقاط، ولون خانة كل جولة).
- لوحة أدمن كاملة:
  - إدارة السيرفرات.
  - إدارة الممالك.
  - إنشاء حسابات دخول (إيميل/باسورد) لكل مملكة عبر API آمن (Firebase Admin SDK).
  - إدارة نظام النقاط (وصف + نقاط + لون لكل حالة، قابل للتعديل بالكامل لكل سيرفر).
  - إدارة الجولات: رقم، اسم، وقت فتح ووقت غلق، وفتح/غلق يدوي.
  - تعديل/حذف أي نتيجة يدويًا من لوحة الأدمن.
- لوحة مملكة: كل مملكة تسجّل دخولها الخاص، وتسجّل خصمها ونتيجة الحرب فقط في
  الجولة المفتوحة حاليًا لسيرفرها.

## 1) إعداد مشروع Firebase
1. أنشئ مشروعًا جديدًا في https://console.firebase.google.com
2. من **Build > Authentication > Sign-in method** فعّل طريقة **Email/Password**.
3. من **Build > Firestore Database** أنشئ قاعدة بيانات (وضع Production).
4. من **Project settings > General > Your apps** أنشئ تطبيق ويب (Web App)
   وانسخ بيانات `firebaseConfig` إلى ملف `.env.local` (انسخه من `.env.local.example`).
5. من **Project settings > Service accounts > Generate new private key** نزّل
   ملف JSON، وانسخ منه `project_id`, `client_email`, `private_key` إلى نفس
   ملف `.env.local` (المتغيرات `FIREBASE_ADMIN_*`).
6. انشر قواعد الأمان الموجودة في `firestore.rules` (عبر Firebase Console >
   Firestore > Rules، أو باستخدام Firebase CLI: `firebase deploy --only firestore:rules`).

## 2) تشغيل المشروع محليًا
```bash
npm install
npm run dev
```
افتح http://localhost:3000

## 3) إنشاء أول حساب أدمن (مرة واحدة فقط)
حسابات المماليك تُنشأ من داخل لوحة الأدمن، لكن **أول حساب أدمن** يجب إنشاؤه يدويًا:
1. من Firebase Console > Authentication > Users > Add user، أنشئ مستخدمًا
   بإيميل وكلمة مرور.
2. من Firestore Database، أنشئ مستند جديد في مجموعة (Collection) اسمها
   `users`، بمعرّف المستند (Document ID) = UID الخاص بالمستخدم الذي أنشأته،
   وبه الحقول التالية:
   ```json
   {
     "role": "admin"
   }
   ```
3. سجّل الدخول بهذا الحساب من `/login`، وستنتقل تلقائيًا للوحة الأدمن `/admin`.

## 4) هيكل البيانات في Firestore
- `servers/{id}`: `{ name }`
- `kingdoms/{id}`: `{ serverId, number, name }`
- `rounds/{id}`: `{ serverId, roundNumber, name, status: scheduled|open|closed, openAt, closeAt }`
- `pointsRules/{id}`: `{ serverId, rules: [{ id, label, points, color }] }`
- `matches/{roundId_kingdomId}`: `{ serverId, roundId, kingdomId, opponentNumber, ruleId, points, submittedBy }`
- `users/{uid}`: `{ role: admin|kingdom, serverId?, kingdomId? }`

## 5) النشر (Deploy)
يُنصح بالنشر على **Vercel**:
```bash
npm i -g vercel
vercel
```
تأكد من إضافة جميع متغيرات `.env.local` في إعدادات المشروع على Vercel
(Environment Variables) بما فيها متغيرات `FIREBASE_ADMIN_*` (كسرّية Server-only).

## ملاحظات أمان
- إنشاء حسابات المماليك يتم فقط عبر `/api/admin/create-kingdom`، وهذا الـ API
  يتحقق أولًا أن الطالب مسجّل دخول بحساب **أدمن** فعليًا قبل تنفيذ أي عملية،
  باستخدام Firebase Admin SDK على السيرفر (المفتاح السري لا يُرسل للمتصفح إطلاقًا).
- قواعد `firestore.rules` تمنع أي مملكة من تعديل نتائج مملكة أخرى، وتسمح
  للأدمن فقط بالتحكم الكامل.
