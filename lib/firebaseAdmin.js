import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function initAdmin() {
  if (getApps().length) return getApps()[0];

  const privateKey = (process.env.FIREBASE_ADMIN_PRIVATE_KEY || "").replace(
    /\\n/g,
    "\n"
  );

  return initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      privateKey,
    }),
  });
}

// كسول: لا يتم تنفيذ initAdmin() إلا عند أول استدعاء فعلي داخل الطلب (Request)،
// حتى لا تفشل عملية "next build" إذا كانت متغيرات البيئة غير متاحة وقت البناء.
export function getAdminAuth() {
  return getAuth(initAdmin());
}

export function getAdminDb() {
  return getFirestore(initAdmin());
}
