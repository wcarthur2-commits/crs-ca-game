// Shared building blocks: screen header, status chips, detail sheet, quotes, sources, cards.
import { h, icon, btn, sheet, seg, closeSheets } from './ui.js?v=202611270627';
import {  D, IX, P, TRACK, trackShort, route, setRoute, nav, isNewItem, sourceInfo, trackName  } from './state.js?v=202611270627';
import { mastery } from './engine.js?v=202611270627';

export function routeSeg() {
  return seg(Object.keys(TRACK).map((t) => [t, trackShort(t)]), route(), setRoute, 'route-seg r-' + route());
}

export function screenHead(title, { iconName, showRoute = true, right } = {}) {
  return h('header', { class: 'scr-head' },
    h('div', { class: 'scr-bar' },
      h('button', { type: 'button', class: 'back', onclick: () => nav('#/home'), 'aria-label': 'Home' }, icon('back', 20), h('span', null, 'Home')),
      h('h1', { class: 'scr-title' }, iconName ? icon(iconName, 22) : null, title),
      right || null),
    showRoute ? routeSeg() : null);
}


const PROPOSE = new Set(['bill', 'draft', 'budget']);
export const BILL_LABEL = 'Proposed – Bill C-31 (not yet law)';
export function citedSourceIds(item) {
  const ids = [];
  if (item && item.source_id) ids.push(item.source_id);
  (item && item.sources || []).forEach((id) => ids.push(id));
  (item && item.quotes || []).forEach((q) => { if (q && q.source_id) ids.push(q.source_id); });
  return ids;
}
export function isBillC31(item) {
  if (!item) return false;
  if (item.legal_status != null && item.legal_status !== '') return PROPOSE.has(item.legal_status);
  const src = IX.src || {};
  return (item.sources || []).some((id) => PROPOSE.has((src[id] || {}).legal_status));
}
export function legalNotes(item) {
  if (!item) return null;
  const bits = [];
  if (isBillC31(item)) bits.push(h('p', { class: 'banner-bill', role: 'status' }, BILL_LABEL));
  if (item.status === 'UNVERIFIED') {
    bits.push(h('p', { class: 'uv-note', role: 'status' }, item.unverified_reason ? ('UNVERIFIED — ' + item.unverified_reason) : 'UNVERIFIED'));
    if (item.caveat) bits.push(caveatNote(item));
  }
  return bits.length ? h('div', { class: 'legal-notes' }, ...bits) : null;
}

export function statusChips(item, { pending = true } = {}) {
  if (!item) return [];
  const out = [];
  if (item.status === 'UNVERIFIED') {
    out.push(h('button', { type: 'button', class: 'tag tag-uv', onclick: (e) => { e.stopPropagation(); uvSheet(item); } }, 'UNVERIFIED'));
  }
  if (isBillC31(item)) out.push(h('span', { class: 'tag tag-bill' }, BILL_LABEL));
  if (item.non_statutory) out.push(h('span', { class: 'tag tag-ns', title: 'non_statutory' }, 'Good practice · not statutory'));
  if (item.legal_status) out.push(h('span', { class: 'tag tag-legal st-' + item.legal_status, title: 'legal_status' }, LEGAL_LABEL[item.legal_status] || item.legal_status));
  const pend = pending && item.pending_slots && item.pending_slots.length;
  if (pend) out.push(h('button', { type: 'button', class: 'tag tag-pend', onclick: (e) => { e.stopPropagation(); pendSheet(item); } }, 'To fill'));
  if (item.id && isNewItem(item.id)) out.push(h('span', { class: 'tag tag-new' }, 'New'));
  return out;
}
function uvSheet(item) {
  sheet('UNVERIFIED', h('p', { class: 'pre' }, item.unverified_reason || 'Not verified'), uvList());
}
function uvList() {
  const ids = [];
  return ids.length ? null : null;
}
function pendSheet(item) {
  const slots = D.unverified.pending_slots.filter((p) => p.element_id === item.id);
  sheet('To fill',
    slots.length ? h('ul', { class: 'plain' }, slots.map((p) => h('li', null, p.slot_name || p.slot))) : null);
}

