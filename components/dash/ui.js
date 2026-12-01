"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./icons";
import { pastel, RSVP, RSVP_ORDER } from "@/lib/dash/theme";

// Téléphone (ou paysage bas) : un seul des deux agencements est rendu, pas les deux cachés par le CSS
export function useIsPhone() {
  // Connu dès le premier rendu quand on est dans le navigateur (les pages du tableau de bord ne se rendent
  // qu'après le chargement des données, côté client) : pas d'image du tableau avant les cartes
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 700px), (max-height: 500px) and (orientation: landscape)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 700px), (max-height: 500px) and (orientation: landscape)");
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Tab et Maj+Tab restent dans la fenêtre (modale, tiroir) : sans ça, le focus file derrière le voile
export function trapTab(container, e) {
  if (e.key !== "Tab" || !container) return;
  const items = Array.from(container.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (!items.length) {
    e.preventDefault();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || !container.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !container.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}

export function Btn({ kind = "primary", icon, href, small, onClick, children, type = "button", disabled, className = "", title, target }) {
  const cls = `d-btn d-btn-${kind}${small ? " d-btn-small" : ""} ${className}`;
  const inner = (
    <>
      {icon ? <Icon name={icon} size={16} sw={2} /> : null}
      {children}
    </>
  );
  // Un lien « désactivé » n'est pas un lien : il ne mène nulle part et le dit aux lecteurs d'écran
  if (href && disabled) {
    return (
      <span className={`${cls} is-disabled`} aria-disabled="true" title={title}>
        {inner}
      </span>
    );
  }
  if (href) {
    if (/^(https?:|mailto:|tel:)/.test(href)) {
      return (
        <a className={cls} href={href} title={title} target={target} rel={target ? "noreferrer" : undefined}>
          {inner}
        </a>
      );
    }
    return (
      <Link className={cls} href={href} title={title}>
        {inner}
      </Link>
    );
  }
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled} title={title}>
      {inner}
    </button>
  );
}

export function Avatar({ member, size = 28, ring }) {
  const p = pastel(member?.color);
  return (
    <span
      className="d-avatar"
      title={member?.display_name}
      style={{ width: size, height: size, background: p.mid, fontSize: Math.max(10, Math.round(size * 0.42)), border: ring ? `2px solid ${ring}` : undefined }}
    >
      {member?.initial || (member?.display_name || "?").charAt(0).toUpperCase()}
    </span>
  );
}

export function Faces({ members, size = 20, ring = "#ffffff" }) {
  return (
    <span className="d-faces">
      {members.map((m, i) => (
        <span key={m.id} style={{ marginLeft: i ? -7 : 0, display: "inline-flex" }}>
          <Avatar member={m} size={size} ring={members.length > 1 ? ring : undefined} />
        </span>
      ))}
    </span>
  );
}

// Pastille d'une personne ou de « Vous deux »
export function PersonChip({ members, label, color, avatarOnly }) {
  const list = members.filter(Boolean);
  if (!list.length) return <span className="d-muted d-small">À choisir</span>;
  if (avatarOnly) return <Faces members={list} size={22} />;
  const p = pastel(color || (list.length > 1 ? "jaune" : list[0].color));
  return (
    <span className="d-person" style={{ background: p.bg, color: p.ink }}>
      <Faces members={list} size={20} />
      {label || list.map((m) => m.display_name).join(" et ")}
    </span>
  );
}

export function GroupChip({ group, onClick, small = true }) {
  if (!group) {
    return onClick ? (
      <button type="button" className="d-group d-group-none" onClick={onClick}>
        Sans groupe
      </button>
    ) : (
      <span className="d-group d-group-none">Sans groupe</span>
    );
  }
  const p = pastel(group.color);
  const Tag = onClick ? "button" : "span";
  return (
    <Tag type={onClick ? "button" : undefined} className={`d-group${small ? "" : " d-group-big"}`} style={{ background: p.bg, color: p.ink }} onClick={onClick}>
      {group.name}
    </Tag>
  );
}

export function RsvpChip({ status, onClick, open, title }) {
  const s = RSVP[status] || RSVP.non_invite;
  title = title || `${s.label} : ${s.hint.toLowerCase()}`;
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      className={`d-rsvp${open ? " is-open" : ""}`}
      style={{ background: s.bg, color: s.ink, fontWeight: s.weight }}
      onClick={onClick}
      title={title}
      aria-haspopup={onClick ? "menu" : undefined}
      aria-expanded={onClick ? !!open : undefined}
    >
      {s.check ? <Icon name="check" size={12} sw={2.4} /> : null}
      {s.label}
      {open ? <Icon name="chevDown" size={12} sw={2.2} /> : null}
    </Tag>
  );
}

