// Copied verbatim from the approved prototype. Do not change values.
export var TEAMS=[["CSK","Chennai","#F5C400"],["MI","Mumbai","#1B8FE0"],["RCB","Bengaluru","#D4202A"],["KKR","Kolkata","#5B2E91"],["DC","Delhi","#2D4DA8"],["SRH","Hyderabad","#F26A21"],["RR","Rajasthan","#E8368F"],["PBKS","Punjab","#FF6B7A"],["GT","Gujarat","#3C6E71"],["LSG","Lucknow","#1FBF9F"]];
export var TM={};TEAMS.forEach(function(t){TM[t[0]]=t});

export var LAB={BAT:["Innings","Runs","Strike rate","Sixes"],BOWL:["Matches","Wickets","Economy","Average"],AR:["Matches","Runs","Wickets","Economy"],WK:["Innings","Runs","Strike rate","Sixes"]};
export var ROLE={BAT:"Batsman",BOWL:"Bowler",AR:"All-rounder",WK:"Wicketkeeper"};

export function fmt(n){return '₹'+n.toFixed(2)+' Cr'}

export var ROLE_COLOR={WK:'#A8692A',BAT:'#3A5FB0',BOWL:'#2B8068',AR:'#6F52A8'};
function esc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function textOn(hex){var n=parseInt(String(hex).slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255;return (0.299*r+0.587*g+0.114*b)/255>0.6?'#0A140F':'#F1EEE0'}
// Jersey plate. p = [name, role, nationality]. teamColor = hex string or falsy (then the role color is used).
// lotNo = the lot number shown on the shirt (not a real shirt number). i is unused but kept for compatibility.
export function av(i,p,teamColor,lotNo){
  var col=teamColor||ROLE_COLOR[p[1]]||'#555555',tc=textOn(col);
  var parts=String(p[0]||'').split(/\s+/).filter(Boolean);
  var sur=(parts.length?parts[parts.length-1]:'').toUpperCase();
  var no=lotNo==null?'\u2013':String(lotNo).padStart(2,'0');
  var fs=sur.length>11?17:20;
  return '<svg viewBox="0 0 160 190" role="img" aria-label="Player jersey"><path d="M50 8 L30 16 L6 50 L28 64 L40 54 L40 148 L120 148 L120 54 L132 64 L154 50 L130 16 L110 8 Q80 34 50 8Z" fill="'+esc(col)+'"/><path d="M50 8 Q80 34 110 8" fill="none" stroke="'+tc+'" stroke-opacity=".5" stroke-width="3"/><text x="80" y="118" text-anchor="middle" font-family="IBM Plex Sans Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="74" fill="'+tc+'">'+esc(no)+'</text><text x="80" y="176" text-anchor="middle" font-family="IBM Plex Sans Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="'+fs+'" letter-spacing="2" fill="#F1EEE0">'+esc(sur)+'</text></svg>';
}

export var EMO=["\ud83d\udd25","\ud83d\udc4f","\ud83d\ude31","\ud83d\ude02"];

