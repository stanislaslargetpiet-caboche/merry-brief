"use client";

// Revendiquer sa fiche (maquettes V0f, V0g2, V0g, V0h3 puis V0h2 et V0i) : retrouver son établissement dans le
// catalogue Merry, confirmer ou corriger les coordonnées de la fiche, créer son compte avec un téléphone, puis
// la demande attend une vérification à la main (mail ou rappel dans l'heure, décision de Stan le 5 nov. 2026).
// Depuis le 6 nov. 2026, un code prouve l'adresse du compte, jamais la propriété de la fiche : l'espace reste
// fermé, fiche « en attente » et sans crédit, jusqu'à la validation (pilotage > Demandes). Sert aussi de
// connexion : un prestataire qui revient retrouve son espace.
// Créer sa fiche (maquettes V0-Onb1 à V0-Onb4) : l'établissement n'est pas dans le catalogue, un écran par
// groupe d'informations (nom et activité, adresse, contact), puis le code reçu à cette adresse crée la
// fiche, invisible et en attente de la même validation à la main (décision de Stan le 6 nov. 2026). Chaque étape a sa propre barre de progression, conforme au canvas du 3 nov. 2026 (avant cette
// date, ces deux parcours tenaient sur un seul écran fusionné ; Stan a demandé de les refaire pas à pas).
// Se connecter : un prestataire qui revient tape son adresse mail, reçoit un code, et retrouve ses fiches
// (hors canvas, parcours à part, sans barre de progression, inchangé).
// /pro?fiche=<id> (lien d'un mail « un couple vous a écrit ») ouvre directement l'écran de confirmation ;
// /pro?etablissement=<nom> (recherche du site vitrine) préremplit la recherche.
// /pro?invitation=<jeton> (lien envoyé à un collaborateur) : rejoindre l'équipe de la fiche, connecté ou
// avec un code reçu à l'adresse invitée (app/api/pro/invitation). Avant le 3 nov. 2026 ce lien menait à
// l'inscription des couples.
// Audit du 3 nov. 2026 : un seul titre par étape (la question), plus de phrase d'aide qui la répète, plus
// de « Corriger une information » ni de légende sous Bienvenue, et Préparation n'annonce que ce qui est vrai.
//
// Entrée (canvas Vendor-Entree, 4 nov. 2026) : « Me connecter » (mail et mot de passe) ou « Retrouver ma
// fiche ». Le mot de passe se choisit à la création et à la revendication ; le code reste la preuve d'accès
// à l'adresse pour la création, la connexion et « Oublié ? ». Revendication : la preuve est le contrôle à la
// main, auprès des coordonnées d'ORIGINE de la fiche (jamais celles que le demandeur vient de saisir).
// Compte sans mot de passe : code, puis mot de passe, puis Préparation et Bienvenue, une seule fois.
// Le SIRET (facultatif) n'apparaît plus non plus dans Votre compte, le canvas ne le montre plus : le champ
// reste accepté par l'API si jamais réintroduit.

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { usePro } from "@/lib/pro/store";
import { SITE_URL } from "@/lib/site";
import { trackEvent } from "@/lib/analytics";
import { completeness } from "@/lib/pro/format";
import { Pills } from "./ui";
import { ProIcon } from "./icons";
import Preparation from "./Preparation";
import Welcome from "./Welcome";
import { PendingScreen } from "./Pending";

const CONTACT = "bonjour@withmerry.com";

// Les catégories du catalogue (catalog.categories)
const CATEGORIES = [
  ["lieu", "Lieu de réception"],
  ["photographe", "Photographe"],
  ["videaste", "Vidéaste"],
  ["traiteur", "Traiteur"],
  ["dj", "DJ et animation"],
  ["musiciens", "Musiciens et groupes"],
  ["fleuriste", "Fleuriste"],
  ["decoration", "Décoration et location"],
  ["wedding_planner", "Wedding planner"],
  ["patisserie", "Pâtissier et wedding cake"],
  ["beaute", "Coiffure et maquillage"],
  ["robe", "Robes et costumes"],
  ["transport", "Transport"],
  ["officiant", "Officiant de cérémonie"],
  ["autre", "Autre"],
];
const EMPTY_FORM = { name: "", category: "", address: "", postal_code: "", city: "", email: "", phone: "", siret: "", password: "" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+|00)?\d{8,15}$/;
const cleanPhone = (v) => String(v || "").replace(/[\s.\-()]/g, "");
// L'écran en cours et les champs saisis survivent à un rechargement, une heure au plus (sessionStorage)
const SAVED_KEY = "merry-pro-claim-v1";
const SAVED_MAX_AGE = 60 * 60 * 1000;
function readSaved() {
  try {
    const raw = window.sessionStorage.getItem(SAVED_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && s.at && Date.now() - s.at < SAVED_MAX_AGE ? s : null;
  } catch {
    return null;
  }
}
function writeSaved(s) {
  try {
    window.sessionStorage.setItem(SAVED_KEY, JSON.stringify({ ...s, at: Date.now() }));
  } catch {
    /* ignore */
  }
}
function clearSaved() {
  try {
    window.sessionStorage.removeItem(SAVED_KEY);
  } catch {
    /* ignore */
  }
}

// Force d'un mot de passe, de 0 (trop court) à 4 : longueur, chiffres et lettres, casse, autre caractère
const STRENGTH = ["Trop court", "Faible", "Moyen", "Bon", "Fort"];
function strength(pw) {
  if (pw.length < 8) return 0;
  let s = 1;
  if (pw.length >= 12) s += 1;
  if (/\d/.test(pw) && /[a-zA-Z]/.test(pw)) s += 1;
  if ((/[a-z]/.test(pw) && /[A-Z]/.test(pw)) || /[^a-zA-Z0-9]/.test(pw)) s += 1;
  return Math.min(4, s);
}
// Mention affichée là où un compte se crée (création, revendication, invitation) : même phrase que
// l'inscription des couples, au vouvoiement. La date d'acceptation est gardée avec le compte (merry_cgu_at).
function Consent() {
  return (
    <p className="p-claim-hint p-claim-consent">
      En créant votre compte, vous acceptez nos{" "}
      <a href={`${SITE_URL}/cgu`} target="_blank" rel="noopener noreferrer">
        conditions d’utilisation
      </a>{" "}
      et notre{" "}
      <a href={`${SITE_URL}/confidentialite`} target="_blank" rel="noopener noreferrer">
        politique de confidentialité
      </a>
      .
    </p>
  );
}
function PasswordMeter({ value }) {
  if (!value) return null;
  const s = strength(value);
  return (
    <span className={`p-pw-meter is-${s}`} aria-live="polite">
      <span className="p-pw-bars" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={i <= s ? "is-on" : ""} />
        ))}
      </span>
      <span className="p-pw-label">{STRENGTH[s]}</span>
    </span>
  );
}
const PASSWORD_HINT = "Le mot de passe compte au moins 8 caractères.";
const sameName = (a, b) => {
  const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return norm(a) === norm(b);
};

const CREATE_FLOW = ["name", "address", "contact", "code"];
// Fiches d'exemple de la démo (/pro?demo=1&revendiquer=1) : une avec ses coordonnées, une sans
const DEMO_FICHES = [
  { id: "demo-1", name: "Le Clos des Amandiers", category: "Lieu de réception", city: "Lourmarin", postal_code: "84160", address: "", email_hint: "c•••@closdesamandiers.fr", phone_hint: "06 •• •• •• 78", claimed: false, photo: null },
  { id: "demo-2", name: "Le Clos des Oliviers", category: "Lieu de réception", city: "Lauris", postal_code: "84360", address: "", email_hint: null, phone_hint: null, claimed: false, photo: null },
];
const CLAIM_FLOW = ["search", "coords", "account", "claim-code"];
const LOGIN_FLOW = ["login-email", "login-code"];
const INVITE_FLOW = ["invite", "invite-code"];

