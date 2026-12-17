import { randomInt, createHash, timingSafeEqual } from "node:crypto";
import { createAuctionEngine } from "./auction.js";

const TEAM_CODES = ["CSK", "MI", "RCB", "KKR", "DC", "SRH", "RR", "PBKS", "GT", "LSG"];
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_NICKNAME_LENGTH = 16;
const MAX_ROOMS = 200;
const MAX_CONNECTED_PER_ROOM = 30;
const MAX_ROOM_CREATES_PER_MINUTE = 10;
const MAX_CHAT_PER_WINDOW = 3;
const CHAT_WINDOW_MS = 5_000;
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1_000;
const REACTIONS = new Set(["🔥", "👏", "😱", "😂"]);
const LOT_CHOICES = [0, 40, 80];

export function attachRoomHandlers(io, {
  codeFactory = createRoomCode,
  auctionOptions = {},
  now = Date.now,
  setRoomCleanupIntervalFn = setInterval,
  clearRoomCleanupIntervalFn = clearInterval,
  roomCleanupIntervalMs = 60_000
} = {}) {
  const rooms = new Map();
  const sessions = new Map();
  const lastReactionAt = new Map();
  const chatTimes = new Map();
  const creationTimesByIp = new Map();
  const auction = createAuctionEngine(io, rooms, { ...auctionOptions, now: auctionOptions.now ?? now });

  io.on("connection", socket => {
    const proof = socket.handshake.auth?.deviceSecret;
    const proofHash = typeof proof === "string" && proof.length >= 32 && proof.length <= 128 ? createHash("sha256").update(proof).digest() : null;
    const ownsSession = member => proofHash && member.proofHash && timingSafeEqual(proofHash, member.proofHash);

    socket.on("room:create", (payload, ack) => {
      const reply = safeAck(ack);
      if (!isRecord(payload)) return reply(fail("Room details are invalid."));
      if (socket.data.roomCode) return reply(fail("This client is already in a room."));
      const identity = validateIdentity(payload);
      if (!identity.ok) return reply(identity);
      if (!proofHash) return reply(fail("Reload this page to establish a secure session."));
      if (sessions.has(identity.clientId)) return reply(fail("This client is already in a room."));
      if (rooms.size >= MAX_ROOMS) return reply(fail("Server is busy. Try again soon."));

      const ip = socket.handshake.address || socket.conn.remoteAddress || "unknown";
      const currentTime = now();
      const recentCreations = (creationTimesByIp.get(ip) ?? []).filter(time => currentTime - time < 60_000);
      if (recentCreations.length >= MAX_ROOM_CREATES_PER_MINUTE) {
        creationTimesByIp.set(ip, recentCreations);
        return reply(fail("Room creation limit reached. Try again shortly."));
      }

      let code;
      do { code = codeFactory(); } while (rooms.has(code));
      const room = { code, hostId: identity.clientId, phase: "lobby", members: new Map(), teams: new Map(), emptySince: null, lots: 0, poolSize: auction.playerCount };
      rooms.set(code, room);
      const member = { ...identity, proofHash, team: null, ready: false, socketId: socket.id };
      room.members.set(identity.clientId, member);
      sessions.set(identity.clientId, code);
      recentCreations.push(currentTime);
      creationTimesByIp.set(ip, recentCreations);
      bindSocket(socket, code, identity.clientId);
      const state = lobbyState(room);
      reply({ ok: true, code, nickname: member.nickname, state });
      io.to(code).emit("room:state", state);
      auction.sendState(socket, room);
    });

    socket.on("room:join", (payload, ack) => {
      const reply = safeAck(ack);
      if (!isRecord(payload)) return reply(fail("Room details are invalid."));
      if (socket.data.roomCode) return reply(fail("This client is already in a room."));
      const code = normalizeCode(payload.code);
      if (!isCode(code)) return reply(fail("Room code is invalid."));
      const room = rooms.get(code);
      if (!room) return reply(fail("Room not found."));
      if (room.phase === "end") return reply(fail("This room has finished."));
      const clientId = validateClientId(payload.clientId);
      if (!clientId) return reply(fail("Client ID is invalid."));
      const existingCode = sessions.get(clientId);
      if (existingCode && existingCode !== code) return reply(fail("This client is already in another room."));

      let member = room.members.get(clientId);
      if (member) {
        if (!ownsSession(member)) return reply(fail("This seat belongs to another browser."));
        if (!isConnected(member, io) && connectedCount(room, io) >= MAX_CONNECTED_PER_ROOM) return reply(fail("Room is full."));
        restoreMember(socket, room, member);
        sessions.set(clientId, code);
      } else {
        if (connectedCount(room, io) >= MAX_CONNECTED_PER_ROOM) return reply(fail("Room is full."));
        const identity = validateIdentity(payload);
        if (!identity.ok) return reply(identity);
        member = { ...identity, proofHash, team: null, ready: false, socketId: socket.id };
        room.members.set(clientId, member);
        sessions.set(clientId, code);
        room.emptySince = null;
        bindSocket(socket, code, clientId);
      }
      const state = lobbyState(room);
      reply({ ok: true, code, nickname: member.nickname, state });
      io.to(code).emit("room:state", state);
      auction.sendState(socket, room);
    });

    socket.on("room:peek", (payload, ack) => {
      const reply=safeAck(ack);
      const id=isRecord(payload)&&validateClientId(payload.clientId);
      const room=rooms.get(sessions.get(id));const member=room?.members.get(id);
      if(!member||!ownsSession(member))return reply(fail("Previous room not found."));
      reply({ok:true,nickname:member.nickname,team:member.team,code:room.code});
    });

    socket.on("room:resume", (payload, ack) => {
      const reply = safeAck(ack);
      if (!isRecord(payload)) return reply(fail("Client ID is invalid."));
      const clientId = validateClientId(payload.clientId);
      const code = clientId && sessions.get(clientId);
      const room = code && rooms.get(code);
      const member = room?.members.get(clientId);
      if (!member) return reply(fail("Previous room not found."));
      if (!ownsSession(member)) return reply(fail("This seat belongs to another browser."));
      if (socket.data.roomCode && socket.data.roomCode !== code) return reply(fail("This client is already in another room."));
      if (!isConnected(member, io) && connectedCount(room, io) >= MAX_CONNECTED_PER_ROOM) return reply(fail("Room is full."));
      restoreMember(socket, room, member);
      const state = lobbyState(room);
      reply({ ok: true, code, nickname: member.nickname, team: member.team, state });
      io.to(code).emit("room:state", state);
      auction.sendState(socket, room);
    });

    socket.on("chat", payload => {
      if (!isRecord(payload) || typeof payload.text !== "string") return;
      const { room, member, error } = getMember(socket, rooms, socket.data.clientId);
      if (error) return;
      const text = payload.text.trim().slice(0, 120);
      if (!text) return;
      const sentAt = now();
      const recent = (chatTimes.get(member.clientId) ?? []).filter(time => sentAt - time < CHAT_WINDOW_MS);
      if (recent.length >= MAX_CHAT_PER_WINDOW) {
        chatTimes.set(member.clientId, recent);
        return;
      }
      recent.push(sentAt);
      chatTimes.set(member.clientId, recent);
      const name = (member.nickname + (member.team ? " (" + member.team + ")" : "")).slice(0, 24);
      io.to(room.code).emit("chat:message", { name, text, team: member.team });
    });

    socket.on("react", payload => {
      if (!isRecord(payload) || typeof payload.emoji !== "string") return;
      const { room, member, error } = getMember(socket, rooms, socket.data.clientId);
      if (error) return;
      if (!REACTIONS.has(payload.emoji)) return;
      const sentAt = now();
      const previous = lastReactionAt.get(member.clientId);
      if (previous !== undefined && sentAt - previous < 300) return;
      lastReactionAt.set(member.clientId, sentAt);
      io.to(room.code).emit("react:fx", { emoji: payload.emoji, nickname: member.nickname });
    });

    socket.on("team:claim", (payload, ack) => {
      const reply = safeAck(ack);
      if (!isRecord(payload)) return reply(fail("Team details are invalid."));
      const { room, member, error } = getMember(socket, rooms, payload.clientId);
      if (error) return reply(fail(error));
      const team = payload.team;
      if (!TEAM_CODES.includes(team)) return reply(fail("Choose a valid team."));
      if (room.phase !== "lobby") return reply(fail("The auction has already started."));
      const ownerId = room.teams.get(team);
      if (ownerId && ownerId !== member.clientId) return reply(fail("That team is already taken."));
      if (member.team && member.team !== team) room.teams.delete(member.team);
      if (member.team !== team) member.ready = false;
      room.teams.set(team, member.clientId);
      member.team = team;
      const state = lobbyState(room);
      reply({ ok: true, state });
      io.to(room.code).emit("room:state", state);
    });

    socket.on("team:release", (payload, ack) => {
      const reply = safeAck(ack);
      if (!isRecord(payload)) return reply(fail("Team details are invalid."));
      const { room, member, error } = getMember(socket, rooms, payload.clientId);
      if (error) return reply(fail(error));
      if (!TEAM_CODES.includes(payload.team) || member.team !== payload.team) return reply(fail("You do not own that team."));
      if (room.phase !== "lobby") return reply(fail("The auction has already started."));
      room.teams.delete(member.team);
      member.team = null;
      member.ready = false;
      const state = lobbyState(room);
      reply({ ok: true, state });
      io.to(room.code).emit("room:state", state);
    });

    socket.on("ready", (payload, ack) => {
      const reply = safeAck(ack);
      if (!isRecord(payload)) return reply(fail("Ready must be true or false."));
      const { room, member, error } = getMember(socket, rooms, socket.data.clientId);
      if (error) return reply(fail(error));
      if (!member.team || room.teams.get(member.team) !== member.clientId) return reply(fail("Claim a team first."));
      if (room.phase !== "lobby") return reply(fail("The auction has already started."));
      if (typeof payload.ready !== "boolean") return reply(fail("Ready must be true or false."));
      member.ready = payload.ready;
      const state = lobbyState(room);
      reply({ ok: true, state });
      io.to(room.code).emit("room:state", state);
    });

    socket.on("lots", (payload, ack) => {
      const reply = safeAck(ack);
      if (!isRecord(payload)) return reply(fail("Choose how many players to auction."));
      const { room, member, error } = getMember(socket, rooms, socket.data.clientId);
      if (error) return reply(fail(error));
      if (member.clientId !== room.hostId) return reply(fail("Only the host can change this."));
      if (room.phase !== "lobby") return reply(fail("The auction has already started."));
      if (!LOT_CHOICES.includes(payload.n)) return reply(fail("Choose 40, 80 or all players."));
      room.lots = payload.n;
      const state = lobbyState(room);
      reply({ ok: true, state });
      io.to(room.code).emit("room:state", state);
    });

    socket.on("auction:start", (payload, ack) => {
      const reply = safeAck(ack);
      if (!isRecord(payload)) return reply(fail("Auction request is invalid."));
      const { room, member, error } = getMember(socket, rooms, payload.clientId);
      if (error) return reply(fail(error));
      if (member.clientId !== room.hostId) return reply(fail("Only the host can start the auction."));
      if (room.phase !== "lobby") return reply(fail("The auction has already started."));
      if (room.teams.size === 0) return reply(fail("At least one team must be claimed."));
      if ([...room.teams.values()].some(clientId => !room.members.get(clientId)?.ready)) {
        return reply(fail("Everyone must be ready first."));
      }
      const result = auction.startAuction(room);
      if (!result.ok) return reply(result);
      io.to(room.code).emit("room:state", lobbyState(room));
      reply(result);
    });

    socket.on("room:leave", (_payload, ack) => {
      const reply = safeAck(ack);
      const { room, member, error } = getMember(socket, rooms, socket.data.clientId);
      if (error) return reply(fail(error));
      if (member.clientId === room.hostId && room.phase !== "end") {
        for (const other of [...room.members.values()]) detachMember(room, other, other === member ? null : "The host left, so the game ended.", false);
        deleteRoom(room.code);
      } else detachMember(room, member);
      reply({ ok: true });
    });

    socket.on("room:remove", (payload, ack) => {
      const reply = safeAck(ack);
      const { room, member, error } = getMember(socket, rooms, socket.data.clientId);
      if (error) return reply(fail(error));
      if (room.hostId !== member.clientId || room.phase !== "auction") return reply(fail("Only the host can remove players during the auction."));
      const target = isRecord(payload) && room.members.get(payload.clientId);
      if (!target || target === member) return reply(fail("Choose another player."));
      detachMember(room, target, "The host removed you from the game.");
      reply({ ok: true });
    });

    socket.on("disconnect", () => {
      const room = rooms.get(socket.data.roomCode);
      const member = room?.members.get(socket.data.clientId);
      if (!room || !member || member.socketId !== socket.id) return;
      member.socketId = null;
      if (connectedCount(room, io) === 0) room.emptySince = now();
    });
  });

  function detachMember(room, member, reason = null, update = true) {
    const target = io.of("/").sockets.get(member.socketId);
    if (target) {
      if (reason) target.emit("room:ended", { reason });
      target.leave(room.code);
      delete target.data.roomCode;
      delete target.data.clientId;
    }
    room.members.delete(member.clientId);
    if (member.team) room.teams.delete(member.team);
    sessions.delete(member.clientId);
    auction.forgetClient(member.clientId);
    lastReactionAt.delete(member.clientId);
    chatTimes.delete(member.clientId);
    if (update) {
      if (room.phase !== "end") auction.removeTeam(room, member.team);
      io.to(room.code).emit("room:state", lobbyState(room));
      if (connectedCount(room, io) === 0) room.emptySince = now();
    }
  }

  function deleteRoom(code) {
    const room = rooms.get(code);
    if (!room) return false;
    auction.deleteRoom(code);
    for (const clientId of room.members.keys()) {
      if (sessions.get(clientId) === code) sessions.delete(clientId);
      auction.forgetClient(clientId);
      lastReactionAt.delete(clientId);
      chatTimes.delete(clientId);
    }
    return true;
  }

  function cleanupEmptyRooms() {
    try {
      const currentTime = now();
      for (const [code, room] of rooms) {
        if (room.emptySince !== null && currentTime - room.emptySince >= EMPTY_ROOM_TTL_MS) deleteRoom(code);
      }
      for (const [ip, times] of creationTimesByIp) {
        const recent = times.filter(time => currentTime - time < 60_000);
        if (recent.length) creationTimesByIp.set(ip, recent);
        else creationTimesByIp.delete(ip);
      }
    } catch (error) {
      console.error("Room cleanup error:", error);
    }
  }

  const roomCleanupTimer = setRoomCleanupIntervalFn(cleanupEmptyRooms, roomCleanupIntervalMs);
  roomCleanupTimer?.unref?.();
  let stopped = false;
  function stopTimers() {
    if (stopped) return;
    stopped = true;
    clearRoomCleanupIntervalFn(roomCleanupTimer);
    auction.stopAll();
  }

  return { rooms, deleteRoom, stopAuctions: stopTimers, cleanupEmptyRooms };
}

