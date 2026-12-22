// Local QA host: run from any directory, then use the printed loopback URL.
// Browser uses actual StageRenderer, and never connects to a real agent workspace.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = resolve(process.env.BOT_WORLD_QA_ROOT ?? fileURLToPath(new URL('../', import.meta.url)));
const html = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Bot World 地图验证</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/tools/map-preview.css"><canvas></canvas><script type="module" src="/tools/map-preview.ts"></script></html>';
const replyHtml='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Bot World Reply QA (mock only)</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/shared/styles.css"><script type="module" src="/tools/live-reply-fixture.ts"></script><body></body></html>';
const csp = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src blob:; worker-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';";
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname);
    if (path === '/reply-check/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp }); return res.end(replyHtml); }
    if (path === '/preview/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp }); return res.end(html); }
    if (!/^\/(assets\/[\w./-]+\.(png|jpg|webp)|(?:shared|src|editor)\/[\w./-]+\.ts|tools\/(?:map-preview\.(?:ts|css)|live-reply-fixture\.ts)|shared\/vendor\/pdfjs\/pdf(?:\.worker)?\.min\.mjs|shared\/styles\.css|editor\/index\.html)$/.test(path)) {
      res.writeHead(404); return res.end('not found');
    }
    const file = resolve(root, '.' + path);
    if (!file.startsWith(root + sep)) { res.writeHead(404); return res.end('not found'); }
    const bytes = await readFile(file);
    if (file.endsWith('.ts')) {
      const js = stripTypeScriptTypes(bytes.toString('utf8'), { mode: 'transform' });
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      return res.end(js);
    }
    res.writeHead(200, { 'Content-Type': file.endsWith('.mjs') ? 'application/javascript' : file.endsWith('.jpg') ? 'image/jpeg' : file.endsWith('.webp') ? 'image/webp' : file.endsWith('.css') ? 'text/css' : file.endsWith('.html') ? 'text/html' : 'image/png' });
    return res.end(bytes);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
server.listen(Number(process.env.PORT || 0), '127.0.0.1', () => console.log(`http://127.0.0.1:${server.address().port}/preview/`));
