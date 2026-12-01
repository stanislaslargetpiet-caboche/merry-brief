"use client";

// Corps de la page d'accueil du site vitrine, design system v4 (charte d'Eugénie Berthon, D-400/D-401) : canvas
// « Merry · Carte brief », page « 9 - Site vitrine », planches Site-V4-Accueil et Site-V4-Accueil-Tel, validées par Stan
// le 1er déc. 2026. Le chargement des chiffres du catalogue (getProof) reste côté serveur dans app/vitrine/page.js.

import Image from "next/image";
import AppStoreBadge from "./AppStoreBadge";
import { SIGNUP } from "@/lib/vitrine/routes";
import { useLang } from "@/lib/lang";
import { formatProof } from "@/lib/vitrine/proofFormat";
import { ACCUEIL_TEXT, ACCUEIL_FAQ } from "@/lib/i18n/vitrine-accueil";
import { ACCUEIL_V4, PHONE_GUESTS } from "@/lib/i18n/vitrine-accueil-v4";

const B = "/vitrine/blocks";
const IMG = {
  couple: `${B}/proposition-4.webp`,
  mas: `${B}/proposition-1.webp`,
  tente: `${B}/proposition-2.webp`,
  escalier: `${B}/proposition-3.webp`,
  alice: `${B}/proposition-5.webp`,
  ben: `${B}/proposition-6.webp`,
  sophie: `${B}/proposition-7.webp`,
  lea: `${B}/proposition-11.webp`,
};

function Check() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Statut positif : coche et texte sapin sur la teinte claire du vert Merry (D-401)
const Ok = ({ children }) => (
  <span className="v4-ok v4-mono">
    <Check />
    {children}
  </span>
);

// priority : les visages de la carte du haut sont visibles au premier écran (next/image les précharge lui-même)
const Face = ({ src, size = 32, priority = false }) => <Image src={src} alt="" width={size} height={size} className="v4-face" priority={priority} />;

function Kicker({ n, children }) {
  return (
    <div className="v4-kicker">
      <span className="v4-num v4-mono">{n}</span>
      <span className="v4-mono">{children}</span>
    </div>
  );
}

const Row = ({ k, children }) => (
  <div className="v4-row">
    <span className="v4-mono v4-row-k">{k}</span>
    <b>{children}</b>
  </div>
);

