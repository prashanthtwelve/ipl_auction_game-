// REFERENCE ONLY (not imported). Exact DOM behaviour of the approved prototype.
// Match element ids, classes, text and order. Replace S/send with the real socket state.

function renderLobby(){
  $('lc').textContent=code.toUpperCase();
  var g=$('grid');g.textContent='';var n=0,mine=myTeam();
  TEAMS.forEach(function(t){
    var o=S.t[t[0]];if(o)n++;
    var b=document.createElement('button');b.className='tile'+(o?(o.id===me?' mine':' taken'):'');b.style.setProperty('--c',t[2]);
    var a=document.createElement('span');a.className='tc';a.textContent=t[0];
    var c=document.createElement('span');c.className='tn';c.textContent=t[1];
    var w=document.createElement('span');w.className='to';w.textContent=o?(o.id===me?o.name+' (you)':o.name):'Offline';
    b.appendChild(a);b.appendChild(c);b.appendChild(w);
    b.onclick=function(){send('claim',{team:t[0],id:me,name:nick})};
    g.appendChild(b);
  });
  $('ln').textContent=n+' of 10 online';
  $('go').hidden=!isHost;$('go').disabled=n<1||!mine;
  $('lw').textContent=isHost?(mine?'Start when your friends have claimed their teams.':'Claim a team first, then start.'):'Waiting for the host to start.';
}

function renderStage(){
  var pi=S.cp,p=P[pi],mine=myTeam();
  if(shown!==S.i){
    shown=S.i;$('av').innerHTML=av(pi,p);
    $('pname').textContent=p[0];$('trole').textContent=ROLE[p[1]];$('tnat').textContent=(p[2]==='IN'?'Indian':'Overseas')+(p[6]?' · '+p[6]:'');$('trate').textContent=p[7]?'Did not play':'Rating '+p[4];
    var st=$('stats');st.textContent='';
    LAB[p[1]].forEach(function(l,k){var d=document.createElement('div'),s=document.createElement('span'),b=document.createElement('b');s.textContent=l;b.textContent=p[5][k];d.appendChild(s);d.appendChild(b);st.appendChild(d)});
    $('base').textContent='Base '+fmt(p[3])+' · lot '+(S.i+1)+' of '+S.n;
    $('stamp').className='';
  }
  $('sr').textContent='Room '+code.toUpperCase();$('sm').textContent=mine?('You: '+mine+' · '+S.sq[mine].length+'/'+SQUAD):'Spectating';
  $('bid').textContent=fmt(S.bid);
  var bd=$('badge');
  if(S.lead){bd.textContent=S.lead;bd.style.background=TM[S.lead][2];bd.style.borderColor=TM[S.lead][2];bd.style.color=S.lead==='CSK'?'#1A1405':'#fff'}
  else{bd.textContent='–';bd.style.background='';bd.style.borderColor='';bd.style.color=''}
  $('tnum').textContent=S.sold?'':S.left;
  $('arc').setAttribute('stroke-dashoffset',String(201*(1-Math.max(0,Math.min(1,S.left/LOT_SECS)))));
  var talk='';
  if(S.sold){talk=S.sold.team?'Sold to '+S.sold.team+'. Next lot in '+S.hold+'…':'No bids. Next lot in '+S.hold+'…'}
  else if(!S.lead){talk='Who opens the bidding?'}
  else if(S.left<=2){talk='Going twice…'}
  else if(S.left<=4){talk='Going once…'}
  else{talk=S.lead+' leads at '+fmt(S.bid)}
  $('talk').textContent=talk;
  var btn=$('bidbtn');
  if(!mine){btn.textContent='Spectating';btn.disabled=true}
  else if(S.sold){btn.textContent='Sold';btn.disabled=true}
  else if(S.lead===mine){btn.textContent='You lead. Hold your nerve.';btn.disabled=true}
  else{var nx=S.lead?Math.round((S.bid+stepOf(S.bid))*100)/100:S.bid;btn.textContent='Bid '+fmt(nx);btn.disabled=false}
  var sp=$('stamp');
  if(S.sold){$('stxt').textContent=S.sold.team?'SOLD':'UNSOLD';$('ssub').textContent=S.sold.team?S.sold.team+' · '+fmt(S.sold.bid):'Back in the pool';sp.className='on'+(S.sold.team?'':' un')}
  renderLog();var sr=$('strip');sr.textContent='';
  TEAMS.forEach(function(t){
    var o=S.t[t[0]];if(!o)return;
    var c=document.createElement('div');c.className='chip'+(o.id===me?' me':'');c.style.setProperty('--c',t[2]);
    var b=document.createElement('b');b.textContent=t[0]+' · '+o.name;
    c.appendChild(b);c.appendChild(document.createTextNode(fmt(S.pu[t[0]])+' left · '+S.sq[t[0]].length+' bought'));
    sr.appendChild(c);
  });
}

