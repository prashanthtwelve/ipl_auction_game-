export const FULL_TEAMS = { CSK: "Chennai Super Kings", MI: "Mumbai Indians", RCB: "Royal Challengers Bengaluru", KKR: "Kolkata Knight Riders", DC: "Delhi Capitals", SRH: "Sunrisers Hyderabad", RR: "Rajasthan Royals", PBKS: "Punjab Kings", GT: "Gujarat Titans", LSG: "Lucknow Super Giants" };
export function spokenAmount(amount) {
  const lakh = Math.round(amount * 100);
  return [Math.floor(lakh / 100) ? Math.floor(lakh / 100) + " crore" : "", lakh % 100 ? lakh % 100 + " lakh" : ""].filter(Boolean).join(" ") || "0 lakh";
}
export function announcement(state) {
  if (state.sold) return state.sold.team ? "Sold to " + FULL_TEAMS[state.sold.team] + " for " + spokenAmount(state.sold.price) : "No bids. Next player.";
  return state.leadTeam ? FULL_TEAMS[state.leadTeam] + " leading with " + spokenAmount(state.bid) : "";
}
export function createAnnouncer(env = globalThis) {
  let lastKey = null;
  let context;
  return state => {
    try {
      const text = announcement(state);
      const key = state.lot.index + ":" + text;
      if (!text || key === lastKey) return;
      lastKey = key;
      if (env.speechSynthesis && env.SpeechSynthesisUtterance) {
        env.speechSynthesis.cancel();
        env.speechSynthesis.speak(new env.SpeechSynthesisUtterance(text));
      }
      if (state.sold?.team) {
        const Audio = env.AudioContext || env.webkitAudioContext;
        if (!Audio) return;
        context ||= new Audio();
        Promise.resolve(context.resume()).catch(() => {});
        for (const offset of [0, .18]) {
          const oscillator = context.createOscillator(), gain = context.createGain();
          const at = context.currentTime + offset;
          oscillator.type = "triangle";
          oscillator.frequency.setValueAtTime(160, at);
          oscillator.frequency.exponentialRampToValueAtTime(55, at + .09);
          gain.gain.setValueAtTime(.35, at);
          gain.gain.exponentialRampToValueAtTime(.001, at + .12);
          oscillator.connect(gain); gain.connect(context.destination);
          oscillator.start(at); oscillator.stop(at + .13);
        }
      }
    } catch {}
  };
}
