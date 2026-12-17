import { el, teamMark } from "./dom.js";
export function renderResults(model, els) {
 els.sqs.replaceChildren();if(model.empty)els.sqs.textContent=model.empty;
 model.rows.forEach((row,index)=>{
  const data=model.card.rows[index],card=el("details","sq"),summary=el("summary","row"),meter=el("div","mt");card.style.setProperty("--c",row.color);
  summary.append(teamMark(data.team),el("span","nm",data.owner),el("span","sc",data.total.toFixed(1)+" / 100"));summary.setAttribute("aria-label",row.title);
  meter.style.width=Math.max(0,Math.min(100,data.total))+"%";
  card.append(summary,meter);[row.scoreLine,row.mixLine,row.squadLine].forEach(text=>card.append(el("p","det",text)));els.sqs.append(card);
 });
 els.awards.replaceChildren();if(model.awardsEmpty)els.awards.textContent=model.awardsEmpty;
 model.awards.forEach(award=>{const card=el("div","aw");card.append(el("b",null,award.title),el("span","mono",award.detail));els.awards.append(card);});
}
