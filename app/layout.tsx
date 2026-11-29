import type { Metadata, Viewport } from "next";
import "./globals.css";
import VayoCursor from "@/components/vayo-cursor";
import VayoIntro from "@/components/vayo-intro";

const siteUrl = "https://vaayo.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "VAYO | Book a Driver in Mananthavady & Wayanad",
    template: "%s | VAYO",
  },
  description:
    "Book a professional driver for your own car in Mananthavady and nearby Wayanad. Choose one-way, hourly or full-day driver bookings with VAYO.",
  applicationName: "VAYO",
  alternates: { canonical: "/" },
  verification: {
    google: "81s0LAohPzqKh8mj64nZfTwuRmxJXDFo5K43j-7RwUc",
  },
  keywords: [
    "VAYO",
    "driver booking Mananthavady",
    "hire a driver Wayanad",
    "driver for own car",
    "one way driver booking",
    "hourly driver booking",
    "full day driver booking",
  ],
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "VAYO",
    title: "VAYO | Book a Driver in Mananthavady & Wayanad",
    description:
      "Book a professional driver for your own car in Mananthavady and nearby Wayanad. One-way, hourly and full-day driver bookings.",
    locale: "en_IN",
  },
  twitter: {
    card: "summary",
    title: "VAYO | Book a Driver in Mananthavady & Wayanad",
    description:
      "Book a professional driver for your own car in Mananthavady and nearby Wayanad.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "VAYO" },
};

export const viewport: Viewport = {
  themeColor: "#f0e6f0",
  width: "device-width",
  initialScale: 1,
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": siteUrl + "/#organization",
      name: "VAYO",
      url: siteUrl,
      description:
        "VAYO helps customers book drivers for their own cars in Mananthavady and nearby parts of Wayanad, Kerala, India.",
      areaServed: [
        { "@type": "City", name: "Mananthavady" },
        { "@type": "AdministrativeArea", name: "Wayanad, Kerala, India" },
      ],
    },
    {
      "@type": "WebSite",
      "@id": siteUrl + "/#website",
      name: "VAYO",
      url: siteUrl,
      publisher: { "@id": siteUrl + "/#organization" },
      inLanguage: "en-IN",
    },
    {
      "@type": "Service",
      name: "Driver booking",
      serviceType: "Driver for customer's own car",
      provider: { "@id": siteUrl + "/#organization" },
      areaServed: { "@type": "AdministrativeArea", name: "Wayanad, Kerala, India" },
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <VayoIntro />
        {children}
        <VayoCursor />
      </body>
    </html>
  );
}
