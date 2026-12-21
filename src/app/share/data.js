// Public data for share cards and link previews (novel / manga, optionally a chapter).
// Uses the public (anon) key: these rows are readable by guests anyway.
import { SB_URL as URL_, SB_KEY as KEY } from '../../components/site/supabasePublic';

export const APP_ORIGIN = 'https://app.sempaihq.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clean = (s, n = 140) => {
  const t = String(s ?? '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

async function rest(path) {
  if (!URL_ || !KEY) return null;
  try {
    const r = await fetch(`${URL_}/rest/v1/${path}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      next: { revalidate: 300 },
    });
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j) ? j[0] ?? null : j;
  } catch {
    return null;
  }
}

/**
 * kind: 'novel' | 'manga' | 'book' (Bazaar); id: title id; chapter: novel chapter index or manga chapter id (optional).
 * Returns { kind, title, cover, author, chapterLabel, chapterTitle, path } or null.
 */
export async function shareInfo(kind, id, chapter) {
  if (!UUID.test(String(id || ''))) return null;
  if (kind === 'novel') {
    const n = await rest(`novels?select=id,title,image,chaptertitles,users(name)&id=eq.${id}`);
    if (!n) return null;
    const idx = chapter != null && /^\d+$/.test(String(chapter)) ? Number(chapter) : null;
    const author = n.users?.name && !BASE58.test(n.users.name) ? n.users.name : null;
    return {
      kind,
      title: clean(n.title, 90),
      cover: n.image || null,
      author: author ? clean(author, 40) : null,
      chapterLabel: idx != null ? `Chapter ${idx + 1}` : null,
      chapterTitle: idx != null ? clean(n.chaptertitles?.[idx], 90) || null : null,
      path: idx != null ? `/novel/${id}/chapter/${idx}` : `/novel/${id}`,
    };
  }
  if (kind === 'book') {
    const b = await rest(`bazaar_books?select=id,title,author_name,description,cover_url,price_usd,file_type,collection,status,sale_enabled,lending_enabled&id=eq.${id}`);
    if (!b || b.status === 'removed') return null;
    const price = Number(b.price_usd) || 0;
    const priceLine = b.collection
      ? `${clean(b.collection, 30)} · borrow it with the HQ Access Card`
      : b.sale_enabled !== false && price > 0
      ? `$${price.toFixed(2)} · yours to keep${b.lending_enabled ? ' · or borrow it' : ''}`
      : b.lending_enabled
      ? 'Borrow it with the HQ Access Card'
      : null;
    return {
      kind,
      title: clean(b.title, 90),
      cover: b.cover_url || null,
      author: b.author_name && !BASE58.test(b.author_name) ? clean(b.author_name, 40) : null,
      format: b.file_type ? String(b.file_type).toUpperCase() : null,
      description: clean(b.description, 180) || null,
      priceLine,
      chapterLabel: null,
      chapterTitle: null,
      path: `/bazaar/${id}`,
    };
  }
  if (kind === 'manga') {
    const m = await rest(`manga?select=id,title,cover_image,author&id=eq.${id}`);
    if (!m) return null;
    let ch = null;
    if (chapter && UUID.test(String(chapter))) ch = await rest(`manga_chapters?select=id,title,chapter_number&id=eq.${chapter}`);
    return {
      kind,
      title: clean(m.title, 90),
      cover: m.cover_image || null,
      author: m.author && !BASE58.test(m.author) ? clean(m.author, 40) : null,
      chapterLabel: ch ? `Chapter ${ch.chapter_number}` : null,
      chapterTitle: ch ? clean(ch.title, 90) || null : null,
      path: ch ? `/manga/${id}/chapter/${ch.id}` : `/manga/${id}`,
    };
  }
  return null;
}

async function restList(path) {
  if (!URL_ || !KEY) return [];
  try {
    const r = await fetch(`${URL_}/rest/v1/${path}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      next: { revalidate: 300 },
    });
    if (!r.ok) return [];
    const j = await r.json();
    return Array.isArray(j) ? j : [];
  } catch {
    return [];
  }
}

async function readingTime(id) {
  if (!URL_ || !KEY) return null;
  try {
    const r = await fetch(`${URL_}/rest/v1/rpc/get_user_reading_time`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_user_id: id }),
      next: { revalidate: 300 },
    });
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j) ? j[0] ?? null : j;
  } catch {
    return null;
  }
}

