import { el, teamMark, squadSlots } from "./dom.js";
import { FULL_TEAMS } from "./announcements.js";
export function renderTeams(model, box, lobby, auction) {
 box.replaceChildren();if(model.empty){box.append(el("p","note",model.empty));return;}
 model.cards.forEach(card=>{
  const code=card.title.split(" · ")[0],live=auction?.teams[code];
  const article=el("article","team-ledger"),row=el("div","row"),name=el("div","nm",FULL_TEAMS[code]);
  row.append(teamMark(code),name,el("span","st",lobby?.teams[code]?.nickname||""));
  article.append(row,el("p","summary",card.summaryLine),squadSlots(live?.mix));
  const details=el("details"),summary=el("summary",null,"Squad");details.append(summary,el("p","summary",card.mixLine),el("p","summary",card.squadLine));article.append(details);box.append(article);
 });
}
