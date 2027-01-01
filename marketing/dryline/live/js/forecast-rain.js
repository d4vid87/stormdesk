const RAIN = ':is(.rain,.showers,.storm) .sf-rainfall';
const FRAME_MS = 30;
const DRAW_SCALE = 2 / 3;
const FLASH_MS = 135;

export function initForecastRain(grid, desk) {
  if (!(window.__WD_SOFTWARE_RENDERER || window.__WD_LINUX_WEBKIT) || !window.IntersectionObserver || !window.ResizeObserver) return;
  const panel = grid.parentElement;
  const root = document.documentElement;
  const layer = document.createElement('div');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  layer.id = 'forecast-rain';
  layer.hidden = true;
  layer.setAttribute('aria-hidden', 'true');
  layer.append(canvas);
  panel.append(layer);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, dirty = true, raf = 0, lastDraw = -Infinity, patches = [];
  let storms = [], litStorm;
  const requestFrame = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const invalidate = () => { dirty = true; requestFrame(); };

  function measure() {
    const {motion, motionRenderer, palette} = root.dataset;
    const enabled = visible && !reduced.matches && palette !== 'eink' && motion === 'full'
      && motionRenderer === 'limited' && !root.hasAttribute('data-gauges-paused')
      && desk.classList.contains('outlook-view');
    patches = enabled ? [...grid.querySelectorAll(RAIN)].map(rain => {
      let x = rain.offsetLeft, y = rain.offsetTop;
      // Layout offsets keep the drop bounds steady while the cards' entrance transforms finish.
      for (let parent = rain.offsetParent; parent && parent !== panel; parent = parent.offsetParent) {
        x += parent.offsetLeft + parent.clientLeft;
        y += parent.offsetTop + parent.clientTop;
      }
      return {x, y, w: rain.offsetWidth, h: rain.offsetHeight, storm: !!rain.closest('.storm')};
    }).filter(({w, h}) => w && h) : [];
    layer.hidden = !patches.length;
    grid.toggleAttribute('data-rain-motion', !layer.hidden);
    storms = layer.hidden ? [] : grid.querySelectorAll('.daycard[data-sky="storm"]');
    if (layer.hidden) {
      lightStorm();
      return;
    }
    const left = Math.min(...patches.map(p => p.x));
    const top = Math.min(...patches.map(p => p.y));
    const width = Math.max(...patches.map(p => p.x + p.w)) - left;
    const height = Math.max(...patches.map(p => p.y + p.h)) - top;
    Object.assign(layer.style, {left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px'});
    patches.forEach(p => { p.x -= left; p.y -= top; });
    canvas.width = Math.ceil(width * DRAW_SCALE);
    canvas.height = Math.ceil(height * DRAW_SCALE);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.fillStyle = '#70d5fa';
    lastDraw = -Infinity;
  }

  function lightStorm(next) {
    if (next === litStorm) return;
    litStorm?.removeAttribute('data-storm-lit');
    litStorm = next;
    next?.setAttribute('data-storm-lit', '');
  }

  // One low-resolution surface avoids repainting one WebKit layer for each drop.
  function frame(now) {
    raf = 0;
    if (dirty) { dirty = false; measure(); }
    if (layer.hidden) return;
    if (now - lastDraw >= FRAME_MS) {
      lastDraw = now;
      if (storms.length) {
        // Keep the flash short and stagger storm days so only one bolt lights at a time.
        const spacing = Math.max(350, 1800 / storms.length);
        const slot = Math.floor(now / spacing);
        lightStorm(now - slot * spacing < FLASH_MS ? storms[slot % storms.length] : undefined);
      } else {
        lightStorm();
      }
      ctx.clearRect(0, 0, canvas.width / DRAW_SCALE, canvas.height / DRAW_SCALE);
      for (const {x, y, w, h, storm} of patches) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        for (let i = 0; i < 3; i++) {
          if (storm && i === 1) continue; // Leave the center clear for lightning.
          const phase = ((now + (3 - i) * 400) % 1200) / 1200;
          ctx.save();
          ctx.translate(x + w * (.12 + .3 * i) + 3 - 8 * phase, y - 12 + 42 * phase);
          ctx.rotate(17 * Math.PI / 180);
          ctx.globalAlpha = Math.min(1, phase * 5, (1 - phase) * 5);
          ctx.beginPath();
          ctx.roundRect(0, 0, 3, 11, 1.5);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }
    requestFrame();
  }

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; invalidate(); }).observe(grid);
  new ResizeObserver(invalidate).observe(grid);
  const changes = new MutationObserver(records => {
    if (records.some(record => record.type === 'attributes' || record.target === grid)) invalidate();
  });
  changes.observe(grid, {subtree: true, childList: true, attributes: true, attributeFilter: ['data-sky']});
  changes.observe(root, {attributes: true, attributeFilter: ['data-motion', 'data-motion-renderer', 'data-palette', 'data-gauges-paused']});
  changes.observe(desk, {attributes: true, attributeFilter: ['class']});
  reduced.addEventListener('change', invalidate);
}
