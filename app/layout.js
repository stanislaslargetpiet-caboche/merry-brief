import "./globals.css";
import { inter, plexMono } from "@/lib/vitrine/fontsV4";
import { LangProvider } from "@/lib/lang";
import PostHogProvider from "@/components/PostHogProvider";
import CookieBanner from "@/components/CookieBanner";
import IosSansZoomChamps from "@/components/IosSansZoomChamps";

export const metadata = {
  title: "Merry · Raconte-nous ton mariage",
  description:
    "Dix minutes de questions, et Merry te prépare un tableau de bord à la taille de ton mariage.",
  // Safari sur iPhone transforme sinon les mails et numéros affichés en liens (toute la ligne d'un organisateur devenait un lien mail)
  formatDetection: { email: false, telephone: false, address: false },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#bfe9a6",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={`${inter.variable} ${plexMono.variable}`}>
      <head>
        {/* Sans ça, Alan Sans n'est découverte qu'après le CSS : un texte en police de repli
            s'affiche puis « saute » visiblement au chargement de la police. */}
        <link rel="preload" href="/fonts/alan-sans.woff2" as="font" type="font/woff2" crossOrigin="" />
        {/* Climate Crisis (logo) est auto-hébergée (globals.css) ; les sites de mariage chargent leurs propres polices (lib/site/model.js) */}
      </head>
      <body>
        <PostHogProvider>
          <LangProvider>
            {children}
            <CookieBanner />
            <IosSansZoomChamps />
          </LangProvider>
        </PostHogProvider>
      </body>
    </html>
  );
}
