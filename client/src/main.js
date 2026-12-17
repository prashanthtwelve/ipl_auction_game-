import { installTheme } from "./theme.js";
import { createAnnouncer, FULL_TEAMS } from "./announcements.js";
installTheme();
let announce = createAnnouncer();
import { io } from "socket.io-client";
import playerData from "../../data/players.json";
import { EMO, TEAMS, TM } from "./ui-constants.js";
import { buildInviteLink, parseRoomParam } from "./invite.js";
import { buildLobbyModel } from "./lobby-model.js";
import { CARD_FONT_LOADS, drawResultCard } from "./card.js";
import { buildResultsModel } from "./results-model.js";
import { renderResults } from "./results.js";
import { buildStageModel } from "./stage-model.js";
import { renderStage } from "./stage.js";
import { buildPlayersModel, DEFAULT_FILTERS } from "./players-model.js";
import { renderPlayers } from "./players.js";
import { buildTeamsModel } from "./teams-model.js";
import { renderTeams } from "./teams.js";
import { homeAction, homeLabel, leaveMessage } from "./nav-model.js";
import "./style.css";

const deviceSecretKey = "auctionNightDeviceSecret";
let deviceSecret = localStorage.getItem(deviceSecretKey);
if (!deviceSecret) { deviceSecret = crypto.randomUUID(); localStorage.setItem(deviceSecretKey, deviceSecret); }
const socket = io(import.meta.env.DEV ? `${location.protocol}//${location.hostname}:3000` : location.origin, { transports: ["websocket"], auth: { deviceSecret } });
const PLAYERS = playerData.map((player, id) => ({ ...player, id }));
const clientIdKey = "auctionNightClientId";
let clientId = localStorage.getItem(clientIdKey);
if (!clientId) {
  clientId = crypto.randomUUID();
  localStorage.setItem(clientIdKey, clientId);
}
let nickname = "";
let roomCode = "";
let lobbyState = null;
let myTeam = null;
let auctionState = null;
let resultsModel = null;
let toastTimer = null;
let screen = "home";
let overlay = null;
let filters = { ...DEFAULT_FILTERS };
let openPlayerId = null;

const $ = id => document.getElementById(id);
const showMessage = (id, message) => { $(id).textContent = message || ""; };
const resultsEls = { sqs: $("sqs"), awards: $("awards") };
const inviteCode = parseRoomParam(location.search);
if (inviteCode) {
  $("jc").value = inviteCode;
  $("nick").focus();
  $("jc").readOnly = true;
  $("createblock").hidden = true;
  $("joinor").hidden = true;
  $("invitehead").hidden = false;
  $("invitehead").textContent = "You’re invited to room " + inviteCode + ".";
  $("jn").textContent = "Join room";
}
const stageEls = Object.fromEntries(["sr", "sm", "trole", "tnat", "trate", "pname", "stats", "base", "bid", "badge", "tnum", "arc", "talk", "bidbtn", "strip", "blog", "need", "stamp", "stxt", "ssub", "av", "toast"].map(id => [id, $(id)]));
let lastReactionAt = 0;

EMO.forEach(emoji => {
  const button = document.createElement("button");
  button.className = "em";
  button.textContent = emoji;
  button.setAttribute("aria-label", "React " + emoji);
  button.addEventListener("click", () => {
    const now = Date.now();
    if (now - lastReactionAt < 400) return;
    lastReactionAt = now;
    socket.emit("react", { emoji });
  });
  $("react").appendChild(button);
});

const SCREENS = ["home", "lobby", "stage", "end"];
const OVERLAYS = ["players", "teams", "rules"];
const playersEls = { pscope: $("pscope"), prole: $("prole"), pnat: $("pnat"), pnote: $("pnote"), plist: $("plist") };

function inRoom() { return Boolean(lobbyState) && roomCode !== ""; }
function isHost() { return lobbyState?.hostId === clientId; }
function currentPhase() {
  if (auctionState?.phase === "end") return "end";
  return lobbyState?.phase ?? null;
}

