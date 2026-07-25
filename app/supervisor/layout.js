import { privatePageMetadata } from "@/lib/seo";

export const metadata = privatePageMetadata({
  title: "لوحة المشرف",
  description: "لوحة إدارة الجولة الحالية — للمشرفين فقط.",
});

export default function SupervisorLayout({ children }) {
  return children;
}
