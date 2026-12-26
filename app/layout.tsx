import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Fraunces } from "next/font/google";
import "./globals.scss";
import { SITE_URL } from "@/lib/site";

const display = Fraunces({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["SOFT", "opsz"],
  variable: "--font-display",
});

const sans = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Espace Jannat | Jus frais, crêpes & cuisine de rue à Tanger",
  description: "Espace Jannat : jus pressés, za3za3, crêpes, petit déjeuner marocain et cuisine de rue à Tanger. Ouvert 24h/24, 7j/7.",
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "fr_MA", siteName: "Espace Jannat" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#1E0A16",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the inline script below adds the `js` class before React hydrates.
    <html lang="fr" data-scroll-behavior="smooth" className={`${display.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        {process.env.NODE_ENV === "development" && (
          // Bitdefender's browser extension stamps bis_skin_checked/bis_register
          // onto the DOM before React hydrates, which React reports as a
          // hydration mismatch. Runs synchronously (before hydration) so it's
          // in place before the first warning can fire; filters only that
          // extension's fingerprints, so real hydration bugs still surface.
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){
                var markers=["bis_skin_checked","bis_register","__processed_"];
                var original=window.console.error;
                window.console.error=function(){
                  for(var i=0;i<arguments.length;i++){
                    var a=arguments[i];
                    var s=typeof a==="string"?a:"";
                    for(var j=0;j<markers.length;j++){
                      if(s.indexOf(markers[j])!==-1)return;
                    }
                  }
                  return original.apply(window.console,arguments);
                };
              })();`,
            }}
          />
        )}
        {/* Marks that JavaScript runs, before first paint: scroll-reveal blocks are only hidden then (see base/_reveal.scss). */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