function renderNav() {
  $("nauction").hidden = !inRoom() || currentPhase() === "lobby";
  $("nauction").classList.toggle("on", overlay === null && screen !== "home");
  $("nhomel").textContent = homeLabel(currentPhase());
  $("ninv").disabled = !inRoom();
  $("nhome").classList.toggle("on", overlay === null && screen === "home");
  $("nteams").classList.toggle("on", overlay === "teams");
  $("npl").classList.toggle("on", overlay === "players");
  $("nrules").classList.toggle("on", overlay === "rules");
}

function renderOverlay() {
  if (overlay === "players") {
    renderPlayers(buildPlayersModel(PLAYERS, auctionState, filters, openPlayerId), playersEls, (id,clear) => {
      if(clear){filters={...DEFAULT_FILTERS};$("psearch").value="";}
      openPlayerId = clear ? null : openPlayerId === id ? null : id;
      renderOverlay();
    });
  } else if (overlay === "teams") {
    renderTeams(buildTeamsModel(lobbyState, auctionState, clientId), $("tlist"), lobbyState, auctionState);
  }
}

function applyVisibility() {
  SCREENS.forEach(id => { $(id).hidden = overlay !== null || id !== screen; });
  OVERLAYS.forEach(id => { $(id).hidden = overlay !== id; });
  renderNav();
}

function setScreen(name) {
  screen = name;
  applyVisibility();
}

function toggleOverlay(name) {
  overlay = overlay === name ? null : name;
  $("leave").hidden = true;
  if (overlay === "players") filters.scope = auctionState?.phase === "auction" ? "coming" : "all";
  applyVisibility();
  renderOverlay();
}

function updateMyTeam(state) {
  const entry = TEAMS.find(([code]) => state.teams[code]?.clientId === clientId);
  myTeam = entry ? entry[0] : null;
}

function showAuction(state) {
  auctionState = state;
  setScreen("stage");
  renderStage(buildStageModel(state, myTeam, roomCode), stageEls, state, myTeam);
  renderAuctionControls(state);
  announce(state);
  renderOverlay();
}

function showResults(state) {
  auctionState = state;
  resultsModel = buildResultsModel(state, roomCode);
  setScreen("end");
  $("cardnote").textContent = "";
  renderResults(resultsModel, resultsEls);
  const winner = state.results?.ranking?.[0];
  $("winner").replaceChildren();
  if (winner) { const label=document.createElement("span"), title=document.createElement("h2"), owner=document.createElement("p"), score=document.createElement("div"); label.className="lb";label.textContent="Winner";title.textContent=FULL_TEAMS[winner.team];owner.textContent=winner.owner;score.className="sc";score.textContent=winner.total.toFixed(1)+" / 100";$("winner").append(label,title,owner,score); }
  renderOverlay();
}

function showJoinFailure(reason) {
  setScreen("home");
  showMessage("hs", reason || "Could not join the room.");
}

function enterLobby(code, state, savedNickname) {
  if (roomCode && roomCode !== code) auctionState = null;
  roomCode = code;
  lobbyState = state;
  nickname = savedNickname;
  updateMyTeam(state);
  $("nick").value = savedNickname;
  if (state.phase === "auction" || state.phase === "end") {
    setScreen("stage");
    if (auctionState) renderStage(buildStageModel(auctionState, myTeam, roomCode), stageEls, auctionState, myTeam);
  } else {
    setScreen("lobby");
  }
  showMessage("hs", "");
  if (screen === "lobby") renderLobby();
  renderOverlay();
}

function sendWithAck(eventName, payload, messageId) {
  socket.emit(eventName, payload, response => {
    if (!response?.ok) showMessage(messageId, response?.reason || "Could not complete that action.");
    else if (response.state) {
      lobbyState = response.state;
      renderLobby();
    }
  });
}

