const stateUrl = 'https://raw.githubusercontent.com/d4vid87/hookecho/promotion-state/state/latest-stormdesk.json';
const releaseUrl = 'https://mystormdesk.com/updates/';
const cardLabels = { guide: 'HOME ASSISTANT GUIDE', video: 'PRODUCT TOUR', release: 'RELEASE' };
const escape = text => text.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
})[character]);

async function latest(records) {
  const defaultItem = records.find(record => record.format === 'video');
  try {
    const response = await fetch(stateUrl, {
      signal: AbortSignal.timeout(1800),
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 300, '400-499': 30 } }
    });
    if (response.ok) {
      const { slug, day, format, title } = await response.json();
      const item = records.find(record => record.id === slug);
      if (item && typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
        const date = new Date(day);
        if (Number.isFinite(+date) && date.toISOString().slice(0, 10) === day) {
          if (format !== 'release') return { item, day };
          if (typeof title === 'string' && /^StormDesk (0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(title)) {
            return { item: { title, format, url: releaseUrl }, day };
          }
        }
      }
    }
  } catch {
    // An unavailable publication state should still leave the linked card usable.
  }
  return { item: defaultItem, day: defaultItem.date };
}

function card({ item, day }) {
  const lines = [];
  let line = '';
  for (const word of item.title.split(' ')) {
    if (line && line.length + word.length > 31) {
      lines.push(line);
      line = '';
    }
    line += (line ? ' ' : '') + word;
  }
  lines.push(line);
  const kind = cardLabels[item.format];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="300" viewBox="0 0 720 300" role="img" aria-labelledby="title">
  <title id="title">${escape(item.title)}</title>
  <rect x="1" y="1" width="718" height="298" fill="#1b1b1a" stroke="#57564d" stroke-width="2"/>
  <path d="M0 0h720v5H0z" fill="#ffc45d"/>
  <g fill="none" stroke="#57564d">
    <circle cx="641" cy="153" r="56"/>
    <circle cx="641" cy="153" r="40"/>
    <circle cx="641" cy="153" r="23"/>
    <path d="M641 87v132M575 153h132"/>
  </g>
  <path d="M641 153l38-39" stroke="#ffc45d" stroke-width="2"/>
  <circle cx="641" cy="153" r="4" fill="#ffc45d"/>
  <g font-family="system-ui, sans-serif">
    <text x="38" y="52" fill="#f4f1e7" font-size="23" font-weight="750">StormDesk updates</text>
    <text x="38" y="99" fill="#ffc45d" font-size="13" font-weight="700" letter-spacing="1.3">${kind}</text>
    ${lines.map((text, index) => `<text x="38" y="${149 + index * 41}" fill="#f4f1e7" font-size="34" font-weight="750">${escape(text)}</text>`).join('\n    ')}
    <text x="38" y="257" fill="#c0bcae" font-size="15">${day}</text>
    <text x="682" y="257" text-anchor="end" fill="#ffc45d" font-size="15">mystormdesk.com</text>
  </g>
</svg>\n`;
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path !== '/updates/latest' && path !== '/updates/latest.svg') return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const manifest = await env.ASSETS.fetch(new Request(new URL('/promotion.json', request.url)));
    if (!manifest.ok) return new Response('Update card unavailable', { status: 503 });
    const { records } = await manifest.json();
    const current = await latest(records);
    const headers = { 'Cache-Control': 'public, max-age=300' };
    if (path === '/updates/latest') {
      const destination = new URL(current.item.url);
      destination.searchParams.set('from', 'card');
      if (current.item.format === 'release') destination.searchParams.set('edition', 'release');
      return new Response(null, { status: 302, headers: { ...headers, Location: destination.href } });
    }
    return new Response(request.method === 'HEAD' ? null : card(current), { headers: {
      ...headers,
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'",
      'X-Content-Type-Options': 'nosniff'
    } });
  }
};
