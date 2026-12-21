// Profile card image for sharing a Sempai HQ profile.
//   /api/profile-card?id=<user uuid>              1080×1350 portrait (save / post as a picture)
//   /api/profile-card?id=<user uuid>&size=wide    1200×630 (link previews on X, WhatsApp…)
// Public data only (share/data.js → profileInfo): name, photo, roles, works, reading totals.
import { ImageResponse } from '@vercel/og';
import { profileInfo, trendingTitles } from '../../share/data';

export const runtime = 'edge';

const ORANGE = '#F36316';
const AMBER = '#FFB347';
const INK = '#0B0B14';
const LOGO = 'https://www.sempaihq.com/images/logo.jpg';
const FONT = 'Inter';

// Inter (SIL Open Font License, public/fonts/card/Inter-OFL.txt), served from this site.
let fontsPromise = null;
function fonts(origin) {
  if (!fontsPromise) {
    const load = (file) => fetch(new URL(`/fonts/card/${file}`, origin)).then((r) => {
      if (!r.ok) throw new Error(`font ${r.status}`);
      return r.arrayBuffer();
    });
    fontsPromise = Promise.all([
      load('Inter_500Medium.ttf'),
      load('Inter_700Bold.ttf'),
      load('Inter_800ExtraBold.ttf'),
    ]).then(([m, b, x]) => [
      { name: FONT, data: m, weight: 500, style: 'normal' },
      { name: FONT, data: b, weight: 700, style: 'normal' },
      { name: FONT, data: x, weight: 800, style: 'normal' },
    ]).catch(() => {
      fontsPromise = null;
      return [];
    });
  }
  return fontsPromise;
}

// Fetch an image once and hand the bytes to the renderer, but only formats it can draw.
async function usable(url) {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!r.ok || !/^image\/(png|jpe?g|gif)/i.test(r.headers.get('content-type') || '')) return null;
    return await r.arrayBuffer();
  } catch {
    return null;
  }
}

const compact = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e6) return `${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '')}K`;
  return String(v);
};
const hours = (s) => {
  const v = Number(s) || 0;
  if (v >= 3600) return `${compact(Math.round(v / 3600))}h`;
  return `${Math.max(0, Math.round(v / 60))}m`;
};
const since = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
};

function stats(p) {
  if (p.isCreator) {
    return [
      { value: compact(p.works.length), label: p.works.length === 1 ? 'Work' : 'Works' },
      { value: compact(p.readers), label: p.readers === 1 ? 'Reader' : 'Readers' },
      { value: compact(p.chaptersPublished), label: p.chaptersPublished === 1 ? 'Chapter' : 'Chapters' },
    ];
  }
  return [
    { value: hours(p.readSeconds), label: 'Time read' },
    { value: compact(p.chaptersRead), label: 'Chapters' },
    { value: compact(p.badgeCount), label: 'Badges' },
  ];
}

/* ── pieces ── */

function Avatar({ src, name, size }) {
  const ring = Math.round(size * 0.035);
  const inner = size - ring * 4;
  return (
    <div
      style={{
        display: 'flex', width: size, height: size, borderRadius: size, padding: ring,
        backgroundImage: `linear-gradient(135deg, ${AMBER}, ${ORANGE} 45%, #C2410C)`,
        boxShadow: `0 0 ${Math.round(size * 0.35)}px rgba(243,99,22,0.45)`,
      }}
    >
      <div style={{ display: 'flex', width: size - ring * 2, height: size - ring * 2, borderRadius: size, padding: ring, background: INK }}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" width={inner} height={inner} style={{ width: inner, height: inner, borderRadius: inner, objectFit: 'cover' }} />
        ) : (
          <div
            style={{
              display: 'flex', width: inner, height: inner, borderRadius: inner, alignItems: 'center', justifyContent: 'center',
              backgroundImage: 'linear-gradient(135deg, #2A1A12, #1A1424)', color: ORANGE, fontSize: Math.round(inner * 0.42), fontWeight: 800,
            }}
          >
            {(name || 'S').trim().charAt(0).toUpperCase()}
          </div>
        )}
      </div>
    </div>
  );
}