export function srcLink(idOrUrl, label) {
  const info = sourceInfo(idOrUrl);
  const url = info ? info.url : (/^https?:/.test(idOrUrl || '') ? idOrUrl : null);
  if (!url) return idOrUrl ? h('span', { class: 'src muted' }, idOrUrl) : null;
  return h('a', { class: 'src', href: url, target: '_blank', rel: 'noopener noreferrer' }, icon('link', 16),
    h('span', null, label || (info ? info.title : url)));
}
export function sourcesList(item) {
  const ids = item.sources || [];
  const links = ids.map((id) => srcLink(id)).filter(Boolean);
  if (!links.length && item.source_url) links.push(srcLink(item.source_url));
  return links.length ? h('div', { class: 'srcs' }, h('h3', { class: 'sub' }, 'Sources'), links) : null;
}
export function quoteBlock(q) {
  return h('figure', { class: 'quote' },
    h('blockquote', { class: 'pre', lang: q.lang || 'en' }, q.text),
    h('figcaption', null,
      q.pin ? h('span', { class: 'pin' }, q.pin) : null,
      q.lang ? h('span', { class: 'meta' }, q.lang === 'zh' ? 'Chinese' : 'English') : null,
      (q.accessed || q.version_date) ? h('span', { class: 'meta' }, 'Accessed ' + (q.version_date || q.accessed)) : null,
      ...statusChips(q),
      srcLink(q.url || q.source_id)),
    q.status === 'UNVERIFIED' && q.unverified_reason ? h('p', { class: 'uv-note' }, q.unverified_reason) : null,
    caveatNote(q));
}

export function detailBody(item) {
  return [
    item.short ? h('p', { class: 'lead' }, item.short) : null,
    h('div', { class: 'chip-row' }, statusChips(item)),
    legalNotes(item),
    item.detail && item.detail !== item.short ? h('p', { class: 'pre' }, item.detail) : null,
    (item.unverified_notes || []).map((n) => h('p', { class: 'uv-note' }, n)),
    item.status === 'UNVERIFIED' ? null : caveatNote(item),
    item.quotes && item.quotes.length ? h('div', null, h('h3', { class: 'sub' }, 'Source excerpt'), item.quotes.map(quoteBlock)) : null,
    sourcesList(item),
    item.updated ? h('p', { class: 'muted small' }, 'Updated ' + item.updated) : null,
  ];
}
export function detailSheet(item, ...extra) { return sheet(item.title_long || item.title || item.id, ...detailBody(item), ...extra); }

export function card(item, { onTap, iconName, meta, cls = '', right } = {}) {
  const tap = onTap || (() => detailSheet(item));
  return h('button', { type: 'button', class: 'card ' + cls, onclick: tap },
    h('span', { class: 'card-ic t-' + (item.track || 'INTEG') }, icon(iconName || item.icon || 'doc', 22)),
    h('span', { class: 'card-main' },
      h('span', { class: 'card-title' }, item.title),
      item.short && item.short !== item.title ? h('span', { class: 'card-short' }, item.short) : null,
      meta ? h('span', { class: 'card-meta' }, meta) : null,
      h('span', { class: 'chip-row' }, statusChips(item))),
    right || h('span', { class: 'card-go', 'aria-hidden': 'true' }, '›'));
}

export const SLOT_GROUPS = [
  { id: 'law', keys: ['law', 'ca', 'hk'], label: 'Canadian law' },
  { id: 'bill', keys: ['bill'], label: 'Bill' },
  { id: 'cra', keys: ['cra', 'ird'], label: 'CRA' },
  { id: 'finance', keys: ['finance'], label: 'Finance' },
  { id: 'oecd', keys: ['oecd'], label: 'OECD' },
  { id: 'industry', keys: ['industry'], label: 'Industry' },
];
export const SLOT = Object.fromEntries(SLOT_GROUPS.flatMap((g) => g.keys.map((k) => [k, g.label])));
export const LEGAL_LABEL = { enacted: 'Enacted', bill: 'Bill', draft: 'Draft', budget: 'Budget', guidance: 'Guidance', oecd: 'OECD', other: 'Other' };

