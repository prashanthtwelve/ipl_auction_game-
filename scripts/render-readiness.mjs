import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';

const port=3127, base=`http://127.0.0.1:${port}`;
const child=spawn(process.execPath,['server/index.js'],{
  cwd:process.cwd(),env:{...process.env,NODE_ENV:'production',PORT:String(port),TEST_POOL:'',FAST:''},stdio:['ignore','pipe','pipe']
});
let output='';child.stdout.on('data',chunk=>output+=chunk);child.stderr.on('data',chunk=>output+=chunk);
async function ready(){for(let i=0;i<50;i++){if(child.exitCode!==null)throw Error('Production process exited before readiness');try{const response=await fetch(`${base}/health`);if(response.ok)return response;}catch{}await new Promise(resolve=>setTimeout(resolve,100));}throw Error('Production health endpoint did not respond');}
try{
  const health=await (await ready()).json();
  if(health.status!=='ok')throw Error('Health status is not ok');
  const page=await fetch(base);const html=await page.text();
  if(!page.ok||!html.includes('Auction Night'))throw Error('Production HTML was not served');
  const asset=html.match(/src="(\/assets\/[^\"]+\.js)"/);
  if(!asset||(await fetch(base+asset[1])).status!==200)throw Error('Production JavaScript asset was not served');
  const socket=io(base,{transports:['websocket'],auth:{deviceSecret:randomUUID()},extraHeaders:{Origin:base},reconnection:false});
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Socket.IO WebSocket timeout')),5000);socket.once('connect',()=>{clearTimeout(timeout);resolve();});socket.once('connect_error',error=>{clearTimeout(timeout);reject(error);});});
  socket.disconnect();
  console.log(`Production readiness passed: PORT ${port}, /health, HTML, JS asset, same-origin Socket.IO WebSocket.`);
}catch(error){console.error(error.message);process.exitCode=1;}
finally{child.kill();}
