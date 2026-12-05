// The card data (scripts/batch_parse.mjs --cards): every rendered ability's Effects in
// parts, each with the band it lands on. For every capture in test/fixtures/battles:
// - every part is "enemy", "party" or "self"
// - the parts, joined, are the Effects text (they're the same text, split)
// - golden/parser/<name>.cards.txt locks in each part's band: "<ability id>\t<band>\t<attack>\t<text>"
// Regenerate after an intended change with:
//   $env:UPDATE_GOLDEN='1'; node --test "test/js/*.test.mjs"

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPage, checkGolden, FIXTURES } from './harness.mjs';

const BATTLES = path.join(FIXTURES, 'battles');
const captures = fs.readdirSync(BATTLES).filter(f => /\.(json|txt)$/.test(f)).sort();
const BANDS = new Set(['enemy', 'party', 'self']);

for (const file of captures) {
  const name = file.replace(/\.(json|txt)$/, '');

  test(`card effects for ${name}: bands, text and golden file`, async () => {
    const page = await loadPage('ability_parser');
    page.eval(`processBattleJson(${JSON.stringify(fs.readFileSync(path.join(BATTLES, file), 'utf8'))})`);
    const cards = JSON.parse(page.eval('JSON.stringify(DB.cardEffects)'));
    assert.ok(cards.length > 0, `${name}: no abilities recorded`);

    const lines = [];
    for (const ability of cards) {
      for (const part of ability.parts) {
        assert.ok(BANDS.has(part.band), `${name} ${ability.abilityId}: band ${part.band} for "${part.text}"`);
        lines.push([ability.abilityId, part.band, part.attack ? 'attack' : '', part.text].join('\t'));
      }
      if (ability.parts.length) {
        // Joined, the parts are the text; only a segment's first letter may differ in case.
        assert.equal(ability.parts.map(p => p.text).join(', ').toLowerCase(), ability.text.toLowerCase(),
          `${name} ${ability.abilityId}: parts don't add up to the Effects text`);
      }
    }
    const diff = checkGolden(`parser/${name}.cards.txt`, lines.join('\n') + '\n');
    assert.equal(diff, null, diff ?? '');
  });
}
