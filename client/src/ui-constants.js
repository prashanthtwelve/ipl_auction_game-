import { COLORS } from "./theme.js";
// Approved catalogue palette; values are centralized in theme.js.
export var TEAMS=[["CSK","Chennai",COLORS.CSK],["MI","Mumbai",COLORS.MI],["RCB","Bengaluru",COLORS.RCB],["KKR","Kolkata",COLORS.KKR],["DC","Delhi",COLORS.DC],["SRH","Hyderabad",COLORS.SRH],["RR","Rajasthan",COLORS.RR],["PBKS","Punjab",COLORS.PBKS],["GT","Gujarat",COLORS.GT],["LSG","Lucknow",COLORS.LSG]];
export var TM={};TEAMS.forEach(function(t){TM[t[0]]=t});

export var LAB={BAT:["Innings","Runs","Strike rate","Sixes"],BOWL:["Matches","Wickets","Economy","Average"],AR:["Matches","Runs","Wickets","Economy"],WK:["Innings","Runs","Strike rate","Sixes"]};
export var ROLE={BAT:"Batsman",BOWL:"Bowler",AR:"All-rounder",WK:"Wicketkeeper"};

export function fmt(n){return '₹'+n.toFixed(2)+' Cr'}

export var ROLE_COLOR={WK:COLORS.mute,BAT:COLORS.mute,BOWL:COLORS.mute,AR:COLORS.mute};
function esc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function textOn(hex){var n=parseInt(String(hex).slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255;return (0.299*r+0.587*g+0.114*b)/255>0.6?COLORS.ink:COLORS.paper}
// Jersey plate. p = [name, role, nationality]. teamColor = hex string or falsy (then the role color is used).
// lotNo = the lot number shown on the shirt (not a real shirt number). i is unused but kept for compatibility.
export function av(i,p,teamColor,lotNo,teamCode=""){
  var col=teamCode ? (teamColor||COLORS.rule2) : COLORS.rule2,tc=textOn(col);
  var parts=String(p[0]||'').split(/\s+/).filter(Boolean);
  var sur=teamCode || 'IPL';
  var no=lotNo==null?'\u2013':String(lotNo).padStart(2,'0');
  var fs=sur.length>11?17:20;
  return '<svg viewBox="0 0 160 190" role="img" aria-label="Player jersey"><path d="M50 8 L30 16 L6 50 L28 64 L40 54 L40 148 L120 148 L120 54 L132 64 L154 50 L130 16 L110 8 Q80 34 50 8Z" fill="'+esc(col)+'"/><path d="M50 8 Q80 34 110 8" fill="none" stroke="'+tc+'" stroke-opacity=".5" stroke-width="3"/><text x="80" y="118" text-anchor="middle" font-family="'+(teamCode?'JetBrains Mono,monospace':'Newsreader,Georgia,serif')+'" font-weight="'+(teamCode?'700':'600')+'" font-size="74" fill="'+tc+'">'+esc(no)+'</text><text x="80" y="176" text-anchor="middle" font-family="JetBrains Mono,monospace" font-weight="700" font-size="'+fs+'" letter-spacing="2" fill="currentColor">'+esc(sur)+'</text></svg>';
}

export var EMO=["\ud83d\udd25","\ud83d\udc4f","\ud83d\ude31","\ud83d\ude02"];