export function elementSheet(el) {
  const m = mastery(D, el.id, P);
  const levels = D.levels.items.filter((l) => l.element_ids.includes(el.id));
  const pend = (el.pending_slots || []);
    const w = sheet(el.title,
    h('p', { class: 'lead' }, el.short),
    h('div', { class: 'chip-row' }, h('span', { class: 'tag t-' + el.track }, trackName(el.track)), h('span', { class: 'tag' }, el.chapter), ...statusChips(el)),
    h('div', { class: 'mast' }, h('span', null, 'Mastery'), h('b', null, m.m >= 0 ? m.m + '%' : 'No score yet'), h('span', { class: 'muted' }, `${m.played}/${m.total} levels`)),
    h('div', { class: 'btn-col' },
      btn('Key points', () => sheet(el.title, ...detailBody({ ...el, quotes: [] })), 'ghost'),
      h('div', { class: 'slot-grid' }, SLOT_GROUPS.filter((g) => {
        const used = (el.quotes || []).some((q) => g.keys.includes(q.slot)) || pend.some((sl) => g.keys.includes(sl));
        return g.id !== 'industry' || used;
      }).map((g) => {
        const qs = (el.quotes || []).filter((q) => g.keys.includes(q.slot));
        const isPend = pend.some((sl) => g.keys.includes(sl));
        return h('button', { type: 'button', class: 'slot', disabled: !qs.length && !isPend, onclick: () => {
          if (qs.length) sheet(`${el.title} · ${g.label}`, qs.map(quoteBlock));
          else sheet(`${g.label}: to fill`, h('p', null, 'To fill'));
        } }, h('b', null, g.label), h('span', null, qs.length ? `${qs.length} excerpts` : isPend ? 'To fill' : '—'), isPend ? h('span', { class: 'tag tag-pend' }, 'To fill') : null);
      })),
      (el.provision_ids || []).length ? btn(`${el.provisions_label || 'Read full text'} (${el.provision_ids.length})`, () => {
        if (el.provision_ids.length === 1) { closeSheets(); nav('#/reader/' + encodeURIComponent(el.provision_ids[0])); return; }
        sheet(el.provisions_label || 'Read full text', h('div', { class: 'list' }, el.provision_ids.map((pid) => {
          const pv = IX.prov[pid];
          return pv ? card({ ...pv, title: pv.ref, short: pv.excerpt ? 'Excerpt' : '' }, { iconName: 'gavel', onTap: () => { closeSheets(); nav('#/reader/' + encodeURIComponent(pid)); } }) : null;
        })));
      }, 'ghost') : null,
      termChips(el.terms),
      levels.length ? h('div', null, h('h3', { class: 'sub' }, 'Related levels'), h('div', { class: 'list' }, levels.map((l) => levelCard(l)))) : null,
      sourcesList(el)));
  return w;
}

export function levelCard(l, opts = {}) {
  const best = P.best[l.id];
  const kindLabel = (D.levels.kinds || {})[l.kind] || l.kind;
  return card(l, {
    iconName: l.icon || 'games',
    meta: `${kindLabel} · ${l.minutes} min · ${'★'.repeat(l.difficulty)}${best >= 0 ? ' · best ' + best : ''}`,
    onTap: opts.onTap || (() => { closeSheets(); nav('#/level/' + encodeURIComponent(l.id)); }),
    cls: best >= 0 ? 'done' : '',
  });
}

// ---------- defined terms (from terms.json / terms[] — verbatim, never generated) ----------
export const SCHEME = { 'CA-CRS': 'Canada CRS (Part XIX)', 'CA-CRS-BILL': 'Canada CRS (Bill C-31)', 'CA-CARF': 'Canada CARF (Part XXI)', 'CA-CARF-BILL': 'Canada CARF (Bill C-31)', 'OECD-CRS': 'OECD CRS', 'OECD-CARF': 'OECD CARF', 'HK-CRS': 'Hong Kong CRS', 'HK-CARF': 'Hong Kong CARF' };
export const fullTerm = (t) => (t && IX.term[t.id]) || t;
export function termChips(terms, label = 'Defined terms') {
  if (!terms || !terms.length) return null;
  return h('div', null, h('h3', { class: 'sub' }, `${label} (${terms.length})`),
    h('div', { class: 'el-chips' }, terms.map((t0) => { const t = fullTerm(t0); return h('button', { type: 'button', class: 'chip term-chip' + (t.status === 'UNVERIFIED' ? ' uv' : ''), onclick: () => termSheet(t) }, t.term); })));
}
export function termSheet(t0, { prefer } = {}) {
  const t = fullTerm(t0);
  const en = h('figure', { class: 'quote' }, h('blockquote', { class: 'pre', lang: 'en' }, t.definition), h('figcaption', null, h('span', { class: 'meta' }, 'English'), srcLink(t.source_url, 'Source')));
  const sup = t.superseded_by && IX.term[t.superseded_by];
  return sheet(t.term,
    h('div', { class: 'chip-row' }, h('span', { class: 'tag' }, SCHEME[t.scheme] || t.scheme), ...statusChips(t), sup ? h('span', { class: 'tag tag-pend' }, 'Superseded') : null),
    t.status === 'UNVERIFIED' && t.unverified_reason ? h('p', { class: 'uv-note' }, 'UNVERIFIED: ' + t.unverified_reason) : null,
    en,
    h('p', { class: 'muted small' }, t.provision_ref),
    caveatNote(t),
    sup ? btn('See the replacement definition: ' + sup.term, () => termSheet(sup), 'ghost') : null,
    t.provision_id && IX.prov[t.provision_id] ? btn('View in the provision', () => { closeSheets(); nav('#/reader/' + encodeURIComponent(t.provision_id)); }, 'ghost') : null,
    btn('Glossary', () => { closeSheets(); nav('#/glossary'); }, 'ghost'));
}

// caveat: small print shown wherever the content provides one (verified items too)
export function caveatNote(x) { return x && x.caveat ? h('p', { class: 'caveat' }, 'Note: ' + x.caveat) : null; }
