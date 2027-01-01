// Run against the shipping router and actual shadow-root controls.
import { notify } from '../js/app.js';
import { themes } from '../station/appearance.js';

export async function checkStationMenus() {
  const $ = id => document.getElementById(id);
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const root = document.querySelector('#station > div').shadowRoot;
  const gear = root.querySelector('[data-action=settings]');
  const theme = root.querySelector('[name=deskTheme]');
  const drawer = $('drawer'), search = $('settings-search');
  const visible = el => !!el.getClientRects().length;
  const open = () => { gear.focus(); gear.click(); };
  const category = id => {
    const button = drawer.querySelector('[data-settings-category="' + id + '"]');
    if (!visible(button)) $('settings-back').click();
    check(visible(button), 'Section is reachable on this screen');
    button.click();
    check(visible($('settings-' + id)), 'Section is displayed');
  };
  const color = hex => 'rgb(' + hex.slice(1).match(/../g).map(h => parseInt(h,16)).join(', ') + ')';
  notify({ category:'changes', title:'Forecast change · Friday', body:'High temperature rises to 75°.' });
  const banner = document.querySelector('#notif-stack .notif-changes');
  check(banner && visible(banner), 'Forecast change is visible');
  for (const {id,tokens} of themes) {
    theme.value = id;
    theme.dispatchEvent(new Event('change',{bubbles:true}));
    if (id !== 'phosphor') {
      const popover = root.querySelector('.nws div');
      check(getComputedStyle(popover).backgroundColor === color(tokens['--card']), 'Weather alerts for ' + id);
    }
    open();
    check(getComputedStyle(drawer).backgroundColor === color(tokens['--bg']), 'Settings background for ' + id);
    check(getComputedStyle(banner).backgroundColor === color(tokens['--card']), 'Forecast change for ' + id);
    check(getComputedStyle($('btn-save')).backgroundColor === color(tokens['--lime']), 'Save color for ' + id);
    check(!banner.closest('[inert]') && visible(banner), 'Banner remains usable in Settings');
    $('btn-close').click();
    check(root.activeElement === gear && visible(banner), 'Close returns focus without dismissing a notice');
  }
  banner.querySelector('.notif-x').click();
  check(!banner.isConnected, 'Dismiss forecast change');
  open();
  check(visible(search), 'Find settings from the opening screen');
  search.value = 'forecast changes';
  search.dispatchEvent(new Event('input'));
  $('settings-results').querySelector('button').click();
  check(visible(drawer.querySelector('input[data-cat=changes]')), 'Search opens the notification submenu');
  if (!visible(search)) $('settings-back').click();
  search.value = '';
  search.dispatchEvent(new Event('input'));
  for (const id of ['everyday','alerts','station','radar','tools','appearance']) category(id);
  check(!visible($('set-palette')), 'No legacy palette menu');
  $('menu-theme-ink').click();
  check(getComputedStyle(drawer).backgroundColor === 'rgb(255, 255, 255)', 'Live theme preview');
  $('btn-close').click();
  check(theme.value === themes.at(-1).id && document.documentElement.dataset.stationTheme === theme.value, 'Cancel restores Station colors');
  open();
  category('appearance');
  $('menu-theme-sonar').click();
  $('btn-save').click();
  for (let i=0;i<80 && drawer.classList.contains('open');i++) await new Promise(resolve => setTimeout(resolve, 25));
  check(theme.value === 'sonar' && localStorage.getItem('stormdesk.theme') === 'sonar', 'Save updates Station and persists');
  open();
  category('appearance');
  check($('menu-theme-sonar').checked && $('menu-layout').value === 'wind', 'Reopen retains layout and selection');
  $('btn-close').click();
  return true;
}
