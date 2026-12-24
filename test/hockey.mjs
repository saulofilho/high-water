import assert from 'node:assert/strict';

{ // hockey: matches end, pucks stay on the table, and a hand that follows the puck can score
  const make = (await import('../src/scenes/hockey.js')).default, none = { x: 0, y: 0 }, total = [0, 0];
  for (let m = 0; m < 6; m++) {
    const h = make(); let n = 0; if (m > 2) h.actions[1].run();
    for (; n < 30 * 60 * 12 && !h.over; n++) {
      const p = [...h.pucks].sort((a, b) => a.x - b.x)[0];
      if (p) { const mine = p.x < 62, behind = p.x < h.you.x + 2; h.hover({ x: 32 + 2 * (mine ? behind ? p.x - 10 : p.x : 18), y: 16 + 2 * (mine ? p.y : 48 + (p.y - 48) * 0.6) }); }
      if (n % 170 === 0) h.press(); if (h.over) break;
      h.tick(none);
      for (const q of h.pucks) assert.ok(Number.isFinite(q.x + q.y) && q.x > -8 && q.x < 136 && q.y > 0 && q.y < 96, 'puck on the table');
    }
    assert.ok(h.over, `match ends (${h.score})`); total[0] += h.score[0]; total[1] += h.score[1];
    console.log(m > 2 ? 'hard' : 'easy', 'match', h.score.join('-'), (n / 30).toFixed(0) + ' s');
  }
  assert.ok(total[0] && total[1], 'both sides can score'); }
