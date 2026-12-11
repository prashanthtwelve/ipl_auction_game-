export function renderTeams(model, box) {
  box.textContent = "";
  if (model.empty) {
    const empty = document.createElement("p");
    empty.className = "note";
    empty.textContent = model.empty;
    box.appendChild(empty);
    return;
  }
  model.cards.forEach(card => {
    const element = document.createElement("div");
    element.className = "sq";
    element.style.setProperty("--c", card.color);
    const title = document.createElement("h3");
    title.textContent = card.title;
    element.appendChild(title);
    [card.summaryLine, card.mixLine, card.squadLine].forEach(line => {
      const p = document.createElement("p");
      p.textContent = line;
      element.appendChild(p);
    });
    box.appendChild(element);
  });
}
