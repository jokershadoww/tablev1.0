import { privatePageMetadata } from "@/lib/seo";

export const metadata = privatePageMetadata({
  title: "تسجيل الدخول",
  description: "تسجيل الدخول إلى لوحة ترتيب الممالك للأدمن والمشرفين وأصحاب الممالك.",
});

export default function LoginLayout({ children }) {
  return children;
}
