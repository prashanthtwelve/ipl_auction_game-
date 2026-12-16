import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { players, incrementFor, nextBid, validateBid, scoreSquad, rankTeams, computeAwards } from "./index.js";

const p = (role = "BAT", nationality = "IN", rating = 75) => ({ name: "Test", role, nationality, rating });
const team = (squad = [], purseLeft = 120, id = "A") => ({ id, squad, purseLeft });

test("players preserve source data and expose file-index ids", () => {
  const source = JSON.parse(readFileSync(new URL("../../data/players.json", import.meta.url), "utf8"));
  assert.deepEqual(players, source.map((player, id) => ({ ...player, id })));
  assert.equal(players[0].id, 0);
  assert.equal(players.at(-1).id, players.length - 1);
  assert.equal(typeof players[0].name, "string");
});

test("bid increments and transition boundaries", () => {
  assert.equal(incrementFor(4.75), .25); assert.equal(nextBid(4.75, true, 1), 5);
  assert.equal(incrementFor(5), .5); assert.equal(nextBid(9.5, true, 1), 10);
  assert.equal(incrementFor(10), 1); assert.equal(nextBid(10, true, 1), 11);
  assert.equal(nextBid(4.75, false, 2.345), 2.35);
  assert.equal(nextBid(.1, true, 0), .35);
});

test("validateBid accepts a valid bid and checks each rejection", () => {
  assert.deepEqual(validateBid(team(), p(), 1), { ok: true });
  assert.match(validateBid(team([],120,"A"),p(),1,{leaderTeamId:"A"}).reason,/leading/i);
  assert.match(validateBid(team([],1),p(),2).reason,/enough purse/i);
  assert.match(validateBid(team(Array.from({length:11},()=>p("BAT"))),p(),1).reason,/full/i);
  assert.match(validateBid(team(Array.from({length:4},()=>p("BAT","OS"))),p("BAT","OS"),1).reason,/overseas/i);
  assert.match(validateBid(team(Array.from({length:5},()=>p("BAT"))),p("BAT"),1).reason,/role limit/i);
  assert.deepEqual(validateBid(team([...Array.from({length:5},()=>p("BAT")),...Array.from({length:2},()=>p("WK")),...Array.from({length:2},()=>p("AR"))],.3),p("BOWL"),0),{ok:true});
  assert.match(validateBid(team([...Array.from({length:5},()=>p("BAT")),...Array.from({length:2},()=>p("WK")),...Array.from({length:2},()=>p("AR"))],.29),p("BOWL"),0).reason,/remaining squad/i);
});

test("scoring follows balance, quality, budget formulas", () => {
  const result=scoreSquad({players:[p("WK", "IN",90)],purseLeft:42});
  assert.equal(result.balance,0); assert.equal(result.budget,5); assert.ok(Math.abs(result.quality-3.6363636363636367)<1e-12); assert.ok(Math.abs(result.total-8.636363636363637)<1e-12);
});

test("hand-calculated complete squads score balance, quality, budget, and total", () => {
  const idealSquad = [p("WK"), ...Array.from({length:4}, () => p("BAT")), ...Array.from({length:2}, () => p("AR")), ...Array.from({length:4}, () => p("BOWL"))];
  const extraBatterSquad = [...Array.from({length:5}, () => p("BAT")), ...Array.from({length:2}, () => p("AR")), ...Array.from({length:4}, () => p("BOWL"))];

  assert.deepEqual(scoreSquad({players:idealSquad,purseLeft:12}), {balance:50,quality:20,budget:10,total:80});
  assert.deepEqual(scoreSquad({players:extraBatterSquad,purseLeft:12}), {balance:42,quality:20,budget:10,total:72});
});

test("rank ties use higher quality and does not mutate input", () => {
  const teams=[{id:"low",score:{total:80,quality:20}},{id:"high",score:{total:80,quality:30}}];
  assert.deepEqual(rankTeams(teams).map(x=>x.id),["high","low"]);
  assert.equal(teams[0].id,"low");
});

test("awards choose each stated metric and handle empty sales", () => {
  assert.deepEqual(computeAwards([]),{bestBargain:null,biggestOverspend:null,topStarBuy:null});
  const a={player:p("BAT","IN",90),priceCr:10}; const b={player:p("WK","OS",100),priceCr:20};
  const awards=computeAwards([a,b]);
  assert.equal(awards.bestBargain,a); assert.equal(awards.topStarBuy,b); assert.equal(awards.biggestOverspend,b);
});


