// App state: content (D), progress (P, localStorage only), indexes, navigation.
import { emptyProgress, dayKey } from './engine.js?v=202611270627';

export const STORE_KEY = 'crs-ca-game-progress-v1';
export const D = {};
export const IX = { el: {}, lv: {}, q: {}, fc: {}, tree: {}, prov: {}, src: {}, news: {}, dg: {}, role: {}, ind: {}, badge: {}, term: {} };
export let P = emptyProgress();
export let storageOk = true;

export const REQUIRED = ['meta', 'elements', 'provisions', 'levels', 'quiz', 'flashcards', 'trees', 'diagrams', 'case', 'news',
  'timeline', 'comparison', 'library', 'badges', 'roles', 'industries', 'sources', 'sessions', 'unverified', 'changelog', 'terms'];

export const TRACK = {
  CRS2: { color: 'var(--crs)', icon: 'bank' },
  CARF: { color: 'var(--carf)', icon: 'coin' },
  INTEG: { color: 'var(--integ)', icon: 'merge' },
};
const TRACK_SHORT_FB = { CRS2: 'CRS 2.0', CARF: 'CARF', INTEG: 'Integrated management' };
// Official meta.tracks for CRS2/CARF are long titles; tiles use a compact short.
// INTEG short is the name in meta.tracks.INTEG (no hardcoded "Both").
export const trackName = (t) => (D.meta && D.meta.tracks && D.meta.tracks[t]) || TRACK_SHORT_FB[t] || t;
export const trackShort = (t) => (t === 'INTEG' ? trackName(t) : (TRACK_SHORT_FB[t] || trackName(t)));

export async function loadContent() {
  const metaRes = await fetch('./content/meta.json', { cache: 'no-cache' });
  if (!metaRes.ok) throw new Error('content/meta.json HTTP ' + metaRes.status);
  D.meta = await metaRes.json();
  const cv = encodeURIComponent(D.meta.content_version || '0');
  const names = REQUIRED.filter((n) => n !== 'meta');
  await Promise.all(names.map(async (n) => {
    const r = await fetch(`./content/${n}.json?cv=${cv}`, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`content/${n}.json HTTP ${r.status}`);
    D[n] = await r.json();
  }));
  index();
}
function index() {
  const map = (arr, key = 'id') => Object.fromEntries((arr || []).map((x) => [x[key], x]));
  IX.el = map(D.elements.items); IX.lv = map(D.levels.items); IX.q = map(D.quiz.items); IX.fc = map(D.flashcards.items);
  IX.tree = map(D.trees.items); IX.prov = map(D.provisions.items); IX.src = D.sources.items || {}; IX.news = map(D.news.items);
  IX.dg = map(D.diagrams.items); IX.role = map(D.roles.items); IX.ind = map(D.industries.items); IX.badge = map(D.badges.items);
  // CA diagram ids ↔ HK-style aliases used by the map routes
  const DG_ALIAS = { 'dg-legal': 'dg-ca-legal', 'dg-map-crs2': 'dg-ca-crs2-map', 'dg-map-carf': 'dg-ca-carf-map', 'dg-map-integ': 'dg-ca-integ-map' };
  Object.entries(DG_ALIAS).forEach(([alias, real]) => { if (IX.dg[real] && !IX.dg[alias]) IX.dg[alias] = IX.dg[real]; });

  IX.adv = map(D.quiz.adventure || []); IX.term = map(D.terms.items);
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) P = Object.assign(emptyProgress(), JSON.parse(raw));
  } catch (e) { storageOk = false; }
  return P;
}
export function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(P)); storageOk = true; } catch (e) { storageOk = false; }
}

export const route = () => (TRACK[P.route] ? P.route : 'CRS2');
export function setRoute(r) { P.route = r; save(); window.dispatchEvent(new Event('rerender')); }

export function nav(hash) { if (location.hash === hash) window.dispatchEvent(new Event('rerender')); else location.hash = hash; }

// changelog "new" markers: only non-baseline entries from the last RECENT_DAYS count as new
export const RECENT_DAYS = 7;
export const logKey = (e) => `${e.date}|${e.file}|${e.item_id}|${e.change}`;
export function recentCut() { const d = new Date(); d.setDate(d.getDate() - RECENT_DAYS); return dayKey(d); }
export const liveLog = () => { const cut = recentCut(); return (D.changelog.entries || []).filter((e) => e.baseline !== true && e.date > cut); };
export const unseenLog = () => liveLog().filter((e) => !P.seenLog[logKey(e)]);
export const isNewItem = (id) => liveLog().some((e) => e.item_id === id && e.change !== 'removed' && !P.seenLog[logKey(e)]);
export const unreadNews = () => D.news.items.filter((n) => !P.newsRead[n.id]);
export function sourceInfo(id) { return id ? IX.src[id] || null : null; }
