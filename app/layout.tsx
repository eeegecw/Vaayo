import type { Metadata, Viewport } from "next";
import "./globals.css";
import VayoCursor from "@/components/vayo-cursor";
import VayoIntro from "@/components/vayo-intro";

const siteUrl = "https://vaayo.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "POVAA | Book a Driver",
    template: "%s | POVAA",
  },
  description:
    "Book a professional driver for your own car. Choose one-way, hourly or full-day driver bookings with POVAA.",
  applicationName: "POVAA",
  alternates: { canonical: "/" },
  verification: {
    google: "81s0LAohPzqKh8mj64nZfTwuRmxJXDFo5K43j-7RwUc",
  },
  keywords: [
    "POVAA",
    "book a driver",
    "driver for own car",
    "one way driver booking",
    "hourly driver booking",
    "full day driver booking",
    "driver booking Wayanad",
  ],
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "POVAA",
    title: "POVAA | Book a Driver",
    description:
      "Book a professional driver for your own car. Choose one-way, hourly or full-day driver bookings with POVAA.",
    locale: "en_IN",
  },
  twitter: {
    card: "summary",
    title: "POVAA | Book a Driver",
    description:
      "Book a professional driver for your own car with POVAA.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "POVAA" },
};

export const viewport: Viewport = {
  themeColor: "#fbf7f0",
  width: "device-width",
  initialScale: 1,
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": siteUrl + "/#organization",
      name: "POVAA",
      url: siteUrl,
      description:
        "POVAA helps customers book drivers for their own cars in Mananthavady and nearby parts of Wayanad, Kerala, India.",
      areaServed: [
        { "@type": "City", name: "Mananthavady" },
        { "@type": "AdministrativeArea", name: "Wayanad, Kerala, India" },
      ],
    },
    {
      "@type": "WebSite",
      "@id": siteUrl + "/#website",
      name: "POVAA",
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
