"use client";

// Bouton flottant mobile et pied de page du site vitrine. Extrait de Frame.js pour pouvoir lire
// la langue (useLang) sans rendre tout Frame.js client (SeoLinks y reste serveur, asynchrone).

import AppStoreBadge from "./AppStoreBadge";
import { useLang } from "@/lib/lang";
import { LINKS, LOGIN, PRO, SIGNUP } from "@/lib/vitrine/routes";
import { FRAME_TEXT, FOOTER_LINKS_TEXT } from "@/lib/i18n/vitrine-frame";
import { ACCUEIL_V4 } from "@/lib/i18n/vitrine-accueil-v4";

export default function FooterChrome({ current, v4 = false }) {
  const { lang } = useLang();
  const t = FRAME_TEXT[lang];
  const ft = FOOTER_LINKS_TEXT[lang];
  const links = LINKS;
  return (
    <>
      {current !== "pro" && (
        <aside className="wv-sticky" aria-label={t.startAria}>
          <span>
            <b>{t.stickyFree}</b>
            <br />
            {t.stickyTime}
          </span>
          <a href={SIGNUP} className="wv-btn wv-btn-dark" data-track="sticky_organise">
            {t.organise}
          </a>
        </aside>
      )}
      {v4 ? (
        <V4Footer t={t} ft={ft} v={ACCUEIL_V4[lang]} lang={lang} links={links} />
      ) : (
      <footer className="wv-foot">
        <div className="wv-stack" style={{ gap: 12 }}>
          <span className="wv-h2">Merry</span>
          <p className="wv-lead">{t.footerTag}</p>
          <AppStoreBadge lang={lang} track="footer_app_store" />
        </div>
        <div>
          <p className="wv-quote">"Never miss a party… good for the nerves - like celery."</p>
          <p className="wv-quote">F. Scott Fitzgerald</p>
          <p className="wv-quote wv-foot-links">
            <a href={links.about}>{ft.about}</a> · <a href={links.pro}>{ft.pro}</a> · <a href={links.privacy}>{ft.privacy}</a> ·{" "}
            <a href={links.terms}>{ft.terms}</a>
          </p>
        </div>
      </footer>
      )}
    </>
  );
}

// Pied de page v4 (planche Site-V4-Accueil) : logo, phrase, colonnes de liens, mentions en Plex Mono
function V4Footer({ t, ft, v, lang, links }) {
  return (
    <footer className="wv4-foot">
      <div className="wv4-foot-g">
        <div>
          <img src="/vitrine/logo-merry.png" alt="Merry" width={1686} height={587} className="wv4-foot-logo" />
          <p>{t.footerTag}</p>
          <AppStoreBadge lang={lang} track="footer_app_store" />
        </div>
        <div>
          <p className="wv4-foot-k">{v.footSite}</p>
          <a href={links.about}>{ft.about}</a>
          <a href={links.pro}>{ft.pro}</a>
          <a href={links.guests}>{v.footGuests}</a>
        </div>
        <div>
          <p className="wv4-foot-k">{v.footSpace}</p>
          <a href={LOGIN}>{v.footCouple}</a>
          <a href={PRO}>{v.footPro}</a>
        </div>
      </div>
      <div className="wv4-legal">
        <span>© 2026 withmerry.com</span>
        <span>
          <a href={links.terms}>{ft.terms}</a> · <a href={links.privacy}>{ft.privacy}</a>
        </span>
      </div>
    </footer>
  );
}