function Chip({ label, gold, size = 24 }) {
  return (
    <div
      style={{
        display: 'flex', padding: `${Math.round(size * 0.35)}px ${Math.round(size * 0.85)}px`, borderRadius: 999,
        fontSize: size, fontWeight: 700, letterSpacing: 1,
        color: gold ? '#FFD27A' : '#FFFFFF',
        background: gold ? 'rgba(255,190,80,0.12)' : 'rgba(255,255,255,0.07)',
        border: `1.5px solid ${gold ? 'rgba(255,200,100,0.45)' : 'rgba(255,255,255,0.16)'}`,
      }}
    >
      {label}
    </div>
  );
}

function StatRow({ items, value = 60, label = 22, pad = 30 }) {
  return (
    <div
      style={{
        display: 'flex', width: '100%', borderRadius: 32, padding: `${pad}px 0`,
        background: 'rgba(255,255,255,0.045)', border: '1.5px solid rgba(255,255,255,0.10)',
      }}
    >
      {items.map((s, i) => (
        <div
          key={s.label}
          style={{
            display: 'flex', flex: 1, flexDirection: 'column', alignItems: 'center',
            borderLeft: i ? '1.5px solid rgba(255,255,255,0.10)' : 'none',
          }}
        >
          <div style={{ display: 'flex', color: '#fff', fontSize: value, fontWeight: 800, lineHeight: 1 }}>{s.value}</div>
          <div style={{ display: 'flex', marginTop: 12, color: 'rgba(255,255,255,0.55)', fontSize: label, fontWeight: 700, letterSpacing: 3 }}>
            {s.label.toUpperCase()}
          </div>
        </div>
      ))}
    </div>
  );
}

function Glows({ wide }) {
  return (
    <>
      <div style={{ position: 'absolute', top: wide ? -220 : -260, right: wide ? -160 : -220, width: 760, height: 760, borderRadius: 760, display: 'flex', background: 'radial-gradient(circle, rgba(243,99,22,0.40), rgba(243,99,22,0) 68%)' }} />
      <div style={{ position: 'absolute', bottom: wide ? -300 : -320, left: wide ? -200 : -260, width: 760, height: 760, borderRadius: 760, display: 'flex', background: 'radial-gradient(circle, rgba(139,92,246,0.26), rgba(139,92,246,0) 68%)' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 8, display: 'flex', backgroundImage: `linear-gradient(90deg, rgba(243,99,22,0), ${ORANGE}, ${AMBER}, ${ORANGE}, rgba(243,99,22,0))` }} />
    </>
  );
}

function Brand({ logo, size = 52, text = 26 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: size, border: `2.5px solid ${ORANGE}` }} />
      ) : null}
      <div style={{ display: 'flex', color: '#fff', fontSize: text, fontWeight: 800, letterSpacing: 6 }}>SEMPAI HQ</div>
    </div>
  );
}

/* ── layouts ── */

