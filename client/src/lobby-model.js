import { TEAMS } from "./ui-constants.js";

export function buildLobbyModel(lobbyState, myClientId) {
  const teams = lobbyState?.teams || {};
  const claimedTeams = Object.entries(teams).filter(([, owner]) => Boolean(owner));
  const claimedCount = claimedTeams.length;
  const unreadyCount = claimedTeams.filter(([, owner]) => owner.ready !== true).length;
  const isHost = lobbyState?.hostId === myClientId;
  let myTeam = null;
  let myReady = false;

  const tiles = TEAMS.map(([code, city, color]) => {
    const owner = teams[code];
    const hasOwner = Boolean(owner);
    const mine = hasOwner && owner.clientId === myClientId;
    if (mine) {
      myTeam = code;
      myReady = owner.ready === true;
    }
    const ready = hasOwner && owner.ready === true;
    return {
      code,
      city,
      color,
      ownerText: !hasOwner ? "Offline" : mine ? owner.nickname + " (you)" : owner.nickname,
      ownerClass: !hasOwner ? "" : mine ? "mine" : "taken",
      ready,
      hasOwner,
      readyLabel: hasOwner ? (ready ? "Ready" : "Not ready") : ""
    };
  });

  const lots = lobbyState?.lots ?? 0;
  const poolSize = lobbyState?.poolSize ?? 0;
  const auctioned = lots > 0 ? (poolSize > 0 ? Math.min(lots, poolSize) : lots) : poolSize;
  const lotsNote = auctioned === 1 ? "1 player will be auctioned." : auctioned + " players will be auctioned.";

  let statusText = "Waiting for the host to start.";
  if (isHost) {
    if (!myTeam) statusText = "Claim a team first, then start.";
    else if (unreadyCount > 0) {
      statusText = `Waiting for ${unreadyCount} player${unreadyCount === 1 ? "" : "s"} to get ready.`;
    } else {
      statusText = "Everyone is ready. Start when you like.";
    }
  }

  return {
    tiles,
    isHost,
    myTeam,
    myReady,
    rdy: {
      show: myTeam !== null,
      text: myReady ? "Ready. Tap to undo" : "I’m ready"
    },
    go: {
      show: isHost,
      disabled: claimedCount < 1 || unreadyCount > 0
    },
    count: claimedCount,
    lotsShow: isHost,
    lotsSelected: lots,
    lotsNote,
    statusText,
    onlineText: claimedCount + " of 10 online"
  };
}