function lobbyState(room) {
  const teams = Object.fromEntries(TEAM_CODES.map(code => {
    const ownerId = room.teams.get(code);
    const member = ownerId && room.members.get(ownerId);
    return [code, member ? { clientId: member.clientId, nickname: member.nickname, ready: member.ready === true } : null];
  }));
  return { code: room.code, hostId: room.hostId, phase: room.phase, members: [...room.members.values()].map(member=>({clientId:member.clientId,nickname:member.nickname,team:member.team})), teams, lots: room.lots ?? 0, poolSize: room.poolSize ?? 0 };
}

function getMember(socket, rooms, clientId) {
  const room = rooms.get(socket.data.roomCode);
  const validId = validateClientId(clientId);
  if (!room || !validId || socket.data.clientId !== validId) return { error: "Join a room first." };
  const member = room.members.get(validId);
  if (!member || member.socketId !== socket.id) return { error: "Join a room first." };
  return { room, member };
}

function validateIdentity(payload) {
  if (!isRecord(payload)) return fail("Room details are invalid.");
  const clientId = validateClientId(payload.clientId);
  if (!clientId) return fail("Client ID is invalid.");
  if (typeof payload.nickname !== "string") return fail("Enter a nickname.");
  const nickname = payload.nickname.trim().replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, MAX_NICKNAME_LENGTH) || "Player";
  return { ok: true, clientId, nickname };
}

