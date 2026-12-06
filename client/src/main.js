import { io } from "socket.io-client";
import { EMO, TEAMS, TM } from "./ui-constants.js";
import { buildInviteLink, parseRoomParam } from "./invite.js";
import { buildStageModel } from "./stage-model.js";
import { renderStage } from "./stage.js";
import "./style.css";

const socket = io(`${location.protocol}//${location.hostname}:3000`);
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
let toastTimer = null;

const $ = id => document.getElementById(id);
const showMessage = (id, message) => { $(id).textContent = message || ""; };
const inviteCode = parseRoomParam(location.search);
if (inviteCode) {
  $("jc").value = inviteCode;
  $("nick").focus();
}
const stageEls = Object.fromEntries(["sr", "sm", "trole", "tnat", "trate", "pname", "stats", "base", "bid", "badge", "tnum", "arc", "talk", "bidbtn", "strip", "blog", "stamp", "stxt", "ssub", "av", "toast"].map(id => [id, $(id)]));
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

function updateMyTeam(state) {
  const entry = TEAMS.find(([code]) => state.teams[code]?.clientId === clientId);
  myTeam = entry ? entry[0] : null;
}

function showAuction(state) {
  auctionState = state;
  $("home").hidden = true;
  $("lobby").hidden = true;
  $("stage").hidden = false;
  renderStage(buildStageModel(state, myTeam, roomCode), stageEls);
}

function enterLobby(code, state, savedNickname) {
  if (roomCode && roomCode !== code) auctionState = null;
  roomCode = code;
  lobbyState = state;
  nickname = savedNickname;
  updateMyTeam(state);
  $("nick").value = savedNickname;
  $("home").hidden = true;
  if (state.phase === "auction" || state.phase === "end") {
    $("lobby").hidden = true;
    $("stage").hidden = false;
    if (auctionState) renderStage(buildStageModel(auctionState, myTeam, roomCode), stageEls);
  } else {
    $("lobby").hidden = false;
    $("stage").hidden = true;
  }
  showMessage("hs", "");
  if (!$("lobby").hidden) renderLobby();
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
  roomCode = $("jc").value.trim().toUpperCase();
  socket.emit("room:join", { code: roomCode, nickname, clientId }, response => {
    if (!response?.ok) showMessage("hs", response?.reason || "Could not join the room.");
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
    if (!$("lobby").hidden) renderLobby();
  }
});

socket.on("auction:state", state => {
  if (state.phase === "auction" || state.phase === "end") showAuction(state);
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

socket.on("room:error", data => showMessage($("lobby").hidden ? "hs" : "lw", data.reason));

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

function renderLobby() {
  if (!lobbyState) return;
  $("lc").textContent = roomCode.toUpperCase();
  const grid = $("grid");
  grid.textContent = "";
  let count = 0;
  let mine = "";

  TEAMS.forEach(team => {
    const owner = lobbyState.teams[team[0]];
    if (owner) count++;
    if (owner?.clientId === clientId) mine = team[0];

    const tile = document.createElement("button");
    tile.className = "tile" + (owner ? (owner.clientId === clientId ? " mine" : " taken") : "");
    tile.style.setProperty("--c", team[2]);
    const code = document.createElement("span");
    code.className = "tc";
    code.textContent = team[0];
    const city = document.createElement("span");
    city.className = "tn";
    city.textContent = team[1];
    const ownerName = document.createElement("span");
    ownerName.className = "to";
    ownerName.textContent = owner ? (owner.clientId === clientId ? owner.nickname + " (you)" : owner.nickname) : "Offline";
    tile.appendChild(code);
    tile.appendChild(city);
    tile.appendChild(ownerName);
    tile.addEventListener("click", () => {
      if (owner?.clientId === clientId) {
        sendWithAck("team:release", { clientId, team: team[0] }, "lw");
      } else {
        sendWithAck("team:claim", { clientId, team: team[0] }, "lw");
      }
    });
    grid.appendChild(tile);
  });

  $("ln").textContent = count + " of 10 online";
  const isHost = lobbyState.hostId === clientId;
  $("go").hidden = !isHost;
  $("go").disabled = count < 1 || !mine;
  $("lw").textContent = isHost ? (mine ? "Start when your friends have claimed their teams." : "Claim a team first, then start.") : "Waiting for the host to start.";
}