export default function HomeBody({ links, proof: rawProof }) {
  const { lang } = useLang();
  const t = ACCUEIL_TEXT[lang];
  const v = ACCUEIL_V4[lang];
  const proof = formatProof({ count: rawProof.count, at: new Date(rawProof.at) }, lang);

  return (
    <>
      <section className="v4-wrap v4-hero" aria-label={t.heroAria}>
        <div>
          <p className="v4-pill v4-pill-vert v4-mono">{t.eyebrow}</p>
          <h1 className="v4-h v4-h1">
            {v.h1Pre}
            <span className="v4-hl">{v.h1Hl}</span>.
          </h1>
          <p className="v4-lead">{v.heroLead}</p>
          <div className="v4-ctas">
            <a href={SIGNUP} className="v4-btn v4-btn-noir" data-track="hero_organise">
              {t.organise} →
            </a>
            <AppStoreBadge lang={lang} track="hero_app_store" />
            <a href={links.pro} className="v4-lien" data-track="hero_prestataire">
              {t.proLink}
            </a>
          </div>
          <p className="v4-proof">
            <span className="v4-pill v4-pill-ligne v4-mono">{v.proofCount(proof.number)}</span>
            <span className="v4-pill v4-pill-ligne v4-mono">{proof.month}</span>
          </p>
        </div>
        <div className="v4-media">
          <Image src={IMG.couple} alt="" width={900} height={1032} className="v4-hero-ph" priority sizes="(max-width: 760px) 100vw, (max-width: 1100px) 760px, 42vw" />
          <div className="v4-card v4-float-b" aria-hidden="true">
            <p className="v4-mono v4-card-k">{v.brief}</p>
            {v.briefRows.map(([k, val]) => (
              <Row key={k} k={k}>
                {val}
              </Row>
            ))}
          </div>
          <div className="v4-card v4-float-a" aria-hidden="true">
            <div className="v4-card-top">
              <span className="v4-pill v4-pill-vert v4-mono">{v.match}</span>
              <span className="v4-faces">
                <Face src={IMG.alice} priority />
                <Face src={IMG.ben} priority />
              </span>
            </div>
            <div className="v4-venue">
              <Image src={IMG.mas} alt="" width={64} height={64} className="v4-venue-ph" priority />
              <div>
                <b>{v.venue}</b>
                <span>{v.venueSub}</span>
              </div>
            </div>
            <div className="v4-tags">
              <Ok>{v.free}</Ok>
              <span className="v4-pill v4-pill-ligne v4-mono">{v.price}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="v4-sec v4-sec-vert" aria-labelledby="v4-how-t">
        <div className="v4-wrap">
          <Kicker n="01">{v.howKicker}</Kicker>
          <h2 id="v4-how-t" className="v4-h v4-h2">
            {v.howTitle}
          </h2>
          <ol className="v4-tabs" aria-hidden="true">
            {v.tabs.map((label, i) => (
              <li key={label} className={i === 0 ? "on" : undefined}>
                <span className="v4-mono">0{i + 1}</span>
                {label}
              </li>
            ))}
          </ol>
          <div className="v4-steps">
            {v.steps.map(([title, body], i) => (
              <article key={title} className="v4-step">
                <span className="v4-mono">{v.stepLabel(`0${i + 1}`)}</span>
                <h3 className="v4-h v4-h3">{title}</h3>
                <p>{body}</p>
                <div className="v4-vis" aria-hidden="true">
                  {i === 0 && (
                    <>
                      {v.step1Rows.map(([k, val]) => (
                        <Row key={k} k={k}>
                          {val}
                        </Row>
                      ))}
                      <div className="v4-thumbs">
                        {[IMG.mas, IMG.tente, IMG.escalier].map((src) => (
                          <Image key={src} src={src} alt="" width={240} height={240} />
                        ))}
                      </div>
                    </>
                  )}
                  {i === 1 && (
                    <>
                      {v.step2Rows.map(([name, tag], j) => (
                        <div key={name} className="v4-row">
                          <b>{name}</b>
                          <span className={`v4-pill v4-mono ${j === 0 ? "v4-pill-vert" : "v4-pill-ligne"}`}>{tag}</span>
                        </div>
                      ))}
                      <div className="v4-row">
                        <span className="v4-mono v4-row-k">{v.quotes}</span>
                        <Ok>{v.quotesN}</Ok>
                      </div>
                    </>
                  )}
                  {i === 2 && (
                    <>
                      {[
                        [IMG.lea, "Léa"],
                        [IMG.sophie, "Sophie"],
                      ].map(([src, name]) => (
                        <div key={name} className="v4-row">
                          <span className="v4-who">
                            <Face src={src} size={28} />
                            {name}
                          </span>
                          <Ok>{v.confirmed}</Ok>
                        </div>
                      ))}
                      <Row k={v.answers}>{v.answersN}</Row>
                      <div className="v4-bar">
                        <i />
                      </div>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
          <div className="v4-center">
            <a href={SIGNUP} className="v4-btn v4-btn-noir" data-track="how_organise">
              {t.organise} →
            </a>
          </div>
        </div>
      </section>

      <section className="v4-sec" aria-labelledby="v4-free-t">
        <div className="v4-wrap v4-split">
          <Image src="/vitrine/gratuit.webp" alt="" className="v4-ph" width={1600} height={1061} sizes="(max-width: 760px) 100vw, 46vw" />
          <div className="v4-stack">
            <Kicker n="02">{v.modelKicker}</Kicker>
            <h2 id="v4-free-t" className="v4-h v4-h2">
              {t.freeTitle}
            </h2>
            <p>{t.freeBody}</p>
            <dl className="v4-zero">
              {v.zero.map(([k, val]) => (
                <div key={k}>
                  <dt className="v4-mono">{k}</dt>
                  <dd>{val}</dd>
                </div>
              ))}
            </dl>
            <div className="v4-btns">
              <a href={SIGNUP} className="v4-btn v4-btn-noir" data-track="gratuit_organise">
                {t.organise} →
              </a>
              <a href={links.pro} className="v4-btn v4-btn-ligne" data-track="gratuit_modele">
                {v.modelCta}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Merry sur l'App Store : le QR code ne sert que sur ordinateur */}
      <section className="v4-sec v4-sec-app" aria-labelledby="v4-app-t">
        <div className="v4-wrap v4-split">
          <div className="v4-stack">
            <Kicker n="03">{v.appKicker}</Kicker>
            <h2 id="v4-app-t" className="v4-h v4-h2">
              {t.appTitle}
            </h2>
            <p>{t.appBody}</p>
            <div className="v4-app-get">
              <AppStoreBadge lang={lang} track="bloc_app_store" />
              <div className="v4-qr">
                <img src="/vitrine/app-store-qr.svg" alt={t.appQrAlt} width={84} height={84} decoding="async" />
                <span>{t.appQr}</span>
              </div>
            </div>
          </div>
          <div className="v4-app" aria-hidden="true">
            <div className="v4-phone">
              <div className="v4-phone-top">
                <img src="/vitrine/logo-merry.png" alt="" width={66} height={23} />
                <span className="v4-faces">
                  <Face src={IMG.alice} size={28} />
                  <Face src={IMG.ben} size={28} />
                </span>
              </div>
              <p className="v4-h v4-phone-t">{v.phoneTitle}</p>
              <div className="v4-kpis">
                {v.phoneKpis.map(([n, label]) => (
                  <div key={label}>
                    <b>{n}</b>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              {PHONE_GUESTS.map(([name, ok]) => (
                <div key={name} className="v4-li">
                  {name}
                  {ok ? <Ok>{v.confirmed}</Ok> : <span className="v4-pill v4-pill-ligne v4-mono">{v.waiting}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="v4-sec v4-sec-faq" aria-labelledby="v4-faq-t">
        <div className="v4-wrap v4-faq">
          <div>
            <Kicker n="04">{v.faqKicker}</Kicker>
            <h2 id="v4-faq-t" className="v4-h v4-h2">
              {t.faqTitle}
            </h2>
            <div className="v4-acc">
              {ACCUEIL_FAQ.map(([qFr, aFr, qEn, aEn], idx) => (
                <details key={qFr} open={idx === 0}>
                  <summary>{lang === "en" ? qEn : qFr}</summary>
                  <p>{lang === "en" ? aEn : aFr}</p>
                </details>
              ))}
            </div>
          </div>
          <Image src="/vitrine/faq.webp" alt="" className="v4-ph v4-faq-ph" width={1400} height={1953} sizes="(max-width: 760px) 0px, 34vw" />
        </div>
      </section>

      <section className="v4-guest" aria-label={t.guestsAria}>
        <div className="v4-wrap v4-guest-in">
          <div>
            <p className="v4-mono v4-guest-k">{v.guestKicker}</p>
            <h2 className="v4-h v4-guest-t">
              {t.guestLabel}
              <span className="v4-dot" aria-hidden="true" />
            </h2>
          </div>
          <div>
            <p>{v.guestBody}</p>
            <a href={links.guests} className="v4-btn v4-btn-vert" data-track="invite">
              {v.guestCta} →
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
