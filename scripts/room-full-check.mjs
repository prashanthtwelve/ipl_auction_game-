import { chromium } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const base = process.env.VISUAL_URL || 'http://localhost:3104';
const browser = await chromium.launch();
const clients = [];
try {
  const host = await browser.newPage({viewport:{width:390,height:844}});
  await host.goto(base);
  await host.locator('#nick').fill('Host');
  await host.locator('#mk').click();
  await host.locator('#lobby').waitFor({state:'visible'});
  const code = (await host.locator('#roomdisplay').innerText()).trim();
  for (let i=0;i<29;i++) {
    const socket=io(base,{transports:['websocket'],auth:{deviceSecret:randomUUID()},extraHeaders:{Origin:base}});
    clients.push(socket);
    await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('connect_error',reject);});
    const result=await new Promise(resolve=>socket.emit('room:join',{code,nickname:`Guest${i}`,clientId:randomUUID()},resolve));
    if (!result?.ok) throw Error(`Guest ${i} could not join: ${result?.reason}`);
  }
  const viewer = await browser.newPage({viewport:{width:390,height:844}});
  await viewer.goto(`${base}/?room=${code}`);
  await viewer.locator('#nick').fill('Overflow');
  await viewer.locator('#jn').click();
  await viewer.locator('#hs').getByText('Room is full.').waitFor();
  const path = size => fileURLToPath(new URL(`../docs/screenshots/visual-pass/start-room-full-${size}.png`,import.meta.url));
  await viewer.screenshot({path:path(390),fullPage:false});
  await viewer.setViewportSize({width:1280,height:800});
  await viewer.screenshot({path:path(1280),fullPage:false});
  console.log('Verified room-full error with 30 connected clients at 390×844 and 1280×800.');
} finally {
  for (const client of clients) client.disconnect();
  await browser.close();
}
