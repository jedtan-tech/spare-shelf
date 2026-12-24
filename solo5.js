/* ---------- Bridges (connect the islands) ---------- */
(() => {
  const N = 7;
  const between = (a, b) => { const out = [], step = (a / N | 0) === (b / N | 0) ? Math.sign(b - a) : Math.sign(b - a) * N; for (let i = a + step; i !== b; i += step) out.push(i); return out; };
  const line = (a, b) => (a / N | 0) === (b / N | 0) || a % N === b % N;
  const id = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
  const nbrs = i => [i >= N ? i - N : -1, i < N*(N-1) ? i + N : -1, i % N ? i - 1 : -1, i % N < N-1 ? i + 1 : -1].filter(x => x >= 0);
  const blocked = (islands, links, a, b) => between(a, b).some(i => islands.includes(i) || Object.entries(links).some(([k, n]) => n && between(...k.split('-').map(Number)).includes(i)));
  function make() {
    for (;;) {
      const islands = [rnd(N*N)], sol = {};
      for (let t = 0; t < 600 && islands.length < 12; t++) {
        const a = islands[rnd(islands.length)], [dr, dc] = [[1,0],[-1,0],[0,1],[0,-1]][rnd(4)], d = 2 + rnd(3);
        const r = (a / N | 0) + dr * d, c = a % N + dc * d, b = r * N + c;
        if (r < 0 || r >= N || c < 0 || c >= N || islands.includes(b) || nbrs(b).some(x => islands.includes(x)) || blocked(islands, sol, a, b)) continue;
        islands.push(b); sol[id(a, b)] = 1 + (Math.random() < .4);
      }
      if (islands.length >= 9) return { islands, need: islands.map(i => Object.entries(sol).reduce((s, [k, n]) => s + (k.split('-').map(Number).includes(i) ? n : 0), 0)), sol };
    }
  }
  const degree = (S, i) => Object.entries(S.links).reduce((s, [k, n]) => s + (k.split('-').map(Number).includes(i) ? n : 0), 0);
  function solved(S) {
    if (!S.islands.every((i, k) => degree(S, i) === S.need[k])) return false;
    const seen = new Set([S.islands[0]]), q = [S.islands[0]];
    while (q.length) { const a = q.pop(); for (const [k, n] of Object.entries(S.links)) { const [x, y] = k.split('-').map(Number); if (!n || (x !== a && y !== a)) continue; const b = x === a ? y : x; if (!seen.has(b)) { seen.add(b); q.push(b); } } }
    return seen.size === S.islands.length;
  }
  Games.bridges = {
    cat: 'Dice and solo', name: 'Bridges', icon: '⊶', colour: '#2d6f8f', blurb: 'Join every island into one network.', make, solved,
    rules: 'Each island needs as many bridges as its number. Tap one island, then another in the same row or column, to cycle none, one, two. Bridges cannot cross or pass through islands, and all islands must end up connected.',
    init() { return { ...make(), links: {}, sel: null }; },
    render(root, S) {
      const done = solved(S);
      root.append(msgEl(done ? 'Solved! Every island is connected.' : 'Tap two islands to build a bridge.'));
      const P = i => [(i % N) * 10 + 5, (i / N | 0) * 10 + 5];
      const lines = Object.entries(S.links).filter(([, n]) => n).map(([k, n]) => { const [a, b] = k.split('-').map(Number), [x, y] = P(a), [u, v] = P(b), flat = y === v; return (n === 1 ? [0] : [-1.2, 1.2]).map(o => `<line x1="${x + (flat ? 0 : o)}" y1="${y + (flat ? o : 0)}" x2="${u + (flat ? 0 : o)}" y2="${v + (flat ? o : 0)}"/>`).join(''); }).join('');
      const sea = h('div', { className: 'isles', innerHTML: `<svg viewBox="0 0 70 70" aria-hidden="true">${lines}</svg>` });
      S.islands.forEach((i, k) => {
        const d = degree(S, i), [x, y] = P(i);
        const e = h('button', { type: 'button', ariaLabel: `island ${i} needs ${S.need[k]}`, className: `isle ${d === S.need[k] ? 'ok' : d > S.need[k] ? 'over' : ''} ${S.sel === i ? 'sel' : ''}`, on: () => {
          if (done) return;
          if (S.sel === null || S.sel === i) S.sel = S.sel === i ? null : i;
          else {
            const key = id(S.sel, i), cur = S.links[key] || 0;
            if (line(S.sel, i) && (cur || !blocked(S.islands, S.links, S.sel, i))) { S.links[key] = (cur + 1) % 3; S.sel = null; } else S.sel = i;
          }
          App.draw();
        } }, String(S.need[k]));
        e.style.left = x / .7 + '%'; e.style.top = y / .7 + '%'; sea.append(e);
      });
      root.append(sea, h('div', { className: 'row' }, btn('Clear', () => { S.links = {}; S.sel = null; App.draw(); }, 'ghost'), btn(done ? 'Next puzzle' : 'New puzzle', () => App.restart(), done ? '' : 'ghost')));
    }
  };
})();

