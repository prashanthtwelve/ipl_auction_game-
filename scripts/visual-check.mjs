import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = process.env.VISUAL_URL || 'http://localhost:3104';
const out = new URL('../docs/screenshots/visual-pass/', import.meta.url);
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const issues = [];
async function capture(page, name) {
  await page.screenshot({ path: fileURLToPath(new URL(`${name}-${page.viewportSize().width}.png`, out)), fullPage: false });
  const result = await page.evaluate(() => {
    const view = innerWidth;
    const header = document.querySelector('#nav');
    const tabs = [...header.querySelectorAll('button')].filter(el => getComputedStyle(el).display !== 'none');
    const y = tabs[0]?.getBoundingClientRect().top;
    const overflowing = [...document.querySelectorAll('body *')].filter(el => {
      const cs = getComputedStyle(el), rect = el.getBoundingClientRect();
      if (cs.display === 'none' || cs.visibility === 'hidden' || rect.width === 0) return false;
      if (el.closest('[hidden]')) return false;
      if (el.id === 'app' || el.closest('[style*="overflow-x"]') || el.closest('.nav')) return false;
      return rect.right > view - 15 && rect.left < view - 15;
    }).slice(0, 8).map(el => `${el.tagName.toLowerCase()}#${el.id}.${el.className}`);
    const narrow = [...document.querySelectorAll('.card,.row,.rr,.sq,.pr,.tile')].filter(el => {
      const r=el.getBoundingClientRect(); return r.width>0 && r.width<190 && (el.textContent||'').trim().split(/\s+/).length>3;
    }).slice(0, 8).map(el => `${el.tagName.toLowerCase()}#${el.id}.${el.className}`);
    return {scroll:document.documentElement.scrollWidth, width:view, header:header.getBoundingClientRect().width, tabs:tabs.map(el=>el.getBoundingClientRect().top-y), overflowing, narrow};
  });
  if (result.scroll > result.width || result.header < Math.min(result.width - 32, 1120) || result.tabs.some(n=>Math.abs(n)>1) || result.overflowing.length || result.narrow.length) issues.push({name, ...result});
  console.log(name, page.viewportSize().width, JSON.stringify(result));
}
for (const width of [390,1280]) {
  const context = await browser.newContext({viewport:{width,height:width===390?844:800}});
  const host = await context.newPage();
  await host.goto(base);
  await capture(host,'start-empty');
  await host.locator('#mk').click(); await capture(host,'start-nickname-error');
  await host.locator('#nick').fill('Aarav'); await host.locator('#jn').click(); await capture(host,'start-code-error');
  await host.locator('#nrules').click(); await capture(host,'rules');
  await host.locator('#nteams').click(); await capture(host,'teams');
  await host.locator('#npl').click(); await capture(host,'players-top');
  await host.locator('#psearch').fill('impossible-player-name'); await capture(host,'players-empty-search');
  await host.locator('#psearch').fill(''); await host.locator('.prow').first().click(); await capture(host,'players-expanded');
  await host.locator('#nhome').click(); await host.locator('#nick').fill('Aarav'); await host.locator('#mk').click();
  await host.locator('#lobby').waitFor({state:'visible'}); await capture(host,'lobby-empty');
  const returning = await context.newPage(); await returning.goto(base); await returning.locator('#returning').waitFor({state:'visible'}); await capture(returning,'start-returning'); await returning.close();
  const code = (await host.locator('#roomdisplay').innerText()).trim();
  const guestContext = await browser.newContext({viewport:{width,height:width===390?844:800}});
  const guest = await guestContext.newPage(); await guest.goto(`${base}/?room=${code}`); await capture(guest,'start-invite');
  await guest.locator('#nick').fill('Meera'); await guest.locator('#jn').click(); await guest.locator('#lobby').waitFor({state:'visible'});
  await capture(host,'lobby-partly-filled');
  await host.locator('.tile.free').first().click(); await host.locator('#rdy').waitFor({state:'visible'}); await capture(host,'lobby-holding-team');
  await guest.locator('.tile.free').first().click(); await guest.locator('#rdy').waitFor({state:'visible'}); await host.locator('#rdy').click(); await guest.locator('#rdy').click();
  await host.locator('#rdy[aria-pressed="true"]').waitFor();
  await capture(host,'lobby-everyone-ready');
  await host.locator('#go').click(); await host.locator('#stage').waitFor({state:'visible'});
  await capture(host,'auction-live');
  await host.locator('#pause').click(); await host.locator('#pause[aria-label="Resume"]').waitFor(); await capture(host,'auction-paused');
  await host.locator('#pause').click(); await host.locator('#removeplayer').click(); await host.locator('#removeledger').scrollIntoViewIfNeeded(); await capture(host,'auction-remove-list');
  await host.locator('#removeplayer').click(); await host.locator('#exitgame').click(); await host.locator('#leave').scrollIntoViewIfNeeded(); await capture(host,'auction-exit-confirm');
  await host.locator('#leave button').first().click().catch(()=>{});
  await host.locator('#bidbtn').click().catch(()=>{});
  await host.locator('#stamp.on').waitFor({timeout:12000}).catch(()=>{}); await capture(host,'auction-sold-or-unsold');
  await host.locator('#nteams').click(); await capture(host,'teams-in-game');
  await host.locator('#nrules').click(); await capture(host,'rules-in-game');
  await host.locator('#nauction').click();
  await host.locator('#end').waitFor({state:'visible',timeout:45000}).catch(()=>{});
  if (await host.locator('#end').isVisible()) await capture(host,'results');
  await guestContext.close(); await context.close();
}
await browser.close();
if (issues.length) { console.error(JSON.stringify(issues,null,2)); process.exitCode=1; }
