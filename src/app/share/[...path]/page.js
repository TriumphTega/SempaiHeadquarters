// Link previews for shared novels / manga / chapters.
// proxy.js sends link-preview bots (X, WhatsApp, Telegram, Discord…) here so they get a title,
// description and the share card. People are sent straight on to the app.
import { shareInfo, profileInfo, APP_ORIGIN } from '../data';

export const revalidate = 300;

function parse(path = []) {
  // novel/<id>[/chapter/<n>]   manga/<id>[/chapter/<chapterId>]   profile/<userId>   creator/<userId>
  const [kind, id, word, ch] = path;
  if (kind === 'profile' || kind === 'creator') return { kind: 'profile', id, from: kind };
  if (kind === 'bazaar') return { kind: 'book', id, ch: null };
  if (kind !== 'novel' && kind !== 'manga') return null;
  return { kind, id, ch: word === 'chapter' ? ch : null };
}

async function profileMetadata(p) {
  const info = await profileInfo(p.id);
  if (!info) return { title: 'Sempai HQ', robots: { index: false } };
  const url = `${APP_ORIGIN}/${p.from}/${info.id}`;
  const title = `${info.name} on Sempai HQ`;
  const what = info.roles.length ? info.roles.join(' & ') : info.isCreator ? 'Creator' : 'Reader';
  const description = info.works.length
    ? `${what} · ${info.works.length} work${info.works.length === 1 ? '' : 's'} · read by ${info.readers.toLocaleString('en-US')}. Read novels & manga from independent creators — and earn.`
    : `${what} on Sempai HQ. Read novels & manga from independent creators — and earn.`;
  const image = `https://www.sempaihq.com/api/profile-card?id=${info.id}&size=wide`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: 'Sempai HQ', type: 'profile', images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', site: '@HomeforSempai', title, description, images: [image] },
    other: { 'al:android:package': 'com.turningpointKS.sempaihq', 'al:android:app_name': 'Sempai HQ', 'al:android:url': url, 'al:web:url': url },
  };
}

export async function generateMetadata({ params }) {
  const { path } = await params;
  const p = parse(path);
  if (p?.kind === 'profile') return profileMetadata(p);
  const info = p ? await shareInfo(p.kind, p.id, p.ch) : null;
  if (!info) return { title: 'Sempai HQ', robots: { index: false } };
  const title = info.chapterLabel
    ? `${info.title} — ${info.chapterLabel}${info.chapterTitle ? `: ${info.chapterTitle}` : ''}`
    : info.title;
  const description = info.kind === 'book'
    ? `${info.format || 'Book'}${info.author ? ` by ${info.author}` : ''} in the Sempai HQ Bazaar${info.priceLine ? ` — ${info.priceLine}` : ''}.${info.description ? ` ${info.description}` : ''}`
    : `${info.kind === 'manga' ? 'Manga' : 'Novel'}${info.author ? ` by ${info.author}` : ''} on Sempai HQ — first ${info.kind === 'manga' ? 3 : 10} chapters free, earn as you read.`;
  const url = `${APP_ORIGIN}${info.path}`;
  const image = `https://www.sempaihq.com/api/og?kind=${info.kind}&id=${p.id}${p.ch != null ? `&ch=${encodeURIComponent(p.ch)}` : ''}`;
  return {
    title: `${title} · Sempai HQ`,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: 'Sempai HQ', type: 'article', images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', site: '@HomeforSempai', title, description, images: [image] },
    other: { 'al:android:package': 'com.turningpointKS.sempaihq', 'al:android:app_name': 'Sempai HQ', 'al:android:url': url, 'al:web:url': url },
  };
}

export default async function SharePage({ params }) {
  const { path } = await params;
  const p = parse(path);
  let info = null;
  let target = `${APP_ORIGIN}/`;
  if (p?.kind === 'profile') {
    const prof = await profileInfo(p.id);
    if (prof) {
      info = { title: prof.name };
      target = `${APP_ORIGIN}/${p.from}/${prof.id}`;
    }
  } else if (p) {
    info = await shareInfo(p.kind, p.id, p.ch);
    target = `${APP_ORIGIN}${info?.path || '/'}`;
  }
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0B0B14', color: '#fff', fontFamily: 'system-ui, sans-serif', padding: 24 }}>
      <meta httpEquiv="refresh" content={`0; url=${target}`} />
      <a href={target} style={{ color: '#F36316', fontWeight: 800, fontSize: 18 }}>
        Open {info?.title || 'Sempai HQ'} →
      </a>
    </main>
  );
}
