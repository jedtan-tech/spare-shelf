// How each game ends, plus undo, favourites and win/loss records.
// A result is 'W' 'L' 'D' against opponents, 'S' (solved) or 'F' (failed) for solo puzzles, 'P' (played) for score games.
(() => {
  const said = t => !t ? null : /you win|you reached|your team wins/i.test(t) ? 'W' : /computer wins|computer .*wins|their team wins|they win|wins the match|wins\.$/i.test(t) ? 'L' : 'D';
  const cmp = (a, b) => a > b ? 'W' : a < b ? 'L' : 'D';
  const flag = S => S.over ? said(S.msg) : null;
  const text = S => said(S.over || null);
  const race = (S, lowest) => (lowest ? Math.min(...S) === S[0] : Math.max(...S) === S[0]) ? 'W' : 'L';
  const points = S => S.done ? cmp(S.score[0], S.score[1]) : null;
  const solo = (won, lost) => won ? 'S' : lost ? 'F' : null;
  const nil = () => null;
  const clue = cells => { const out = []; let n = 0; for (const x of cells) { if (x === 1) n++; else if (n) { out.push(n); n = 0; } } if (n) out.push(n); return out.join(); };
  const near = (a, b) => { const d = Math.abs(a % 13 - b % 13); return d === 1 || d === 12; };

  const RESULT = {
    chess: S => said(S.end),
    reversi: flag,
    checkers: S => { const o = Games.checkers.game.over(S); return o === null ? null : o === 0 ? 'D' : S.side === 'b' ? 'L' : 'W'; },
    four: S => { const o = Games.four.game.over(S); return o === null ? null : o === 0 ? 'D' : S.side === 'y' ? 'L' : 'W'; },
    gomoku: text,
    dots: S => S.e.every(Boolean) ? cmp(S.own.filter(x => x === 1).length, S.own.filter(x => x === 2).length) : null,
    mancala: S => Games.mancala.game.over(S) === null ? null : cmp(S.p[6], S.p[13]),
    morris: S => { const o = Games.morris.game.over(S); return o === null ? null : o === 0 ? 'D' : S.side === 'y' ? 'L' : 'W'; },
    sea: S => { const sunk = (ships, shots) => ships.every(s => s.every(i => shots.includes(i))); return sunk(S.theirs, S.my) ? 'W' : sunk(S.mine, S.his) ? 'L' : null; },
    backgammon: S => S.phase === 'over' ? said(S.msg) : null,
    go: flag,
    xiangqi: S => { if (S.seen.filter(x => x === S.b + S.side).length >= 3) return 'D'; const o = Games.xiangqi.game.over(S); return o === null ? null : o === 0 ? 'D' : S.side === 'r' ? 'L' : 'W'; },
    hex: text,
    shogi: S => Games.shogi.legal(S).length ? null : S.side === 'b' ? 'L' : 'W',
    traits: text,
    bugs: S => said(Games.bugs.result(S) || null),
    fence: S => Games.fence.game.over(S) === null ? null : S.side ? 'W' : 'L',
    skyline: S => Games.skyline.game.over(S) === null ? null : S.side ? 'W' : 'L',
    summit: flag, reef: flag, stall: flag, kiln: flag, estates: flag, quilt: flag,
    jade: S => S.over ? said(S.msg) : null,
    hearts: S => S.done && S.phase === 'over' ? race(S.score, true) : null,
    bigtwo: S => S.done && S.over ? race(S.total, true) : null,
    president: S => S.done && S.over ? race(S.score) : null,
    gin: S => S.done ? cmp(S.total[0], S.total[1]) : null,
    cribbage: S => S.phase === 'over' ? cmp(S.score[0], S.score[1]) : null,
    eights: points, rummy: points, canasta: points, notes: points, koikoi: points, hawker: points, dominoes: points, spades: points,
    euchre: S => S.done ? cmp(S.score[0], S.score[1]) : null,
    gofish: S => S.books[0].length + S.books[1].length === 13 ? cmp(S.books[0].length, S.books[1].length) : null,
    war: flag, speed: flag, spite: flag, ladders: flag, liars: flag,
    blackjack: S => S.phase === 'bet' && S.you.length ? (/^You win/.test(S.msg) ? 'W' : /^Dealer wins/.test(S.msg) ? 'L' : /^Push/.test(S.msg) ? 'D' : null) : null,
    holdem: S => S.done && S.over ? (S.stack[0] ? 'W' : 'L') : null,
    farkle: S => S.over ? cmp(S.total[0], S.total[1]) : null,
    yacht: S => S.over ? cmp(Games.yacht.total(S.cards[0]), Games.yacht.total(S.cards[1])) : null,
    memory: S => S.got.every(Boolean) ? cmp(S.pairs[0], S.pairs[1]) : null,
    kampong: S => S.phase === 'over' ? (S.winner === 0 ? 'W' : 'L') : null,
    // solo
    solitaire: S => solo(S.found.every(f => f.length === 13)),
    sudoku: S => solo(S.g.every((v, i) => v === S.full[i])),
    freecell: S => solo(S.home.every(x => x === 13)),
    spider: S => solo(S.done === 8),
    pyramid: S => solo(S.pyr.every(x => x === null)),
    golf: S => { const left = S.cols.reduce((a, c) => a + c.length, 0), top = S.waste[S.waste.length - 1]; return solo(!left, !S.stock.length && !S.cols.some(c => c.length && near(c[c.length - 1], top))); },
    moles: S => solo(/you win/i.test(S.over), !!S.over),
    nonogram: S => { const n = S.n, k = [...Array(n).keys()]; return solo(k.every(a => clue(k.map(b => S.g[a * n + b])) === S.rows[a].join() && clue(k.map(b => S.g[b * n + a])) === S.cols[a].join())); },
    stack: S => solo(Math.max(...S.g) >= 11, S.g.every(Boolean) && ['up', 'down', 'left', 'right'].every(d => !Games.stack.slide(S.g, d).moved)),
    vault: S => solo(S.tries.includes(S.word), S.tries.length >= 12),
    wordsearch: S => solo(S.words.every(w => w.found)),
    sliding: S => solo(S.g.every((v, i) => v === (i + 1) % (S.n * S.n))),
    bridges: S => solo(Games.bridges.solved(S)),
    loop: S => solo(Games.loop.solved(S)),
    cipher: S => S.over ? (/^Cracked/.test(S.msg) ? 'S' : 'F') : null,
    siege: S => S.over ? (/you win/i.test(S.msg) ? 'S' : 'F') : null,
    canal: S => S.over ? 'P' : null,
    town: S => S.over ? 'P' : null,
  };

  // solo games: has this one been started? Used to count puzzles given up.
  const STARTED = {
    solitaire: S => S.moves > 0, sudoku: S => S.g.some((v, i) => v !== S.given[i]), freecell: S => S.moves > 0, spider: S => S.hist.length > 0,
    pyramid: S => S.waste.length > 0 || S.passes > 1 || S.pyr.includes(null), golf: S => S.hist.length > 0, moles: S => S.open.length > 0,
    nonogram: S => S.g.some(Boolean), stack: S => S.score > 0, vault: S => S.tries.length > 0, wordsearch: S => S.words.some(w => w.found),
    sliding: S => S.moves > 0, bridges: S => Object.values(S.links).some(Boolean), loop: S => Object.values(S.marks).some(Boolean),
    cipher: S => S.log.length > 0, siege: S => S.pile.length > 0 || S.sel.length > 0 || S.phase !== 'attack',
    canal: S => S.round > 1 || S.g.some(Boolean), town: S => S.turn > 0,
  };
  const SCORE = { canal: S => Games.canal.score(S.g).total, town: S => Games.town.score(S.g).total };

  // board games with no luck or hidden cards: key of the position when it is your turn, otherwise null
  const free = (id, S) => RESULT[id](S) === null;
  const TURN = {
    checkers: S => S.side === 'b' ? S.b : null,
    reversi: S => S.turn === 'b' ? S.b : null,
    gomoku: S => S.side === 'b' ? S.b : null,
    go: S => S.turn === 1 ? S.b.join('') : null,
    four: S => S.side === 'y' ? S.b : null,
    xiangqi: S => S.side === 'r' ? S.b : null,
    shogi: S => S.side === 'b' ? JSON.stringify([S.b, S.hand]) : null,
    hex: S => S.side === 'r' ? S.b : null,
    morris: S => S.side === 'y' && !S.pending ? JSON.stringify([S.b, S.hand]) : null,
    dots: S => S.side === 0 ? S.e.join('') : null,
    mancala: S => S.side === 0 ? S.p.join() : null,
    fence: S => S.side === 0 ? JSON.stringify([S.pos, S.walls]) : null,
    skyline: S => S.side === 0 && S.from === null ? JSON.stringify([S.h, S.w]) : null,
    traits: S => S.turn === 0 ? JSON.stringify([S.board, S.piece]) : null,
    bugs: S => S.side === 0 ? JSON.stringify([S.b, S.hand, S.turns]) : null,
  };

  const KEEP = ['_h', '_rec', '_undo', '_lv', 'level', 'letters', 'latin'];
  const LEVEL = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };

  const Track = {
    RESULT, STARTED, TURN,
    stats: () => store.get('stats') || {},
    favs: () => store.get('favs') || [],
    toggleFav(id) { const f = this.favs(); store.set('favs', f.includes(id) ? f.filter(x => x !== id) : [...f, id]); },
    result(id, S) { try { return RESULT[id]?.(S) ?? null; } catch { return null; } },
    levelName(id, S) {
      const l = typeof S.level === 'number' ? S._lv ?? S.level : S.level;
      let name = LEVEL[l] || l || (id === 'spider' ? `${S.suits} suit${S.suits > 1 ? 's' : ''}` : id === 'sliding' ? `${S.n}×${S.n}` : '');
      if (id === 'kampong') name += S.n === 4 ? ', 3 opponents' : ', 1v1';
      return name || 'All games';
    },
    add(id, S, r) {
      const all = this.stats(), g = all[id] ||= {}, row = g[this.levelName(id, S)] ||= {};
      const k = (S._undo ? 'u' : '') + r;
      row[k] = (row[k] || 0) + 1;
      if (r === 'P') row.best = Math.max(row.best || 0, SCORE[id](S));
      store.set('stats', all);
    },
    // one game counts once; blackjack plays many hands on one table
    key: (id, S) => id === 'blackjack' ? S.deals || 1 : 1,
    check(id, S) {
      if (typeof S.level === 'number' && !S._rec) S._lv = Math.min(S._lv ?? S.level, S.level);
      const r = this.result(id, S);
      if (r === null) { if (!S._undo) S._rec = 0; }
      else if (S._rec !== this.key(id, S)) { if (!S._rec || id === 'blackjack') this.add(id, S, r); S._rec = this.key(id, S); }
    },
    // a save finished before tracking began is not counted
    adopt(id, S) { if (S._rec === undefined && this.result(id, S) !== null) S._rec = this.key(id, S); },
    abandon(id, S) { if (S && !S._rec && this.result(id, S) === null && STARTED[id]?.(S)) this.add(id, S, 'A'); },
    snap(S) { const o = { ...S }; for (const k of KEEP) delete o[k]; return JSON.stringify(o); },
    remember(id, S) {
      if (!TURN[id] || !free(id, S)) return;
      const k = TURN[id](S); if (k === null) return;
      const list = S._h ||= [];
      if (list.length && TURN[id](JSON.parse(list[list.length - 1])) === k) return;
      list.push(this.snap(S));
      if (list.length > 400) list.shift();
    },
    canUndo(id, S) {
      const list = S._h || [];
      return list.length > 1 || (list.length === 1 && (!free(id, S) || TURN[id](S) !== TURN[id](JSON.parse(list[0]))));
    },
    undo(id, S) {
      if (!this.canUndo(id, S)) return;
      const list = S._h;
      if (free(id, S) && TURN[id](S) === TURN[id](JSON.parse(list[list.length - 1]))) list.pop();
      const keep = {}; for (const k of KEEP) if (k in S) keep[k] = S[k];
      Object.assign(S, JSON.parse(list[list.length - 1]), keep, { _undo: true });
      if ('sel' in S) S.sel = typeof S.sel === 'number' && S.sel < 0 || id === 'morris' || id === 'xiangqi' ? -1 : null;
    },
    totals(row) {
      const n = k => (row[k] || 0) + (row['u' + k] || 0);
      return { w: n('W'), l: n('L'), d: n('D'), s: n('S'), f: n('F'), a: n('A'), p: n('P') };
    },
    // "3 won · 2 lost · 60%" for one bucket; prefix '' is clean games, 'u' is games with undo
    line(row, x = '') {
      const v = k => row[x + k] || 0, out = [];
      const games = v('W') + v('L') + v('D');
      if (games) out.push(`${v('W')} won · ${v('L')} lost` + (v('D') ? ` · ${v('D')} drawn` : '') + ` · ${Math.round(100 * v('W') / games)}% wins`);
      if (v('S') + v('F') + v('A')) out.push(`${v('S')} solved` + (v('F') ? ` · ${v('F')} failed` : '') + ` · ${v('A')} given up`);
      if (v('P')) out.push(`${v('P')} finished · best ${row.best}`);
      return out.join(' · ');
    },
    lines(row, label = '') {
      return [['', label], ['u', label ? label + ', with undo' : 'With undo']].map(([x, head]) => { const t = this.line(row, x); return t && (head ? head + ': ' : '') + t; }).filter(Boolean);
    },
  };
  window.Track = Track;
})();
