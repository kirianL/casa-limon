// Renders public/og.jpg (1200x630) directly from the real live hero scene
// in sunset mode, with the Casa Limón house-and-sun logo and centered headline
// "Limón no se corre. Se camina." above the Caribbean horizon.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { chromium } = require('../_research/node_modules/playwright');

const DIST = path.resolve('dist');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

const srv = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let fp = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!fs.existsSync(fp)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});

await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  args: ['--no-sandbox', '--disable-gpu-sandbox'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`${base}/?sky=sunset`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(450);

  // Restyle the live hero cleanly into a centered 1200x630 OpenGraph poster
  await page.evaluate(() => {
    const hero = document.querySelector('.hero');
    const head = document.querySelector('.head');
    const copy = document.querySelector('.a-hero-copy');
    const pitch = document.querySelector('.pitch');
    const lake = document.querySelector('.a-lake');
    const menu = document.querySelector('.menu');
    const sub = document.querySelector('.subtitle');
    const h1 = document.querySelector('.pitch h1');

    if (menu) menu.style.display = 'none';
    if (sub) {
      sub.textContent = 'Guía de campo del Caribe costarricense';
      sub.style.cssText = 'margin: 14px auto 0; text-align: center; font-size: 20px; opacity: 0.92; max-width: 680px;';
    }
    if (hero) {
      hero.style.cssText = 'position: relative; width: 1200px; height: 630px; min-height: 630px; max-height: 630px; padding: 0; overflow: hidden; display: flex; flex-direction: column; align-items: center; background: #1B3F6B;';
    }
    if (head) {
      head.style.cssText = 'width: 100%; justify-content: center; padding: 48px 0 12px; margin: 0;';
    }
    const logo = document.querySelector('.logo');
    if (logo) logo.style.cssText = 'gap: 14px; font-size: 28px;';
    const logoSvg = document.querySelector('.cl-logo');
    if (logoSvg) logoSvg.style.cssText = 'width: 48px; height: 48px;';
    if (copy) {
      copy.style.cssText = 'width: 100%; padding: 8px 40px 0; text-align: center; z-index: 2;';
    }
    if (pitch) {
      pitch.style.cssText = 'width: 100%; align-items: center; text-align: center; margin: 0 auto;';
    }
    if (h1) {
      h1.style.cssText = 'font-size: 62px; line-height: 1.05; max-width: 18ch; text-align: center; margin: 0 auto; color: #fefefe;';
    }
    if (lake) {
      lake.style.cssText = 'position: absolute; left: 0; right: 0; bottom: 0; height: 310px; width: 1200px;';
    }
  });

  await page.waitForTimeout(350);
  const pngBuf = await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await sharp(pngBuf).jpeg({ quality: 90, mozjpeg: true }).toFile('public/og.jpg');
  console.log('public/og.jpg generated (1200x630)');
} finally {
  await browser.close();
  srv.close();
}
