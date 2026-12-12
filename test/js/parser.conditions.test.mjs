// Conditions on a follow-up's grants that the parser words.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPage, sheetPreviews, FIXTURES } from './harness.mjs';

const fixture = name => fs.readFileSync(path.join(FIXTURES, 'battles', name), 'utf8');

// Bartz's CASB with one more ability in the paste: a follow-up that attacks, grants
// [10% Damage Reduction Barrier 1], then [200% ATB 1] when `condition` passes. This is
// Barnabas's 斬一閃 (31547413), with `remainder: [3, 2]` on `eikonAwakeningBarnabas`, the
// COUNT_ABILITY_DONE counter of Semi-Prime Mode: Barnabas (56810). The test snapshot's battle.js
// predates Barnabas, so here the follow-up takes the ID of Barbariccia's Dual Awoken Wind II chase
// (31542854), which her mode counts the same way as `dualAwakeModeFirstBarbaricciaWindII`.
function generated(page, condition) {
  const sb = JSON.parse(fixture('bartz-casb.txt'));
  const id = '31542854';
  const sa = (order, type, cs, target, arg, cond = '') => ({ ability_id: id, ability_name: '', animation_id: '0',
    should_play_animation: '0', process_order: String(order), type: String(type), control_statement_type: String(cs),
    target_type: String(target), target_arg: '', arg, condition_type: cond ? '14002' : '0', condition_arg: cond });
  sb.abilities.push({ ability_id: id, action_id: '226', category_id: '17', exercise_type: '1',
    options: { name: '斬一閃', panel_name: '斬一閃', target_range: '4', target_segment: '8', target_method: '16', target_death: '4',
      active_target_method: '5', cast_time: '10', counter_enable: '1', status_ailments_id: '0', ss_point: '0' },
    sub_actions: [
      sa(1, 2, 0, 3003, 'factor: 90\nhitNum: 10\nelementIds: [107, 199]\nshouldHitForcely: 1'),
      sa(2, 8, 0, 1001, 'saIds: [50479]'),
      sa(3, 0, 1, 0, '', condition),
      sa(4, 8, 0, 1001, 'saIds: [50770]'),
      sa(5, 0, 4, 0, ''),
    ] });
  page.eval(`processBattleJson(${JSON.stringify(JSON.stringify(sb))})`);
  const row = sheetPreviews(page.document.getElementById('results').innerHTML).find(p => p.id === id);
  return row?.fields[row.cols.findIndex(c => c.name === 'Effects')];
}
const doneCount = (key, n, r) => `actorCondition: {\n    generalValue: {\n        ${key}: {\n            abilityDoneCount: { remainder: [${n}, ${r}] }\n        }\n    }\n}`;

test('a grant on every Nth cast of a follow-up says so', async () => {
  // The count goes up after each cast, so `remainder: [3, 2]` passes on casts 3, 6, 9…
  // (docs/decisions.md "Grants on every Nth cast").
  const page = await loadPage('ability_parser');
  const lead = 'Ten single attacks (0.90 each), grants [10% Damage Reduction Barrier 1] to the user, grants [200% ATB 1] to the user';
  assert.equal(generated(page, doneCount('dualAwakeModeFirstBarbaricciaWindII', 3, 2)), `${lead} every third cast`);
  assert.equal(generated(page, doneCount('dualAwakeModeFirstBarbaricciaWindII', 2, 1)), `${lead} every second cast`);
  // Other casts of the cycle, and a counter of some other ability, have no wording yet.
  assert.equal(generated(page, doneCount('dualAwakeModeFirstBarbaricciaWindII', 3, 0)), lead);
  assert.equal(generated(page, doneCount('dualAwakeModeFirstSnowIceII', 3, 2)), lead);
});