/* ---------- Loop Line (one closed loop) ---------- */
(() => {
  const N = 5;
  const H = (r, c) => `h${r},${c}`, V = (r, c) => `v${r},${c}`;
  const edges = (r, c) => [H(r, c), H(r + 1, c), V(r, c), V(r, c + 1)];
  const nbr = i => [i >= N ? i - N : -1, i < N*(N-1) ? i + N : -1, i % N ? i - 1 : -1, i % N < N-1 ? i + 1 : -1].filter(x => x >= 0);
  function simple(set) {
    // outside must be one piece and no two cells may touch only at a corner
    const seen = new Set(), q = [];
    for (let i = 0; i < N*N; i++) { const r = i / N | 0, c = i % N; if (!set.has(i) && (!r || !c || r === N-1 || c === N-1)) { seen.add(i); q.push(i); } }
    while (q.length) for (const n of nbr(q.pop())) if (!set.has(n) && !seen.has(n)) { seen.add(n); q.push(n); }
    if (seen.size !== N*N - set.size) return false;
    for (let r = 0; r < N-1; r++) for (let c = 0; c < N-1; c++) { const a = set.has(r*N+c), b = set.has(r*N+c+1), d = set.has((r+1)*N+c), e = set.has((r+1)*N+c+1); if (a === e && b === d && a !== b) return false; }
    return true;
  }
  function make() {
    const set = new Set([rnd(N*N)]), size = 10 + rnd(5);
    for (let t = 0; t < 500 && set.size < size; t++) { const from = [...set][rnd(set.size)], opts = nbr(from), n = opts[rnd(opts.length)]; if (set.has(n)) continue; set.add(n); if (!simple(set)) set.delete(n); }
    const clues = [...Array(N*N).keys()].map(i => { const r = i / N | 0, c = i % N, inside = set.has(i); return [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].filter(([y, x]) => inside !== (y >= 0 && y < N && x >= 0 && x < N && set.has(y*N+x))).length; });
    const show = shuffle([...Array(N*N).keys()]).slice(0, 17);
    return { clues: clues.map((n, i) => show.includes(i) ? n : null), region: [...set] };
  }
  const ends = k => { const [r, c] = k.slice(1).split(',').map(Number), a = r * (N+1) + c; return [a, k[0] === 'h' ? a + 1 : a + N + 1]; };
  function solved(S) {
    const on = Object.keys(S.marks).filter(k => S.marks[k] === 1);
    if (!on.length) return false;
    if (!S.clues.every((n, i) => n === null || edges(i / N | 0, i % N).filter(k => S.marks[k] === 1).length === n)) return false;
    const adj = {}; for (const k of on) { const [a, b] = ends(k); (adj[a] ||= []).push(b); (adj[b] ||= []).push(a); }
    if (Object.values(adj).some(l => l.length !== 2)) return false;
    const first = +Object.keys(adj)[0], seen = new Set([first]), q = [first];
    while (q.length) for (const n of adj[q.pop()]) if (!seen.has(n)) { seen.add(n); q.push(n); }
    return seen.size === Object.keys(adj).length;
  }
  Games.loop = {
    cat: 'Dice and solo', name: 'Loop Line', icon: '◘', colour: '#6a5b8a', blurb: 'Draw one loop that fits the numbers.', make, solved,
    rules: 'Draw a single closed loop along the dotted grid. A number says how many of that square’s four sides the loop uses. The loop never branches or crosses. Tap a side once for a line, twice for a cross, again to clear.',
    init() { return { ...make(), marks: {} }; },
    render(root, S) {
      const done = solved(S);
      root.append(msgEl(done ? 'Solved! One clean loop.' : 'Tap between dots.'));
      const grid = h('div', { className: 'loop' });
      for (let y = 0; y <= N * 2; y++) for (let x = 0; x <= N * 2; x++) {
        const r = y >> 1, c = x >> 1;
        if (y % 2 === 0 && x % 2 === 0) grid.append(h('span', { className: 'dot' }));
        else if (y % 2 && x % 2) { const n = S.clues[r*N+c], used = edges(r, c).filter(k => S.marks[k] === 1).length; grid.append(h('span', { className: 'num' + (n === used ? ' ok' : n !== null && used > n ? ' over' : '') }, n === null ? '' : String(n))); }
        else { const k = y % 2 === 0 ? H(r, c) : V(r, c), v = S.marks[k] || 0; grid.append(h('button', { type: 'button', ariaLabel: `edge ${k}`, className: `edge-b ${y % 2 ? 'tall' : 'flat'} m${v}`, on: () => { if (!done) { S.marks[k] = (v + 1) % 3; App.draw(); } } }, v === 2 ? '×' : '')); }
      }
      root.append(grid, h('div', { className: 'row' }, btn('Clear', () => { S.marks = {}; App.draw(); }, 'ghost'), btn(done ? 'Next puzzle' : 'New puzzle', () => App.restart(), done ? '' : 'ghost')));
    }
  };
})();
