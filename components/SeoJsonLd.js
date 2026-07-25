import { buildWebsiteJsonLd } from "@/lib/seo";

export default function SeoJsonLd() {
  const jsonLd = buildWebsiteJsonLd();

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
