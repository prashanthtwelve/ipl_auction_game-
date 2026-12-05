// Copied verbatim from the approved prototype. Do not change values.
export var TEAMS=[["CSK","Chennai","#F5C400"],["MI","Mumbai","#1B8FE0"],["RCB","Bengaluru","#D4202A"],["KKR","Kolkata","#5B2E91"],["DC","Delhi","#2D4DA8"],["SRH","Hyderabad","#F26A21"],["RR","Rajasthan","#E8368F"],["PBKS","Punjab","#FF6B7A"],["GT","Gujarat","#3C6E71"],["LSG","Lucknow","#1FBF9F"]];
export var TM={};TEAMS.forEach(function(t){TM[t[0]]=t});

export var LAB={BAT:["Innings","Runs","Strike rate","Sixes"],BOWL:["Matches","Wickets","Economy","Average"],AR:["Matches","Runs","Wickets","Economy"],WK:["Innings","Runs","Strike rate","Sixes"]};
export var ROLE={BAT:"Batsman",BOWL:"Bowler",AR:"All-rounder",WK:"Wicketkeeper"};

export function fmt(n){return '₹'+n.toFixed(2)+' Cr'}

export function av(i,p){
  var sk=["#E0AC82","#C68B5E","#A56B43","#8A5636"][i%4],hair=["#1B1B1B","#2B1A10","#3A2414"][i%3];
  var jc={WK:"#E8B84A",BAT:"#2D6FD6",BOWL:"#D6343B",AR:"#1FA67A"}[p[1]],r=p[1];
  var beard=i%2?'<path d="M58 88 Q80 124 102 88 Q102 108 80 112 Q58 108 58 88Z" fill="'+hair+'"/>':'';
  var top=i%3===0?'<path d="M54 74 Q54 44 80 44 Q106 44 106 74Z" fill="'+jc+'"/><rect x="48" y="72" width="64" height="6" rx="3" fill="rgba(0,0,0,.35)"/>':'<path d="M56 76 Q58 46 80 46 Q102 46 104 76 Q96 60 80 60 Q64 60 56 76Z" fill="'+hair+'"/>';
  var glove=r==="WK"?'<ellipse cx="26" cy="150" rx="14" ry="17" fill="#fff" stroke="#B4B2A9"/><ellipse cx="134" cy="150" rx="14" ry="17" fill="#fff" stroke="#B4B2A9"/>':'';
  var bat=(r==="BAT"||r==="AR")?'<g transform="rotate(22 34 150)"><rect x="28" y="112" width="13" height="48" rx="5" fill="#D9B27C"/><rect x="32" y="158" width="5" height="16" fill="#6B4A2B"/></g>':'';
  var ball=(r==="BOWL"||r==="AR")?'<circle cx="128" cy="152" r="12" fill="#C8202B"/><path d="M119 147 Q128 152 137 147" stroke="#fff" fill="none" stroke-width="1.6"/>':'';
  return '<svg viewBox="0 0 160 180" role="img" aria-label="Player avatar"><rect width="160" height="180" rx="16" fill="#1A2238"/><rect x="72" y="98" width="16" height="22" fill="'+sk+'"/><path d="M14 180 Q18 126 80 118 Q142 126 146 180Z" fill="'+jc+'"/><path d="M64 122 L80 142 L96 122Z" fill="#1A2238"/><ellipse cx="80" cy="82" rx="25" ry="29" fill="'+sk+'"/>'+beard+top+'<circle cx="71" cy="84" r="2.5" fill="#1B1B1B"/><circle cx="89" cy="84" r="2.5" fill="#1B1B1B"/><path d="M72 97 Q80 103 88 97" stroke="#1B1B1B" fill="none" stroke-width="2" stroke-linecap="round"/>'+glove+bat+ball+'</svg>';
}

export var EMO=["\ud83d\udd25","\ud83d\udc4f","\ud83d\ude31","\ud83d\ude02"];

