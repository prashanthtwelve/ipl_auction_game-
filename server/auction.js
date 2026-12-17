import {
  players as sourcePlayers,
  nextBid,
  validateBid,
  scoreSquad,
  rankTeams,
  computeAwards
} from "./rules/index.js";

export const LOT_SECONDS = 15;
export const BID_SECONDS = 12;
export const HOLD_SECONDS = 4;
export const TICK_MS = 1000;

const ROLE_KEYS = ["WK", "BAT", "AR", "BOWL"];

export function createAuctionEngine(io, rooms, options = {}) {
  const durations = {
    LOT_SECONDS: options.timers?.LOT_SECONDS ?? LOT_SECONDS,
    BID_SECONDS: options.timers?.BID_SECONDS ?? BID_SECONDS,
    HOLD_SECONDS: options.timers?.HOLD_SECONDS ?? HOLD_SECONDS,
    TICK_MS: options.timers?.TICK_MS ?? TICK_MS
  };
  const playerPool = (options.players ?? sourcePlayers).map((player, id) => ({ ...player, id: player.id ?? id }));
  const shuffle = options.shuffle ?? shufflePlayers;
  const setIntervalFn = options.setIntervalFn ?? setInterval;
  const clearIntervalFn = options.clearIntervalFn ?? clearInterval;
  const reportTimerError = options.onTimerError ?? (error => console.error("Auction timer error:", error));
  const now = options.now ?? Date.now;
  const bidTimes = new Map();

  io.on("connection", socket => {
    socket.on("bid", (...args) => {
      if (args.length > 0) return deny(socket, "Invalid bid.");
      bidFromSocket(socket);
    });
    socket.on("auction:pause", (_payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const room = rooms.get(socket.data.roomCode);
      const member = room?.members.get(socket.data.clientId);
      const runtime = room?.auctionRuntime;
      if (!member || member.socketId !== socket.id || !member.team || !runtime?.teams.has(member.team) || room.phase !== "auction" || runtime.sold) return reply({ ok: false, reason: "Pause is only available while a player is on the block." });
      if (runtime.paused) {
        if (runtime.paused.clientId !== member.clientId) return reply({ ok: false, reason: "Only the player who paused can resume." });
        runtime.paused = null;
      } else {
        if (runtime.pauseUsed.has(member.team)) return reply({ ok: false, reason: "Your team has already used its pause." });
        runtime.pauseUsed.add(member.team);
        runtime.paused = { clientId: member.clientId, team: member.team, secondsLeft: 10 };
      }
      broadcast(room, runtime);
      reply({ ok: true });
    });
  });

  function startAuction(room) {
    if (room.phase !== "lobby") return { ok: false, reason: "The auction has already started." };
    if (room.teams.size === 0) return { ok: false, reason: "At least one team must be claimed." };
    if (playerPool.length === 0) return { ok: false, reason: "There are no players to auction." };

    const teams = new Map();
    for (const [code, clientId] of room.teams) {
      const owner = room.members.get(clientId);
      teams.set(code, { owner: owner.nickname, purse: 120, squad: [] });
    }
    const shuffledOrder = shuffle([...playerPool]);
    const testPoolSize = Number.isInteger(options.poolSize) && options.poolSize >= 1 && options.poolSize <= shuffledOrder.length
      ? options.poolSize
      : null;
    const chosenLots = Number.isInteger(room.lots) && room.lots >= 1 ? Math.min(room.lots, shuffledOrder.length) : null;
    const poolSize = testPoolSize ?? chosenLots ?? shuffledOrder.length;
    const order = shuffledOrder.slice(0, poolSize);
    const runtime = {
      paused: null,
      pauseUsed: new Set(),
      order,
      index: 0,
      bid: 0,
      leadTeam: null,
      secondsLeft: durations.LOT_SECONDS,
      sold: null,
      holdLeft: 0,
      bidLog: [],
      teams,
      sales: [],
      results: null,
      timer: null,
      stopTimer
    };
    room.auctionRuntime = runtime;
    room.phase = "auction";
    openLot(runtime, durations.LOT_SECONDS);
    broadcast(room, runtime);
    runtime.timer = setIntervalFn(() => safeTick(room, runtime), durations.TICK_MS);
    return { ok: true, state: snapshot(room, runtime) };
  }

  function bidFromSocket(socket) {
    const room = rooms.get(socket.data.roomCode);
    const clientId = socket.data.clientId;
    const member = room?.members.get(clientId);
    const runtime = room?.auctionRuntime;
    if (!room || !member || member.socketId !== socket.id) return deny(socket, "Join the active room again before bidding.");
    if (runtime?.paused) return deny(socket, "The clock is paused.");
    if (runtime?.sold) return deny(socket, "Wait for the next player.");
    const sentAt = now();
    const recentBids = (bidTimes.get(member.clientId) ?? []).filter(time => sentAt - time < 1_000);
    if (recentBids.length >= 5) {
      bidTimes.set(member.clientId, recentBids);
      return deny(socket, "Too many bids. Try again soon.");
    }
    recentBids.push(sentAt);
    bidTimes.set(member.clientId, recentBids);
    if (!runtime || room.phase !== "auction") return deny(socket, "There is no active auction.");
    if (!member.team || !runtime.teams.has(member.team)) return deny(socket, "Spectators cannot bid. Claim a team before the auction starts.");

    const teamCode = member.team;
    const team = runtime.teams.get(teamCode);
    const player = runtime.order[runtime.index];
    const amount = nextBid(runtime.bid, runtime.leadTeam !== null, player.basePriceCr);
    const validation = validateBid(
      { id: teamCode, purseLeft: team.purse, squad: team.squad },
      player,
      amount,
      { leaderTeamId: runtime.leadTeam }
    );
    if (!validation.ok) return deny(socket, validation.reason);

    runtime.bid = amount;
    runtime.leadTeam = teamCode;
    runtime.secondsLeft = durations.BID_SECONDS;
    runtime.bidLog.push({ team: teamCode, bid: amount });
    if (runtime.bidLog.length > 6) runtime.bidLog.splice(0, runtime.bidLog.length - 6);
    broadcast(room, runtime);
  }

  function safeTick(room, runtime) {
    try {
      if (rooms.get(room.code) !== room || room.phase !== "auction" || room.auctionRuntime !== runtime) {
        stopTimer(runtime);
        return;
      }
      tick(room, runtime);
    } catch (error) {
      try { reportTimerError(error); } catch {}
    }
  }

  function tick(room, runtime) {
    if (runtime.paused) {
      runtime.paused.secondsLeft--;
      if (runtime.paused.secondsLeft <= 0) runtime.paused = null;
    } else if (runtime.sold) {
      runtime.holdLeft = Math.max(0, runtime.holdLeft - 1);
      if (runtime.holdLeft === 0) advance(room, runtime);
    } else {
      runtime.secondsLeft = Math.max(0, runtime.secondsLeft - 1);
      if (runtime.secondsLeft === 0) settleLot(room, runtime);
    }
    broadcast(room, runtime);
  }

  function settleLot(room, runtime) {
    const player = runtime.order[runtime.index];
    if (runtime.leadTeam) {
      const team = runtime.teams.get(runtime.leadTeam);
      team.purse = round2(team.purse - runtime.bid);
      team.squad.push(player);
      runtime.sales.push({ playerId: player.id, team: runtime.leadTeam, price: runtime.bid });
      runtime.sold = { team: runtime.leadTeam, price: runtime.bid };
    } else {
      runtime.sold = { team: null, price: null };
    }
    runtime.holdLeft = durations.HOLD_SECONDS;
  }

  function advance(room, runtime) {
    if (allClaimedTeamsFull(room, runtime) || runtime.index + 1 >= runtime.order.length) {
      finish(room, runtime);
      return;
    }
    runtime.index++;
    openLot(runtime, durations.LOT_SECONDS);
  }

  function finish(room, runtime) {
    stopTimer(runtime);
    runtime.results = computeResults(runtime);
    room.phase = "end";
  }

  function snapshot(room, runtime = room.auctionRuntime) {
    if (!runtime) return null;
    const player = runtime.order[runtime.index];
    return {
      phase: room.phase,
      paused: runtime.paused ? { ...runtime.paused } : null,
      pauseUsed: [...runtime.pauseUsed],
      lot: {
        index: runtime.index,
        total: runtime.order.length,
        player: projectPlayer(player)
      },
      bid: runtime.bid,
      nextBid: nextBid(runtime.bid, runtime.leadTeam !== null, player.basePriceCr),
      leadTeam: runtime.leadTeam,
      secondsLeft: runtime.secondsLeft,
      lotSeconds: durations.LOT_SECONDS,
      sold: runtime.sold ? { team: runtime.sold.team, price: runtime.sold.price } : null,
      holdLeft: runtime.holdLeft,
      bidLog: runtime.bidLog.map(entry => ({ team: entry.team, bid: entry.bid })),
      rem: runtime.order.slice(runtime.index + 1).map(item => item.id).sort((a, b) => a - b),
      teams: Object.fromEntries([...runtime.teams].map(([code, team]) => [code, {
        owner: team.owner,
        purse: team.purse,
        count: team.squad.length,
        overseas: team.squad.filter(item => item.nationality === "OS").length,
        mix: Object.fromEntries(ROLE_KEYS.map(role => [role, team.squad.filter(item => item.role === role).length])),
        squadNames: team.squad.map(item => item.name)
      }])),
      sales: runtime.sales.map(sale => ({ playerId: sale.playerId, team: sale.team, price: sale.price })),
      results: runtime.results
    };
  }

  function broadcast(room, runtime) {
    const state = snapshot(room, runtime);
    io.to(room.code).emit("auction:state", state);
    return state;
  }

  function sendState(socket, room) {
    if (room?.auctionRuntime) socket.emit("auction:state", snapshot(room));
  }

  function forgetClient(clientId) { bidTimes.delete(clientId); }

  function deleteRoom(code) {
    const room = rooms.get(code);
    if (!room) return false;
    if (room.auctionRuntime) stopTimer(room.auctionRuntime);
    return rooms.delete(code);
  }

  function stopAll() {
    for (const room of rooms.values()) if (room.auctionRuntime) stopTimer(room.auctionRuntime);
  }

  function removeTeam(room, code) {
    const runtime = room.auctionRuntime;
    if (!runtime || !code) return;
    runtime.teams.delete(code);
    runtime.sales = runtime.sales.filter(sale => sale.team !== code);
    if (runtime.paused?.team === code) runtime.paused = null;
    if (runtime.leadTeam === code && !runtime.sold) { runtime.paused=null; openLot(runtime, durations.LOT_SECONDS); }
    if (room.phase === "auction" && (runtime.teams.size === 0 || allClaimedTeamsFull(room, runtime))) finish(room, runtime);
    broadcast(room, runtime);
  }

  return { forgetClient, removeTeam, startAuction, sendState, deleteRoom, stopAll, playerCount: playerPool.length };

  function stopTimer(runtime) {
    if (runtime.timer !== null) {
      clearIntervalFn(runtime.timer);
      runtime.timer = null;
    }
  }
}

