// All weather and alerts are fictional. Only the selected view is mounted.
const main = document.querySelector('main');
const scenario = document.getElementById('scenario');
const query = new URLSearchParams(location.search);
const selected = { layout: 'console', unit: 'imperial' };
const clone = id => document.getElementById(id).content.cloneNode(true);

function inspectGraph(graph) {
  const slider = graph.querySelector('input');
  const output = graph.querySelector('output');
  const points = graph.querySelector('.tips').children;
  function inspect() {
    const index = slider.valueAsNumber;
    const tip = points[index].dataset.tip;
    slider.setAttribute('aria-valuetext', tip);
    output.textContent = tip;
    graph.style.setProperty('--x', (index + 0.5) * 100 / points.length + '%');
  }
  slider.addEventListener('input', inspect);
  // A native range tap can change the value without focusing the slider.
  slider.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') slider.focus({preventScroll: true});
  });
  slider.addEventListener('pointermove', event => {
    const rect = slider.getBoundingClientRect();
    slider.value = Math.floor((event.clientX - rect.left) * points.length / rect.width);
    inspect();
  });
  inspect();
}

function shortcut(card, metric, title) {
  const radio = main.querySelector('.history input[value="' + metric + '"]');
  if (!card || !radio) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sd-open';
  button.textContent = '↗';
  button.title = title;
  button.setAttribute('aria-label', title);
  button.addEventListener('click', () => {
    radio.click();
    radio.focus({preventScroll: true});
    radio.closest('.history').scrollIntoView({block: 'center'});
  });
  card.querySelector('dt,h2').append(button);
}

function render() {
  const showAlert = main.querySelector('.bulletin')?.open;
  main.replaceChildren(clone(scenario.value + '-' + selected.unit), clone(selected.unit));
  if (showAlert && main.querySelector('.bulletin')) main.querySelector('.bulletin').open = true;
  const reading = main.querySelector('.reading strong');
  if (reading) reading.dataset.number = reading.getAttribute('aria-label').split(' ')[0] + '°';
  const toolbar = main.querySelector('.sd-layout');
  toolbar.prepend(clone('layout'));
  toolbar.append(clone('radar'));
  main.querySelector('[name=deskLayout]').value = selected.layout;
  for (const radio of main.querySelectorAll('input[type=radio]')) {
    if (selected[radio.name] === radio.value) radio.checked = true;
  }
  for (const bar of main.querySelectorAll('[data-low]')) {
    bar.style.left = bar.dataset.low + '%';
    bar.style.right = bar.dataset.high + '%';
  }
  main.querySelectorAll('.graph').forEach(inspectGraph);
  shortcut(main.querySelector('.sd-wind'), 'wind', 'Wind history');
  shortcut(main.querySelector('.sd-cell:has(.umbrella)'), 'rain', 'Rain history');
}

function choose(id, notify = false) {
  const select = main.querySelector('[name=deskLayout]');
  const option = [...select.options].find(o => o.value === id);
  if (!option) return;
  selected.layout = select.value = id;
  for (const value of [option.dataset.metric, option.dataset.period]) {
    if (value) main.querySelector('.history input[value="' + value + '"]')?.click();
  }
  if (notify && parent !== window) parent.postMessage({preset: id}, location.origin);
}

function applyTheme(id) {
  const theme = themes.find(t => t.id === id) || themes[0];
  const root = document.documentElement;
  if (theme.id === 'phosphor') {
    delete root.dataset.theme;
    for (const key of Object.keys(theme.tokens)) root.style.removeProperty(key);
  } else {
    styleTheme(root, theme);
  }
  document.querySelector('meta[name=theme-color]').content = theme.tokens['--bg'];
  return theme.id;
}

document.addEventListener('click', event => {
  const unit = event.target.closest('nav a');
  if (!unit) {
    const nws = main.querySelector('.nws');
    if (!nws.contains(event.target)) nws.open = false;
    return;
  }
  event.preventDefault();
  selected.unit = unit.hash === '#metric' ? 'metric' : 'imperial';
  render();
  main.querySelector('nav a[aria-current=true]').focus({preventScroll: true});
});
document.addEventListener('change', ({target}) => {
  if (target.type === 'radio') selected[target.name] = target.value;
  if (target.name === 'deskLayout') choose(target.value, true);
  if (target === scenario) render();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') main.querySelector('.nws').open = false;
});

render();
choose(query.get('layout') || 'console');
const initial = applyTheme(query.get('theme'));
if (window === parent) {
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Visual theme');
  for (const theme of themes) select.add(new Option(theme.name, theme.id));
  select.value = initial;
  select.addEventListener('change', () => applyTheme(select.value));
  const label = document.createElement('label');
  label.append('Theme ', select);
  document.getElementById('top').append(label);
} else {
  addEventListener('message', e => {
    if (e.source !== parent || e.origin !== location.origin) return;
    if (typeof e.data?.preset === 'string') choose(e.data.preset);
    if (typeof e.data?.theme === 'string') applyTheme(e.data.theme);
  });
  parent.postMessage({ready: true}, location.origin);
}