/** Public name: username, else a shortened wallet (never a full address). */
const publicName = (name) => {
  const n = clean(name, 40);
  if (!n) return 'Sempai HQ reader';
  return BASE58.test(n) ? `${n.slice(0, 4)}…${n.slice(-4)}` : n;
};

/**
 * Public profile for share cards: who they are, what they made, how much they read.
 * Returns null for an unknown id.
 */
export async function profileInfo(id) {
  if (!UUID.test(String(id || ''))) return null;
  const [u, novels, manga, badges, time] = await Promise.all([
    rest(`users?select=id,name,image,isWriter,isArtist,created_at,is_benefactor,benefactor_level&id=eq.${id}`),
    restList(`novels?select=id,title,image,viewers_count,chaptertitles&user_id=eq.${id}&is_visible=eq.true&order=viewers_count.desc.nullslast&limit=12`),
    restList(`manga?select=id,title,cover_image,viewers_count&user_id=eq.${id}&is_visible=eq.true&order=viewers_count.desc.nullslast&limit=12`),
    restList(`user_badges?select=badges(type,name)&user_id=eq.${id}`),
    readingTime(id),
  ]);
  if (!u) return null;
  const mangaChapters = manga.length
    ? await restList(`manga_chapters?select=manga_id&manga_id=in.(${manga.map((m) => m.id).join(',')})&limit=2000`)
    : [];
  const novelChapters = novels.reduce((sum, n) => {
    const t = n.chaptertitles;
    return sum + (Array.isArray(t) ? t.length : t && typeof t === 'object' ? Object.keys(t).length : 0);
  }, 0);
  const works = [
    ...novels.map((n) => ({ kind: 'novel', title: clean(n.title, 40), cover: n.image || null, readers: Number(n.viewers_count) || 0 })),
    ...manga.map((m) => ({ kind: 'manga', title: clean(m.title, 40), cover: m.cover_image || null, readers: Number(m.viewers_count) || 0 })),
  ].sort((a, b) => b.readers - a.readers);
  const types = new Set(badges.map((b) => b?.badges?.type).filter(Boolean));
  const roles = [];
  if (u.isWriter) roles.push('Writer');
  if (u.isArtist) roles.push('Artist');
  const honours = [];
  if (u.is_benefactor) honours.push(`${String(u.benefactor_level || 'Black').replace(/^\w/, (c) => c.toUpperCase())} Benefactor`);
  if (types.has('pioneer')) honours.push('Pioneer');
  if (types.has('seeker')) honours.push('Seeker');
  // Google photos come at 96px: ask for a sharp one.
  const avatar = u.image ? String(u.image).replace(/=s\d+-c$/, '=s512-c') : null;
  return {
    id: u.id,
    name: publicName(u.name),
    avatar,
    roles,
    honours,
    isCreator: works.length > 0 || roles.length > 0,
    joined: u.created_at || null,
    works,
    readers: works.reduce((s, w) => s + w.readers, 0),
    badgeCount: badges.length,
    chaptersPublished: novelChapters + mangaChapters.length,
    readSeconds: Number(time?.total_seconds) || 0,
    chaptersRead: Number(time?.total_chapters) || 0,
    path: `/profile/${u.id}`,
  };
}

/** The most-read titles right now (novels + comics), for cards that have no works of their own. */
export async function trendingTitles(limit = 3) {
  const [novels, manga] = await Promise.all([
    restList('novels?select=title,image,viewers_count&is_visible=eq.true&order=viewers_count.desc.nullslast&limit=6'),
    restList('manga?select=title,cover_image,viewers_count&is_visible=eq.true&order=viewers_count.desc.nullslast&limit=6'),
  ]);
  return [
    ...novels.map((n) => ({ kind: 'novel', title: clean(n.title, 40), cover: n.image || null, readers: Number(n.viewers_count) || 0 })),
    ...manga.map((m) => ({ kind: 'manga', title: clean(m.title, 40), cover: m.cover_image || null, readers: Number(m.viewers_count) || 0 })),
  ]
    .filter((t) => t.cover)
    .sort((a, b) => b.readers - a.readers)
    .slice(0, limit * 2);
}