function openLot(runtime, lotSeconds) {
  const player = runtime.order[runtime.index];
  runtime.bid = round2(player.basePriceCr);
  runtime.leadTeam = null;
  runtime.secondsLeft = lotSeconds;
  runtime.sold = null;
  runtime.holdLeft = 0;
  runtime.bidLog = [];
}

function allClaimedTeamsFull(room, runtime) {
  return room.teams.size > 0 && [...room.teams.keys()].every(code => (runtime.teams.get(code)?.squad.length ?? 0) >= 11);
}

function computeResults(runtime) {
  const ranked = rankTeams([...runtime.teams].map(([team, state]) => {
    const score = scoreSquad({ players: state.squad, purseLeft: state.purse });
    return { team, owner: state.owner, squad: state.squad, purseLeft: state.purse, score };
  }));
  const ranking = ranked.map(row => {
    const mix = Object.fromEntries(ROLE_KEYS.map(role => [role, row.squad.filter(player => player.role === role).length]));
    return {
      team: row.team,
      owner: row.owner,
      balance: row.score.balance,
      quality: row.score.quality,
      budget: row.score.budget,
      total: row.score.total,
      mix,
      squadNames: row.squad.map(player => player.name)
    };
  });
  const salesWithPlayer = runtime.sales.map(sale => ({
    ...sale,
    player: runtime.order.find(player => player.id === sale.playerId),
    priceCr: sale.price
  }));
  return { ranking, awards: computeAwards(salesWithPlayer) };
}

function projectPlayer(player) {
  return {
    id: player.id,
    name: player.name,
    role: player.role,
    nationality: player.nationality,
    team2026: player.team2026,
    rating: player.rating,
    basePriceCr: player.basePriceCr,
    stats: player.stats
  };
}

function shufflePlayers(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function deny(socket, reason) {
  socket.emit("bid:denied", { reason });
}

function round2(value) { return Math.round((value + Number.EPSILON) * 100) / 100; }
