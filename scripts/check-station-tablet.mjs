import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const directory = mkdtempSync(join(tmpdir(), 'station-tablet-'))
const fixture = join(directory, 'forecast.html')
const stylesheet = new URL('../site/station/weather.css', import.meta.url)

function panel(id, width) {
  return `<section id="${id}" class="daily" style="box-sizing:content-box;width:${width}px;zoom:1.35">
    <div class="day"><b>Today <small>Dec 31</small></b><span class="condition"><svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="currentColor"/></svg><span>Sunny</span></span><span>0%</span><div class="temps">42° / 58°</div></div>
  </section>`
}

function measure() {
  return Array.from(document.querySelectorAll('section'), section => {
    const label = section.querySelector('b')
    const small = label.querySelector('small')
    const range = document.createRange()
    range.selectNodeContents(small)
    const date = range.getBoundingClientRect()
    range.selectNodeContents(label.firstChild)
    const weekday = range.getBoundingClientRect()
    const icon = section.querySelector('svg').getBoundingClientRect()
    const style = getComputedStyle(label)
    return {
      id: section.id, date, weekday, icon, text: small.textContent,
      lineHeight: parseFloat(style.lineHeight) / parseFloat(style.fontSize)
    }
  })
}

function check(viewport, panels) {
  writeFileSync(fixture, `<!doctype html><meta charset="utf-8">
    <link rel="stylesheet" href="${stylesheet}">
    <body class="station">${panels.join('')}
    <script>document.body.textContent = JSON.stringify((${measure})())</script></body>`)
  const output = execFileSync(process.env.CHROME || 'chromium', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--disable-background-networking', '--dump-dom', `--window-size=${viewport},768`,
    pathToFileURL(fixture).href
  ], { encoding: 'utf8', timeout: 30000 })
  const rows = JSON.parse(output.match(/<body class="station">([^<]+)<\/body>/)[1])
  assert.equal(rows.length, panels.length)
  for (const { id, date, weekday, icon, text, lineHeight } of rows) {
    const context = `${viewport}px viewport, ${id}`
    assert.ok(date.right <= icon.left, `${context}: date ends at ${date.right}, icon starts at ${icon.left}`)
    assert.equal(text, 'Dec 31')
    for (const bounds of [weekday, date, icon]) {
      assert.ok(bounds.width > 0 && bounds.height > 0, context)
      assert.ok(bounds.left >= 0 && bounds.right <= viewport && bounds.top >= 0 && bounds.bottom <= 768, context)
    }
    const center = bounds => bounds.top + bounds.height / 2
    if (id === 'wide') {
      assert.ok(weekday.right <= date.left, context)
      assert.ok(Math.abs(center(date) - center(weekday)) < weekday.height / 2, context)
    } else {
      assert.ok(Math.abs(date.left - weekday.left) < 1, context)
      assert.ok(center(date) > center(weekday), context)
      assert.ok(Math.abs(lineHeight - 1.2) < 0.01, context)
    }
  }
}

try {
  check(1024, [panel('tablet', 380), panel('boundary', 480)])
  check(1600, [panel('tablet', 380), panel('wide', 640)])
} finally {
  rmSync(directory, { recursive: true, force: true })
}
