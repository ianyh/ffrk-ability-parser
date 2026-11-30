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
