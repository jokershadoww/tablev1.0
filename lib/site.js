const DEFAULT_SITE_URL = "http://localhost:3000";

/** عنوان الموقع العام — يُستخدم في canonical و sitemap و Open Graph */
export function getSiteUrl() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL;
  return raw.replace(/\/+$/, "");
}

export const siteConfig = {
  name: "ترتيب الممالك",
  shortName: "ترتيب الممالك",
  title: "ترتيب الممالك | جدول القمة",
  titleTemplate: "%s | ترتيب الممالك",
  description:
    "منصة عربية لعرض جدول ترتيب ونقاط حروب الممالك بين السيرفرات والأقاليم — تابع الترتيب العام، نتائج الجولات، وقواعد النقاط لحظياً.",
  locale: "ar_SA",
  language: "ar",
  keywords: [
    "ترتيب الممالك",
    "جدول ترتيب الممالك",
    "حروب الممالك",
    "نقاط الممالك",
    "جدول القمة",
    "Kingdoms standings",
    "ترتيب السيرفر",
    "حروب الإقليم",
    "نتائج الجولات",
    "Rise of Kingdoms",
  ],
  author: "omar326",
  twitterHandle: "",
};

/** مسارات لا يجب فهرستها في محركات البحث */
export const noIndexPaths = [
  "/login",
  "/admin",
  "/supervisor",
  "/kingdom",
  "/api/",
];
