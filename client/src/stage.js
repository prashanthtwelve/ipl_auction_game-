import { av } from "./ui-constants.js";

let previousLotKey;
let hasRenderedLot = false;

export function renderStage(model, els, state, myTeam) {
  els.sr.textContent = model.roomPill;
  els.sm.textContent = model.teamPill;
  els.trole.textContent = state?.lot.player.role || model.roleTag;
  els.tnat.textContent = state ? (state.lot.player.nationality === "IN" ? "Indian" : "Overseas") : model.natTag;
  els.trate.textContent = model.ratingTag;
  els.pname.textContent = model.name;
  els.base.textContent = model.baseLine;
  if (state) {
    const teamTag = document.getElementById("teamtag");
    teamTag.hidden = !state.lot.player.team2026;
    teamTag.textContent = state.lot.player.team2026 ? state.lot.player.team2026 + " 2026" : "";
    document.getElementById("bidcaption").textContent = state.leadTeam ? "Current bid" : "Opening bid";
    document.getElementById("leadername").textContent = state.leadTeam ? state.teams[state.leadTeam]?.owner + (state.leadTeam === myTeam ? " (you)" : "") : "No bids yet";
  }
  els.bid.textContent = model.bidText;
  els.badge.textContent = model.badge.text;
  els.badge.style.background = model.badge.background;
  els.badge.style.borderColor = model.badge.border;
  els.badge.style.color = model.badge.color;
  els.tnum.textContent = model.timerText;
  els.arc.style.transform = "scaleX(" + (1 - model.ringOffset / 201) + ")";
  els.talk.textContent = model.talk;
  els.talk.classList.toggle("go", Boolean(state?.leadTeam && state.secondsLeft <= 4 && !state.paused));
  if (els.need) els.need.textContent = model.needText;
  els.bidbtn.textContent = model.button.text;
  els.bidbtn.disabled = model.button.disabled;

  els.strip.textContent = "";
  model.chips.forEach(chip => {
    const element = document.createElement("div");
    element.className = "chip" + (chip.mine ? " me" : "");
    element.style.setProperty("--c", chip.color);
    const label = document.createElement("b");
    label.textContent = chip.label;
    element.appendChild(label);
    element.appendChild(document.createTextNode(chip.detail));
    els.strip.appendChild(element);
  });

  els.blog.replaceChildren();
  if (model.stamp.show) {
    els.stxt.textContent = model.stamp.big;
    els.ssub.textContent = model.stamp.sub;
    els.stamp.className = model.stamp.unsold ? "on un" : "on";
  } else {
    els.stamp.className = "";
  }

  const renderKey = model.roomPill + ":" + model.lotKey + ":" + model.name;
  if (!hasRenderedLot || renderKey !== previousLotKey) {
    hasRenderedLot = true;
    previousLotKey = renderKey;
    els.av.innerHTML = av(model.avatarIndex, model.avatarPlayer, model.avatarColor, model.avatarLotNo, state?.lot.player.team2026);
    els.av.style.setProperty("--c", model.avatarColor);
    els.stats.textContent = "";
    const stats = state ? [{ label: "Rating", value: state.lot.player.rating }, ...model.stats] : model.stats;
    stats.forEach(stat => {
      const row = document.createElement("div");
      const label = document.createElement("span");
      const value = document.createElement("b");
      label.textContent = stat.label;
      value.textContent = stat.value;
      row.appendChild(label);
      row.appendChild(value);
      els.stats.appendChild(row);
    });
  }
}
