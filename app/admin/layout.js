import { privatePageMetadata } from "@/lib/seo";

export const metadata = privatePageMetadata({
  title: "لوحة تحكم الأدمن",
  description: "لوحة إدارة ترتيب الممالك — للمسؤولين فقط.",
});

export default function AdminLayout({ children }) {
  return children;
}
