const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function parseRoomParam(search) {
  if (typeof search !== "string") return null;
  const code = new URLSearchParams(search).get("room");
  if (!code) return null;
  const characters = [...code];
  if (characters.length !== 4) return null;
  const normalized = characters.map(character => character.toUpperCase());
  if (normalized.some((character, index) => character.length !== 1
    || !ROOM_CODE_ALPHABET.includes(character)
    || (characters[index] !== character && characters[index] !== character.toLowerCase()))) return null;
  return normalized.join("");
}

export function buildInviteLink(origin, code) {
  return origin + "/?room=" + code;
}
