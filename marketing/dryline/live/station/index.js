// Browser host for the StormDesk Blood dashboard. The host owns provider
// access, station selection and refresh. Only normalized measurements enter.
import icons from './icons.js';
import { themes, layoutOptions, applyTheme } from './appearance.js';
import { alerts, calendar, clock, comparison, current, daily, esc, glyph,
  history as historyView, hourly, units } from './display.js';

const styles = new URL('./weather.css?v=station1', import.meta.url);
const sky = new URL('./sky.svg', import.meta.url);
const radio = (name, value, label, checked=false) =>
  `<label><input type="radio" name="${name}" value="${esc(value)}" ${checked ? 'checked' : ''}><span>${esc(label)}</span></label>`;
const jump = (key,name) => `<button class="sd-open" type="button" data-jump="${key}" aria-label="${name} history">↗</button>`;
const cell = (icon,index) => `<div class="sd-cell"><dt>${glyph(icon)}<span></span>${index === 0 ? jump('rain','Rain') : ''}</dt><dd></dd><dd class="sd-note"></dd></div>`;

function dashboard(actions) {
  const setting = `<a class="settings" href="https://app.mystormdesk.com/" target="_blank" rel="noopener noreferrer" aria-label="Open StormDesk to manage settings" title="Open StormDesk to manage settings">${glyph('gear')}<span>Settings</span></a>`;
  const unit = actions.units ? `<nav aria-label="Temperature units"><button data-unit="imperial" aria-label="Fahrenheit">°F</button>
    <button data-unit="metric" aria-label="Celsius">°C</button></nav>` : '';
  const radar = actions.radar ? '<button class="tools" data-action="radar">Radar</button>'
    : '<a class="tools" data-action="radar" href="https://app.hookecho.io/?dock=focus" target="_blank" rel="noopener noreferrer">Radar ↗</a>';
  const exit = actions.monitor
    ? '<a class="tools" data-action="exit" href="https://app.mystormdesk.com/#desk" target="_blank" rel="noopener noreferrer">All tools ↗</a>'
    : actions.exit ? '<button class="tools" data-action="exit">All tools</button>' : '';
  return `<div class="station">${icons}<main>
    <header><h1 aria-label="StormDesk"><span class="logo" aria-hidden="true"></span><span class="brand" aria-hidden="true"></span></h1>
      <details class="nws"><summary></summary><div></div></details>
      <div class="status"></div>${unit}${setting}</header>
    <div class="bulletins" role="region" aria-label="Weather alerts" aria-live="polite"></div>
    <div class="sd-layout">
      <label>Layout <select name="deskLayout">${layoutOptions}</select></label>
      <label>Theme <select name="deskTheme" aria-label="Visual theme">${themes.map(t=>`<option value="${t.id}">${t.name}</option>`).join('')}</select></label>
      <div class="sd-sun"></div><div class="actions">${radar}${exit}</div>
    </div>
    <section class="hero" aria-label="Current conditions">
      <div class="scene"><img alt=""><div class="conditions"></div><div class="timepiece"></div></div>
      <dl class="metrics"></dl>
      <div class="sd-bank"><div class="sd-wind"><h2>${glyph('wind')}Wind${jump('wind','Wind')}</h2>
        <div class="sd-dial"></div><div class="sd-origin"></div><div class="sd-burst"></div></div>
        <dl class="sd-cells">${['umbrella','rain','drop','gauge'].map(cell).join('')}</dl>
      </div>
    </section>
    <p class="notice forecast-status"></p>
    <section class="hourly"><div class="heading"><h2>${glyph('clock')}Hourly forecast</h2>
      <div class="switch" role="group" aria-label="Forecast model"></div></div>
      <div class="strip"><div class="hours" role="group" tabindex="0" aria-label="Next 12 hours"><div class="points"></div></div>
        <p class="muted">Hourly forecast unavailable</p></div>
    </section>
    <div class="lower">
      <section class="panel daily"></section>
      <section class="history">
        <div class="heading"><h2>${glyph('pulse')}History</h2>
          <div class="switch" role="group" aria-label="History interval">${radio('span','day','24h',true)}${radio('span','week','7d')}</div>
        </div>
        <div class="switch type" role="group" aria-label="Observation">
          ${radio('measure','temp','Temp',true)}${radio('measure','rain','Rain')}${radio('measure','wind','Wind')}</div>
        <div class="history-panel"><div class="graph"><div class="trace"></div>
          <input type="range" min="0" max="47" value="47"><output></output></div>
          <div class="stats"></div></div>
      </section>
      <section class="comparison"></section>
    </div>
    <footer><span>${glyph('signal')}<span class="provider"></span></span><span class="source"></span></footer>
  </main></div>`;
}