function Works({ items, label = 'TOP WORKS' }) {
  if (!items.length) return null;
  if (items.length === 1) {
    const w = items[0];
    return (
      <div style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 30, padding: 22, borderRadius: 30, background: 'rgba(255,255,255,0.045)', border: '1.5px solid rgba(255,255,255,0.10)' }}>
        <div style={{ display: 'flex', width: 160, height: 222, borderRadius: 18, overflow: 'hidden', border: '1.5px solid rgba(255,255,255,0.16)', boxShadow: '0 18px 40px rgba(0,0,0,0.5)', flexShrink: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={w.img} alt="" width={160} height={222} style={{ width: 160, height: 222, objectFit: 'cover' }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ display: 'flex', color: ORANGE, fontSize: 20, fontWeight: 800, letterSpacing: 4 }}>{w.kind === 'manga' ? 'COMIC' : 'NOVEL'}</div>
          <div style={{ display: 'flex', marginTop: 10, color: '#fff', fontSize: w.title.length > 26 ? 38 : 46, fontWeight: 800, lineHeight: 1.1 }}>{w.title}</div>
          <div style={{ display: 'flex', marginTop: 14, color: 'rgba(255,255,255,0.55)', fontSize: 24, fontWeight: 500 }}>
            {`Read by ${compact(w.readers)} ${w.readers === 1 ? 'person' : 'people'}`}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      <div style={{ display: 'flex', color: 'rgba(255,255,255,0.5)', fontSize: 19, fontWeight: 800, letterSpacing: 5 }}>{label}</div>
      <div style={{ display: 'flex', gap: 24, marginTop: 14 }}>
        {items.map((w) => (
          <div key={w.title} style={{ display: 'flex', flexDirection: 'column', width: 172 }}>
            <div style={{ display: 'flex', width: 172, height: 236, borderRadius: 18, overflow: 'hidden', border: '1.5px solid rgba(255,255,255,0.16)', boxShadow: '0 18px 40px rgba(0,0,0,0.5)' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.img} alt="" width={172} height={236} style={{ width: 172, height: 236, objectFit: 'cover' }} />
            </div>
            <div style={{ display: 'flex', marginTop: 10, color: '#fff', fontSize: 19, fontWeight: 700, lineHeight: 1.2, height: 24, overflow: 'hidden' }}>
              {w.title.length > 18 ? `${w.title.slice(0, 17)}…` : w.title}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Tall({ p, avatar, logo, covers, trending }) {
  const joined = since(p.joined);
  const shown = p.works.slice(0, 3).map((w, i) => ({ ...w, img: covers[i] })).filter((w) => w.img);
  const big = !shown.length;
  const statItems = stats(p);
  // A brand-new reader has nothing to count yet: skip the row of zeros.
  const showStats = p.isCreator || statItems.some((x) => x.value !== '0' && x.value !== '0m');
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: INK, fontFamily: FONT }}>
      <Glows />
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: '56px 72px 50px', alignItems: 'center' }}>
        <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
          <Brand logo={logo} />
          <div style={{ display: 'flex', padding: '9px 22px', borderRadius: 999, border: `2px solid ${ORANGE}`, color: ORANGE, fontSize: 21, fontWeight: 800, letterSpacing: 4 }}>
            {p.isCreator ? 'CREATOR' : 'READER'}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: big ? 80 : 36 }}>
          <Avatar src={avatar} name={p.name} size={big ? 340 : 250} />
          <div style={{ display: 'flex', marginTop: 28, color: '#fff', fontSize: p.name.length > 18 ? 58 : 72, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.05, textAlign: 'center' }}>
            {p.name}
          </div>
          {p.roles.length ? (
            <div style={{ display: 'flex', marginTop: 12, color: ORANGE, fontSize: 26, fontWeight: 800, letterSpacing: 5 }}>
              {p.roles.join('  ·  ').toUpperCase()}
            </div>
          ) : null}
          {p.honours.length ? (
            <div style={{ display: 'flex', gap: 12, marginTop: 18 }}>
              {p.honours.map((h) => <Chip key={h} label={h} gold size={22} />)}
            </div>
          ) : null}
          {joined ? (
            <div style={{ display: 'flex', marginTop: 14, color: 'rgba(255,255,255,0.5)', fontSize: 24, fontWeight: 500 }}>Member since {joined}</div>
          ) : null}
        </div>

        {showStats ? (
          <div style={{ display: 'flex', width: '100%', marginTop: big ? 48 : 34 }}>
            <StatRow items={statItems} value={big ? 60 : 54} pad={big ? 28 : 24} />
          </div>
        ) : null}

        {shown.length ? (
          <div style={{ display: 'flex', width: '100%', marginTop: 30 }}>
            <Works items={shown} />
          </div>
        ) : trending.length >= 2 ? (
          <div style={{ display: 'flex', width: '100%', marginTop: showStats ? 34 : 56 }}>
            <Works items={trending.length === 1 ? trending : trending.slice(0, 3)} label="TRENDING ON SEMPAI HQ" />
          </div>
        ) : null}

        <div style={{ display: 'flex', flex: 1 }} />
        <div style={{ display: 'flex', width: '100%', height: 1.5, background: 'rgba(255,255,255,0.10)' }} />
        <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', marginTop: 24 }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', color: '#fff', fontSize: 28, fontWeight: 800 }}>Find me on Sempai HQ</div>
            <div style={{ display: 'flex', color: ORANGE, fontSize: 24, fontWeight: 700, marginTop: 4 }}>app.sempaihq.com</div>
          </div>
          <div style={{ display: 'flex', color: 'rgba(255,255,255,0.45)', fontSize: 19, fontWeight: 800, letterSpacing: 4 }}>READ · CREATE · EARN</div>
        </div>
      </div>
    </div>
  );
}