$("mk").addEventListener("click", () => {
  nickname = $("nick").value.trim();
  if (!nickname) { showMessage("nickerror", "Enter a nickname."); return; }
  showMessage("nickerror", "");
  setBusy("mk",true,"Creating room...");
  socket.timeout(10000).emit("room:create", { nickname, clientId }, (error, response) => {
    setBusy("mk",false,"Create room");
    if (error) { showMessage("hs","Could not connect. Try again."); return; }
    if (!response?.ok) showMessage("hs", response?.reason || "Could not create the room.");
    else enterLobby(response.code, response.state, response.nickname);
  });
});

$("jn").addEventListener("click", () => {
  nickname = $("nick").value.trim();
  if (!nickname) { showMessage("nickerror", "Enter a nickname."); return; }
  showMessage("nickerror", "");
  const code = $("jc").value.trim().toUpperCase();
  if(code.length!==4){showMessage("hs","Enter the 4-letter room code.");return;}
  setBusy("jn",true,"Joining...");
  socket.timeout(10000).emit("room:join", { code, nickname, clientId }, (error,response) => {
    setBusy("jn",false,inviteCode?"Join room":"Join");
    if(error){showJoinFailure("Could not connect. Try again.");return;}
    if (!response?.ok) showJoinFailure(response?.reason);
    else enterLobby(response.code, response.state, response.nickname);
  });
});

$("jc").addEventListener("input", event => { event.target.value = event.target.value.toUpperCase(); });

function resumeRoom() {
 socket.emit("room:resume",{clientId},response=>{
  if(response?.ok){$("returning").hidden=true;enterLobby(response.code,response.state,response.nickname);}
  else {resetRoom();showMessage("hs",response?.reason||"Previous room not found.");}
 });
}
socket.on("connect",()=>{
 if(roomCode){resumeRoom();return;}
 socket.emit("room:peek",{clientId},response=>{
  if(!response?.ok)return;
  $("returning").hidden=false;
  $("returntext").textContent="Welcome back, "+response.nickname+". Your seat ("+(response.team||"spectator")+") is waiting.";
 });
});
$("rejoin").onclick=resumeRoom;
socket.on("disconnect",()=>{if(inRoom())showMessage(screen==="lobby"?"lw":"toast","Connection lost. Reconnecting...");});

socket.on("room:state", state => {
  if (!lobbyState || state.code === roomCode) {
    lobbyState = state;
    updateMyTeam(state);
    if (screen === "lobby") renderLobby();
    renderOverlay();
    renderNav();
  }
});

socket.on("auction:state", state => {
  if (state.phase === "auction") showAuction(state);
  else if (state.phase === "end") showResults(state);
});

stageEls.bidbtn.addEventListener("click", () => socket.emit("bid"));

function sendChat() {
  const input = $("cin");
  const text = input.value.trim();
  if (!text) return;
  socket.emit("chat", { text });
  input.value = "";
}

$("csend").addEventListener("click", sendChat);
$("cin").addEventListener("keydown", event => {
  if (event.key === "Enter") sendChat();
});

socket.on("react:fx", data => {
  if (!EMO.includes(data?.emoji)) return;
  const floating = document.createElement("span");
  floating.className = "fl";
  floating.textContent = (data.nickname || "") + " " + data.emoji;
  while ($("fx").children.length >= 3) $("fx").firstChild.remove();
  $("fx").appendChild(floating);
  setTimeout(() => floating.remove(), 1700);
});

socket.on("chat:message", data => {
  if (typeof data?.name !== "string" || typeof data?.text !== "string") return;
  const log = $("clog");
  log.querySelector(".empty")?.remove();
  const line = document.createElement("div");
  line.className = "cl";
  const name = document.createElement("b");
  name.textContent = data.name + ": ";
  name.style.color = TM[data.team]?.[2] || "var(--ink)";
  line.appendChild(name);
  line.appendChild(document.createTextNode(data.text));
  log.appendChild(line);
  while (log.children.length > 40) log.removeChild(log.firstChild);
  log.scrollTop = log.scrollHeight;
});