export function initAppearance(layout, theme, {monitor, saved, defaultLayout}) {
  for (const [key,select] of [['layout',layout], ['theme',theme]]) {
    // The room always displays the first-run options, including on a return visit.
    if (monitor) {
      select.selectedIndex = 0;
      select.disabled = true;
      continue;
    }
    const choice = saved?.(key);
    if ([...select.options].some(o=>o.value===choice)) select.value = choice;
    else if (key === 'layout' && defaultLayout === 'classic') select.value = 'classic';
  }
}

export function mount(container, actions = {}) {
  const shadow = container.shadowRoot || container.attachShadow({mode:'open'});
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = styles.href;
  const template = document.createElement('template');
  template.innerHTML = dashboard(actions);
  const root = template.content.firstElementChild;
  root.hidden = true;
  sheet.onload = () => {
    if (!active) return;
    // Some static hosts answer missing files with their HTML landing page.
    // A stylesheet load event alone does not mean the rules were applied.
    if (getComputedStyle(root).getPropertyValue('--station-ready').trim() !== '1') {
      actions.unavailable?.();
      return;
    }
    root.hidden = false;
    actions.ready?.();
  };
  sheet.onerror = () => {
    if (active) actions.unavailable?.();
  };
  shadow.replaceChildren(sheet, root);
  const $ = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const layout = $('select[name=deskLayout]'), theme = $('select[name=deskTheme]');
  const slider = $('.graph input'), cells = all('.sd-cell');
  let state = {}, u = units(false), local = calendar(), chosen, tips = [], timer, minute;
  let active = true, previousPeriod, lastSky;

  // Keep the focused control, inspected graph and alert disclosures alive
  // through frequent station reports. Never replace the entire dashboard.
  const rendered = new WeakMap();
  function paint(element, markup) {
    if (rendered.get(element) === markup) return;
    element.innerHTML = markup;
    rendered.set(element, markup);
  }

  initAppearance(layout,theme,actions);
  applyTheme(root,themes[theme.selectedIndex]);

  function updateAlerts(now) {
    const a = alerts(state.nws,local,now), area = $('.bulletins');
    $('.nws').className = 'nws ' + a.tone;
    paint($('.nws summary'),a.badge);
    paint($('.nws div'),a.detail);
    if (rendered.get(area) !== a.banners) {
      const open = new Set(all('.bulletin[open]').map(d => d.dataset.key));
      const focus = shadow.activeElement?.closest('.bulletin')?.dataset.key;
      paint(area,a.banners);
      for (const item of all('.bulletin')) {
        item.open = open.has(item.dataset.key);
        if (item.dataset.key === focus) item.querySelector('summary').focus({preventScroll:true});
      }
    }
    area.hidden = !a.banners;
  }

  function updateWeather(now) {
    const c = current(state,u,local,now);
    for (const button of all('[data-unit]'))
      button.setAttribute('aria-pressed', String((button.dataset.unit === 'metric') === !!state.metric));
    paint($('.status'),c.status);
    paint($('.sd-sun'),c.sun);
    $('.sd-sun').hidden = !c.sun;
    if (c.sky !== lastSky) {
      $('.scene img').src = sky.href + '#' + c.sky;
      lastSky = c.sky;
    }
    paint($('.conditions'),c.conditions);
    paint($('.metrics'),c.metrics);
    paint($('.sd-dial'),c.dial);
    paint($('.sd-origin'),c.origin);
    paint($('.sd-burst'),`Gust <b>${c.gust}</b>`);
    cells.forEach((el,i) => {
      const tile = c.cells[i];
      paint(el.querySelector('dt span'),tile.label);
      paint(el.querySelector('dd'),tile.value);
      paint(el.querySelector('.sd-note'),tile.note);
    });
    paint($('.provider'),c.provider);
  }

  function updateForecast(now) {
    const feeds = [state.forecast,...(state.models || [])].filter(Boolean)
      .filter((f,i,allFeeds) => allFeeds.findIndex(other => f.name === other.name) === i);
    const feed = feeds.find(f => f.name === chosen) || feeds[0];
    chosen = feed?.name;
    paint($('.hourly .switch'),feeds.map(f => radio('model',f.name,f.name)).join(''));
    for (const input of all('[name=model]')) input.checked = input.value === chosen;
    const stale = feeds.filter(f => f.stale && (f === feed || f === state.forecast));
    const message = !feed ? 'Forecast unavailable' : stale.length ? `Last forecast · ${stale.map(f=>esc(f.name)).join(', ')} · Update delayed` : '';
    paint($('.forecast-status'),message);
    $('.forecast-status').hidden = !message;
    const hours = hourly(feed,u,local,now);
    paint($('.points'),hours);
    $('.hours').hidden = !hours;
    $('.strip p').hidden = !!hours;
    paint($('.daily'), daily(feed,u,local,now));
    paint($('.comparison'), comparison(feeds,u,now));
    paint($('.source'), feed ? 'Forecast · ' + esc(feed.name) : '');
  }

  function inspect() {
    const i = slider.valueAsNumber;
    const label = tips[i];
    if (!label) return;
    slider.setAttribute('aria-valuetext',label);
    $('.graph output').textContent = label;
    $('.graph').style.setProperty('--x', (i+.5)*100/tips.length + '%');
  }
  function updateHistory(now, reset=false) {
    const period = $('[name=span]:checked').value, kind = $('[name=measure]:checked').value;
    const chart = historyView(state.samples || [],kind,period,u,local,now);
    const end = slider.value === slider.max;
    tips = chart.tips;
    slider.max = String(tips.length - 1);
    if (end || reset) slider.value = slider.max;
    slider.setAttribute('aria-label',`Inspect ${kind === 'temp' ? 'temperature' : kind} history`);
    $('.history-panel').className = `history-panel ${kind} ${period}`;
    $('.graph').hidden = !chart.svg;
    paint($('.trace'),chart.svg);
    paint($('.stats'),state.locationOnly ? '<p class="muted">Station history requires a connected station.</p>' : chart.summary);
    inspect();
  }
  function selectHistory(reset = false) {
    updateHistory(Date.now(),reset);
    const hidden = layout.selectedOptions[0].classList.contains('no-history');
    const period = hidden ? 'none' : $('[name=span]:checked').value;
    if (period !== previousPeriod) {
      previousPeriod = period;
      actions.history?.(hidden ? 0 : period === 'week' ? 168 : 24);
    }
  }
  function selectLayout() {
    const {metric,period} = layout.selectedOptions[0].dataset;
    if (metric) $('[name=measure][value=' + metric + ']').checked = true;
    if (period) $('[name=span][value=' + period + ']').checked = true;
    selectHistory(!!period);
  }

  root.addEventListener('change', ({target}) => {
    if (target === layout) {
      actions.remember?.('layout',layout.value);
      selectLayout();
    } else if (target === theme) {
      actions.remember?.('theme',theme.value);
      applyTheme(root,themes[theme.selectedIndex]);
    } else if (target.name === 'model') {
      chosen = target.value;
      updateForecast(Date.now());
    } else if (target.name === 'measure' || target.name === 'span') {
      selectHistory(target.name === 'span');
    }
  });
  root.addEventListener('click', event => {
    if (!event.target.closest('.nws')) $('.nws').open = false;
    const button = event.target.closest('button');
    if (!button) return;
    const {jump,action,unit} = button.dataset;
    if (action) actions[action]?.();
    if (unit) actions.units?.(unit === 'metric');
    if (jump) {
      const input = $('[name=measure][value=' + jump + ']');
      input.click();
      input.focus({preventScroll:true});
      $('.history').scrollIntoView({block:'center'});
    }
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && $('.nws').open) {
      $('.nws').open = false;
      $('.nws summary').focus();
      event.stopPropagation();
    }
  });
  slider.addEventListener('input',inspect);
  // A native range tap can change the value without focusing the slider.
  slider.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') slider.focus({preventScroll: true});
  });
  slider.addEventListener('pointermove',event => {
    const bounds = slider.getBoundingClientRect();
    if (bounds.width > 0) {
      slider.value = Math.floor((event.clientX-bounds.left) * tips.length / bounds.width);
      inspect();
    }
  });

  function update(snapshot) {
    if (!active) return;
    const changed = snapshot.id !== state.id;
    if (changed) {
      chosen = undefined;
      $('.nws').open = false;
      for (const el of all('.bulletin')) el.open = false;
      $('.hours').scrollLeft = 0;
    }
    if (snapshot.zone !== state.zone || snapshot.offset !== state.offset || snapshot.clock24 !== state.clock24)
      local = calendar(snapshot.zone,snapshot.offset,snapshot.clock24);
    state = snapshot;
    const radarLink = $('a[data-action=radar]');
    if (radarLink && actions.radarLink) radarLink.hash = actions.radarLink();
    u = units(state.metric,state.windUnit);
    const now = Date.now();
    updateWeather(now);
    updateAlerts(now);
    updateForecast(now);
    updateHistory(now,changed);
    paint($('.timepiece'),clock(local(now)));
    minute = Math.floor(now/60000);
  }

  // One clock for the entire dashboard, independent of display choices.
  function tick() {
    clearTimeout(timer);
    if (!active || document.hidden) return;
    const now = Date.now();
    if (Math.floor(now/60000) !== minute) {
      minute = Math.floor(now/60000);
      updateWeather(now);
      updateForecast(now);
      updateAlerts(now);
      updateHistory(now);
      paint($('.timepiece'),clock(local(now)));
    } else {
      $('.clock-side span').textContent = local(now).second;
    }
    timer = setTimeout(tick,1000 - now % 1000);
  }
  document.addEventListener('visibilitychange',tick);
  update({});
  tick();
  selectLayout();
  return {
    update,
    destroy() {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',tick);
      shadow.replaceChildren();
    }
  };
}
