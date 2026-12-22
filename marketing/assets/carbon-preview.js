const previews = {
  weather: ['images/stormdesk-4140-weather.jpg', 'StormDesk 4.14.1 Planner with sample readings above the ten-day outlook and hourly forecast', 'Planner / StormDesk 4.14.1. Demo weather for December 21, 2026. The station and forecast values are simulated.'],
  compare: ['images/stormdesk-4140-compare.jpg', 'StormDesk 4.14.1 Compare forecasts dialog with sample model values before and after adjustment', 'Compare models / StormDesk 4.14.1. Simulated daily highs and lows before and after station adjustments.'],
  wall: ['images/stormdesk-4140-wall.jpg', 'StormDesk 4.14.1 Wall display with a large clock and sample weather', 'Wall display / StormDesk 4.14.1. Demo weather on the large display that opens after five idle minutes.'],
  radar: ['images/stormdesk-4140-radar.jpg', 'StormDesk 4.14.1 recorded HookEcho radar near Fort Worth', 'Radar / StormDesk 4.14.1. Recorded HookEcho radar for KFWS near Fort Worth on September 26, 2026. The station readings are simulated separately.'],
  history: ['images/stormdesk-4140-history.jpg', 'StormDesk 4.14.1 history view with sample temperature, rain and wind charts', 'History / StormDesk 4.14.1. Simulated observations for December 21, 2026.'],
  customize: ['images/stormdesk-4140-layout-picker.jpg', 'StormDesk 4.14.1 Customize desk controls with a sample station', 'Customize / StormDesk 4.14.1. Choose a layout and keep local screen preferences. Demo weather.'],
  arrange: ['images/stormdesk-4140-layout-editor.jpg', 'StormDesk 4.14.1 controls for arranging navigation, gauges, headers and weather panels', 'Arrange / StormDesk 4.14.1. Move gauges, menus and panels to suit your screen. Demo weather.'],
  activity: ['images/stormdesk-4140-alert-activity.jpg', 'StormDesk 4.14.1 sample warning and three highlighted readings', 'Activity / StormDesk 4.14.1. Simulated rain, wind and lightning with an example warning.'],
  alerts: ['images/stormdesk-4140-alert-drawer.jpg', 'StormDesk 4.14.1 weather alert drawer with sample warning and advisory details', 'Alert details / StormDesk 4.14.1. An example bulletin shows the affected area, expiration and instructions.']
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