socket.on("bid:denied", data => {
  if (toastTimer !== null) clearTimeout(toastTimer);
  stageEls.toast.textContent = typeof data?.reason === "string" ? data.reason : "";
  toastTimer = setTimeout(() => {
    stageEls.toast.textContent = "";
    toastTimer = null;
  }, 2500);
});

socket.on("room:ended", data => { resetRoom(); $("servernotice").hidden = false; $("noticetext").textContent = data.reason; });
$("dismissnotice").addEventListener("click", () => { $("servernotice").hidden = true; });

socket.on("room:error", data => showMessage(screen === "lobby" ? "lw" : "hs", data.reason));

$("lc").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(buildInviteLink(location.origin, roomCode));
    $("lc").textContent="Copied";setTimeout(()=>{$("lc").textContent="Copy invite link";},1500);
  } catch { showMessage("lw", "Copy this invite link: " + buildInviteLink(location.origin, roomCode)); }
});

$("go").addEventListener("click", () => {
  socket.emit("auction:start", { clientId }, response => {
    if (!response?.ok) showMessage("lw", response?.reason || "Could not start the auction.");
    else if (response.state?.phase === "lobby") {
      lobbyState = response.state;
      renderLobby();
    }
  });
});

$("rdy").addEventListener("click", () => {
  if (!lobbyState) return;
  const model = buildLobbyModel(lobbyState, clientId);
  if (model.rdy.show) sendWithAck("ready", { ready: !model.myReady }, "lw");
});

async function loadCardFonts() {
  try {
    await Promise.all(CARD_FONT_LOADS.map(font => document.fonts.load(font)));
  } catch {}
}

