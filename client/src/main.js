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

const socket = io(import.meta.env.DEV ? `${location.protocol}//${location.hostname}:3000` : location.origin, { transports: ["websocket"] });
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
  $("nhomel").textContent = homeLabel(currentPhase());
  $("ninv").disabled = !inRoom();
  $("nhome").classList.toggle("on", overlay === null && screen === "home");
  $("nteams").classList.toggle("on", overlay === "teams");
  $("npl").classList.toggle("on", overlay === "players");
  $("nrules").classList.toggle("on", overlay === "rules");
}

function renderOverlay() {
  if (overlay === "players") {
    renderPlayers(buildPlayersModel(PLAYERS, auctionState, filters, openPlayerId), playersEls, id => {
      openPlayerId = openPlayerId === id ? null : id;
      renderOverlay();
    });
  } else if (overlay === "teams") {
    renderTeams(buildTeamsModel(lobbyState, auctionState, clientId), $("tlist"));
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
  renderStage(buildStageModel(state, myTeam, roomCode), stageEls);
  renderOverlay();
}

function showResults(state) {
  auctionState = state;
  resultsModel = buildResultsModel(state, roomCode);
  setScreen("end");
  $("cardnote").textContent = "";
  renderResults(resultsModel, resultsEls);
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
    if (auctionState) renderStage(buildStageModel(auctionState, myTeam, roomCode), stageEls);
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
  socket.emit("room:create", { nickname, clientId }, response => {
    if (!response?.ok) showMessage("hs", response?.reason || "Could not create the room.");
    else enterLobby(response.code, response.state, response.nickname);
  });
});

$("jn").addEventListener("click", () => {
  nickname = $("nick").value.trim();
  const code = $("jc").value.trim().toUpperCase();
  socket.emit("room:join", { code, nickname, clientId }, response => {
    if (!response?.ok) showJoinFailure(response?.reason);
    else enterLobby(response.code, response.state, response.nickname);
  });
});

$("jc").addEventListener("input", event => { event.target.value = event.target.value.toUpperCase(); });

socket.on("connect", () => {
  if (localStorage.getItem(clientIdKey)) {
    socket.emit("room:resume", { clientId }, response => {
      if (response?.ok) enterLobby(response.code, response.state, response.nickname);
    });
  }
});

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
  floating.textContent = data.emoji;
  floating.style.left = (10 + Math.random() * 80) + "%";
  $("fx").appendChild(floating);
  setTimeout(() => floating.remove(), 1700);
});

socket.on("chat:message", data => {
  if (typeof data?.name !== "string" || typeof data?.text !== "string") return;
  const log = $("clog");
  const line = document.createElement("div");
  line.className = "cl";
  const name = document.createElement("b");
  name.textContent = data.name + ": ";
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

socket.on("room:error", data => showMessage(screen === "lobby" ? "lw" : "hs", data.reason));

$("lc").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(buildInviteLink(location.origin, roomCode));
  } catch {}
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
  $("lc").textContent = roomCode.toUpperCase();
  const grid = $("grid");
  grid.textContent = "";
  model.tiles.forEach(team => {
    const owner = lobbyState.teams[team.code];
    const tile = document.createElement("button");
    tile.className = "tile" + (team.ownerClass ? " " + team.ownerClass : "") + (team.ready ? " ok" : "");
    tile.style.setProperty("--c", team.color);
    const code = document.createElement("span");
    code.className = "tc";
    code.textContent = team.code;
    const city = document.createElement("span");
    city.className = "tn";
    city.textContent = team.city;
    const ownerName = document.createElement("span");
    ownerName.className = "to";
    ownerName.textContent = team.ownerText;
    tile.appendChild(code);
    tile.appendChild(city);
    tile.appendChild(ownerName);
    if (team.hasOwner) {
      const ready = document.createElement("span");
      ready.className = "tr";
      ready.textContent = team.readyLabel;
      tile.appendChild(ready);
    }
    tile.addEventListener("click", () => {
      if (owner?.clientId === clientId) {
        sendWithAck("team:release", { clientId, team: team.code }, "lw");
      } else {
        sendWithAck("team:claim", { clientId, team: team.code }, "lw");
      }
    });
    grid.appendChild(tile);
  });

  $("ln").textContent = model.onlineText;
  $("rdy").hidden = !model.rdy.show;
  $("rdy").textContent = model.rdy.text;
  $("go").hidden = !model.go.show;
  $("go").disabled = model.go.disabled;
  $("lw").textContent = model.statusText;
  $("lotsnote").textContent = model.lotsNote;
  $("lots").hidden = !model.lotsShow;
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
  $("blog").textContent = "";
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
    window.prompt("Copy this invite link", link);
  }
  $("ninvl").textContent = label;
  if (inviteTimer !== null) clearTimeout(inviteTimer);
  inviteTimer = setTimeout(() => { $("ninvl").textContent = "Invite"; inviteTimer = null; }, 2000);
});

applyVisibility();
