// Provision reader: full verbatim English text, never truncated or rewritten.
import { h, icon, btn, sheet, closeSheets, toast } from './ui.js?v=202611271005';
import { IX, P, save, nav, isNewItem } from './state.js?v=202611271005';
import { provisionDepths } from './engine.js?v=202611271005';
import { srcLink, elementSheet, termSheet, fullTerm, caveatNote } from './common.js?v=202611271005';

const isHeading = (t) => /^\d+[A-Z]*\.\s/.test(t) || /^Part\s+(\d+[A-Z]*|[IVXLCDM]+)\b/.test(t) || /^Division \d+/.test(t) || /^Schedule /.test(t) || /^ITA\b/.test(t);
export function resetReaderCache() {}

// English text only (all values straight from provisions.json)
function version(p) {
  return { lang: 'en', label: 'English', text: p.text, url: p.source_url || p.url, src: p.source_id, status: p.status, reason: p.unverified_reason, caveat: p.caveat, date: p.version_date || p.accessed, where: p.pdf_lines ? `PDF lines ${p.pdf_lines.join('–')}` : '', htmlLang: 'en' };
}

// first occurrence of each of the provision's terms[] in the text (longest terms first, no overlaps)
function markTerms(lines, terms) {
  const marks = new Map(); // line -> [{k, len, t}]
  const taken = (i, k, len) => (marks.get(i) || []).some((m) => k < m.k + m.len && m.k < k + len);
  const list = (terms || []).map(fullTerm).map((t) => ({ t, w: t.term })).filter((x) => x.w).sort((a, b) => b.w.length - a.w.length);
  for (const { t, w } of list) {
    let hit = null;
    for (let pass = 0; pass < 2 && !hit; pass++) {
      for (let i = 0; i < lines.length && !hit; i++) {
        const hay = pass ? lines[i].toLowerCase() : lines[i]; const needle = pass ? w.toLowerCase() : w;
        let k = hay.indexOf(needle);
        while (k >= 0 && taken(i, k, w.length)) k = hay.indexOf(needle, k + 1);
        if (k >= 0) hit = { i, k };
      }
    }
    if (hit) { const a = marks.get(hit.i) || []; a.push({ k: hit.k, len: w.length, t }); marks.set(hit.i, a); }
  }
  marks.forEach((a) => a.sort((x, y) => x.k - y.k));
  return marks;
}

