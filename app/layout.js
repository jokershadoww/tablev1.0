import "./globals.css";
import { AuthProvider } from "@/lib/AuthContext";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import SeoJsonLd from "@/components/SeoJsonLd";
import { rootMetadata } from "@/lib/seo";

export const metadata = rootMetadata;

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  minimumScale: 1,
  viewportFit: "cover",
  userScalable: true,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0d141c" },
    { media: "(prefers-color-scheme: light)", color: "#0d141c" },
  ],
  colorScheme: "dark",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-screen min-h-[100dvh] flex flex-col bg-ink text-slate-100 font-body antialiased">
        <SeoJsonLd />
        <AuthProvider>
          <Nav />
          <main className="flex-1 w-full mx-auto max-w-6xl px-3 sm:px-4 pb-12 sm:pb-16 pt-4 sm:pt-6">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