$("savecard").addEventListener("click", async () => {
  const note = $("cardnote");
  note.textContent = "";
  if (!resultsModel) return;
  await loadCardFonts();
  try {
    const canvas = drawResultCard(resultsModel.card);
    canvas.toBlob(blob => {
      if (!blob) {
        note.textContent = "Could not make the image.";
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "auction-results.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      note.textContent = "Saved.";
    }, "image/png");
  } catch {
    note.textContent = "Could not make the image.";
  }
});

function renderLobby() {
  if (!lobbyState) return;
  const model = buildLobbyModel(lobbyState, clientId);
  $("pickhint").hidden = Boolean(myTeam);
  $("roomdisplay").textContent = roomCode.toUpperCase();
  $("lc").textContent = "Copy invite link";
  $("readyslots").replaceChildren(...TEAMS.map(([code]) => { const el=document.createElement("span"); const owner=lobbyState.teams[code]; el.className=owner?.ready ? "rd" : owner ? "cl" : ""; return el; }));
  $("readycount").textContent = Object.values(lobbyState.teams).filter(t=>t?.ready).length + " of " + model.count + " claimed teams are ready.";
  const grid = $("grid");
  $("readyparking").append($("rdy"));
  grid.textContent = "";
  model.tiles.forEach(team => {
    const owner = lobbyState.teams[team.code];
    const mine = owner?.clientId === clientId;
    const tile = document.createElement(owner ? "div" : "button");
    tile.className = "tile rr" + (!owner ? " free" : "") + (team.ownerClass ? " " + team.ownerClass : "") + (team.ready ? " ok" : "");
    tile.style.setProperty("--c", team.color);
    const code = document.createElement("span");
    code.className = "tc m40" + (["CSK","SRH","LSG"].includes(team.code)?" dk":"");
    code.textContent = team.code;
    const city = document.createElement("span");
    city.className = "tn nm";
    city.textContent = FULL_TEAMS[team.code];
    tile.disabled = Boolean(owner && owner.clientId !== clientId);
    const ownerName = document.createElement("span");
    ownerName.className = "to";
    ownerName.textContent = !owner ? "OFFLINE" : mine ? "YOU" : owner.nickname;
    tile.appendChild(code);
    tile.appendChild(city);
    tile.appendChild(ownerName);
    if (team.hasOwner) {
      const ready = document.createElement("span");
      ready.className = "tr";
      ready.textContent = team.readyLabel;
      tile.appendChild(ready);
    }
    if(mine){ const acts=document.createElement("div");acts.className="acts";const release=document.createElement("button");release.className="rb";release.textContent="Release team";release.onclick=()=>sendWithAck("team:release",{clientId,team:team.code},"lw");acts.append($("rdy"),release);tile.append(acts); }
    if(!owner){const pick=document.createElement("span");pick.className="pick";pick.textContent="Pick";tile.append(pick);}
    if(!owner) tile.addEventListener("click", () => {
      if (owner?.clientId === clientId) {
        sendWithAck("team:release", { clientId, team: team.code }, "lw");
      } else {
        sendWithAck("team:claim", { clientId, team: team.code }, "lw");
      }
    });
    grid.appendChild(tile);
  });

  $("ln").textContent = model.count + " of 10 teams claimed";
  $("rdy").hidden = !model.rdy.show;
  $("rdy").textContent = model.myReady ? "✓ Ready" : "Ready";
  $("rdy").setAttribute("aria-pressed", String(model.myReady));
  $("go").hidden = !model.go.show;
  $("go").disabled = model.go.disabled;
  const hostName=lobbyState.members?.find(m=>m.clientId===lobbyState.hostId)?.nickname || "the host";
  const waiting=Object.entries(lobbyState.teams).filter(([,t])=>t&&!t.ready).map(([code])=>code);
  $("lw").textContent = !isHost() ? "Waiting for " + hostName + " to start." : !myTeam ? "Pick a team first." : waiting.length ? "Waiting for " + waiting.join(" and ") + " to get ready." : "Everyone is ready. Start when you like.";
  $("lotowner").textContent=isHost()?"":"Only "+hostName+" can change this.";
  $("lotsnote").textContent = model.lotsNote;
  $("lots").hidden = false;
  Array.from($("lots").children).forEach(button => { button.disabled = !model.lotsShow; });
  Array.from($("lots").children).forEach(button => {
    button.classList.toggle("on", Number(button.dataset.n) === model.lotsSelected);
  });
}

Array.from($("lots").children).forEach(button => {
  button.addEventListener("click", () => sendWithAck("lots", { n: Number(button.dataset.n) }, "lw"));
});

function bindSegment(id, attribute, key) {
  Array.from($(id).children).forEach(button => {
    button.addEventListener("click", () => {
      filters = { ...filters, [key]: button.dataset[attribute] };
      renderOverlay();
    });
  });
}
bindSegment("pscope", "s", "scope");
bindSegment("prole", "r", "role");
bindSegment("pnat", "n", "nat");
$("psearch").addEventListener("input", event => {
  filters = { ...filters, q: event.target.value.slice(0, 30) };
  renderOverlay();
});

function resetRoom() {
  roomCode = "";
  lobbyState = null;
  auctionState = null;
  resultsModel = null;
  myTeam = null;
  overlay = null;
  openPlayerId = null;
  $("leave").hidden = true;
  $("clog").textContent = "";
  chatEmpty();
  $("blog").textContent = "";
  announce = createAnnouncer();
  $("lw").textContent = "";
  $("cardnote").textContent = "";
  setScreen("home");
}

function leaveRoom() {
  socket.emit("room:leave", {}, response => {
    if (!response?.ok) {
      $("leavetxt").textContent = response?.reason || "Could not leave the room.";
      return;
    }
    resetRoom();
  });
}

$("nhome").addEventListener("click", () => {
  if (overlay !== null) {
    toggleOverlay(overlay);
    return;
  }
  const phase = currentPhase();
  const action = homeAction({ inRoom: inRoom(), phase });
  if (action === "none") return;
  if (action === "leave") {
    leaveRoom();
    return;
  }
  $("leavetxt").textContent = leaveMessage(isHost(), phase);
  $("leave").hidden = false;
});
$("stay").addEventListener("click", () => { $("leave").hidden = true; });
$("leavego").addEventListener("click", leaveRoom);
$("nteams").addEventListener("click", () => toggleOverlay("teams"));
$("npl").addEventListener("click", () => toggleOverlay("players"));
$("nrules").addEventListener("click", () => toggleOverlay("rules"));

let inviteTimer = null;
$("ninv").addEventListener("click", async () => {
  if (!inRoom()) return;
  const link = buildInviteLink(location.origin, roomCode);
  let label = "Link copied";
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    label = "Copy failed";
    showMessage(screen === "lobby" ? "lw" : "hs", "Copy this invite link: " + link);
  }
  $("ninvl").textContent = label;
  if (inviteTimer !== null) clearTimeout(inviteTimer);
  inviteTimer = setTimeout(() => { $("ninvl").textContent = "Invite"; inviteTimer = null; }, 2000);
});

