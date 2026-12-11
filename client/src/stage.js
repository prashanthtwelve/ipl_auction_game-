import { av } from "./ui-constants.js";

let previousLotKey;
let hasRenderedLot = false;

export function renderStage(model, els) {
  els.sr.textContent = model.roomPill;
  els.sm.textContent = model.teamPill;
  els.trole.textContent = model.roleTag;
  els.tnat.textContent = model.natTag;
  els.trate.textContent = model.ratingTag;
  els.pname.textContent = model.name;
  els.base.textContent = model.baseLine;
  els.bid.textContent = model.bidText;
  els.badge.textContent = model.badge.text;
  els.badge.style.background = model.badge.background;
  els.badge.style.borderColor = model.badge.border;
  els.badge.style.color = model.badge.color;
  els.tnum.textContent = model.timerText;
  els.arc.setAttribute("stroke-dashoffset", String(model.ringOffset));
  els.talk.textContent = model.talk;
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

  els.blog.textContent = "";
  if (model.logLines.length === 0) {
    els.blog.textContent = model.logEmpty;
  } else {
    model.logLines.forEach(line => {
      const element = document.createElement("div");
      element.textContent = line;
      els.blog.appendChild(element);
    });
  }

  if (model.stamp.show) {
    els.stxt.textContent = model.stamp.big;
    els.ssub.textContent = model.stamp.sub;
    els.stamp.className = model.stamp.unsold ? "on un" : "on";
  } else {
    els.stamp.className = "";
  }

  if (!hasRenderedLot || model.lotKey !== previousLotKey) {
    hasRenderedLot = true;
    previousLotKey = model.lotKey;
    els.av.innerHTML = av(model.avatarIndex, model.avatarPlayer, model.avatarColor, model.avatarLotNo);
    els.stats.textContent = "";
    model.stats.forEach(stat => {
      const row = document.createElement("div");
      const label = document.createElement("span");
      const value = document.createElement("b");
      label.textContent = stat.label;
      value.textContent = stat.value;
      row.appendChild(label);
      row.appendChild(value);
      els.stats.appendChild(row);
    });
    els.stamp.className = "";
  }
}
