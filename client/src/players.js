function mark(box, attribute, value) {
  Array.from(box.children).forEach(button => button.classList.toggle("on", button.dataset[attribute] === value));
}

export function renderPlayers(model, els, onToggle) {
  els.pscope.hidden = !model.showScope;
  mark(els.pscope, "s", model.scope);
  mark(els.prole, "r", model.filters.role);
  mark(els.pnat, "n", model.filters.nat);
  els.pnote.textContent = model.note.split(". Sorted")[0] + ", sorted by rating";
  els.plist.textContent = "";
  if (model.rows.length === 0) {
    const empty = document.createElement("p");
    empty.className = "note";
    empty.textContent = model.empty;
    const clear=document.createElement("button");clear.className="txt";clear.textContent="Clear filters";clear.onclick=()=>onToggle(null,true);empty.append(" ",clear);
    els.plist.appendChild(empty);
    return;
  }
  model.rows.forEach(row => {
    const button = document.createElement("button");
    button.setAttribute("aria-expanded", String(row.open));
    button.className = "prow" + (row.open ? " open" : "");
    button.style.setProperty("--c", row.color);
    const top = document.createElement("div");
    top.className = "pn";
    const name = document.createElement("b");
    name.textContent = row.name;
    const rating = document.createElement("span");
    rating.textContent = row.rating;
    top.appendChild(name);
    top.appendChild(rating);
    const meta = document.createElement("div");
    meta.className = "pm";
    meta.textContent = row.meta;
    button.appendChild(top);
    button.appendChild(meta);
    if (row.badge) {
      const badge = document.createElement("div");
      badge.className = "pb";
      badge.textContent = row.badge;
      button.appendChild(badge);
    }
    const stats = document.createElement("div");
    stats.className = "pst";
    row.stats.forEach(stat => {
      const cell = document.createElement("div");
      const label = document.createElement("span");
      const value = document.createElement("b");
      label.textContent = stat.label;
      value.textContent = stat.value;
      cell.appendChild(label);
      cell.appendChild(value);
      stats.appendChild(cell);
    });
    button.appendChild(stats);
    button.addEventListener("click", () => onToggle(row.id));
    els.plist.appendChild(button);
  });
}
