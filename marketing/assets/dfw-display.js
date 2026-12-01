const field = id => document.querySelector(`#dfw-${id}`);
const radar = field('radar');
if (new URLSearchParams(location.search).get('view') === 'conditions') {
  document.documentElement.dataset.view = 'conditions';
} else {
  radar.append(field('radar-frame').content.cloneNode(true));
  radar.hidden = false;
}

const status = field('status');
const refreshDelay = 300_000;
const delayedAfter = 90 * 60 * 1000;
const centralTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago', month: 'short', day: 'numeric',
  hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
});
const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
let observedAt = null;

function showStatus(text) {
  status.textContent = text;
  status.hidden = !text;
}

function value(measurement, unit) {
  return measurement?.unitCode === `wmoUnit:${unit}` && Number.isFinite(measurement.value)
    ? measurement.value : null;
}

function render(observation, time) {
  const temp = value(observation.temperature, 'degC');
  const humidity = value(observation.relativeHumidity, 'percent');
  const windSpeed = value(observation.windSpeed, 'km_h-1');
  const windDirection = value(observation.windDirection, 'degree_(angle)');
  const gust = value(observation.windGust, 'km_h-1');
  const compass = windDirection !== null && windDirection >= 0 && windDirection <= 360
    ? `${directions[Math.round(windDirection / 22.5) % 16]} ` : '';
  const mph = speed => `${Math.round(speed / 1.609344)} mph`;

  field('temperature').textContent = temp === null ? '—' : `${Math.round(temp * 1.8 + 32)} °F`;
  field('description').textContent = typeof observation.textDescription === 'string' ? observation.textDescription : '';
  field('wind').textContent = windSpeed === null ? '—' : windSpeed === 0 ? 'Calm' : `${compass}${mph(windSpeed)}`;
  field('gust').textContent = gust === null ? '—' : mph(gust);
  field('humidity').textContent = humidity === null ? '—' : `${Math.round(humidity)}%`;
  const timestamp = field('timestamp');
  timestamp.dateTime = new Date(time).toISOString();
  timestamp.textContent = centralTime.format(time);
  field('observed').hidden = false;
}

async function refresh() {
  try {
    const response = await fetch('https://api.weather.gov/stations/KDFW/observations/latest', {
      headers: { Accept: 'application/geo+json' },
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error('Observation unavailable');
    const { properties } = await response.json();
    const time = typeof properties?.timestamp === 'string' ? Date.parse(properties.timestamp) : NaN;
    if (properties?.stationId !== 'KDFW' || !Number.isFinite(time) || time > Date.now() + refreshDelay) {
      throw new Error('Invalid observation');
    }
    if (observedAt === null || time >= observedAt) {
      render(properties, time);
      observedAt = time;
    }
    showStatus(Date.now() - observedAt > delayedAfter ? 'Airport observations are delayed.' : '');
  } catch {
    showStatus(observedAt === null ? 'Airport observations are currently unavailable.' : 'Could not refresh. Showing the last observation.');
  } finally {
    setTimeout(refresh, refreshDelay);
  }
}

showStatus('Loading the latest airport observation…');
refresh();