// Pastille de statut d'un moment du mariage, avec le menu des quatre choix et ce que chacun veut dire
export function RsvpMenu({ status, onPick, title }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="d-anchor">
      <RsvpChip status={status} onClick={() => setOpen((o) => !o)} open={open} title={title} />
      <Popover open={open} onClose={() => setOpen(false)}>
        {RSVP_ORDER.map((k) => (
          <button
            key={k}
            type="button"
            className={`d-pop-item d-rsvp-opt${k === status ? " is-on" : ""}`}
            onClick={() => {
              onPick(k);
              setOpen(false);
            }}
          >
            <span className="d-rsvp-opt-main">
              <RsvpChip status={k} />
              <span className="d-rsvp-hint">{RSVP[k].hint}</span>
            </span>
            {k === status ? <Icon name="check" size={14} sw={2.2} /> : null}
          </button>
        ))}
      </Popover>
    </span>
  );
}

export function OkPill({ children = "Payés", small }) {
  return (
    <span className={`d-okpill${small ? " is-small" : ""}`}>
      <Icon name="check" size={12} sw={2.4} />
      {children}
    </span>
  );
}

export function KpiBar({ items, plusHref, compact, mobileLimit }) {
  return (
    <div
      className={`d-stats${compact ? " is-compact" : ""}${mobileLimit ? ` d-stats-m${mobileLimit}` : ""}`}
      data-n={items.length}
      style={{ "--cols": items.length + (plusHref ? 1 : 0) }}
    >
      {items.map((it, i) => (
        <div key={it.id || it.label} className={`d-stat${mobileLimit && i >= mobileLimit ? " d-desk-only" : ""}`}>
          <span className="d-stat-value">
            {it.value}
            {it.sub ? <span className="d-stat-sub"> {it.sub}</span> : null}
          </span>
          {it.pill ? <OkPill>{it.label}</OkPill> : <span className="d-stat-label">{it.label}</span>}
        </div>
      ))}
      {plusHref ? (
        <Link href={plusHref} className="d-stat-plus" title="Choisir les indicateurs">
          <span className="d-stat-plus-btn">
            <Icon name="plus" size={16} sw={2.2} />
          </span>
          <span>Indicateurs</span>
        </Link>
      ) : null}
    </div>
  );
}

export function Section({ title, right, count }) {
  return (
    <div className="d-section">
      <h2>
        {title}
        {count !== undefined ? <span className="d-count">{count}</span> : null}
      </h2>
      <span className="d-section-line" />
      {right}
    </div>
  );
}

export function PageHeader({ kicker, title, actions, back }) {
  return (
    <div className="d-header">
      <div className="d-header-text">
        {back ? (
          <Link href={back.href} className="d-back">
            <Icon name="back" size={16} sw={2} />
            {back.label}
          </Link>
        ) : null}
        {kicker ? <div className="d-kicker">{kicker}</div> : null}
        {title ? <h1 className="d-title">{title}</h1> : null}
      </div>
      {actions ? <div className="d-header-actions">{actions}</div> : null}
    </div>
  );
}

export function Checkbox({ done, onChange, label }) {
  return (
    <button type="button" className={`d-check${done ? " is-done" : ""}`} onClick={() => onChange(!done)} aria-pressed={done} aria-label={label}>
      {done ? <Icon name="check" size={14} sw={2.4} /> : null}
    </button>
  );
}

export function Bar({ value, color = "#1c1c1a", track = "#e4e2dc", height = 6 }) {
  return (
    <span className="d-bar" style={{ background: track, height }}>
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color, height }} />
    </span>
  );
}

