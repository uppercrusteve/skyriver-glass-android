#!/usr/bin/env node
/**
 * cf-probe.mjs — inspect the app's WebView live while a Cloudflare challenge is on screen.
 *
 * Usage:
 *   1. adb forward tcp:9333 localabstract:webview_devtools_remote_$(adb shell pidof com.skyriver.glass)
 *   2. node tools/cf-probe.mjs [port]
 *
 * It reports, without clicking anything:
 *   - the page URL/title and every iframe (Cloudflare Turnstile is cross-origin),
 *   - which element is on top at the centre of each CF iframe (a `__gls-*` hit means
 *     the glass layer is blocking the widget; an IFRAME hit means taps reach Cloudflare),
 *   - overlay version/theme, and whether the CF interstitial markup is present.
 */
const port = Number(process.argv[2] || 9333);
const expr = `(() => {
  const iframes = Array.from(document.querySelectorAll('iframe')).map(f => {
    const r = f.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const stack = (document.elementsFromPoint(cx, cy) || []).map(e =>
      e.tagName + (e.id ? '#' + e.id : '') +
      (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : ''));
    return { src: (f.src || '').slice(0, 120), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), stack };
  });
  const rootEl = document.querySelector('.__gls-root');
  const bar = document.querySelector('.__gls-bar');
  return JSON.stringify({
    url: location.href,
    title: document.title,
    cfMarkup: !!document.querySelector('#challenge-form, #challenge-running, [id^="cf-chl"]'),
    glass: window.__glass ? window.__glass.__version : null,
    theme: rootEl && rootEl.getAttribute('data-gls-theme'),
    bar: bar ? (() => { const r = bar.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })() : null,
    iframes
  }, null, 1);
})()`;

const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const pages = list.filter(t => t.type === 'page' && /^https?:/.test(t.url));
if (!pages.length) { console.error('No page targets behind this port. Is the app in the foreground?'); process.exit(1); }

const ws = new WebSocket(pages[0].webSocketDebuggerUrl);
ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
ws.onmessage = ev => {
  const msg = JSON.parse(ev.data);
  if (msg.id !== 1) return;
  if (msg.result?.exceptionDetails) console.error('Evaluation failed:', msg.result.exceptionDetails.exception?.description);
  else console.log(msg.result?.result?.value ?? JSON.stringify(msg.result));
  ws.close();
  process.exit(0);
};
ws.onerror = e => { console.error('WS error:', e.message); process.exit(2); };
setTimeout(() => { console.error('timeout'); process.exit(3); }, 8000);