export function renderReader(root, id, line) {
  const p = IX.prov[id];
  if (!p) { root.append(h('p', null, 'Provision not found.'), btn('Back to Library', () => nav('#/library'), 'ghost')); return; }
  const lang = 'en';
  const V = version(p);
  const size = P.readerSize || 18;
  const bm = P.bookmarks.includes(p.id);
  const lines = V.text.split('\n');
  const depths = provisionDepths(lines);
  const marks = markTerms(lines, p.terms, lang);
  const setSize = (d) => { P.readerSize = Math.max(14, Math.min(28, (P.readerSize || size) + d)); save(); body.style.fontSize = P.readerSize + 'px'; sizeLbl.textContent = String(P.readerSize); };
  const sizeLbl = h('span', { class: 'size-lbl', 'aria-live': 'polite' }, String(size));
  const head = h('header', { class: 'scr-head reader-head' },
    h('div', { class: 'scr-bar' },
      h('button', { type: 'button', class: 'back', onclick: () => (history.length > 1 ? history.back() : nav('#/library')), 'aria-label': 'Back' }, icon('back', 20), h('span', null, 'Back')),
      h('h1', { class: 'scr-title small' }, icon('gavel', 20), 'Full text'),
      h('button', { type: 'button', class: 'icon-btn sq', onclick: () => nav('#/home'), 'aria-label': 'Home' }, icon('home', 20))),
    h('div', { class: 'reader-tools' },
      h('button', { type: 'button', class: 'tool', onclick: () => setSize(-1), 'aria-label': 'Smaller type' }, 'A−'), sizeLbl,
      h('button', { type: 'button', class: 'tool', onclick: () => setSize(1), 'aria-label': 'Larger type' }, 'A+'),
      h('button', { type: 'button', class: 'tool', onclick: () => tocSheet(), 'aria-label': 'Contents' }, icon('list', 18), h('span', null, 'Contents')),
      h('button', { type: 'button', class: 'tool', onclick: () => termsSheet(), 'aria-label': 'Terms' }, icon('book', 18), h('span', null, 'Terms')),
      h('button', { type: 'button', class: 'tool' + (bm ? ' on' : ''), 'aria-pressed': String(bm), onclick: () => { P.bookmarks = bm ? P.bookmarks.filter((x) => x !== p.id) : [...P.bookmarks, p.id]; save(); toast(bm ? 'Bookmark removed' : 'Bookmark saved'); window.dispatchEvent(new Event('rerender')); }, 'aria-label': 'Bookmark' }, icon('bookmark', 18), h('span', null, bm ? 'Saved' : 'Bookmark'))));
  const uv = V.status === 'UNVERIFIED';
  const srcTitle = (IX.src[V.src] && IX.src[V.src].title) || V.url;
  const metaBox = h('div', { class: 'reader-meta' },
    h('h2', { class: 'ref' }, p.ref),
    V.title && V.title !== p.ref ? h('p', { class: 'ref-zh' }, V.title) : null,
    h('div', { class: 'chip-row' },
      p.excerpt ? h('span', { class: 'tag tag-ex' }, 'Excerpt') : h('span', { class: 'tag tag-ok' }, 'Full text'),
      h('span', { class: 'tag tag-lang' }, V.label),
      p.amending ? h('span', { class: 'tag' }, 'Amending provision') : null,
      uv ? h('span', { class: 'tag tag-uv' }, 'UNVERIFIED') : null,
      isNewItem(p.id) ? h('span', { class: 'tag tag-new' }, 'New') : null,
      V.note ? h('button', { type: 'button', class: 'tag tag-info', onclick: () => sheet('Extraction note', h('p', { class: 'pre' }, V.note)) }, 'Extraction note') : null),
    uv && V.reason ? h('p', { class: 'uv-note' }, 'UNVERIFIED: ' + V.reason) : null,
    caveatNote(V),
    h('p', { class: 'muted small' }, `Version / accessed ${V.date || '—'}${V.where ? ' · ' + V.where : ''}`),
    srcLink(V.url, 'Source: ' + srcTitle),
    (p.element_ids || []).length ? h('div', { class: 'el-chips' }, p.element_ids.map((e) => IX.el[e] ? h('button', { type: 'button', class: 'chip t-' + IX.el[e].track, onclick: () => elementSheet(IX.el[e]) }, IX.el[e].title) : null)) : null);
  const body = h('article', { class: 'prov-text' + (lang === 'zh' ? ' zh' : ''), lang: V.htmlLang, 'data-prov': p.id, 'data-lang': lang, style: `font-size:${size}px` },
    lines.map((ln, i) => {
      const ms = marks.get(i);
      const cls = 'pl d' + depths[i] + (isHeading(ln) ? ' hd' : '') + (ms ? ' def' : '') + (line != null && Number(line) === i ? ' flash-hl' : '');
      if (!ms) return h('p', { class: cls, id: 'L' + i }, ln);
      const parts = []; let at = 0;
      ms.forEach((m) => { parts.push(ln.slice(at, m.k), h('dfn', { tabindex: 0, role: 'button', class: m.t.status === 'UNVERIFIED' ? 'uv' : '', onclick: () => termSheet(m.t, { prefer: lang }), onkeydown: (e) => { if (e.key === 'Enter') termSheet(m.t, { prefer: lang }); } }, ln.slice(m.k, m.k + m.len))); at = m.k + m.len; });
      parts.push(ln.slice(at));
      return h('p', { class: cls, id: 'L' + i }, parts.filter((x) => x !== ''));
    }));
  root.append(head, h('div', { class: 'reader' }, metaBox, body, p.excerpt ? h('p', { class: 'uv-note' }, 'Excerpt: this is only part of the provision. See the source for the full text.') : null));
  if (line != null) setTimeout(() => { const el = document.getElementById('L' + line); if (el) el.scrollIntoView({ block: 'center' }); }, 60);

  function jump(i) { closeSheets(); const el = document.getElementById('L' + i); if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('flash-hl'); setTimeout(() => el.classList.remove('flash-hl'), 1600); } }
  function tocSheet() {
    const items = lines.map((ln, i) => [ln, i]).filter(([ln, i]) => isHeading(ln) || depths[i] === 1 || marks.has(i));
    const lbl = (ln, i) => (marks.has(i) && !isHeading(ln) && depths[i] !== 1 ? 'Term: ' + marks.get(i).map((m) => m.t.term).join(', ') : Array.from(ln).slice(0, 60).join('') + (Array.from(ln).length > 60 ? '…' : ''));
    sheet('Contents', items.length ? h('div', { class: 'toc' }, items.map(([ln, i]) => h('button', { type: 'button', class: 'toc-i d' + (isHeading(ln) ? 0 : depths[i] === 1 ? 1 : 2), onclick: () => jump(i) }, lbl(ln, i)))) : h('p', { class: 'muted' }, 'This provision has no headings.'),
      h('p', { class: 'muted small' }, 'The contents list only jumps to a place in the source text. The text itself is not edited.'));
  }
  function termsSheet() {
    const ts = (p.terms || []).map(fullTerm);
    sheet('Defined terms in this provision', h('p', { class: 'muted small' }, `${ts.length} terms · tap for the verbatim definition and source`),
      ts.length ? h('div', { class: 'toc' }, ts.map((t) => h('button', { type: 'button', class: 'toc-i term-i', onclick: () => termSheet(t, { prefer: lang }) },
        h('b', null, t.term), t.status === 'UNVERIFIED' ? h('span', { class: 'tag tag-uv' }, 'UNVERIFIED') : null))) : h('p', { class: 'muted' }, 'This provision lists no defined terms.'),
      btn('Open the full glossary', () => { closeSheets(); nav('#/glossary'); }, 'ghost'));
  }
}
