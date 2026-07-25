import { privatePageMetadata } from "@/lib/seo";

export const metadata = privatePageMetadata({
  title: "لوحة المملكة",
  description: "لوحة تسجيل نتائج الجولة — لأصحاب الممالك فقط.",
});

export default function KingdomLayout({ children }) {
  return children;
}
