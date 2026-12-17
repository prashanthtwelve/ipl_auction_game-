import { TM } from "./ui-constants.js";
export function el(tag, className, text) { const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node; }
export function teamMark(code) {const mark=el("span","mk"+(["CSK","SRH","LSG"].includes(code)?" dk":""),code);mark.style.setProperty("--tc",TM[code]?.[2]||"var(--mute)");return mark;}
export function squadSlots(mix={}) {const slots=el("div","slots");const roles=Object.entries(mix).flatMap(([role,count])=>Array(count).fill(role==="BOWL"?"BWL":role));for(let i=0;i<11;i++)slots.append(el("span",roles[i]?"f":"",roles[i]||""));return slots;}
