// Follow-ups the Status tab describes in their casting status get no Other-tab row
// (docs/decisions.md "Follow-ups described in their status").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPage, FIXTURES } from './harness.mjs';

const fixture = name => fs.readFileSync(path.join(FIXTURES, 'battles', name), 'utf8');

// The Status rows as the tab had them on 2026-11-30.
const CASTERS = [
  { ID: '56446', 'Common Name': 'Crystal Force Chase Mode: Bartz', Effects: 'Grants [Instant ATB 1], [Instant Cast 1] to user after casting a Soul Break or Limit Break', 'Default Duration': '1 turn', 'Coded Name': 'CHASE_MODE_FOR_CRYSTAL_FORCE_BUTS' },
  { ID: '56646', 'Common Name': 'SB/LB Chase Mode: Instant Cast 1, Instant ATB 1', Effects: 'Grants [Instant Cast 1], [Instant ATB 1] after casting a Soul Break or Limit Break', 'Default Duration': '1 turn', 'Coded Name': 'CHASE_MODE_FOR_ATB_TIME_MAX_1_CHANGE_CAST_TIME_MAX_1' },
];

test("a follow-up shared with a status outside the family isn't kept by the family's rows", async () => {
  // 31546773 grants [Instant ATB 1] and [Instant Cast 1]. Crystal Force Chase Mode: Bartz casts
  // it, and most Crystal Force Chase Mode follow-ups have rows (the Radiant Strikes), but the
  // generic SB/LB Chase Mode casts it too, and both statuses describe it.
  const page = await loadPage('ability_parser', { sheets: s => ({
    ...s,
    other: s.other.filter(r => String(r.ID) !== '31546773'),
    status: [...s.status.filter(r => !CASTERS.some(c => c.ID === String(r.ID))), ...CASTERS],
  }) });
  page.eval(`processBattleJson(${JSON.stringify(fixture('bartz-casb.txt'))})`);
  const html = page.document.getElementById('results').innerHTML;
  assert.doesNotMatch(html, /id="fup-tsv-31546773"/);
  assert.match(html, /Other tab: no row; the Status tab describes it in \[Crystal Force Chase Mode: Bartz\], \[SB\/LB Chase Mode: Instant Cast 1, Instant ATB 1\]/);
});

test("a follow-up that only an action-226 arg1 names, and that nothing in the paste casts, gets no Other row", async () => {
  // Gau's ASB effect (31544437) names Garland's Dual Awoken chase Dカオスシフト (31544429) in its
  // arg1, which battle.js never reads, so the export includes it. Only Garland's Dual Awoken Dark
  // Mode II casts it. Here a Bartz ability's arg1 names it the same way (docs/decisions.md
  // "Follow-ups another soul break's ability names").
  const sb = JSON.parse(fixture('bartz-casb.txt'));
  const named = sb.abilities.find(a => String(a.ability_id) === '31546776');
  named.options = { ...named.options, arg1: '31544429' };
  sb.abilities.push({ ability_id: '31544429', action_id: '226', category_id: '18', exercise_type: '1',
    options: { name: 'Dカオスシフト', target_range: '1', target_segment: '2', target_method: '1', active_target_method: '1', cast_time: '10' }, sub_actions: [] });
  const page = await loadPage('ability_parser');
  page.eval(`processBattleJson(${JSON.stringify(JSON.stringify(sb))})`);
  const html = page.document.getElementById('results').innerHTML;
  assert.doesNotMatch(html, /id="fup-tsv-31544429"/);
  assert.match(html, /Other tab: no row from this soul break; it's here only because another ability names it, and it's cast by \[[^\]]+\], which this soul break doesn't grant/);
  // Bartz's own follow-ups keep theirs.
  assert.match(html, /id="fup-tsv-31546777"|id="cfp-tsv-31546765"/);
});

test("a soul break cost reduction names its soul break from the Soul Breaks tab, in the Status tab's form", async () => {
  // Gordon's 51726 (REDUCE_CONSUME_POINT_SHIN_OUGI_FOR_GORDON) reduces the cost of
  // SOUL_STRIKE_ID_OF.SHIN_OUGI_OF_MISSION_TIME, 20280013, "Hour of Purpose" (and "Hour of Purpose
  // (Engaged)") on the Soul Breaks tab. Here a Bartz ability grants it, with its Status row gone.
  const sb = JSON.parse(fixture('bartz-casb.txt'));
  const grant = sb.abilities.find(a => String(a.ability_id) === '31546776').sub_actions.find(s => /saIds/.test(s.arg));
  grant.arg = grant.arg.replace(/saIds:\s*\[/, 'saIds: [51726, ');
  const page = await loadPage('ability_parser', { sheets: s => ({ ...s, status: s.status.filter(r => String(r.ID) !== '51726') }) });
  page.eval(`processBattleJson(${JSON.stringify(JSON.stringify(sb))})`);
  const html = page.document.getElementById('results').innerHTML;
  assert.match(html, /Hour of Purpose SB Cost Reduction/);
  assert.match(html, /Reduces the soul break activation cost of Hour of Purpose by 250 Soul Break Gauge points, removed if the character hasn't \[Arcane Dyad Empowered: Gordon\]/);
});