function renderEnd2(){
  var box=$('sqs');box.textContent='';var rows=[];
  var IDEAL={WK:1,BAT:4,AR:2,BOWL:4};
  TEAMS.forEach(function(t){
    var o=S.t[t[0]];if(!o)return;
    var sq=S.sq[t[0]],c={WK:0,BAT:0,AR:0,BOWL:0},sum=0;
    sq.forEach(function(k){c[P[k][1]]++;sum+=P[k][4]});
    var match=0;for(var r in IDEAL)match+=Math.min(c[r],IDEAL[r]);
    var lack=SQUAD-match,bal=Math.max(0,50-8*lack);
    var avg=(sum+60*(SQUAD-sq.length))/SQUAD,q=40*Math.max(0,Math.min(1,(avg-60)/30));
    var bu=10*Math.max(0,Math.min(1,1-(S.pu[t[0]]-12)/60));
    rows.push({t:t,o:o,sq:sq,c:c,bal:bal,q:q,bu:bu,tot:bal+q+bu});
  });
  rows.sort(function(a,b){return b.tot-a.tot||b.q-a.q});
  if(!rows.length){box.textContent='No teams played.';return}
  lastRows=rows;showAwards();
  rows.forEach(function(x,i){
    var d=document.createElement('div');d.className='sq';d.style.setProperty('--c',x.t[2]);
    var h=document.createElement('h3');h.textContent=(i===0?'Winner: ':(i+1)+'. ')+x.t[0]+' · '+x.o.name+' · '+x.tot.toFixed(1)+' / 100';
    var s=document.createElement('p');s.textContent='Balance '+x.bal.toFixed(0)+'/50 · Quality '+x.q.toFixed(1)+'/40 · Budget '+x.bu.toFixed(1)+'/10';
    var m=document.createElement('p');m.textContent='Mix: '+x.c.WK+' keeper, '+x.c.BAT+' batters, '+x.c.AR+' all-rounders, '+x.c.BOWL+' bowlers';
    var n=document.createElement('p');n.textContent=x.sq.map(function(k){return P[k][0]}).join(', ')||'No players bought';
    d.appendChild(h);d.appendChild(s);d.appendChild(m);d.appendChild(n);box.appendChild(d);
  });
}
var lastRows=[],lastReact=0,EMO=["🔥","👏","😱","😂"];
(function(){var r=$('react');EMO.forEach(function(e){var b=document.createElement('button');b.className='em';b.textContent=e;b.setAttribute('aria-label','React '+e);b.onclick=function(){var n=Date.now();if(n-lastReact<400)return;lastReact=n;send('react',{e:e})};r.appendChild(b)})})();
on('react',function(d){if(!d||EMO.indexOf(d.e)<0)return;var f=document.createElement('span');f.className='fl';f.textContent=d.e;f.style.left=(10+Math.random()*80)+'%';$('fx').appendChild(f);setTimeout(function(){f.remove()},1700)});
on('chat',function(d){if(!d||typeof d.m!=='string')return;var l=$('clog'),p=document.createElement('div');p.className='cl';var b=document.createElement('b');b.textContent=String(d.n||'Player').slice(0,24)+': ';p.appendChild(b);p.appendChild(document.createTextNode(d.m.slice(0,120)));l.appendChild(p);while(l.children.length>40)l.removeChild(l.firstChild);l.scrollTop=l.scrollHeight});
function sendChat(){var i=$('cin'),m=i.value.trim();if(!m)return;var t=myTeam();send('chat',{n:(nick||'Player')+(t?' ('+t+')':''),m:m.slice(0,120)});i.value=''}
$('csend').onclick=sendChat;$('cin').addEventListener('keydown',function(e){if(e.key==='Enter')sendChat()});
function renderLog(){var b=$('blog');b.textContent='';var l=(S.lg||[]).slice().reverse();if(!l.length){b.textContent='No bids yet on this player.';return}l.forEach(function(x){var d=document.createElement('div');d.textContent=x[0]+' bid '+fmt(x[1]);b.appendChild(d)})}
function fair(i){return Math.max(0.3,(P[i][4]-55)*0.4)}
function showAwards(){
  var a=$('awards');a.textContent='';var sl=S.sl||[];if(!sl.length){a.textContent='No players were sold.';return}
  var bar=null,over=null,star=null;
  sl.forEach(function(x){var rpc=P[x[0]][4]/x[2],ov=x[2]-fair(x[0]);
    if(!bar||rpc>bar.v)bar={v:rpc,x:x};
    if(!over||ov>over.v)over={v:ov,x:x};
    if(!star||P[x[0]][4]>P[star[0]][4]||(P[x[0]][4]===P[star[0]][4]&&x[2]>star[2]))star=x});
  [['Best Bargain',bar.x],['Biggest Overspend',over.x],['Top Star Buy',star]].forEach(function(r){var x=r[1],d=document.createElement('div');d.className='sq';d.style.setProperty('--c',TM[x[1]][2]);var h=document.createElement('h3');h.textContent=r[0]+': '+P[x[0]][0];var p=document.createElement('p');p.textContent=x[1]+' paid '+fmt(x[2])+' for a player rated '+P[x[0]][4];d.appendChild(h);d.appendChild(p);a.appendChild(d)});
}
$('savecard').onclick=async function(){
  var note=$('cardnote');note.textContent='';if(!lastRows.length)return;
  var W=1080,H=300+lastRows.length*130+60,c=document.createElement('canvas');c.width=W;c.height=H;var g=c.getContext('2d');
  g.fillStyle='#07090F';g.fillRect(0,0,W,H);
  var gr=g.createRadialGradient(W/2,0,0,W/2,0,700);gr.addColorStop(0,'rgba(255,233,168,.28)');gr.addColorStop(1,'rgba(255,233,168,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  g.fillStyle='#FFE9A8';g.font='120px "Bebas Neue",Impact,sans-serif';g.fillText('AUCTION NIGHT',60,150);
  g.fillStyle='#9AA4BD';g.font='600 34px Manrope,Arial,sans-serif';g.fillText('Room '+code.toUpperCase()+' · Final standings',60,210);
  lastRows.forEach(function(x,i){var y=260+i*130;
    g.fillStyle=i===0?'#2A2412':'#121827';g.fillRect(60,y,960,110);
    g.fillStyle=x.t[2];g.fillRect(60,y,14,110);
    g.fillStyle=i===0?'#E8B84A':'#F3F0E6';g.font='80px "Bebas Neue",Impact,sans-serif';g.fillText(String(i+1),100,y+82);
    g.fillStyle='#F3F0E6';g.font='800 40px Manrope,Arial,sans-serif';g.fillText(x.t[0]+(i===0?'  WINNER':''),180,y+50);
    g.fillStyle='#9AA4BD';g.font='600 28px Manrope,Arial,sans-serif';g.fillText(x.o.name,180,y+90);
    g.fillStyle=i===0?'#E8B84A':'#F3F0E6';g.font='80px "Bebas Neue",Impact,sans-serif';g.textAlign='right';g.fillText(x.tot.toFixed(1),1000,y+82);g.textAlign='left'});
  var dl=null;try{dl=(window.claude&&window.claude.use)?await window.claude.use('downloads'):null}catch(e){dl=null}
  if(!dl){note.textContent='Saving is not available here. Take a screenshot of the standings instead.';return}
  c.toBlob(function(b){if(!b){note.textContent='Could not make the image.';return}dl.save({filename:'auction-results.png',data:b}).then(function(){note.textContent='Saved.'}).catch(function(e){if(!e||e.code!=='declined')note.textContent='Saving did not work here. Take a screenshot instead.'})},'image/png');
};

var lastRows=[],lastReact=0,EMO=["🔥","👏","😱","😂"];
(function(){var r=$('react');EMO.forEach(function(e){var b=document.createElement('button');b.className='em';b.textContent=e;b.setAttribute('aria-label','React '+e);b.onclick=function(){var n=Date.now();if(n-lastReact<400)return;lastReact=n;send('react',{e:e})};r.appendChild(b)})})();
on('react',function(d){if(!d||EMO.indexOf(d.e)<0)return;var f=document.createElement('span');f.className='fl';f.textContent=d.e;f.style.left=(10+Math.random()*80)+'%';$('fx').appendChild(f);setTimeout(function(){f.remove()},1700)});
on('chat',function(d){if(!d||typeof d.m!=='string')return;var l=$('clog'),p=document.createElement('div');p.className='cl';var b=document.createElement('b');b.textContent=String(d.n||'Player').slice(0,24)+': ';p.appendChild(b);p.appendChild(document.createTextNode(d.m.slice(0,120)));l.appendChild(p);while(l.children.length>40)l.removeChild(l.firstChild);l.scrollTop=l.scrollHeight});
function sendChat(){var i=$('cin'),m=i.value.trim();if(!m)return;var t=myTeam();send('chat',{n:(nick||'Player')+(t?' ('+t+')':''),m:m.slice(0,120)});i.value=''}
$('csend').onclick=sendChat;$('cin').addEventListener('keydown',function(e){if(e.key==='Enter')sendChat()});
function renderLog(){var b=$('blog');b.textContent='';var l=(S.lg||[]).slice().reverse();if(!l.length){b.textContent='No bids yet on this player.';return}l.forEach(function(x){var d=document.createElement('div');d.textContent=x[0]+' bid '+fmt(x[1]);b.appendChild(d)})}
function fair(i){return Math.max(0.3,(P[i][4]-55)*0.4)}
function showAwards(){
  var a=$('awards');a.textContent='';var sl=S.sl||[];if(!sl.length){a.textContent='No players were sold.';return}
  var bar=null,over=null,star=null;
  sl.forEach(function(x){var rpc=P[x[0]][4]/x[2],ov=x[2]-fair(x[0]);
    if(!bar||rpc>bar.v)bar={v:rpc,x:x};
    if(!over||ov>over.v)over={v:ov,x:x};
    if(!star||P[x[0]][4]>P[star[0]][4]||(P[x[0]][4]===P[star[0]][4]&&x[2]>star[2]))star=x});
  [['Best Bargain',bar.x],['Biggest Overspend',over.x],['Top Star Buy',star]].forEach(function(r){var x=r[1],d=document.createElement('div');d.className='sq';d.style.setProperty('--c',TM[x[1]][2]);var h=document.createElement('h3');h.textContent=r[0]+': '+P[x[0]][0];var p=document.createElement('p');p.textContent=x[1]+' paid '+fmt(x[2])+' for a player rated '+P[x[0]][4];d.appendChild(h);d.appendChild(p);a.appendChild(d)});
}
$('savecard').onclick=async function(){
  var note=$('cardnote');note.textContent='';if(!lastRows.length)return;
  var W=1080,H=300+lastRows.length*130+60,c=document.createElement('canvas');c.width=W;c.height=H;var g=c.getContext('2d');
  g.fillStyle='#07090F';g.fillRect(0,0,W,H);
  var gr=g.createRadialGradient(W/2,0,0,W/2,0,700);gr.addColorStop(0,'rgba(255,233,168,.28)');gr.addColorStop(1,'rgba(255,233,168,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  g.fillStyle='#FFE9A8';g.font='120px "Bebas Neue",Impact,sans-serif';g.fillText('AUCTION NIGHT',60,150);
  g.fillStyle='#9AA4BD';g.font='600 34px Manrope,Arial,sans-serif';g.fillText('Room '+code.toUpperCase()+' · Final standings',60,210);
  lastRows.forEach(function(x,i){var y=260+i*130;
    g.fillStyle=i===0?'#2A2412':'#121827';g.fillRect(60,y,960,110);
    g.fillStyle=x.t[2];g.fillRect(60,y,14,110);
    g.fillStyle=i===0?'#E8B84A':'#F3F0E6';g.font='80px "Bebas Neue",Impact,sans-serif';g.fillText(String(i+1),100,y+82);
    g.fillStyle='#F3F0E6';g.font='800 40px Manrope,Arial,sans-serif';g.fillText(x.t[0]+(i===0?'  WINNER':''),180,y+50);
    g.fillStyle='#9AA4BD';g.font='600 28px Manrope,Arial,sans-serif';g.fillText(x.o.name,180,y+90);
    g.fillStyle=i===0?'#E8B84A':'#F3F0E6';g.font='80px "Bebas Neue",Impact,sans-serif';g.textAlign='right';g.fillText(x.tot.toFixed(1),1000,y+82);g.textAlign='left'});
  var dl=null;try{dl=(window.claude&&window.claude.use)?await window.claude.use('downloads'):null}catch(e){dl=null}
  if(!dl){note.textContent='Saving is not available here. Take a screenshot of the standings instead.';return}
  c.toBlob(function(b){if(!b){note.textContent='Could not make the image.';return}dl.save({filename:'auction-results.png',data:b}).then(function(){note.textContent='Saved.'}).catch(function(e){if(!e||e.code!=='declined')note.textContent='Saving did not work here. Take a screenshot instead.'})},'image/png');
};
