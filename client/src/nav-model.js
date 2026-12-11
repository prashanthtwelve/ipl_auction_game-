export function homeLabel(phase) {
  return phase === "end" ? "New game" : "Home";
}

// What the Home button does: nothing when you are already on the start screen,
// leave straight away after the auction, and ask first while a room is still active.
export function homeAction({ inRoom, phase }) {
  if (!inRoom) return "none";
  return phase === "end" ? "leave" : "confirm";
}

export function leaveMessage(isHost, phase) {
  if (phase === "lobby") {
    return isHost
      ? "Leave this room? Someone else becomes the host."
      : "Leave this room? Your team will be released.";
  }
  return "Leave this room? Your team and purse stay reserved, and you can rejoin with the same code.";
}