// Ce qui manque au formulaire « Créer votre fiche », dans l'ordre des écrans
function formProblem(f) {
  if (f.name.trim().length < 2) return "Indiquez le nom de votre établissement.";
  if (!f.address.trim()) return "Indiquez l’adresse de votre établissement.";
  if (!/^\d{5}$/.test(f.postal_code.replace(/\s/g, ""))) return "Le code postal compte 5 chiffres.";
  if (!f.city.trim()) return "Indiquez la ville.";
  if (!EMAIL_RE.test(f.email.trim())) return "Indiquez une adresse mail valide : le code y sera envoyé.";
  if (!PHONE_RE.test(cleanPhone(f.phone))) return ERRORS.account_phone;
  if (f.siret.trim() && !/^\d{14}$/.test(f.siret.replace(/\s/g, ""))) return "Le SIRET compte 14 chiffres. Vous pouvez aussi le laisser vide.";
  return "";
}

// Le jeton du compte déjà connecté accompagne la vérification : la fiche rejoint ce compte au lieu de
// basculer sur celui de l'adresse qui a reçu le code
async function call(body, path = "/api/pro/claim", token = null) {
  try {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.authorization = `Bearer ${token}`;
    else if (supabase && /verify$|^accept$/.test(body.action || "")) {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) headers.authorization = `Bearer ${data.session.access_token}`;
    }
    const res = await fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, ...json };
  } catch {
    return { status: 0, error: "network" };
  }
}

// Recherche : par le serveur (photos signées), sinon directement dans la base (sans photo)
async function search(q) {
  const res = await call({ action: "search", q });
  if (res.results) return { results: res.results };
  if (res.error === "setup") return { setup: true, results: [] };
  if (!supabase) return { results: [] };
  const { data, error } = await supabase.rpc("pro_search", { q });
  if (error) return { setup: /PGRST202|Could not find/i.test(error.message), results: [] };
  return { results: (data || []).map((r) => ({ ...r, photo: null })) };
}

const ERRORS = {
  not_configured: "La vérification n’est pas encore branchée sur ce site (clé du serveur manquante). Écrivez-nous et nous l’activons pour vous.",
  no_email: "Nous n’avons pas d’adresse mail pour cette fiche. Écrivez-nous depuis l’adresse de votre établissement : nous vous ouvrons l’accès.",
  wait: "Un code vient déjà de partir. Attendez une minute avant d’en demander un autre.",
  send_failed: "Le code n’a pas pu partir. Réessayez dans un instant.",
  bad_code: "Ce code ne correspond pas, ou il a expiré. Vérifiez-le, ou demandez-en un nouveau.",
  setup: "L’espace prestataire n’est pas encore installé sur la base de données (supabase/espace-prestataire.sql).",
  link_failed: "Le code est bon, mais la fiche n’a pas pu être rattachée à votre compte. Réessayez.",
  no_account: "Aucun compte Merry à cette adresse. Retrouvez votre fiche par son nom, ou créez-la : le code arrive à l’adresse de la fiche.",
  bad_password: PASSWORD_HINT,
  password_failed: "Le mot de passe n’a pas pu être enregistré. Réessayez dans un instant.",
  not_found: "Cette fiche n’existe plus, ou n’est pas encore publiée. Retrouvez votre établissement par son nom.",
  address: "Nous ne trouvons pas cette adresse. Vérifiez le code postal et la ville, puis validez de nouveau le code.",
  create_failed: "Le code est bon, mais la fiche n’a pas pu être créée. Réessayez dans un instant.",
  network: "La connexion a échoué. Vérifiez votre réseau, puis réessayez.",
  bad_link: "Ce lien d’invitation n’est plus valable. Demandez-en un nouveau à la personne qui vous a invité.",
  already_managed: "Cette fiche a déjà un compte, ou une demande est en cours de vérification. Si c’est la vôtre, écrivez-nous : nous vous ouvrons l’accès.",
  account_exists: "Un compte existe déjà à cette adresse. Connectez-vous, puis retrouvez votre fiche.",
  account_failed: "Le compte n’a pas pu être créé. Réessayez dans un instant.",
  coords_email: "Confirmez l’adresse mail de la fiche, ou saisissez la bonne.",
  coords_phone: "Confirmez le téléphone de la fiche, ou saisissez le bon.",
  account_email: "Entrez une adresse mail valide.",
  account_phone: "Entrez un numéro de téléphone où l’on peut vous joindre.",
  request_failed: "La demande n’a pas pu partir. Réessayez dans un instant.",
  wrong_account: "Ce lien est réservé à l’adresse invitée. Connectez-vous avec cette adresse, ou demandez à la personne qui vous a invité de vous écrire à la bonne.",
  already_member: "Vous faites déjà partie de cette équipe. Ce lien est réservé à la personne invitée : il reste valable pour elle.",
};

// Le jeton d'invitation et la fiche visée ne restent pas dans la barre d'adresse une fois lus : ni
// historique, ni Referer, ni outil de suivi ne les gardent (audit du 6 nov. 2026)
function dropParams(...names) {
  try {
    const u = new URL(window.location.href);
    names.forEach((n) => u.searchParams.delete(n));
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  } catch {
    /* ignore */
  }
}

