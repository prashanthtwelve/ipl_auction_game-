export function renderResults(model, els) {
  els.sqs.textContent = "";
  if (model.empty) {
    els.sqs.textContent = model.empty;
  } else {
    model.rows.forEach(row => {
      const card = document.createElement("div");
      card.className = "sq";
      card.style.setProperty("--c", row.color);
      const title = document.createElement("h3");
      title.textContent = row.title;
      card.appendChild(title);
      [row.scoreLine, row.mixLine, row.squadLine].forEach(text => {
        const line = document.createElement("p");
        line.textContent = text;
        card.appendChild(line);
      });
      els.sqs.appendChild(card);
    });
  }

  els.awards.textContent = "";
  if (model.awardsEmpty) {
    els.awards.textContent = model.awardsEmpty;
  } else {
    model.awards.forEach(award => {
      const card = document.createElement("div");
      card.className = "sq";
      card.style.setProperty("--c", award.color);
      const title = document.createElement("h3");
      title.textContent = award.title;
      const detail = document.createElement("p");
      detail.textContent = award.detail;
      card.appendChild(title);
      card.appendChild(detail);
      els.awards.appendChild(card);
    });
  }
}
