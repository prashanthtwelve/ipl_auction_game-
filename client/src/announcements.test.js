import test from "node:test";
import assert from "node:assert/strict";
import { spokenAmount, announcement, createAnnouncer } from "./announcements.js";
test("announcements use full names, crore/lakh and first bid", () => {
 assert.equal(spokenAmount(2.25), "2 crore 25 lakh"); assert.equal(spokenAmount(.75), "75 lakh");
 assert.equal(announcement({ leadTeam: "MI", bid: 2 }), "Mumbai Indians leading with 2 crore");
 assert.equal(announcement({ sold: {team:null} }), "No bids. Next player.");
 assert.equal(announcement({ sold: {team:"MI",price:2.25} }), "Sold to Mumbai Indians for 2 crore 25 lakh");
});
test("announcements cancel on changes, deduplicate clock ticks, and tolerate unavailable speech", () => {
 let cancellations=0,spoken=0;
 const say=createAnnouncer({speechSynthesis:{cancel(){cancellations++},speak(){spoken++}},SpeechSynthesisUtterance:class{}});
 const state={lot:{index:0},leadTeam:"MI",bid:2};say(state);say(state);say({...state,bid:2.5});
 assert.equal(cancellations,2);assert.equal(spoken,2);
 assert.doesNotThrow(()=>createAnnouncer({})(state));
});