export default function Claim() {
  const pro = usePro();
  const [screen, setScreen] = useState("entry");
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [setupMissing, setSetupMissing] = useState(false);
  const [picked, setPicked] = useState(null);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [invite, setInvite] = useState(null); // { token, vendor_name, email_hint } : lien d'invitation
  const [invitePassword, setInvitePassword] = useState("");
  const [invitePassword2, setInvitePassword2] = useState("");
  const [preparing, setPreparing] = useState(null); // "claim", à la première connexion
  const [welcome, setWelcome] = useState(null); // "claim", une fois la préparation terminée
  const [fill, setFill] = useState(null); // complétude de la fiche, pour Bienvenue
  const fromPop = useRef(false);
  const firstScreen = useRef(true);
  const [logging, setLogging] = useState(false); // « J'ai déjà un compte » : adresse mail puis code
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginFailed, setLoginFailed] = useState(false);
  const [claimPassword, setClaimPassword] = useState("");
  const [coordChoice, setCoordChoice] = useState({ email: null, phone: null }); // "oui" | "non" | null, par coordonnée de la fiche
  const [coordGiven, setCoordGiven] = useState({ email: "", phone: "" }); // la bonne coordonnée, quand la fiche se trompe ou n'en a pas
  const [claimEmail, setClaimEmail] = useState("");
  const [claimPhone, setClaimPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPassword2, setNewPassword2] = useState("");
  const [firstLogin, setFirstLogin] = useState(false);
  const [duplicate, setDuplicate] = useState(null);
  const [notice, setNotice] = useState(""); // un mot au-dessus de la recherche (connecté sans fiche, lien périmé…)
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, email: pro.data?.user?.email || "" }));
  const boxes = useRef([]);
  const screenRef = useRef(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const demo = pro.mode === "demo";
  const signedIn = Boolean(pro.data?.user?.email);
  const myFiches = pro.data?.vendors || []; // connecté à un espace, venu chercher une autre fiche

  // Arrivée par un lien : la fiche s'ouvre directement sur l'écran de confirmation ; ou le nom du site est repris
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fiche = params.get("fiche");
    const name = params.get("etablissement");
    const forced = signedIn || (name && name.trim()) || fiche || params.get("invitation") || params.get("connexion") === "1";
    // Rechargement en plein parcours : on reprend là où on en était, sauf si l'adresse impose un écran
    const saved = forced ? null : readSaved();
    if (saved && saved.screen && saved.screen !== "entry") {
      setCreating(!!saved.creating);
      setLogging(!!saved.logging);
      setForm((f) => ({ ...f, ...(saved.form || {}), password: "" }));
      setQ(saved.q || "");
      setPicked(saved.picked || null);
      setDuplicate(saved.duplicate || null);
      setLoginEmail(saved.loginEmail || "");
      setFirstLogin(!!saved.firstLogin);
      setSent(!!saved.sent);
      setCoordChoice(saved.coordChoice || { email: null, phone: null });
      setCoordGiven(saved.coordGiven || { email: "", phone: "" });
      setClaimEmail(saved.claimEmail || "");
      setClaimPhone(saved.claimPhone || "");
      // Le mot de passe n'est jamais gardé : sans lui, le code du compte ne peut pas aboutir
      setScreen(saved.screen === "claim-code" ? "account" : saved.screen);
    }
    if (name && name.trim()) setQ(name.trim().slice(0, 120));
    if (signedIn || (name && name.trim()) || fiche || params.get("invitation")) setScreen("search");
    // « Connexion » du site : l'adresse mail puis le code, sans passer par la recherche
    if (params.get("connexion") === "1" && !signedIn) startLogin();
    let live = true;
    const token = params.get("invitation");
    if (token) {
      if (demo) {
        setInvite({ token, vendor_name: "Domaine des Oliviers", email_hint: "c•••@exemple.fr" });
        setScreen("invite");
        return undefined;
      }
      (async () => {
        const { data: s } = supabase ? await supabase.auth.getSession() : { data: null };
        const res = await call({ action: "info", token }, "/api/pro/invitation", s?.session?.access_token);
        if (!live) return;
        dropParams("invitation");
        if (res.vendor_name) {
          setInvite({ token, vendor_name: res.vendor_name, email_hint: res.email_hint, already: !!res.already_member });
          setScreen("invite");
        } else setNotice(ERRORS[res.error] || ERRORS.bad_link);
      })();
      return () => {
        live = false;
      };
    }
    // ?fiche=…&connexion=1 : un collaborateur se connecte avec son adresse, pas celle de la fiche
    if (!fiche || demo || (params.get("connexion") === "1" && !signedIn)) return undefined;
    (async () => {
      const res = await call({ action: "lookup", vendorId: fiche });
      if (!live) return;
      dropParams("fiche");
      if (res.result) choose(res.result);
      else setNotice(ERRORS[res.error] || ERRORS.not_found);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (invite) return;
    writeSaved({ screen, creating, logging, form: { ...form, password: "" }, q, picked, duplicate, loginEmail, firstLogin, sent, coordChoice, coordGiven, claimEmail, claimPhone });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, creating, logging, form, q, picked, duplicate, loginEmail, firstLogin, sent, coordChoice, coordGiven, claimEmail, claimPhone]);

  // Le bouton retour du navigateur revient à l'écran précédent au lieu de quitter /pro
  useEffect(() => {
    if (firstScreen.current) {
      firstScreen.current = false;
      window.history.replaceState({ claimScreen: screen }, "");
      return;
    }
    if (fromPop.current) {
      fromPop.current = false;
      return;
    }
    window.history.pushState({ claimScreen: screen }, "");
  }, [screen]);
  useEffect(() => {
    const onPop = (e) => {
      if (!e.state?.claimScreen) return;
      fromPop.current = true;
      setError("");
      setScreen(e.state.claimScreen);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Entonnoir PostHog du parcours, sur le modèle de l'onboarding des couples (onboarding_step_viewed) :
  // un événement par écran, avec le parcours suivi. Rien ne part sans l'accord du bandeau cookies.
  const flowName = invite ? "invite" : logging ? "login" : creating ? "create" : screen === "entry" ? "entry" : "claim";
  useEffect(() => {
    trackEvent("pro_step_viewed", { flow: preparing || welcome || flowName, step_key: preparing ? "preparation" : welcome ? "bienvenue" : screen });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, preparing, welcome]);

  // Complétude de la fiche, pour la barre de Bienvenue (la session est déjà posée)
  async function loadFill(vid) {
    if (demo || !vid || !supabase) {
      setFill(demo ? 40 : null);
      return;
    }
    try {
      const [fiche, photos, formulas] = await Promise.all([
        supabase.rpc("pro_fiche", { v: vid }),
        supabase.rpc("pro_photos", { v: vid }),
        supabase.from("pro_formulas").select("price_low, price_high").eq("vendor_id", vid),
      ]);
      const vendor = (fiche.data || [])[0];
      if (!vendor) return;
      setFill(completeness({ vendor: { ...vendor, details: vendor.details || {} }, photos: photos.data || [], formulas: formulas.data || [] }).pct);
    } catch {
      setFill(null);
    }
  }

  // Connecté, mais aucune fiche rattachée à ce compte : on le dit au-dessus de la recherche
  useEffect(() => {
    if (signedIn && !myFiches.length && !logging && !creating && !notice) setNotice(`Connecté avec ${pro.data.user.email}, mais aucune fiche n’est encore rattachée à ce compte. Retrouvez votre établissement ci-dessous, ou créez sa fiche.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  // Recherche au fil de la frappe
  useEffect(() => {
    const t = q.trim();
    if (t.length < 3) {
      setResults([]);
      return undefined;
    }
    let live = true;
    setSearching(true);
    const timer = setTimeout(async () => {
      // Démo : deux fiches d'exemple (avec et sans coordonnées), comme sur le canvas
      const r = demo ? { results: DEMO_FICHES.filter((f) => f.name.toLowerCase().includes(t.toLowerCase())) } : await search(t);
      if (!live) return;
      setResults(r.results);
      setSetupMissing(!!r.setup);
      setSearching(false);
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, demo]);

  // Un résultat choisi, ou l'arrivée par lien : toujours l'écran de confirmation d'abord, le code ne part
  // que sur un clic explicite (un lien reçu ou forgé ne doit pas envoyer un mail à lui seul)
  function choose(found) {
    const r = found;
    setPicked(r);
    setCreating(false);
    setScreen(r.claimed ? "managed" : "coords");
    setCoordChoice({ email: null, phone: null });
    setCoordGiven({ email: "", phone: "" });
    setSent(false);
    setError("");
  }

  // Coordonnées de la fiche (V0g2) : chaque coordonnée connue se confirme ou se corrige, celle que la fiche
  // n'a pas se saisit. Rien ne part ici : la demande est vérifiée à la main, auprès des coordonnées d'origine.
  const hasHint = { email: Boolean(picked?.email_hint), phone: Boolean(picked?.phone_hint) };
  const givenOk = (k) => (k === "email" ? EMAIL_RE.test(coordGiven.email.trim()) : PHONE_RE.test(cleanPhone(coordGiven.phone)));
  const coordReady = ["email", "phone"].every((k) => (hasHint[k] ? coordChoice[k] === "oui" || (coordChoice[k] === "non" && givenOk(k)) : givenOk(k)));
  const setChoice = (k, v) => {
    setError("");
    setCoordChoice((c) => ({ ...c, [k]: v }));
  };
  const setGiven = (k, v) => setCoordGiven((g) => ({ ...g, [k]: v }));

  function nextFromCoords() {
    if (!coordReady) {
      setError("Confirmez ou corrigez chaque coordonnée pour continuer.");
      return;
    }
    setError("");
    setScreen("account");
  }

  const requestBody = () => ({
    vendorId: picked.id,
    coords: {
      email: { choice: hasHint.email ? coordChoice.email : null, given: coordGiven.email.trim() },
      phone: { choice: hasHint.phone ? coordChoice.phone : null, given: coordGiven.phone.trim() },
    },
    account: { email: claimEmail.trim(), password: claimPassword, phone: claimPhone.trim() },
  });

  // Fin de l'écran Votre compte (V0g) : déjà connecté, la demande part ; sinon un code prouve d'abord l'adresse
  async function submitRequest() {
    if (!signedIn && !EMAIL_RE.test(claimEmail.trim())) return setError(ERRORS.account_email);
    if (!signedIn && claimPassword.length < 8) return setError(PASSWORD_HINT);
    if (!PHONE_RE.test(cleanPhone(claimPhone))) return setError(ERRORS.account_phone);
    setError("");
    if (signedIn) return sendRequest();
    if (!demo) {
      setBusy(true);
      const res = await call({ action: "request_send", ...requestBody() });
      setBusy(false);
      if (!res.ok) {
        setError(ERRORS[res.error] || ERRORS.send_failed);
        return;
      }
    }
    setScreen("claim-code");
    setSent(true);
    armResend();
    setCode(["", "", "", "", "", ""]);
    setTimeout(() => boxes.current[0]?.focus(), 50);
  }

  // La demande : le compte est créé, la fiche lui est rattachée « en attente », l'équipe est prévenue
  async function sendRequest(c) {
    if (demo) {
      setFill(40);
      setScreen("demande");
      return;
    }
    setBusy(true);
    const token = signedIn && supabase ? (await supabase.auth.getSession()).data?.session?.access_token || null : null;
    const res = await call({ action: "request", code: c, ...requestBody() }, "/api/pro/claim", token);
    if (!res.ok) {
      setBusy(false);
      setError(ERRORS[res.error] || ERRORS.request_failed);
      trackEvent("pro_request_failed", { flow: "claim", error: res.error || "unknown" });
      return;
    }
    trackEvent("pro_completed", { flow: "claim" });
    await openPending(res);
  }

  // La session est posée, puis l'espace repart de zéro : la fiche en attente affiche l'écran d'attente (Pending.js)
  async function openPending(res) {
    if (res.session && supabase) await supabase.auth.setSession(res.session);
    clearSaved();
    window.location.assign("/pro");
  }

  function startCreate() {
    setCreating(true);
    setScreen("name");
    setError("");
    setSent(false);
    if (q.trim().length >= 3 && !/^\d[\d\s]*$/.test(q) && !form.name) setForm((f) => ({ ...f, name: q.trim() }));
  }

  function backToSearch() {
    setCreating(false);
    setLogging(false);
    setInvite(null);
    setScreen("search");
    setSent(false);
    setError("");
  }

  function startLogin() {
    setLogging(true);
    setCreating(false);
    setLoginFailed(false);
    setScreen("login-email");
    setSent(false);
    setError("");
    setNotice("");
  }

  function backToEntry() {
    backToSearch();
    setScreen("entry");
  }

  // Après la connexion, l'espace se recharge ; si l'écran reste là, ce compte n'a pas encore de fiche
  async function afterLogin() {
    trackEvent("pro_completed", { flow: "login" });
    clearSaved();
    await pro.reload();
    setBusy(false);
    setLogging(false);
    setScreen("search");
    setSent(false);
    setNotice(`Connecté avec ${loginEmail.trim()}, mais aucune fiche n’est encore rattachée à ce compte. Retrouvez votre établissement ci-dessous, ou créez sa fiche.`);
  }

  async function signIn() {
    const mail = loginEmail.trim();
    if (!EMAIL_RE.test(mail) || !loginPassword) {
      setError("Indiquez votre adresse mail et votre mot de passe.");
      return;
    }
    setError("");
    setLoginFailed(false);
    if (demo) {
      window.location.assign("/pro?demo=1");
      return;
    }
    setBusy(true);
    const { error: failure } = await supabase.auth.signInWithPassword({ email: mail, password: loginPassword });
    if (failure) {
      setBusy(false);
      setLoginFailed(true);
      setError(/invalid/i.test(failure.message) ? "Adresse ou mot de passe incorrect." : ERRORS.network);
      trackEvent("pro_login_failed", { reason: /invalid/i.test(failure.message) ? "bad_password" : "network" });
      return;
    }
    await afterLogin();
  }

  async function savePassword() {
    if (newPassword.length < 8) {
      setError(PASSWORD_HINT);
      return;
    }
    if (newPassword !== newPassword2) {
      setError("Les deux mots de passe ne sont pas identiques.");
      return;
    }
    setError("");
    setBusy(true);
    if (!demo) {
      const { data: s } = await supabase.auth.getSession();
      const res = await call({ action: "password_set", password: newPassword }, undefined, s?.session?.access_token);
      if (!res.ok) {
        setBusy(false);
        setError(ERRORS[res.error] || ERRORS.password_failed);
        return;
      }
    }
    if (firstLogin && picked) {
      await loadFill(picked.id);
      setBusy(false);
      trackEvent("pro_completed", { flow: "login", first_login: true });
      setPreparing("claim");
      return;
    }
    clearSaved();
    if (demo) {
      window.location.assign("/pro?demo=1");
      return;
    }
    pro.setHold(false);
    await afterLogin();
  }

  function backTo(target) {
    return () => {
      setError("");
      setScreen(target);
    };
  }

  async function sendLoginCode() {
    const mail = loginEmail.trim();
    if (!EMAIL_RE.test(mail)) {
      setError("Indiquez l’adresse mail de votre compte Merry.");
      return;
    }
    setError("");
    setLoginFailed(false);
    if (demo) {
      setScreen("login-code");
      setSent(true);
      armResend();
      setTimeout(() => boxes.current[0]?.focus(), 50);
      return;
    }
    setBusy(true);
    const res = await call({ action: "login_send", email: mail });
    setBusy(false);
    if (!res.ok) {
      setError(ERRORS[res.error] || ERRORS.send_failed);
      return;
    }
    setScreen("login-code");
    setSent(true);
      armResend();
    setCode(["", "", "", "", "", ""]);
    setTimeout(() => boxes.current[0]?.focus(), 50);
  }

  // Invitation : déjà connecté, le compte rejoint l'équipe tout de suite ; sinon un code part à l'adresse invitée
  async function joinTeam() {
    setError("");
    if (!signedIn && screen === "invite") {
      if (invitePassword.length < 8) {
        setError(PASSWORD_HINT);
        return;
      }
      if (invitePassword !== invitePassword2) {
        setError("Les deux mots de passe ne sont pas identiques.");
        return;
      }
    }
    if (demo) {
      if (!signedIn && screen === "invite") {
        setScreen("invite-code");
        setSent(true);
        armResend();
        return;
      }
      window.location.assign("/pro?demo=1");
      return;
    }
    setBusy(true);
    if (signedIn) {
      const res = await call({ action: "accept", token: invite.token }, "/api/pro/invitation");
      if (!res.ok) {
        setBusy(false);
        setError(ERRORS[res.error] || ERRORS.link_failed);
        return;
      }
      pro.rememberVendor(res.vendorId);
      window.location.assign("/pro");
      return;
    }
    const res = await call({ action: "send", token: invite.token }, "/api/pro/invitation");
    setBusy(false);
    if (!res.ok) {
      setError(ERRORS[res.error] || ERRORS.send_failed);
      return;
    }
    setScreen("invite-code");
    setSent(true);
      armResend();
    setCode(["", "", "", "", "", ""]);
    setTimeout(() => boxes.current[0]?.focus(), 50);
  }

  const field = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });
  const onEnter = (fn) => (e) => {
    if (e.key === "Enter") fn();
  };

  // Chaque écran place le focus sur son premier champ ou son premier bouton
  useEffect(() => {
    const root = screenRef.current;
    if (!root || root.contains(document.activeElement)) return;
    root.querySelector("input:not([type=hidden]), button:not(:disabled)")?.focus({ preventScroll: true });
  }, [screen]);

  // « Renvoyer le code » attend la minute que le serveur impose (throttled, app/api/pro/claim)
  useEffect(() => {
    if (!resendAt) return undefined;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= resendAt) clearInterval(t);
    }, 1000);
    return () => clearInterval(t);
  }, [resendAt]);
  const resendIn = Math.max(0, Math.ceil((resendAt - now) / 1000));
  function armResend() {
    const t = Date.now();
    setNow(t);
    setResendAt(t + 60000);
  }
  const formFields = () => ({ ...form, email: undefined, password: undefined });

  async function nextFromName() {
    if (form.name.trim().length < 2) {
      setError("Indiquez le nom de votre établissement.");
      return;
    }
    if (!form.category) {
      setError("Choisissez votre activité.");
      return;
    }
    setError("");
    if (!demo) {
      setBusy(true);
      const found = await search(form.name.trim());
      setBusy(false);
      const twin = (found.results || []).find((r) => sameName(r.name, form.name));
      if (twin) {
        setDuplicate(twin);
        setScreen("duplicate");
        return;
      }
    }
    setScreen("address");
  }

  function nextFromAddress() {
    if (!form.address.trim()) {
      setError("Indiquez l’adresse de votre établissement.");
      return;
    }
    if (!/^\d{5}$/.test(form.postal_code.replace(/\s/g, ""))) {
      setError("Le code postal compte 5 chiffres.");
      return;
    }
    if (!form.city.trim()) {
      setError("Indiquez la ville.");
      return;
    }
    setError("");
    setScreen("contact");
  }

  async function sendCreateCode() {
    const problem = formProblem(form) || (!signedIn && form.password.length < 8 ? PASSWORD_HINT : "");
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    if (demo) {
      setScreen("code");
      setSent(true);
      armResend();
      return;
    }
    setBusy(true);
    const res = await call({ action: "create_send", email: form.email.trim(), fields: formFields() });
    setBusy(false);
    if (!res.ok) {
      setError(ERRORS[res.error] || ERRORS.send_failed);
      return;
    }
    setScreen("code");
    setSent(true);
      armResend();
    setCode(["", "", "", "", "", ""]);
    setTimeout(() => boxes.current[0]?.focus(), 50);
  }

  async function validate() {
    const c = code.join("");
    if (c.length < 6) {
      setError("Entrez les 6 chiffres du code.");
      return;
    }
    setBusy(true);
    setError("");
    if (screen === "claim-code") {
      await sendRequest(c);
      return;
    }
    if (invite) {
      const res = demo ? { ok: true } : await call({ action: "verify", token: invite.token, code: c, password: invitePassword }, "/api/pro/invitation");
      if (!res.ok) {
        setBusy(false);
        setError(ERRORS[res.error] || ERRORS.bad_code);
        trackEvent("pro_code_failed", { flow: "invite", error: res.error || "bad_code" });
        return;
      }
      if (demo) {
        window.location.assign("/pro?demo=1");
        return;
      }
      trackEvent("pro_completed", { flow: "invite" });
      pro.rememberVendor(res.vendorId);
      if (res.session && supabase) await supabase.auth.setSession(res.session);
      clearSaved();
      window.location.assign("/pro");
      return;
    }
    if (demo) {
      // La connexion (pas de fiche précise à préparer) garde le passage direct
      if (logging) {
        setFirstLogin(true);
        setPicked({ id: "demo", name: "Domaine des Oliviers", category: "Lieu de réception", city: "Lourmarin" });
        setBusy(false);
        setScreen("password");
        return;
      }
      setFill(40);
      setPicked({ id: "demo", name: form.name, city: form.city });
      setScreen("demande");
      return;
    }
    const res = creating
      ? await call({ action: "create_verify", email: form.email.trim(), code: c, fields: formFields(), password: signedIn ? undefined : form.password })
      : await call({ action: "login_verify", email: loginEmail.trim(), code: c });
    if (!res.ok) {
      setBusy(false);
      setError(ERRORS[res.error] || ERRORS.bad_code);
      trackEvent("pro_code_failed", { flow: flowName, error: res.error || "bad_code" });
      return;
    }
    if (creating) {
      trackEvent("pro_completed", { flow: flowName });
      if (res.vendorId) pro.rememberVendor(res.vendorId);
      await openPending(res);
      return;
    }
    // La session est posée tout de suite : un rechargement pendant Préparation ou Bienvenue mène au
    // dashboard au lieu de perdre le code. setHold empêche l'espace de se recharger sous les animations.
    pro.setHold(true);
    if (res.session && supabase) await supabase.auth.setSession(res.session);
    setFirstLogin(!!res.firstTime);
    if (res.vendor) {
      setPicked(res.vendor);
      pro.rememberVendor(res.vendor.id);
    }
    setBusy(false);
    setScreen("password");
  }

  function typeDigit(i, raw) {
    const digits = raw.replace(/\D/g, "");
    if (digits.length > 1) {
      // Code collé d'un coup
      const next = [...code];
      digits
        .slice(0, 6 - i)
        .split("")
        .forEach((d, k) => (next[i + k] = d));
      setCode(next);
      boxes.current[Math.min(5, i + digits.length)]?.focus();
      return;
    }
    const next = [...code];
    next[i] = digits;
    setCode(next);
    if (digits && i < 5) boxes.current[i + 1]?.focus();
  }

  const codeBlock = (label, resend) => (
    <div className="p-claim-code">
      <span id="code-label">{label}</span>
      <span className="p-claim-code-hint">Il arrive en moins d’une minute, parfois dans les indésirables.</span>
      <div role="group" aria-labelledby="code-label" className="p-claim-digits">
        {code.map((d, i) => (
          <input
            key={i}
            ref={(el) => (boxes.current[i] = el)}
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={i === 0 ? 6 : 1}
            value={d}
            aria-label={`Chiffre ${i + 1} sur 6`}
            onChange={(e) => typeDigit(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !code[i] && i > 0) boxes.current[i - 1]?.focus();
              if (e.key === "Enter") validate();
            }}
          />
        ))}
      </div>
      <button type="button" className="p-claim-resend" onClick={resend} disabled={busy || resendIn > 0}>
        {resendIn > 0 ? `Renvoyer le code dans ${resendIn} s` : sent ? "Renvoyer le code" : "Envoyer le code"}
      </button>
    </div>
  );
  const errorBox = error ? (
    <p className="p-claim-error" role="alert">
      {error}{" "}
      {/Écrivez-nous/.test(error) ? <a href={`mailto:${CONTACT}?subject=Accès à ma fiche Merry${picked ? ` : ${picked.name}` : ""}`}>{CONTACT}</a> : null}
    </p>
  ) : null;
  const ficheRow = picked ? (
    <div className="p-claim-row-fiche">
      <span className="p-claim-name">{picked.name}</span>
      <span className="p-claim-meta">{[picked.category, picked.city].filter(Boolean).join(" · ")}</span>
    </div>
  ) : null;

  function finishPreparing() {
    setWelcome(preparing);
    setPreparing(null);
  }

  function goTo(path) {
    clearSaved();
    window.location.assign(demo ? `${path}?demo=1` : path);
  }

  if (preparing === "claim") {
    const found = [picked.website, picked.rating ? `${String(picked.rating).replace(".", ",")} sur Google` : null, picked.photo ? "photos" : null].filter(Boolean);
    return (
      <Preparation
        steps={[
          { label: "Fiche retrouvée", detail: [picked.name, picked.category, picked.city].filter(Boolean).join(" · ") },
          found.length ? { label: "Informations publiques récupérées", detail: found.join(" · ") } : { label: "Fiche rattachée à votre compte", detail: picked.category || "" },
          { label: "Tableau de bord prêt", detail: firstLogin ? "Mot de passe enregistré" : "Demandes gratuites" },
        ]}
        lines={["On retrouve votre fiche…", "On récupère ses informations…", "On prépare votre tableau de bord…"]}
        onDone={finishPreparing}
      />
    );
  }
  // Démo : la demande envoyée mène à l'écran d'attente, comme en vrai (Pending.js)
  if (screen === "demande") return <PendingScreen name={picked?.name} city={picked?.city} onSignOut={() => goTo("/pro?revendiquer=1")} />;
  if (welcome === "claim") {
    return <Welcome name={picked.name} fill={fill} primary={{ label: "Compléter ma fiche", onClick: () => goTo("/pro/fiche") }} secondary={{ label: "Accéder au dashboard", onClick: () => goTo("/pro") }} />;
  }

  const flow = invite ? INVITE_FLOW : logging ? LOGIN_FLOW : creating ? CREATE_FLOW : CLAIM_FLOW;
  const stepIndex = Math.max(0, flow.indexOf(screen));
  const stepTotal = flow.length;
  // Le titre est la question de l'étape ; le surtitre dit seulement où l'on en est
  const META = {
    name: { eyebrow: "Votre établissement", title: "Comment s’appelle votre établissement ?" },
    address: { eyebrow: "Votre établissement", title: "Quelle est son adresse ?" },
    contact: { eyebrow: "Votre compte", title: "Comment peut-on vous contacter ?" },
    search: { eyebrow: "Espace prestataire", title: "Retrouvez votre établissement" },
    coords: { eyebrow: "Vos coordonnées", title: hasHint.email || hasHint.phone ? "Ces coordonnées sont-elles les vôtres ?" : "Quelles sont les coordonnées de votre établissement ?" },
    account: { eyebrow: "Votre compte", title: "Comment peut-on vous contacter ?" },
    entry: { eyebrow: "Espace prestataire", title: "Bienvenue sur Merry." },
    "login-email": { eyebrow: "Connexion", title: "Heureux de vous revoir." },
    password: { eyebrow: "Connexion", title: "Choisissez votre mot de passe." },
    managed: { eyebrow: "Votre fiche existe déjà", title: "Cette fiche a déjà un compte." },
    duplicate: { eyebrow: "Votre établissement", title: "Est-ce votre fiche ?" },
    "login-code": { eyebrow: "Connexion", title: "Vérifions que c’est bien vous." },
    code: { eyebrow: "Dernière étape", title: "Vérifions que c’est bien vous." },
    "claim-code": { eyebrow: "Dernière étape", title: "Vérifions votre adresse mail." },
    invite: { eyebrow: "Invitation", title: invite?.already ? "Cette invitation est pour un collègue." : `Rejoindre ${invite?.vendor_name || "l’équipe"}` },
    "invite-code": { eyebrow: "Invitation", title: "Vérifions que c’est bien vous." },
  };
  const { eyebrow, title: cardTitle } = META[screen] || { eyebrow: "", title: "" };
  const noProgress = logging || ["entry", "password", "managed", "duplicate"].includes(screen) || (screen === "invite" && !!invite?.already);
  // Changer de compte sans perdre le lien d'invitation
  const switchAccount = () => pro.signOut(`/pro?invitation=${invite.token}`);
  const goBack = screen === "entry" || screen === "password" || screen === "demande"
    ? null
    : screen === "managed"
    ? backTo("search")
    : screen === "duplicate"
    ? backTo("name")
    : invite
    ? screen === "invite-code"
      ? backTo("invite")
      : null
    : logging
    ? screen === "login-code"
      ? backTo("login-email")
      : backToEntry
    : creating
      ? screen === "name"
        ? backToSearch
        : screen === "address"
          ? backTo("name")
          : screen === "contact"
            ? backTo("address")
            : backTo("contact")
      : screen === "search"
        ? signedIn
          ? null
          : backTo("entry")
        : screen === "coords"
          ? backTo("search")
          : screen === "claim-code"
            ? backTo("account")
            : backTo("coords");

  return (
    <div className="p-claim">
      <header className="p-claim-header">
        <span className="p-brand-logo">
          <img src="/vitrine/logo-merry.png" alt="Merry" width={1686} height={587} className="p-logo-img" />
        </span>
        <a href="https://www.withmerry.com">Retour au site</a>
      </header>
      <div className="p-claim-stage">
        <div className="p-claim-band">
          <div className={`p-claim-top${goBack || !noProgress ? "" : " is-hidden"}`}>
            {goBack ? (
              <button type="button" className="p-claim-back" aria-label="Étape précédente" onClick={goBack}>
                <ProIcon name="prev" size={18} sw={2} />
              </button>
            ) : (
              <span className="p-claim-back is-empty" />
            )}
            {/* La connexion n'est pas un parcours en étapes : pas de barre de progression */}
            {noProgress ? null : (
              <>
                <div className="p-claim-progress">
                  <span style={{ width: `${Math.round(((stepIndex + 1) / stepTotal) * 100)}%` }} />
                </div>
                <span className="p-claim-count">
                  {stepIndex + 1} / {stepTotal}
                </span>
              </>
            )}
          </div>
          <div className="p-claim-band-title">
            <span className="p-claim-eyebrow">{eyebrow}</span>
            <h1 className="p-claim-h1">{cardTitle}</h1>
          </div>
        </div>
        <div className="p-claim-card">
          <div className="p-claim-eyebrow p-desk-only">{eyebrow}</div>
          <h1 className="p-claim-h1 p-desk-only">{cardTitle}</h1>
          <div className="p-claim-screen" key={screen} ref={screenRef}>

          {screen === "entry" ? (
            <div className="p-claim-stack">
              <button type="button" className="p-claim-submit" onClick={startLogin}>
                Me connecter
              </button>
              <button type="button" className="p-claim-submit is-line" onClick={backToSearch}>
                Retrouver ma fiche
              </button>
            </div>
          ) : screen === "password" ? (
            <>
              <div className="p-claim-field">
                <label htmlFor="pro-new-1">Mot de passe (8 caractères minimum)</label>
                <input id="pro-new-1" className="p-claim-input" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} onKeyDown={onEnter(savePassword)} autoFocus />
                <PasswordMeter value={newPassword} />
              </div>
              <div className="p-claim-field">
                <label htmlFor="pro-new-2">Confirmer le mot de passe</label>
                <input id="pro-new-2" className="p-claim-input" type="password" autoComplete="new-password" value={newPassword2} onChange={(e) => setNewPassword2(e.target.value)} onKeyDown={(e) => e.key === "Enter" && savePassword()} />
              </div>
              {errorBox}
              <button type="button" className="p-claim-submit" onClick={savePassword} disabled={busy}>
                Enregistrer et continuer
              </button>
            </>
          ) : screen === "managed" ? (
            <>
              <div className="p-claim-row-fiche">
                <span className="p-claim-name">{picked.name}</span>
                <span className="p-claim-meta">{[picked.category, picked.city].filter(Boolean).join(" · ")}</span>
              </div>
              <div className="p-claim-stack">
                <button type="button" className="p-claim-submit" onClick={startLogin}>
                  Me connecter
                </button>
                <a className="p-claim-link" href={`mailto:${CONTACT}?subject=Accès à ma fiche Merry : ${picked.name}`}>
                  Ce compte n’est pas le vôtre ? Écrivez-nous
                </a>
              </div>
            </>
          ) : screen === "duplicate" ? (
            <>
              <div className="p-claim-row-fiche">
                <span className="p-claim-name">{duplicate.name}</span>
                <span className="p-claim-meta">{[duplicate.category, duplicate.city].filter(Boolean).join(" · ")}</span>
              </div>
              <div className="p-claim-stack">
                <button type="button" className="p-claim-submit" onClick={() => choose(duplicate)}>
                  Oui, c’est ma fiche
                </button>
                <button type="button" className="p-claim-submit is-line" onClick={backTo("address")}>
                  Non, créer une nouvelle fiche
                </button>
              </div>
            </>
          ) : invite ? (
            screen === "invite" ? (
              invite.already ? (
                <>
                  <div className="p-claim-channel is-on is-single">
                    <ProIcon name="mail" size={20} />
                    <span>
                      <span className="p-claim-ctitle">Elle est destinée à {invite.email_hint}</span>
                      <span className="p-claim-chint">Vous êtes connecté avec {pro.data?.user?.email}, déjà membre de {invite.vendor_name}. Le lien reste valable pour la personne invitée.</span>
                    </span>
                  </div>
                  <div className="p-claim-stack">
                    <button type="button" className="p-claim-submit" onClick={() => window.location.assign("/pro")}>
                      Ouvrir mon espace
                    </button>
                    <button type="button" className="p-claim-link" onClick={switchAccount}>
                      Me déconnecter pour l’accepter avec une autre adresse
                    </button>
                  </div>
                </>
              ) : (
              <>
                <div className="p-claim-channel is-on is-single">
                  <ProIcon name="mail" size={20} />
                  <span>
                    <span className="p-claim-ctitle">{signedIn ? `Connecté avec ${pro.data.user.email}` : "Un code par mail, à l’adresse invitée"}</span>
                    {signedIn ? null : <span className="p-claim-chint">{invite.email_hint}</span>}
                  </span>
                </div>
                {signedIn ? null : (
                  <>
                    <div className="p-claim-field">
                      <label htmlFor="pro-inv-pw">Choisissez votre mot de passe (8 caractères minimum)</label>
                      <input id="pro-inv-pw" className="p-claim-input" type="password" autoComplete="new-password" value={invitePassword} onChange={(e) => setInvitePassword(e.target.value)} onKeyDown={onEnter(joinTeam)} />
                      <PasswordMeter value={invitePassword} />
                    </div>
                    <div className="p-claim-field">
                      <label htmlFor="pro-inv-pw2">Confirmer le mot de passe</label>
                      <input id="pro-inv-pw2" className="p-claim-input" type="password" autoComplete="new-password" value={invitePassword2} onChange={(e) => setInvitePassword2(e.target.value)} onKeyDown={onEnter(joinTeam)} />
                    </div>
                    <p className="p-claim-hint">Le code arrive à l’adresse invitée. Vous vous connecterez ensuite avec ce mot de passe.</p>
                    <Consent />
                  </>
                )}
                {errorBox}
                <div className="p-claim-actions">
                  <button type="button" className="p-claim-submit" onClick={joinTeam} disabled={busy}>
                    {signedIn ? "Rejoindre l’équipe" : "Recevoir mon code"}
                  </button>
                </div>
                {signedIn ? (
                  <button type="button" className="p-claim-link" onClick={switchAccount}>
                    Ce n’est pas vous ? Changer de compte
                  </button>
                ) : null}
              </>
              )
            ) : (
              <>
                {codeBlock(`Le code envoyé à ${invite.email_hint}`, joinTeam)}
                {errorBox}
                <div className="p-claim-actions">
                  <button type="button" className="p-claim-submit" onClick={validate} disabled={busy}>
                    Rejoindre l’équipe
                  </button>
                </div>
              </>
            )
          ) : logging ? (
            screen === "login-email" ? (
              <>
                <div className="p-claim-field">
                  <label htmlFor="pro-login">Adresse mail</label>
                  <input id="pro-login" className="p-claim-input" type="email" autoComplete="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} onKeyDown={onEnter(signIn)} autoFocus />
                </div>
                <div className="p-claim-field">
                  <span className="p-claim-label-row">
                    <label htmlFor="pro-login-pw">Mot de passe</label>
                    <button type="button" className="p-claim-link" onClick={sendLoginCode} disabled={busy}>
                      Oublié ?
                    </button>
                  </span>
                  <input
                    id="pro-login-pw"
                    className="p-claim-input"
                    type="password"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && signIn()}
                  />
                </div>
                {errorBox}
                <div className="p-claim-stack">
                  <button type="button" className="p-claim-submit" onClick={signIn} disabled={busy}>
                    Me connecter
                  </button>
                  {loginFailed ? (
                    <button type="button" className="p-claim-submit is-line" onClick={sendLoginCode} disabled={busy}>
                      Recevoir un code par mail
                    </button>
                  ) : (
                    <button type="button" className="p-claim-link" onClick={backToSearch}>
                      Première connexion ? Retrouver ma fiche
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                {codeBlock(`Le code envoyé à ${loginEmail.trim()}`, sendLoginCode)}
                {errorBox}
                <div className="p-claim-actions is-split">
                  <button type="button" className="p-claim-link" onClick={backToSearch}>
                    Retrouver ma fiche par son nom
                  </button>
                  <button type="button" className="p-claim-submit" onClick={validate} disabled={busy}>
                    Valider
                  </button>
                </div>
              </>
            )
          ) : creating ? (
            screen === "name" ? (
              <>
                <div className="p-claim-field">
                  <label htmlFor="pro-name" className="p-sr">
                    Nom de l’établissement
                  </label>
                  <input id="pro-name" className="p-claim-input" autoComplete="organization" autoFocus onKeyDown={onEnter(nextFromName)} {...field("name")} />
                </div>
                <p className="p-claim-help">Quelle est votre activité ?</p>
                <div className="p-claim-cats">
                  <Pills options={CATEGORIES.map(([slug, label]) => ({ value: slug, label }))} value={form.category} onChange={(v) => setForm((f) => ({ ...f, category: v }))} label="Activité" />
                </div>
                <button type="button" className="p-claim-link p-claim-tel-only" onClick={backToSearch}>
                  J’ai déjà une fiche Merry
                </button>
                {errorBox}
                <div className="p-claim-actions is-split">
                  <button type="button" className="p-claim-link p-desk-only" onClick={backToSearch}>
                    J’ai déjà une fiche Merry
                  </button>
                  <button type="button" className="p-claim-submit" onClick={nextFromName} disabled={busy}>
                    Suivant
                  </button>
                </div>
              </>
            ) : screen === "address" ? (
              <>
                <div className="p-claim-field">
                  <label htmlFor="pro-adr" className="p-sr">
                    Adresse
                  </label>
                  <input id="pro-adr" className="p-claim-input" autoComplete="address-line1" autoFocus onKeyDown={onEnter(nextFromAddress)} {...field("address")} />
                </div>
                <div className="p-claim-row">
                  <div className="p-claim-field is-cp">
                    <label htmlFor="pro-cp">Code postal</label>
                    <input id="pro-cp" className="p-claim-input" inputMode="numeric" autoComplete="postal-code" maxLength={6} onKeyDown={onEnter(nextFromAddress)} {...field("postal_code")} />
                  </div>
                  <div className="p-claim-field">
                    <label htmlFor="pro-ville">Ville</label>
                    <input id="pro-ville" className="p-claim-input" autoComplete="address-level2" onKeyDown={onEnter(nextFromAddress)} {...field("city")} />
                  </div>
                </div>
                {errorBox}
                <div className="p-claim-actions">
                  <button type="button" className="p-claim-submit" onClick={nextFromAddress}>
                    Suivant
                  </button>
                </div>
              </>
            ) : screen === "contact" ? (
              <>
                <div className="p-claim-field">
                  <label htmlFor="pro-mail">Adresse mail de l’établissement</label>
                  <input id="pro-mail" className="p-claim-input" type="email" autoComplete="email" autoFocus onKeyDown={onEnter(sendCreateCode)} {...field("email")} />
                  <span className="p-claim-hint">Le code arrive à cette adresse, comme les demandes des couples.</span>
                </div>
                <div className="p-claim-field">
                  <label htmlFor="pro-tel">Téléphone</label>
                  <input id="pro-tel" className="p-claim-input" type="tel" autoComplete="tel" onKeyDown={onEnter(sendCreateCode)} {...field("phone")} />
                </div>
                {signedIn ? null : (
                  <div className="p-claim-field">
                    <label htmlFor="pro-new-pw">Mot de passe (8 caractères minimum)</label>
                    <input id="pro-new-pw" className="p-claim-input" type="password" autoComplete="new-password" onKeyDown={onEnter(sendCreateCode)} {...field("password")} />
                    <PasswordMeter value={form.password} />
                    <Consent />
                  </div>
                )}
                {errorBox}
                <div className="p-claim-actions">
                  <button type="button" className="p-claim-submit" onClick={sendCreateCode} disabled={busy}>
                    Recevoir mon code
                  </button>
                </div>
              </>
            ) : (
              <>
                {codeBlock(`Le code envoyé à ${form.email.trim()}`, sendCreateCode)}
                {errorBox}
                <div className="p-claim-actions">
                  <button type="button" className="p-claim-submit" onClick={validate} disabled={busy}>
                    Créer ma fiche
                  </button>
                </div>
              </>
            )
          ) : screen === "search" ? (
            <>
              {myFiches.length ? (
                <p className="p-claim-help is-notice">
                  Vous êtes connecté à {myFiches.map((v) => v.name).join(", ")}. <a href="/pro">Aller à mon espace</a> ·{" "}
                  <button type="button" className="p-claim-link" onClick={() => pro.signOut(`/pro${window.location.search}`)}>
                    Changer de compte
                  </button>
                </p>
              ) : null}
              {notice ? <p className="p-claim-help is-notice">{notice}</p> : null}
              {setupMissing ? <p className="p-claim-error">{ERRORS.setup}</p> : null}
              <div className="p-claim-field">
                <label htmlFor="pro-q">Nom ou numéro SIRET</label>
                <div className="p-claim-search">
                  <ProIcon name="search" size={18} stroke="#5f5e58" />
                  <input id="pro-q" type="search" value={q} placeholder="Nom ou numéro SIRET" onChange={(e) => setQ(e.target.value)} autoComplete="organization" autoFocus />
                </div>
              </div>
              {results.length ? (
                <ul className="p-claim-results" aria-label="Résultats">
                  {results.map((r) => (
                    <li key={r.id}>
                      <span role="img" aria-label={`${r.name}, ${r.city || ""}`} className="p-claim-thumb" style={r.photo ? { backgroundImage: `url("${r.photo}")` } : undefined}>
                        {r.photo ? null : <span>Photo</span>}
                      </span>
                      <span className="p-claim-result">
                        <span className="p-claim-name">
                          {r.name}
                          {r.claimed ? <span className="p-chip is-small p-claim-claimed">Déjà gérée sur Merry</span> : null}
                        </span>
                        <span className="p-claim-meta">{[r.city, r.category].filter(Boolean).join(" · ")}</span>
                      </span>
                      <button type="button" className="p-btn p-btn-ghost is-40" onClick={() => choose(r)}>
                        C’est moi
                      </button>
                    </li>
                  ))}
                </ul>
              ) : q.trim().length >= 3 && !searching && !setupMissing ? (
                <p className="p-claim-help">Aucune fiche ne porte ce nom. Essayez le nom tel qu’il apparaît sur Google, ou votre numéro SIRET.</p>
              ) : null}
              <div className="p-claim-new">
                <span>
                  <span className="p-claim-new-title">Mon établissement n’apparaît pas</span>
                  <span className="p-claim-new-sub">Créez votre fiche en quelques écrans.</span>
                </span>
                <button type="button" className="p-btn p-btn-ghost" onClick={startCreate}>
                  Créer ma fiche
                </button>
              </div>
            </>
          ) : screen === "coords" ? (
            <>
              {ficheRow}
              {hasHint.email || hasHint.phone ? <p className="p-claim-help">Elles viennent de votre fiche publique.</p> : null}
              {[
                ["email", "Email", "mail", "adresse mail", "email", "vous@exemple.fr", "email"],
                ["phone", "Téléphone", "mobile", "numéro de téléphone", "tel", "06 12 34 56 78", "tel"],
              ].map(([k, label, icon, noun, type, placeholder, auto]) => {
                const field = (
                  <div className="p-claim-field">
                    <label htmlFor={`pro-coord-${k}`}>{picked[`${k}_hint`] ? `Votre ${noun}` : `${label} de l’établissement`}</label>
                    <input
                      id={`pro-coord-${k}`}
                      className="p-claim-input"
                      type={type}
                      inputMode={type}
                      autoComplete={auto}
                      placeholder={placeholder}
                      value={coordGiven[k]}
                      onChange={(e) => setGiven(k, e.target.value)}
                      onKeyDown={onEnter(nextFromCoords)}
                    />
                  </div>
                );
                return (
                  <div className="p-claim-coord" key={k}>
                    {picked[`${k}_hint`] ? (
                      <>
                        <div className="p-claim-coord-head">
                          <ProIcon name={icon} size={22} />
                          <span>
                            <span className="p-claim-coord-label">{label}</span>
                            <span className="p-claim-coord-value">{picked[`${k}_hint`]}</span>
                          </span>
                        </div>
                        <div className="p-claim-choices" role="group" aria-label={`${label} de la fiche`}>
                          <button type="button" className="p-claim-choice" aria-pressed={coordChoice[k] === "oui"} onClick={() => setChoice(k, "oui")}>
                            Oui, c’est ça
                          </button>
                          <button type="button" className="p-claim-choice" aria-pressed={coordChoice[k] === "non"} onClick={() => setChoice(k, "non")}>
                            Non, c’est pas ça
                          </button>
                        </div>
                        {coordChoice[k] === "non" ? field : null}
                      </>
                    ) : (
                      field
                    )}
                  </div>
                );
              })}
              {errorBox}
              <div className="p-claim-actions">
                <button type="button" className="p-claim-submit" onClick={nextFromCoords} disabled={!coordReady}>
                  Suivant
                </button>
              </div>
            </>
          ) : screen === "account" ? (
            <>
              {ficheRow}
              {signedIn ? null : (
                <>
                  <div className="p-claim-field">
                    <label htmlFor="pro-claim-email">Votre email</label>
                    <input id="pro-claim-email" className="p-claim-input" type="email" autoComplete="email" placeholder="vous@exemple.fr" value={claimEmail} onChange={(e) => setClaimEmail(e.target.value)} onKeyDown={onEnter(submitRequest)} />
                  </div>
                  <div className="p-claim-field">
                    <label htmlFor="pro-claim-pw">Mot de passe (8 caractères minimum)</label>
                    <input id="pro-claim-pw" className="p-claim-input" type="password" autoComplete="new-password" value={claimPassword} onChange={(e) => setClaimPassword(e.target.value)} onKeyDown={onEnter(submitRequest)} />
                    <PasswordMeter value={claimPassword} />
                  </div>
                </>
              )}
              <div className="p-claim-field">
                <label htmlFor="pro-claim-phone">Téléphone</label>
                <input id="pro-claim-phone" className="p-claim-input" type="tel" inputMode="tel" autoComplete="tel" placeholder="06 12 34 56 78" value={claimPhone} onChange={(e) => setClaimPhone(e.target.value)} onKeyDown={onEnter(submitRequest)} />
              </div>
              {signedIn ? null : <Consent />}
              {errorBox}
              <div className="p-claim-actions">
                <button type="button" className="p-claim-submit" onClick={submitRequest} disabled={busy}>
                  {signedIn ? "Envoyer ma demande" : "Recevoir mon code"}
                </button>
              </div>
            </>
          ) : screen === "claim-code" ? (
            <>
              {codeBlock(`Le code envoyé à ${claimEmail.trim()}`, submitRequest)}
              {errorBox}
              <div className="p-claim-actions">
                <button type="button" className="p-claim-submit" onClick={validate} disabled={busy}>
                  Envoyer ma demande
                </button>
              </div>
            </>
          ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