// The same follow-up with `subActions` of its own, each [order, type, control statement,
// target, arg, condition arg]; a condition is on the user's Heavy Charge (type 4001).
function heavyCharge(page, subActions) {
  const sb = JSON.parse(fixture('bartz-casb.txt'));
  const id = '31542854';
  sb.abilities.push({ ability_id: id, action_id: '226', category_id: '17', exercise_type: '1',
    options: { name: 'ヘヴィチャージ', panel_name: 'ヘヴィチャージ', target_range: '4', target_segment: '8', target_method: '16', target_death: '4',
      active_target_method: '5', cast_time: '10', counter_enable: '1', status_ailments_id: '0', ss_point: '0' },
    sub_actions: subActions.map(([order, type, cs, target, arg, cond = '']) => ({ ability_id: id, ability_name: '', animation_id: '0',
      should_play_animation: '0', process_order: String(order), type: String(type), control_statement_type: String(cs),
      target_type: String(target), target_arg: '', arg, condition_type: cond ? '4001' : '0', condition_arg: cond })) });
  page.eval(`processBattleJson(${JSON.stringify(JSON.stringify(sb))})`);
  const row = sheetPreviews(page.document.getElementById('results').innerHTML).find(p => p.id === id);
  return row?.fields[row.cols.findIndex(c => c.name === 'Effects')];
}

test("grants and attacks on the user's Heavy Charge say which levels they're for", async () => {
  // docs/decisions.md "Heavy Charge". 50479 is [10% Damage Reduction Barrier 1], 50770 [200% ATB 1],
  // 50110 [Heavy Charge +1] and 50112 [Heavy Charge =0].
  const page = await loadPage('ability_parser');
  const attack = factor => `factor: ${factor}\nhitNum: 6\nelementIds: [107, 199]\nshouldHitForcely: 1`;
  // Cloud's Spirit Attack (31543196): the ELSE carries `greaterEqual: 1`, which battle.js doesn't
  // check, so it's Heavy Charge 0-1. A branch with two grants gets a clause per level.
  assert.equal(heavyCharge(page, [
    [1, 0, 1, 0, '', 'greaterEqual: 2'], [2, 8, 0, 1001, 'saIds: [50770, 50112]'],
    [3, 0, 3, 0, '', 'greaterEqual: 1'], [4, 8, 0, 1001, 'saIds: [50479]'], [5, 0, 4, 0, ''],
  ]), 'Grants [10% Damage Reduction Barrier 1] to the user if the user has Heavy Charge 0-1, grants [200% ATB 1] and [Heavy Charge =0] to the user if the user has Heavy Charge 2');
  // One grant per level, every level covered: slashes, lowest level first.
  assert.equal(heavyCharge(page, [
    [1, 0, 1, 0, '', 'greaterEqual: 2'], [2, 8, 0, 1001, 'saIds: [50770]'],
    [3, 0, 2, 0, '', 'greaterEqual: 1'], [4, 8, 0, 1001, 'saIds: [50479]'],
    [5, 0, 3, 0, ''], [6, 8, 0, 1001, 'saIds: [50110]'], [7, 0, 4, 0, ''],
  ]), 'Grants [Heavy Charge +1]/[10% Damage Reduction Barrier 1]/[200% ATB 1] to the user if the user has Heavy Charge 0/1/2');
  // The same grant at every level is just the grant (Tempest Charge, 31540196).
  assert.equal(heavyCharge(page, [
    [1, 0, 1, 0, '', 'greaterEqual: 1'], [2, 8, 0, 1001, 'saIds: [50110]'],
    [3, 0, 3, 0, ''], [4, 8, 0, 1001, 'saIds: [50110]'], [5, 0, 4, 0, ''],
  ]), 'Grants [Heavy Charge +1] to the user');
  // A multiplier that changes with Heavy Charge (Chaotic Shock, 31541849).
  assert.equal(heavyCharge(page, [
    [1, 0, 1, 0, '', 'greaterEqual: 2'], [2, 2, 0, 3003, attack(95)],
    [3, 0, 3, 0, ''], [4, 2, 0, 3003, attack(85)], [5, 0, 4, 0, ''],
  ]), 'Six single attacks (0.85/0.95 each) if the user has Heavy Charge 0-1/2');
  // The same attack at every level, with a grant at one of them (Earth Destroyer, 30549391).
  assert.equal(heavyCharge(page, [
    [1, 0, 1, 0, '', 'greaterEqual: 2'], [2, 2, 0, 3003, attack(90)], [3, 8, 0, 1001, 'saIds: [50770]'],
    [4, 0, 3, 0, ''], [5, 2, 0, 3003, attack(90)], [6, 0, 4, 0, ''],
  ]), 'Six single attacks (0.90 each), grants [200% ATB 1] to the user if the user has Heavy Charge 2');
});
