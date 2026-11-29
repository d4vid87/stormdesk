const previews = {
  weather: ['images/stormdesk-4131-weather.jpg', 'StormDesk 4.13.1 Observatory with Sky Theater forecasts and Weather Changes; illustrative demo weather', 'StormDesk 4.13.1 demo weather, captured November 29, 2026; illustrative, not current weather.'],
  radar: ['images/stormdesk-4131-radar.jpg', 'StormDesk 4.13.1 with recorded HookEcho KFWS radar near Fort Worth', 'Radar / StormDesk 4.13.1. HookEcho KFWS near Fort Worth, captured November 29, 2026. Separate from the demo readings; recorded, not live radar.'],
  history: ['images/stormdesk-4131-history.jpg', 'StormDesk 4.13.1 history view with temperature, rain, and wind charts', 'History / StormDesk 4.13.1. Demo station observations captured November 29, 2026; illustrative, not live readings.'],
  customize: ['images/stormdesk-4131-layout-picker.jpg', 'StormDesk 4.13.1 Customize desk layout controls for navigation and weather panels', 'Customize / StormDesk 4.13.1. Layout controls and local screen preferences, captured November 29, 2026 with demo weather.'],
  arrange: ['images/stormdesk-4131-layout-editor.jpg', 'StormDesk 4.13.1 controls for arranging navigation, gauges, headers, and weather panels', 'Arrange / StormDesk 4.13.1. Move gauges, menus and panels to suit your screen; captured November 29, 2026 with demo weather.'],
  activity: ['images/stormdesk-4131-alert-activity.jpg', 'StormDesk 4.13.1 Home with a sample warning and three highlighted station gauges', 'Live activity / StormDesk 4.13.1. Sample rain, wind and lightning readings with an example warning.'],
  alerts: ['images/stormdesk-4131-alert-drawer.jpg', 'StormDesk 4.13.1 weather alert drawer with sample warning and advisory details', 'Alert details / StormDesk 4.13.1. The example bulletin shows the affected area, expiration and official instructions.']
};
document.querySelectorAll('[data-preview]').forEach(button => button.addEventListener('click', () => {
  const [src, alt, caption] = previews[button.dataset.preview];
  const image = document.querySelector('#product-image');
  image.src = src;
  image.alt = alt;
  document.querySelector('#product-full').href = src;
  document.querySelector('#product-caption').textContent = caption;
  document.querySelectorAll('[data-preview]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
}));
