import { randomInt } from "node:crypto";
import { createAuctionEngine } from "./auction.js";

const TEAM_CODES = ["CSK", "MI", "RCB", "KKR", "DC", "SRH", "RR", "PBKS", "GT", "LSG"];
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_NICKNAME_LENGTH = 16;
const REACTIONS = new Set(["🔥", "👏", "😱", "😂"]);

export function attachRoomHandlers(io, { codeFactory = createRoomCode, auctionOptions = {}, now = Date.now } = {}) {
  const rooms = new Map();
  const sessions = new Map();
  const lastReactionAt = new Map();
  const auction = createAuctionEngine(io, rooms, auctionOptions);

  io.on("connection", socket => {
    socket.on("room:create", (payload = {}, ack = () => {}) => {
      const identity = validateIdentity(payload);
      if (!identity.ok) return ack(identity);
      if (sessions.has(identity.clientId)) return ack(fail("This client is already in a room."));
      let code;
      do { code = codeFactory(); } while (rooms.has(code));
      const room = { code, hostId: identity.clientId, phase: "lobby", members: new Map(), teams: new Map() };
      rooms.set(code, room);
      const member = { ...identity, team: null, ready: false, socketId: socket.id };
      room.members.set(identity.clientId, member);
      sessions.set(identity.clientId, code);
      socket.data.clientId = identity.clientId;
      socket.data.roomCode = code;
      socket.join(code);
      const state = lobbyState(room);
      ack({ ok: true, code, nickname: member.nickname, state });
      io.to(code).emit("room:state", state);
      auction.sendState(socket, room);
    });

    socket.on("room:join", (payload = {}, ack = () => {}) => {
      const code = normalizeCode(payload.code);
      if (!isCode(code)) return ack(fail("Room code is invalid."));
      const room = rooms.get(code);
      if (!room) return ack(fail("Room not found."));
      const clientId = validateClientId(payload.clientId);
      if (!clientId) return ack(fail("Client ID is invalid."));
      const existingCode = sessions.get(clientId);
      if (existingCode && existingCode !== code) return ack(fail("This client is already in another room."));
      let member = room.members.get(clientId);
      if (member) {
        member.socketId = socket.id;
      } else {
        const identity = validateIdentity(payload);
        if (!identity.ok) return ack(identity);
        member = { ...identity, team: null, ready: false, socketId: socket.id };
        room.members.set(clientId, member);
        sessions.set(clientId, code);
      }
      socket.data.clientId = clientId;
      socket.data.roomCode = code;
      socket.join(code);
      const state = lobbyState(room);
      ack({ ok: true, code, nickname: member.nickname, state });
      io.to(code).emit("room:state", state);
      auction.sendState(socket, room);
    });

    socket.on("room:resume", (payload = {}, ack = () => {}) => {
      const clientId = validateClientId(payload.clientId);
      const code = clientId && sessions.get(clientId);
      const room = code && rooms.get(code);
      const member = room?.members.get(clientId);
      if (!member) return ack(fail("Previous room not found."));
      member.socketId = socket.id;
      socket.data.clientId = clientId;
      socket.data.roomCode = code;
      socket.join(code);
      const state = lobbyState(room);
      ack({ ok: true, code, nickname: member.nickname, team: member.team, state });
      io.to(code).emit("room:state", state);
      auction.sendState(socket, room);
    });

    socket.on("chat", (payload = {}) => {
      const { room, member, error } = getMember(socket, rooms, socket.data.clientId);
      if (error) return;
      const text = payload && typeof payload === "object" && typeof payload.text === "string"
        ? payload.text.trim().slice(0, 120)
        : "";
      if (!text) return;
      const name = (member.nickname + (member.team ? " (" + member.team + ")" : "")).slice(0, 24);
      io.to(room.code).emit("chat:message", { name, text });
    });

    socket.on("react", (payload = {}) => {
      const { room, member, error } = getMember(socket, rooms, socket.data.clientId);
      if (error) return;
      const emoji = payload && typeof payload === "object" ? payload.emoji : null;
      if (!REACTIONS.has(emoji)) return;
      const sentAt = now();
      const previous = lastReactionAt.get(member.clientId);
      if (previous !== undefined && sentAt - previous < 300) return;
      lastReactionAt.set(member.clientId, sentAt);
      io.to(room.code).emit("react:fx", { emoji });
    });

    socket.on("team:claim", (payload = {}, ack = () => {}) => {
      const { room, member, error } = getMember(socket, rooms, payload.clientId);
      if (error) return ack(fail(error));
      const team = payload.team;
      if (!TEAM_CODES.includes(team)) return ack(fail("Choose a valid team."));
      if (room.phase !== "lobby") return ack(fail("The auction has already started."));
      const ownerId = room.teams.get(team);
      if (ownerId && ownerId !== member.clientId) return ack(fail("That team is already taken."));
      if (member.team && member.team !== team) room.teams.delete(member.team);
      if (member.team !== team) member.ready = false;
      room.teams.set(team, member.clientId);
      member.team = team;
      const state = lobbyState(room);
      ack({ ok: true, state });
      io.to(room.code).emit("room:state", state);
    });

    socket.on("team:release", (payload = {}, ack = () => {}) => {
      const { room, member, error } = getMember(socket, rooms, payload.clientId);
      if (error) return ack(fail(error));
      if (!TEAM_CODES.includes(payload.team) || member.team !== payload.team) return ack(fail("You do not own that team."));
      if (room.phase !== "lobby") return ack(fail("The auction has already started."));
      room.teams.delete(member.team);
      member.team = null;
      member.ready = false;
      const state = lobbyState(room);
      ack({ ok: true, state });
      io.to(room.code).emit("room:state", state);
    });

    socket.on("ready", (payload = {}, ack = () => {}) => {
      const { room, member, error } = getMember(socket, rooms, socket.data.clientId);
      if (error) return ack(fail(error));
      if (!member.team || room.teams.get(member.team) !== member.clientId) return ack(fail("Claim a team first."));
      if (room.phase !== "lobby") return ack(fail("The auction has already started."));
      if (!payload || typeof payload.ready !== "boolean") return ack(fail("Ready must be true or false."));
      member.ready = payload.ready;
      const state = lobbyState(room);
      ack({ ok: true, state });
      io.to(room.code).emit("room:state", state);
    });

    socket.on("auction:start", (payload = {}, ack = () => {}) => {
      const { room, member, error } = getMember(socket, rooms, payload.clientId);
      if (error) return ack(fail(error));
      if (member.clientId !== room.hostId) return ack(fail("Only the host can start the auction."));
      if (room.phase !== "lobby") return ack(fail("The auction has already started."));
      if (room.teams.size === 0) return ack(fail("At least one team must be claimed."));
      if ([...room.teams.values()].some(clientId => !room.members.get(clientId)?.ready)) {
        return ack(fail("Everyone must be ready first."));
      }
      const result = auction.startAuction(room);
      if (!result.ok) return ack(result);
      io.to(room.code).emit("room:state", lobbyState(room));
      ack(result);
    });
  });

  function deleteRoom(code) {
    const room = rooms.get(code);
    if (!room) return false;
    auction.deleteRoom(code);
    for (const clientId of room.members.keys()) {
      sessions.delete(clientId);
      lastReactionAt.delete(clientId);
    }
    return true;
  }

  return { rooms, deleteRoom, stopAuctions: auction.stopAll };
}

function lobbyState(room) {
  const teams = Object.fromEntries(TEAM_CODES.map(code => {
    const ownerId = room.teams.get(code);
    const member = ownerId && room.members.get(ownerId);
    return [code, member ? { clientId: member.clientId, nickname: member.nickname, ready: member.ready === true } : null];
  }));
  return { code: room.code, hostId: room.hostId, phase: room.phase, teams };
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
  const clientId = validateClientId(payload.clientId);
  if (!clientId) return fail("Client ID is invalid.");
  if (typeof payload.nickname !== "string") return fail("Enter a nickname.");
  const nickname = payload.nickname.trim();
  if (!nickname) return fail("Enter a nickname.");
  if (nickname.length > MAX_NICKNAME_LENGTH) return fail("Nickname must be 16 characters or fewer.");
  return { ok: true, clientId, nickname };
}

function validateClientId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 128 ? value : null;
}
function normalizeCode(value) { return typeof value === "string" ? value.trim().toUpperCase() : ""; }
function isCode(value) { return value.length === 4 && [...value].every(char => CODE_ALPHABET.includes(char)); }
function fail(reason) { return { ok: false, reason }; }
function createRoomCode() {
  return Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}
