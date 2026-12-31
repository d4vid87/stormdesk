// Only the sample frame receives gallery changes. No station setup is involved.
const get = id => document.getElementById(id);
const frame = get('display');
const groups = [...new Set(layouts.map(l => l.group))];
let active, group, ready = false, theme = themes[0];

function button(title, click, icon) {
  const b = document.createElement('button');
  b.type = 'button';
  if (icon) b.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">' + icon + '</svg>';
  b.append(title);
  b.addEventListener('click', click);
  return b;
}

function updateLink() {
  get('expand').href = '/sample/?layout=' + active + '&theme=' + theme.id;
}

function select(item, send = true) {
  if (!item) return;
  if (group !== item.group) {
    group = item.group;
    const choices = layouts.filter(l => l.group === group);
    get('choices').replaceChildren(...choices.map(l => button(l.name, () => select(l), l.icon)));
  }
  active = item.id;
  for (const b of get('filters').children) b.setAttribute('aria-pressed', String(b.textContent === group));
  for (const b of get('choices').children) b.setAttribute('aria-pressed', String(b.textContent === item.name));
  get('about').textContent = item.desc;
  updateLink();
  if (send && ready) frame.contentWindow.postMessage({preset: active}, location.origin);
}

function setTheme(item) {
  theme = item;
  for (const b of get('themeList').children) b.setAttribute('aria-pressed', String(b.dataset.id === theme.id));
  get('selectedTheme').textContent = theme.name;
  get('styleNote').textContent = theme.description;
  updateLink();
  if (ready) frame.contentWindow.postMessage({theme: theme.id}, location.origin);
}

for (const group of groups) get('filters').append(button(group, () => select(layouts.find(l => l.group === group))));
for (const item of themes) {
  const b = button(item.name, () => {
    setTheme(item);
    if (matchMedia('(max-width: 700px)').matches) {
      get('themes').open = false;
      get('themes').querySelector('summary').focus({preventScroll: true});
      get('themes').scrollIntoView({block: 'start'});
    }
  });
  const sample = document.createElement('span');
  sample.className = 'sample';
  sample.setAttribute('aria-hidden', 'true');
  styleTheme(sample, item);
  sample.innerHTML = '<b>78°</b><svg viewBox="0 0 60 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M0 21 11 15 23 17 36 5 48 11 59 3"/><circle cx="36" cy="5" r="2.5" fill="currentColor"/></svg>';
  b.dataset.id = item.id;
  b.prepend(sample);
  get('themeList').append(b);
}

const query = new URLSearchParams(location.search);
select(layouts.find(l => l.id === query.get('layout')) || layouts[0], false);
setTheme(themes.find(t => t.id === query.get('theme')) || theme);

function syncSample() {
  ready = true;
  frame.contentWindow.postMessage({preset: active, theme: theme.id}, location.origin);
}
frame.addEventListener('load', syncSample);
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
  if (event.data?.ready) syncSample();
  else if (event.data?.preset !== active) select(layouts.find(l => l.id === event.data?.preset), false);
});

// The iframe can be loaded from cache before this deferred script runs.
if (frame.contentDocument?.querySelector('[name=deskLayout]')) syncSample();

const menu = document.querySelector('.menu');
const more = document.querySelector('.more');
function nav(open) {
  get('links').classList.toggle('visible', open);
  menu.setAttribute('aria-expanded', String(open));
  if (open) get('links').querySelector('a').focus();
  else more.open = false;
}
menu.addEventListener('click', () => nav(menu.getAttribute('aria-expanded') === 'false'));
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (more.open) {
    more.open = false;
    more.querySelector('summary').focus();
  } else if (menu.getAttribute('aria-expanded') === 'true') {
    nav(false);
    menu.focus();
  }
});
document.addEventListener('click', e => {
  if (e.target.closest('a[href="#themes"]')) get('themes').open = true;
  if (!e.target.closest('header') || e.target.closest('a')) nav(false);
});
function revealSection() {
  const target = get(location.hash.slice(1));
  if (!target) return;
  const details = target.closest('details');
  if (details) {
    details.open = true;
    target.scrollIntoView({block: 'start'});
  }
}
window.addEventListener('hashchange', revealSection);
revealSection();
