import { io } from "socket.io-client";
import { TEAMS, TM } from "./ui-constants.js";
import "./style.css";

const socket = io();
const clientIdKey = "auctionNightClientId";
let clientId = localStorage.getItem(clientIdKey);
if (!clientId) {
  clientId = crypto.randomUUID();
  localStorage.setItem(clientIdKey, clientId);
}
let nickname = "";
let roomCode = "";
let lobbyState = null;

const $ = id => document.getElementById(id);
const showMessage = (id, message) => { $(id).textContent = message || ""; };

function enterLobby(code, state, savedNickname) {
  roomCode = code;
  lobbyState = state;
  nickname = savedNickname;
  $("nick").value = savedNickname;
  $("home").hidden = true;
  $("lobby").hidden = false;
  showMessage("hs", "");
  renderLobby();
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
    if (!$("lobby").hidden) renderLobby();
  }
});

socket.on("room:error", data => showMessage($("lobby").hidden ? "hs" : "lw", data.reason));

$("lc").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(roomCode);
    showMessage("lw", "Room code copied.");
  } catch {
    showMessage("lw", "Room code: " + roomCode);
  }
});

$("go").addEventListener("click", () => {
  socket.emit("auction:start", { clientId }, response => {
    if (!response?.ok) showMessage("lw", response?.reason || "Could not start the auction.");
    else {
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
