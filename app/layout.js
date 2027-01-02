import "./globals.css";
import "./tailwind.css";
import "./azzurra.css";
import Guard from "./components/Guard";
import { BASE } from "@/lib/base";
import { NEW_HOME, RESTYLE } from "@/lib/features";
import { themeBootScript } from "@/lib/themeBoot";

export const metadata = {
  metadataBase: new URL(BASE ? "https://polizia-iprp.com" : "https://dash.polizia-iprp.com"),
  title: "Dashboard\u00a0 -\u00a0 PDS XI",
  description: "Il portale operativo della community IPRP XI: rapporti di servizio, gerarchia, risorse umane, regolamento e turni in un unico posto. Progetto di gioco di ruolo, non affiliato alla Polizia di Stato né al Ministero dell'Interno.",
  openGraph: {
    type: "website",
    siteName: "Dashboard PDS XI",
    title: "Dashboard PDS XI · Polizia di Stato IPRP",
    description: "Il portale operativo della community IPRP XI: rapporti di servizio, gerarchia, risorse umane, regolamento e turni in un unico posto. Progetto di gioco di ruolo, non affiliato alla Polizia di Stato né al Ministero dell'Interno.",
    images: [{ url: `${BASE}/og-banner.png`, width: 1200, height: 630, alt: "Dashboard PDS XI" }],
  },
  twitter: { card: "summary_large_image", title: "Dashboard PDS XI · Polizia di Stato IPRP", images: [`${BASE}/og-banner.png`] },
  manifest: `${BASE}/manifest.webmanifest`,
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  icons: {
    icon: [
      { url: `${BASE}/favicon-32.png?v=4`, sizes: "32x32", type: "image/png" },
      { url: `${BASE}/icon-512.png?v=5`, sizes: "512x512", type: "image/png" },
    ],
    apple: `${BASE}/apple-touch-icon.png?v=4`,
  },
};

export const viewport = {
  themeColor: "#3498db",
};

export default function RootLayout({ children }) {
  return (
    <html lang="it" className={RESTYLE ? "rs" : undefined} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content={RESTYLE ? "light" : NEW_HOME ? "dark light" : "dark"} />
        {NEW_HOME ? <script dangerouslySetInnerHTML={{ __html: themeBootScript }} /> : null}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Lexend:wght@300..800&family=Inter:opsz,wght@14..32,300..800&display=swap"
        />
        {RESTYLE ? (
          <link
            rel="stylesheet"
            href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap"
          />
        ) : null}
      </head>
      <body>
        <Guard />
        {children}
      </body>
    </html>
  );
}
