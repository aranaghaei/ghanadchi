import type { Metadata } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import { DemoStoreProvider } from "@/lib/state/demo-store";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";
import "@/styles/motion.css";

const GA_MEASUREMENT_ID = "G-1XEHKDBE22";

const vazirmatn = localFont({
  src: "../../public/fonts/Vazirmatn-Variable.woff2",
  variable: "--font-vazirmatn",
  display: "swap",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: {
    default: "قنادچی | بازار عمده‌فروشی مواد اولیه قنادی",
    template: "%s | قنادچی",
  },
  description:
    "بازار تخصصی عمده‌فروشی مواد اولیه، ابزار و ملزومات قنادی، شیرینی‌پزی و نانوایی در ایران.",
  applicationName: "قنادچی",
  metadataBase: new URL("https://ghanadchi.com"),
  other: {
      "msvalidate.01": "90272D6AF53D08780B7663D849029E4C",
    },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "قنادچی",
    title: "قنادچی | بازار عمده‌فروشی مواد اولیه قنادی",
    description:
      "بازار تخصصی ارتباط تأمین‌کنندگان و خریداران حرفه‌ای صنعت قنادی و شیرینی‌پزی ایران.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body>
        <noscript>
          <style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style>
        </noscript>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />

        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){window.dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
          `}
        </Script>

        <ToastProvider>
          <DemoStoreProvider>{children}</DemoStoreProvider>
        </ToastProvider>
      </body>
    </html>
  );
}