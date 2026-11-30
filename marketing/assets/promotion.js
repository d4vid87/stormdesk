const params = new URLSearchParams(location.search);
const source = params.get('from');
const channel = ['bluesky', 'mastodon', 'rss', 'card'].includes(source) ? source : 'site';

for (const link of document.querySelectorAll('[data-promo-link]')) {
  const destination = new URL(link.href);
  destination.pathname = destination.pathname.replace('/site/', `/${channel}/`);
  if (location.pathname === '/updates/' && params.get('edition') === 'release') {
    destination.pathname = destination.pathname.replace(/\/desk-dashboard\/([^/]+)\/tour$/, '/desk-dashboard/$1/release');
  }
  link.href = destination.href;
}