function Wide({ p, avatar, logo }) {
  const joined = since(p.joined);
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: INK, fontFamily: FONT }}>
      <Glows wide />
      <div style={{ display: 'flex', width: '100%', height: '100%', padding: '56px 64px', alignItems: 'center', gap: 56 }}>
        <Avatar src={avatar} name={p.name} size={330} />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ display: 'flex', alignSelf: 'flex-start', padding: '8px 18px', borderRadius: 999, border: `2px solid ${ORANGE}`, color: ORANGE, fontSize: 19, fontWeight: 800, letterSpacing: 4 }}>
            {p.isCreator ? `CREATOR${p.roles.length ? ` · ${p.roles.join(' · ').toUpperCase()}` : ''}` : 'READER'}
          </div>
          <div style={{ display: 'flex', marginTop: 18, color: '#fff', fontSize: p.name.length > 18 ? 54 : 66, fontWeight: 800, letterSpacing: -1.2, lineHeight: 1.05 }}>{p.name}</div>
          {p.honours.length || joined ? (
            <div style={{ display: 'flex', gap: 10, marginTop: 14, alignItems: 'center' }}>
              {p.honours.slice(0, 2).map((h) => <Chip key={h} label={h} gold size={19} />)}
              {joined ? <div style={{ display: 'flex', color: 'rgba(255,255,255,0.5)', fontSize: 22, marginLeft: p.honours.length ? 6 : 0 }}>Member since {joined}</div> : null}
            </div>
          ) : null}
          <div style={{ display: 'flex', marginTop: 28 }}>
            <StatRow items={stats(p)} value={44} label={17} pad={22} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 }}>
            <Brand logo={logo} size={44} text={22} />
            <div style={{ display: 'flex', color: ORANGE, fontSize: 24, fontWeight: 700 }}>app.sempaihq.com</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const wide = searchParams.get('size') === 'wide';
  const loaded = await fonts(new URL(request.url).origin);
  const withFonts = loaded.length ? { fonts: loaded } : {};
  const p = await profileInfo(searchParams.get('id'));
  const size = wide ? { width: 1200, height: 630 } : { width: 1080, height: 1350 };
  const headers = { 'Cache-Control': 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400' };

  if (!p) {
    const logo = await usable(LOGO);
    return new ImageResponse(
      (
        <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: INK, fontFamily: FONT, alignItems: 'center', justifyContent: 'center' }}>
          <Glows wide={wide} />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
            <Brand logo={logo} size={80} text={40} />
            <div style={{ display: 'flex', color: ORANGE, fontSize: 30, fontWeight: 700 }}>app.sempaihq.com</div>
          </div>
        </div>
      ),
      { ...size, headers, ...withFonts },
    );
  }

  const [avatar, logo, ...covers] = await Promise.all([
    usable(p.avatar),
    usable(LOGO),
    ...(wide ? [] : p.works.slice(0, 3).map((w) => usable(w.cover))),
  ]);

  // No works of their own: show what's trending, so the card still sells the app.
  let trending = [];
  if (!wide && !covers.some(Boolean)) {
    const titles = await trendingTitles(3);
    const imgs = await Promise.all(titles.map((t) => usable(t.cover)));
    trending = titles.map((t, i) => ({ ...t, img: imgs[i] })).filter((t) => t.img).slice(0, 3);
  }

  return new ImageResponse(
    wide ? <Wide p={p} avatar={avatar} logo={logo} /> : <Tall p={p} avatar={avatar} logo={logo} covers={covers} trending={trending} />,
    { ...size, headers, ...withFonts },
  );
}
