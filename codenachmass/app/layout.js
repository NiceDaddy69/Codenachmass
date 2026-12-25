import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import StyledJsxRegistry from "./StyledJsxRegistry";

export const metadata = {
  metadataBase: new URL("https://www.codenachmass.de"),
  title: "Code nach Maß — Dein eigenes digitales Produkt für deine Community",
  description:
    "Für Creator mit 10.000 bis 100.000 Followern: Ich entwickle ein digitales Produkt, das genau zu deiner Community passt — ohne Kosten für dich, komplett hands-off. Den Gewinn teilen wir 50/50.",
  keywords: ["digitale Produkte", "Mikro-Influencer", "Creator", "Community monetarisieren", "E-Book", "Online-Kurs", "Vorlagen"],
  openGraph: {
    title: "Code nach Maß — Dein eigenes digitales Produkt für deine Community",
    description: "Ich baue das Produkt, du kennst deine Community. 0 € Kosten für dich, 50/50 beim Gewinn.",
    locale: "de_DE",
    type: "website",
    siteName: "code nach maß",
    images: [{ url: "/codenachmass-teilen.jpg", width: 1200, height: 630, alt: "code nach maß – Dein eigenes digitales Produkt für deine Community" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Code nach Maß — Dein eigenes digitales Produkt für deine Community",
    description: "Ich baue das Produkt, du kennst deine Community. 0 € Kosten für dich, 50/50 beim Gewinn.",
    images: ["/codenachmass-teilen.jpg"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }) {
  return (
    <html lang="de" data-scroll-behavior="smooth">
      <body>
        <StyledJsxRegistry>{children}</StyledJsxRegistry>
      </body>
    </html>
  );
}