function bindSocket(socket, code, clientId) {
  socket.data.clientId = clientId;
  socket.data.roomCode = code;
  socket.join(code);
}

function restoreMember(socket, room, member) {
  if (member.socketId && member.socketId !== socket.id) {
    const previousSocket = socket.nsp.sockets.get(member.socketId);
    previousSocket?.disconnect(true);
  }
  member.socketId = socket.id;
  room.emptySince = null;
  bindSocket(socket, room.code, member.clientId);
}

function connectedCount(room, io) {
  let count = 0;
  for (const member of room.members.values()) if (isConnected(member, io)) count++;
  return count;
}

function isConnected(member, io) {
  return Boolean(member.socketId && io.of("/").sockets.has(member.socketId));
}

function safeAck(ack) { return typeof ack === "function" ? ack : () => {}; }
function isRecord(value) { return value !== null && typeof value === "object" && !Array.isArray(value); }
function validateClientId(value) { return typeof value === "string" && value.length > 0 && value.length <= 128 ? value : null; }
function normalizeCode(value) { return typeof value === "string" ? value.trim().toUpperCase() : ""; }
function isCode(value) { return value.length === 4 && [...value].every(char => CODE_ALPHABET.includes(char)); }
function fail(reason) { return { ok: false, reason }; }
function createRoomCode() {
  return Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}