// action : un bouton de plus dans l'en-tête, à gauche de la croix (« Modifier » dans la fiche d'un poste)
export function Modal({ title, icon, action, onClose, children, footer, wide }) {
  const ref = useRef(null);
  // Affichée à la racine du tableau de bord : ouverte depuis un en-tête de tableau, elle héritait sinon de ses majuscules et de son texte sans retour à la ligne
  const [host, setHost] = useState(null);
  // onClose change à chaque rendu du parent : sans cette référence, chaque frappe dans un champ
  // relançait l'effet ci-dessous et renvoyait le curseur dans le premier champ de la fenêtre
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    setHost(document.querySelector(".d-root") || document.body);
  }, []);
  useEffect(() => {
    if (!host) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") closeRef.current();
      else trapTab(ref.current, e);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.activeElement;
    (ref.current?.querySelector(".d-modal-body input, .d-modal-body textarea, .d-modal-body select") || ref.current?.querySelector("button"))?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [host]);
  if (!host) return null;
  return createPortal(
    <div className="d-modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`d-modal${wide ? " is-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="d-modal-head">
          <h2 className={icon ? "d-modal-title-icon" : undefined}>
            {icon}
            {title}
          </h2>
          {action ? <span className="d-modal-action">{action}</span> : null}
          <button type="button" className="d-icon-btn" onClick={onClose} aria-label="Fermer">
            <Icon name="x" size={16} sw={2.2} />
          </button>
        </div>
        <div className="d-modal-body">{children}</div>
        {footer ? <div className="d-modal-foot">{footer}</div> : null}
      </div>
    </div>,
    host,
  );
}

// group : pour une rangée de boutons (pas un <label>, qui activerait le premier bouton au clic)
export function Field({ label, children, hint, full, group, className = "" }) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className={`d-field${full ? " is-full" : ""}${className ? ` ${className}` : ""}`} {...(group ? { role: "group", "aria-label": label } : {})}>
      <span className="d-field-label">{label}</span>
      {children}
      {hint ? <span className="d-field-hint">{hint}</span> : null}
    </Tag>
  );
}

// Menu déroulant ancré sous un élément ; se ferme au clic extérieur ou sur Échap
// Menu flottant ancré à son parent. Il est affiché hors du tableau (position fixe dans .d-root) :
// les cellules du tableau coupent ce qui dépasse, et le menu restait invisible ou inaccessible.
// Flèches, Début et Fin dans un menu : le focus passe d'un bouton à l'autre comme dans un vrai menu
function menuKeys(e) {
  const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
  if (!keys.includes(e.key)) return;
  const items = Array.from(e.currentTarget.querySelectorAll('button:not([disabled]), a[href], [role="menuitem"]')).filter((el) => el.offsetParent !== null);
  if (!items.length) return;
  e.preventDefault();
  const at = items.indexOf(document.activeElement);
  let next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : e.key === "ArrowDown" ? at + 1 : at - 1;
  next = (next + items.length) % items.length;
  items[next].focus();
}

export function Popover({ open, onClose, children, align = "left", className = "" }) {
  const anchorRef = useRef(null);
  const ref = useRef(null);
  const [pos, setPos] = useState(null);

  const place = useCallback(() => {
    const anchor = anchorRef.current?.parentElement;
    const pop = ref.current;
    if (!anchor || !pop) return;
    const r = anchor.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const roomBelow = window.innerHeight - r.bottom;
    const top = roomBelow < h + 12 && r.top > h + 12 ? r.top - h - 6 : r.bottom + 6;
    const left = Math.max(8, Math.min(align === "right" ? r.right - w : r.left, window.innerWidth - w - 8));
    setPos((p) => (p && Math.abs(p.top - top) < 0.5 && Math.abs(p.left - left) < 0.5 ? p : { top, left }));
  }, [align]);

  useLayoutEffect(() => {
    if (open) place();
    else setPos(null);
  }, [open, place, children]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      const anchor = anchorRef.current?.parentElement;
      if (ref.current && !ref.current.contains(e.target) && !(anchor && anchor.contains(e.target))) onClose();
    };
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, onClose, place]);

  const marker = <span ref={anchorRef} hidden />;
  if (!open) return marker;
  const host = document.querySelector(".d-root") || document.body;
  return (
    <>
      {marker}
      {createPortal(
        <div ref={ref} className={`d-pop d-pop-fixed ${className}`} role="menu" onKeyDown={menuKeys} style={{ top: pos ? pos.top : 0, left: pos ? pos.left : 0, visibility: pos ? "visible" : "hidden" }}>
          {children}
        </div>,
        host,
      )}
    </>
  );
}