applyVisibility();

function renderAuctionControls(state) {
  $("lotlabel").textContent = "Lot " + (state.lot.index+1) + " / " + state.lot.total;
  $("pause").disabled = Boolean(state.sold || !myTeam || (state.paused ? state.paused.clientId !== clientId : state.pauseUsed?.includes(myTeam)));
  $("pause").setAttribute("aria-label", state.paused ? "Resume" : "Pause");
  $("pause").title = state.paused ? "Resume" : "Pause";
  $("pause").querySelector("path").setAttribute("d", state.paused ? "M7 4l13 8-13 8Z" : "M8 5v14M16 5v14");
  $("removeplayer").hidden = !isHost() || state.phase !== "auction";
  const team=state.teams[myTeam];
  const roles=Object.entries(team?.mix || {}).flatMap(([role,count])=>Array(count).fill(role === "BOWL" ? "BWL" : role));
  $("squadslots").replaceChildren(...Array.from({length:11},(_,index)=>{const slot=document.createElement("span");slot.textContent=roles[index]||"";slot.className=roles[index]?"f":"";return slot;}));
}
$("pause").addEventListener("click",()=>socket.emit("auction:pause",{},reply=>{if(!reply?.ok)showMessage("toast",reply?.reason);}));
$("exitgame").addEventListener("click",()=>{ $("leavetxt").textContent=leaveMessage(isHost(),currentPhase()); $("leave").hidden=false; });
$("removeplayer").addEventListener("click",()=>{
 const ledger=$("removeledger"); ledger.hidden=!ledger.hidden; ledger.replaceChildren();
 for(const owner of (lobbyState.members || Object.values(lobbyState.teams)).filter(owner=>owner && owner.clientId!==clientId)){
  const row=document.createElement("div");row.className="krow";const label=document.createElement("span");label.textContent=owner.nickname;
  const button=document.createElement("button");button.className="sbtn";button.textContent="Remove";
  button.addEventListener("click",()=>{if(button.textContent!=="Confirm"){button.textContent="Confirm";return;}socket.emit("room:remove",{clientId:owner.clientId},reply=>{if(reply?.ok)row.remove();else showMessage("toast",reply?.reason);});});row.append(label,button);ledger.append(row);
 }
 const cancel=document.createElement("button");cancel.className="sbtn";cancel.textContent="Cancel";cancel.onclick=()=>{ledger.hidden=true};ledger.append(cancel);
});
function syncCode(){ Array.from($("codecells").querySelectorAll(".c")).forEach((cell,index)=>{cell.textContent=$("jc").value[index]||"";cell.classList.toggle("on",index===Math.min($("jc").value.length,3));}); }
$("jc").addEventListener("input",syncCode);syncCode();

function setBusy(id,busy,label){const button=$(id);button.disabled=busy;button.classList.toggle("ld",busy);button.textContent=label;}
function chatEmpty(){if(!$("clog").children.length){const p=document.createElement("p");p.className="empty";p.textContent="Chat is empty. First comment on the last buy goes here.";$("clog").append(p);}}
chatEmpty();
$("nauction").onclick=()=>{overlay=null;applyVisibility();};
