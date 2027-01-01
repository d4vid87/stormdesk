// One shared dashboard. The catalogue changes only system fonts and CSS tokens.
// id, label, background, card, text, accent, precipitation, secondary, line, font, radius
export const themes = [
  ["phosphor", "Phosphor", "000000", "000000", "eaffdc", "a5ff37", "6ddbf8", "a9bca2", "284523", "mono", 0],
  ["gazette", "Gazette", "eee8da", "fffaf0", "28241d", "8f291d", "12516c", "5a5143", "c8b99c", "serif", 0],
  ["sonar", "Sonar", "031319", "052029", "e2fffa", "59ffca", "71d8ff", "a3c9cb", "24615d", "mono", 8],
  ["blueprint", "Blueprint", "092256", "10347c", "f4f8ff", "ffffff", "a9efff", "c6dafa", "759ad8", "mono", 0],
  ["amber", "Amber CRT", "100c05", "201608", "ffdfa5", "ffc259", "ffe9b6", "e7bc7a", "68481d", "mono", 12],
  ["alpine", "Alpine", "e4eff8", "ffffff", "132840", "0058a0", "006667", "415f78", "b7cfe1", "sans", 20],
  ["runway", "Runway", "121316", "1e2025", "fffef2", "ffda36", "91dfff", "c1c6cf", "5a5b5c", "mono", 0],
  ["nocturne", "Nocturne", "030001", "070102", "ffb4af", "ff8585", "ffa096", "d48883", "502426", "sans", 2],
  ["lagoon", "Lagoon", "041632", "0a2850", "e2faff", "5fffe2", "9cdeff", "afd4ef", "23608c", "sans", 26],
  ["field", "Field Notes", "e7e6cf", "faf7e6", "1e3928", "28552a", "81411b", "495e40", "a7b493", "serif", 4],
  ["broadcast", "Broadcast", "080f24", "141e40", "ffffff", "ffe982", "76dbff", "c2cef3", "395689", "sans", 2],
  ["ink", "Mono Ink", "ffffff", "ffffff", "101010", "000000", "202020", "333333", "171717", "mono", 0],
  ["aurora", "Aurora", "100d25", "201637", "fbf1ff", "dfb3ff", "80f9eb", "c9b9e8", "5f448c", "sans", 16],
  ["bauhaus", "Bauhaus", "f1e9d7", "fff9ed", "18181c", "a82b18", "103a9a", "4e4740", "18181c", "sans", 0],
  ["copper", "Copper", "1c1511", "2a201b", "fff1dd", "ffbd83", "91e0e5", "e2c3ad", "8a6245", "serif", 6],
].map(([id, name, bg, card, text, accent, rain, dim, line, font, radius]) => ({
  id, name, tokens: {
    '--bg': '#' + bg, '--card': '#' + card, '--light': '#' + text,
    '--lime': '#' + accent, '--rain': '#' + rain, '--dim': '#' + dim,
    '--line': '#' + line, '--round': radius + 'px',
    '--font': {
      mono: 'ui-monospace,"Liberation Mono",monospace',
      sans: 'system-ui,sans-serif',
      serif: 'Georgia,"Liberation Serif",serif'
    }[font]
  }
}));

export function applyTheme(root, theme) {
  // The original pixel display is the CSS default, including the live sky.
  if (theme.id === 'phosphor') {
    delete root.dataset.theme;
    for (const key of Object.keys(theme.tokens)) root.style.removeProperty(key);
  } else {
    root.dataset.theme = theme.id;
    for (const [key, value] of Object.entries(theme.tokens)) root.style.setProperty(key, value);
  }
}

export function applyMenuTheme(target, id) {
  const theme = themes.find(theme => theme.id === id) ?? themes[0];
  target.dataset.stationTheme = theme.id;
  for (const [key, value] of Object.entries(theme.tokens)) {
    target.style.setProperty('--sd-' + key.slice(2), value);
  }
  return theme;
}

export const layoutOptions = `
<optgroup label='Everyday'>
<option value='console' class='sd-full sd-enhanced'>Console</option>
<option value='classic' class='sd-legacy'>Classic</option>
<option value='pocket' class='sd-compact no-hourly no-daily no-history no-comparison sd-single'>Pocket</option>
<option value='wall' class='sd-wall sd-enhanced no-daily no-comparison sd-single'>Wall</option>
<option value='night' class='sd-night sd-enhanced no-hourly no-daily no-history no-comparison sd-single'>Nightstand</option>
</optgroup>
<optgroup label='Station'>
<option value='wind' class='sd-breeze sd-enhanced no-hourly no-daily no-comparison sd-single' data-metric='wind' data-period='day'>Wind</option>
<option value='rain' class='sd-rain sd-enhanced no-daily no-comparison sd-single' data-metric='rain' data-period='day'>Rain</option>
<option value='comfort' class='sd-comfort sd-enhanced no-hourly no-daily no-comparison sd-single' data-metric='temp' data-period='day'>Comfort</option>
<option value='storm' class='sd-storm sd-enhanced no-daily no-comparison sd-single' data-metric='wind' data-period='day'>Storm watch</option>
</optgroup>
<optgroup label='Forecast'>
<option value='hourly' class='sd-sky sd-enhanced no-daily no-history no-comparison sd-single'>Hourly</option>
<option value='days' class='sd-sky sd-enhanced no-hourly no-history no-comparison sd-dates sd-single'>Ten day</option>
<option value='models' class='sd-sky sd-enhanced no-daily no-history sd-single'>Model lab</option>
<option value='planner' class='sd-legacy no-history no-comparison sd-single'>Planner</option>
</optgroup>
<optgroup label='History'>
<option value='trends' class='sd-compact no-hourly no-daily no-comparison sd-single' data-metric='temp' data-period='day'>Trends</option>
<option value='week' class='sd-legacy no-hourly no-comparison sd-dates' data-metric='temp' data-period='week'>Week in review</option>
</optgroup>`;
