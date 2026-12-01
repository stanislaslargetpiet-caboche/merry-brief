import { LangProvider } from "@/lib/lang";
import HeaderChrome from "@/components/vitrine/HeaderChrome";
import FooterChrome from "@/components/vitrine/FooterChrome";
import GoogleTag from "@/components/vitrine/GoogleTag";
import SourceLinks from "@/components/seo/SourceLinks";
import { inter, plexMono } from "@/lib/vitrine/fontsV4";
import "../vitrine/vitrine.css";
import "../vitrine/accueil-v4.css";
import "./mariage.css";

// Pages SEO : mêmes en-tête et pied de page que le site vitrine, pour pouvoir revenir à l'accueil et naviguer ; habillage v4
// (charte d'Eugénie Berthon, D-400/D-401) depuis le 1er déc. 2026, comme l'accueil.
export default function MariageLayout({ children }) {
  return (
    <LangProvider>
      <div className={`wv wv4 ${inter.variable} ${plexMono.variable}`}>
        <HeaderChrome v4 />
        {children}
        <FooterChrome v4 />
      </div>
      <GoogleTag />
      <SourceLinks />
    </LangProvider>
  );
}
