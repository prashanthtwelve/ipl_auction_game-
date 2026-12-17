import { chromium, expect } from '@playwright/test';

const base=process.env.VISUAL_URL||'http://localhost:3104';
const browser=await chromium.launch();
try {
  const a=await browser.newContext(),b=await browser.newContext();
  const host=await a.newPage(),guest=await b.newPage();
  await host.goto(base); await host.locator('#nick').fill('Host'); await host.locator('#mk').click();
  await host.locator('#lobby').waitFor({state:'visible'});
  const code=(await host.locator('#roomdisplay').innerText()).trim();
  await guest.goto(`${base}/?room=${code}`); await guest.locator('#nick').fill('Guest'); await guest.locator('#jn').click();
  await guest.locator('#lobby').waitFor({state:'visible'});
  await host.locator('.tile.free').first().click(); await host.locator('#rdy').waitFor({state:'visible'});
  await guest.locator('.tile.free').first().click(); await guest.locator('#rdy').waitFor({state:'visible'});
  await host.locator('#rdy').click(); await guest.locator('#rdy').click();
  await host.locator('#go:not([disabled])').click(); await host.locator('#stage').waitFor({state:'visible'}); await guest.locator('#stage').waitFor({state:'visible'});
  await expect(host.locator('#pname')).toHaveText(await guest.locator('#pname').innerText());
  await host.locator('#pause').click();
  await expect(guest.locator('#talk')).toContainText('Paused');
  const before=await guest.locator('#tnum').innerText(); await guest.waitForTimeout(1100);
  await expect(guest.locator('#tnum')).toHaveText(before);
  await host.locator('#pause').click();
  await host.locator('#bidbtn:not([disabled])').click();
  await expect(guest.locator('#leadername')).toContainText('Host');
  await expect(host.locator('#leadername')).toContainText('Host');
  const first=await host.locator('#bid').innerText(); await expect(guest.locator('#bid')).toHaveText(first);
  await guest.locator('#bidbtn:not([disabled])').click();
  await expect(host.locator('#leadername')).toContainText('Guest');
  await expect(guest.locator('#leadername')).toContainText('Guest');
  const second=await guest.locator('#bid').innerText(); await expect(host.locator('#bid')).toHaveText(second);
  if(first===second)throw Error(`Counterbid did not increase the price: first=${first}, second=${second}, lot=${await host.locator('#lotlabel').innerText()}`);
  await guest.reload(); await guest.locator('#rejoin').click(); await guest.locator('#stage').waitFor({state:'visible'});
  await host.locator('#end').waitFor({state:'visible',timeout:45000}); await guest.locator('#end').waitFor({state:'visible',timeout:45000});
  const normalize=text=>text.replace(/\s+/g,'');
  if(normalize(await host.locator('#winner').innerText())!==normalize(await guest.locator('#winner').innerText()))throw Error('Final winner differs across browsers');
  console.log('Two independent browser contexts verified: room creation, joining, team selection, ready, synchronized lot/bids, frozen pause clock, resume, counterbid, reconnect, and matching final results.');
} finally {await browser.close();}
