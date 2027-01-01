import { applyMenuTheme, layoutOptions, themes } from '../station/appearance.js?v=menus-4155';

const $ = id => document.getElementById(id);
export const SETTINGS_CATEGORIES = [
  ['everyday', 'Everyday', 'Location, units and time', 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l4 2'],
  ['appearance', 'Appearance', 'Layout, theme and display', 'M3 4h18v13H3zM12 17v4M8 21h8M7 13l3-3 2 2 3-4 3 5'],
  ['alerts', 'Alerts & sound', 'Warnings, voice and rules', 'M5 17h14l-1.5-3V9a5.5 5.5 0 0 0-11 0v5zM10 20q2 2 4 0M12 2v1'],
  ['station', 'My station', 'Connection and health', 'M12 10 8 21m4-11 4 11M9 17h6M8 5a5 5 0 0 0 0 7M16 5a5 5 0 0 1 0 7M5 2a9 9 0 0 0 0 13M19 2a9 9 0 0 1 0 13M12 8v1'],
  ['radar', 'Radar', 'HookEcho radar site', 'M20 9a9 9 0 1 1-5-5M16 11a4.5 4.5 0 1 1-5-4M12 12l8-9'],
  ['tools', 'More tools', 'Backups and connections', 'M3 6h11m4 0h3M3 18h3m4 0h11M3 12h7m4 0h7M14 4h4v4h-4zM10 10h4v4h-4zM6 16h4v4H6z'],
];
const icon = path => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;

// Station owns the per-screen selection, including its public/private storage scope.
// Preview on the menu only. Commit through the same controls as the dashboard.
let stationTheme, stationLayout;
function paintTheme(id) {
  const theme = applyMenuTheme(document.documentElement, id);
  if ($('menu-theme-name')) $('menu-theme-name').textContent = theme.name;
  return theme.id;
}
paintTheme();

export function bindAppearance(root) {
  stationTheme = root.querySelector('[name="deskTheme"]');
  stationLayout = root.querySelector('[name="deskLayout"]');
  stationTheme.addEventListener('change', () => paintTheme(stationTheme.value));
  resetAppearance();
}

export function resetAppearance() {
  const id = paintTheme(stationTheme?.value);
  if (!$('menu-layout')) return;
  $('menu-layout').value = stationLayout?.value || 'console';
  $('menu-theme-' + id).checked = true;
}

export function saveAppearance() {
  for (const [control, value] of [
    [stationTheme, $('drawer').querySelector('[name="stationTheme"]:checked')?.value],
    [stationLayout, $('menu-layout')?.value],
  ]) {
    if (!control || !value || value === control.value) continue;
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

function appearancePanel(panel) {
  const choice = document.createElement('fieldset');
  choice.className = 'settings-group theme-browser';
  choice.innerHTML = `<legend>Station theme</legend>
    <p>Preview a theme here. Save to apply it to Station, menus and forecast changes on this screen.</p>
    <div class="theme-list">${themes.map(({ id, name, tokens: t }) => `
      <label class="theme-tile" style="--sample:${t['--card']};--ink:${t['--light']};--key:${t['--lime']};--water:${t['--rain']}">
        <input type="radio" id="menu-theme-${id}" name="stationTheme" value="${id}">
        <span aria-hidden="true"><i></i><i></i><i></i></span>${name}
      </label>`).join('')}</div>`;
  choice.addEventListener('change', e => paintTheme(e.target.value));
  const display = panel.querySelector('fieldset');
  display.querySelector('legend').insertAdjacentHTML('afterend',
    `<label for="menu-layout">Station layout</label><select id="menu-layout">${layoutOptions}</select>`);
  panel.prepend(choice);
}

// Move live controls rather than copying form values or replacing event handlers.
export function organizeSettings() {
  const drawer = $('drawer');
  if ($('settings-home')) return;
  const title = $('settings-title'), actions = $('drawer-actions');
  const existing = [...drawer.children].filter(el => el !== title && el !== actions && el.id !== 'notif-stack');
  const bar = document.createElement('div');
  bar.className = 'settings-bar';
  bar.innerHTML = `<img src="station/supercell.svg" alt="StormDesk" width="178" height="34">
    <span id="settings-status"></span>
    <button type="button" class="settings-close" aria-label="Close settings">${icon('M6 6l12 12M6 18 18 6')}</button>`;
  drawer.prepend(bar);
  bar.firstElementChild.after(title);
  bar.querySelector('button').onclick = () => $('btn-close').click();
  const shell = document.createElement('div');
  shell.id = 'settings-home';
  shell.innerHTML = `
    <div class="settings-rail">
      <label class="settings-search">${icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6')}
        <input id="settings-search" type="search" aria-label="Find a setting" placeholder="Find a setting" autocomplete="off"></label>
      <nav aria-label="Settings sections">${SETTINGS_CATEGORIES.map(([id,name,description,path], index) => `
        ${index % 3 === 0 ? `<div class="nav-group">${index ? 'Equipment & tools' : 'Preferences'}</div>` : ''}
        <button type="button" data-settings-category="${id}" aria-controls="settings-${id}">
          ${icon(path)}<span><strong>${name}</strong><small>${description}</small></span>
          ${icon('M9 6l6 6-6 6')}
        </button>`).join('')}
      </nav>
      <div id="settings-results" hidden></div>
      <p id="settings-empty" role="status" hidden>No matching settings. Try “theme” or “backup”.</p>
    </div>
    <div class="settings-body">
      <button id="settings-back" type="button">${icon('M14 5l-7 7 7 7')} All settings</button>
      <div class="settings-heading"><h3 id="settings-page-title" tabindex="-1"></h3></div>
    </div>`;
  bar.after(shell);
  const content = shell.querySelector('.settings-body');
  const panels = Object.fromEntries(SETTINGS_CATEGORIES.map(([id,name]) => {
    const panel = document.createElement('section'); panel.id = `settings-${id}`;
    panel.className = 'settings-panel'; panel.hidden = true; panel.setAttribute('aria-label',name);
    content.append(panel); return [id,panel];
  }));
  const group = (category, name, collapsed = false) => {
    const el = document.createElement(collapsed ? 'details' : 'fieldset');
    el.className = 'settings-group';
    const heading = document.createElement(collapsed ? 'summary' : 'legend'); heading.textContent = name;
    el.append(heading); panels[category].append(el); return el;
  };
  const sections = {
    'Another brand of station':['station','Station connection',false],
    Appearance:['appearance','Display',false], Kiosk:['appearance','Night mode',true],
    'This computer':['tools','Server & weather network reporting',true],
    Timeline:['alerts','Timeline thresholds',true], Places:['everyday','Weather location',false],
    Notifications:['alerts','Notification categories',true], 'Alert rules':['alerts','Custom alert rules',true],
    'Quiet hours':['alerts','Quiet hours',true], 'Push notifications':['alerts','Push delivery',true],
    'Home Assistant':['tools','Home Assistant & MQTT',true], 'Household access':['tools','Household access',true],
    Help:['tools','Help & station setup',true],
  };
  let destination = group('station','Tempest connection');
  destination.id = 'settings-tempest';
  for (const el of existing) {
    if (el.tagName === 'H2' && sections[el.textContent.trim()]) {
      destination = group(...sections[el.textContent.trim()]); el.remove();
    } else destination.append(el);
  }
  // A field is its label, control, and immediately following explanatory paragraphs.
  // Container IDs move intact so brand-specific visibility and button listeners survive.
  const move = (id, target) => {
    const control = $(id); if (!control) return;
    let field = control.closest('label') || control;
    if (field.parentElement?.classList.contains('row') && field.parentElement.id !== 'drawer-actions') field = field.parentElement;
    const label = field.previousElementSibling;
    const notes = []; let next = field.nextElementSibling;
    while (next?.tagName === 'P' && !next.id) { notes.push(next); next = next.nextElementSibling; }
    if (label?.tagName === 'LABEL' && !label.querySelector('input,select')) target.append(label);
    target.append(field, ...notes);
  };
  panels.station.prepend(panels.station.children[1]);
  const units = group('everyday','Region & units');
  ['region-presets','set-units','set-clock','set-wind-unit'].forEach(id => move(id,units));
  const sound = group('alerts','Warnings & voice');
  ['set-storm-auto','set-speak','btn-voice-test','voice-engine','voice-status','set-brief-time','set-web-notif','set-gust'].forEach(id => move(id,sound));
  panels.alerts.prepend(sound);
  const radar = group('radar','HookEcho radar');
  ['set-radar-site','set-desk-radar'].forEach(id => move(id,radar));
  const display = panels.appearance.querySelector('fieldset');
  move('set-motion',display);
  const accessibility = group('appearance','Reading preferences',true);
  ['set-density','set-hero-summary','set-big-numbers','set-eco'].forEach(id => move(id,accessibility));
  const calibration = group('station','Calibration & reporting',true);
  ['set-elev','set-refresh','set-nearby-radius','set-ingest-key','ingest-diag','btn-station-save','station-list'].forEach(id => move(id,calibration));
  move('health-center',group('station','Device health & diagnostics',true));
  const backups = group('tools','Data & backups',true);
  ['set-retention','btn-export','import-file','restore-file'].forEach(id => move(id,backups));
  const troubleshooting = group('tools','Troubleshooting',true);
  ['set-render','btn-diag'].forEach(id => move(id,troubleshooting));
  troubleshooting.append($('diag'));
  const layoutGroup = group('appearance','Panel layout',true);
  move('layout-controls',layoutGroup);
  layoutGroup.hidden = $('layout-controls').hidden;
  panels.everyday.prepend(units);
  const fields = document.createElement('div');
  fields.className = 'unit-fields';
  for (const id of ['set-units','set-clock','set-wind-unit']) {
    const field = document.createElement('div');
    move(id,field);
    fields.append(field);
  }
  units.append(fields);
  // Retain old values for the existing save path. These options only changed
  // panels and palettes in the retired interface.
  if (!window.__WD_LEGACY_FIXTURE) {
    const retired = document.createElement('div');
    retired.hidden = true;
    drawer.append(retired);
    ['set-palette','set-accent','set-wall-display','set-wall-idle','set-kiosk','set-hero-summary',
      'set-desk-radar','set-storm-auto','layout-controls'].forEach(id => move(id,retired));
  }
  appearancePanel(panels.appearance);
  drawer.querySelectorAll('.settings-group').forEach(el => { if(el.children.length === 1) el.remove(); });
  drawer.querySelectorAll('label').forEach(label => {
    const control = label.nextElementSibling;
    if (!label.querySelector('input,select') && control?.matches('input[id],select[id],textarea[id]')) label.htmlFor = control.id;
  });
  for (const [id, name] of Object.entries({
    'rule-metric':'Reading', 'rule-op':'Comparison', 'rule-value':'Threshold', 'rule-dur':'Duration in minutes',
    'rule-metric2':'Second reading', 'rule-op2':'Second comparison', 'rule-value2':'Second threshold',
    'ha-pick-q':'Search entities',
  })) $(id).setAttribute('aria-label', name);
  actions.insertAdjacentHTML('afterbegin', `<div class="settings-foot"><span id="menu-theme-name"></span>
    <small>Location, voice, notification switches and action buttons apply immediately.</small></div>`);
  actions.append($('btn-close'), $('btn-save'));
  drawer.append(actions);
  setupNavigation(drawer, shell, content, panels);
  resetAppearance();
}

function setupNavigation(drawer, shell, content, panels) {
  const search = $('settings-search'), results = $('settings-results'), nav = shell.querySelector('nav');
  const heading = $('settings-page-title'), rail = shell.querySelector('.settings-rail');
  const buttons = [...nav.querySelectorAll('[data-settings-category]')];
  function show(id, focus = true) {
    const entry = SETTINGS_CATEGORIES.find(c => c[0] === id);
    for (const [key,panel] of Object.entries(panels)) panel.hidden = key !== id;
    for (const button of buttons) {
      if (button.dataset.settingsCategory === id) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    }
    shell.classList.add('in-section');
    heading.textContent = entry[1];
    content.scrollTop = 0;
    if (focus) heading.focus({preventScroll:true});
  }
  function back() {
    shell.classList.remove('in-section');
    const active = nav.querySelector('[aria-current]');
    (search.value ? search : active)?.focus();
  }
  function filter() {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    results.replaceChildren();
    results.hidden = !terms.length;
    nav.hidden = !!terms.length;
    if (terms.length) {
      for (const [id,name] of SETTINGS_CATEGORIES) {
        for (const group of panels[id].querySelectorAll('.settings-group:not([hidden])')) {
          const title = group.firstElementChild.textContent;
          // Only index static headings, labels and actions, never entered values.
          const fields = [...group.querySelectorAll('label,summary,legend,button[id]')].map(el => el.textContent);
          const words = [name, ...fields].join(' ').toLowerCase();
          if (!terms.every(term => words.includes(term))) continue;
          const button = document.createElement('button');
          button.type = 'button';
          const small = document.createElement('small');
          small.textContent = name;
          button.append(small, title);
          button.onclick = () => {
            show(id, false);
            if (group.tagName === 'DETAILS') group.open = true;
            const target = group.firstElementChild;
            if (target.tagName === 'LEGEND') target.tabIndex = -1;
            target.focus({ preventScroll:true });
            group.scrollIntoView({block:'start'});
          };
          results.append(button);
        }
      }
    }
    $('settings-empty').hidden = !terms.length || !!results.children.length;
    rail.scrollTop = 0;
  }
  search.oninput = filter;
  search.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      results.querySelector('button')?.click();
    }
  };
  $('settings-back').onclick = back;
  for (const button of buttons) button.onclick = () => show(button.dataset.settingsCategory);
  drawer.addEventListener('settings:home', () => {
    search.value = '';
    filter();
    shell.querySelectorAll('details[open]').forEach(el => el.open = false);
    show('everyday',false);
    shell.classList.remove('in-section');
    resetAppearance();
  });
}

export function updateSettingsHome(s, source) {
  $('settings-status').textContent = s.stationName || (source ? 'My station' : 'Local forecast');
  $('drawer').dispatchEvent(new Event('settings:home'));
}
