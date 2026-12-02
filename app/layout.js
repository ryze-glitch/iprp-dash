import "./globals.css";
import "./tailwind.css";
import Guard from "./components/Guard";
import { NEW_HOME } from "@/lib/features";
import { themeBootScript } from "@/lib/themeBoot";

export const metadata = {
  title: "Dashboard\u00a0 -\u00a0 PDS XI",
  description: "Dashboard di una community di gioco di ruolo (IPRP XI). Non affiliata alla Polizia di Stato né al Ministero dell'Interno.",
  manifest: "/manifest.webmanifest",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  icons: {
    icon: [
      { url: "/favicon-32.png?v=4", sizes: "32x32", type: "image/png" },
      { url: "/icon-512.png?v=4", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png?v=4",
  },
};

export const viewport = {
  themeColor: "#070a0f",
};

export default function RootLayout({ children }) {
  return (
    <html lang="it" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content={NEW_HOME ? "dark light" : "dark"} />
        {NEW_HOME ? <script dangerouslySetInnerHTML={{ __html: themeBootScript }} /> : null}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Lexend:wght@300..800&display=swap"
        />
      </head>
      <body>
        <Guard />
        {children}
      </body>
    </html>
  );
}