// Texte modifiable en place : un clic ouvre le champ, Entrée enregistre, Échap annule
export function InlineEdit({ value, onSave, placeholder = "–", className = "", inputClassName = "", width, label, display, multiline }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value || "");
  useEffect(() => {
    if (!editing) setDraft(value || "");
  }, [value, editing]);
  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next !== (value || "").trim()) onSave(next || null);
  };
  if (editing) {
    const props = {
      className: `d-inline-input ${inputClassName}`,
      value: draft,
      autoFocus: true,
      "aria-label": label,
      onChange: (e) => setDraft(e.target.value),
      onFocus: (e) => {
        const end = e.target.value.length;
        e.target.setSelectionRange?.(end, end);
      },
      onBlur: commit,
      onKeyDown: (e) => {
        if (e.key === "Enter" && !(multiline && e.shiftKey)) {
          e.preventDefault();
          commit();
        }
        if (e.key === "Escape") {
          setDraft(value || "");
          setEditing(false);
        }
      },
      style: width ? { width } : undefined,
    };
    return multiline ? <textarea rows={3} {...props} /> : <input {...props} />;
  }
  return (
    <button
      type="button"
      className={`d-inline ${className}${value ? "" : " is-empty"}`}
      onClick={() => setEditing(true)}
      onKeyDown={(e) => {
        // Comme dans un tableur : taper un caractère remplace le contenu
        if (e.key.length !== 1 || e.key === " " || e.metaKey || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        setDraft(e.key);
        setEditing(true);
      }}
      title={label ? `Modifier : ${label}` : "Modifier"}
    >
      {display || value || placeholder}
    </button>
  );
}

// Texte long dans un tableau (réponses au formulaire) : deux lignes dans la cellule, le texte entier
// dans une fenêtre au clic. Entrée enregistre, Maj + Entrée va à la ligne, Échap annule.
export function LongTextCell({ value, onSave, label, placeholder = "–" }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value || "");
  const cancelled = useRef(false);
  const button = useRef(null);
  const input = useRef(null);
  useEffect(() => {
    if (!open) setDraft(value || "");
  }, [value, open]);
  // La fenêtre reste invisible tant qu'elle n'est pas placée : le focus attend qu'elle le soit
  useEffect(() => {
    if (!open) return undefined;
    const id = requestAnimationFrame(() => {
      const el = input.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
    return () => cancelAnimationFrame(id);
  }, [open]);
  const close = useCallback(() => {
    setOpen(false);
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    const next = draft.trim();
    if (next !== (value || "").trim()) onSave(next || null);
  }, [draft, value, onSave]);
  const rows = Math.min(14, Math.max(3, draft.split("\n").reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 44)), 0)));
  return (
    <span className="d-anchor d-cell-long-wrap">
      <button
        ref={button}
        type="button"
        className={`d-inline d-cell-long${value ? "" : " is-empty"}${String(value || "").length > 24 ? " is-long" : ""}`}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key.length !== 1 || e.key === " " || e.metaKey || e.ctrlKey || e.altKey) return;
          e.preventDefault();
          setDraft(e.key);
          setOpen(true);
        }}
        title={value || (label ? `Modifier : ${label}` : "Modifier")}
      >
        {value || placeholder}
      </button>
      <Popover open={open} onClose={close} className="d-long-pop">
        <textarea
          ref={input}
          className="d-inline-input d-long-input"
          value={draft}
          rows={rows}
          aria-label={label}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              close();
              button.current?.focus();
            } else if (e.key === "Escape") {
              cancelled.current = true;
            }
          }}
        />
      </Popover>
    </span>
  );
}

// Camembert en anneau
export function Donut({ segments, size = 168, thickness = 26, center, sub }) {
  const total = segments.reduce((a, s) => a + Math.max(0, s.value), 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="d-donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#efeee9" strokeWidth={thickness} />
        {total > 0
          ? segments.map((s, i) => {
              const len = (Math.max(0, s.value) / total) * c;
              const gap = segments.length > 1 && len > 4 ? 2 : 0;
              const el = (
                <circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
                  strokeDashoffset={-offset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
              );
              offset += len;
              return el;
            })
          : null}
      </svg>
      <div className="d-donut-center">
        <strong>{center}</strong>
        {sub ? <span>{sub}</span> : null}
      </div>
    </div>
  );
}

// Chargements (artboard « Chargement ») : la page qui se charge, puis l'attente dans un bouton
export function PageLoader() {
  return (
    <div className="d-loader" role="status" aria-label="Chargement">
      <span className="d-loader-word"><img src="/vitrine/logo-merry.png" alt="Merry" width={1686} height={587} className="d-loader-img" /></span>
      <span className="d-loadbar">
        <span />
      </span>
    </div>
  );
}

export function BusyDots({ label = "En cours" }) {
  return (
    <span className="d-dots" role="status" aria-label={label}>
      <span />
      <span />
      <span />
    </span>
  );
}
