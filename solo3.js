const wordsOf = s => s.split(' ');
const WORDS5 = wordsOf('apple beach brave bread brick brush candy chair charm chess cloud coast crane crown dance dream drink eagle earth faith field flame flour fruit ghost giant glass globe grace grain grape grass green heart honey horse house juice light lemon lunch mango maple medal money month mouse music night noble ocean olive onion opera paint paper peace pearl phone piano pilot pizza plane plant plate pride prize queen quiet radio river robot round salad scale shark sheep shelf shine shirt shore skate smile snake snow spice spoon sport stage stair steam stone storm story sugar sunny sweet table tiger toast torch tower track trade train treat trust uncle unity value video voice watch water whale wheat wheel white world young zebra bacon basil bench berry blaze bloom board brain brown cabin camel cargo cedar chalk chief child cliff clock coral couch count cream curry daisy delta diary dough draft drama dress drill drive ember entry equal event fable feast ferry fiber final flash fleet float flute focus forge frame fresh frost gecko gleam glide glove grand grant grove guard guest guide habit happy haven hazel hello hobby hotel human index ivory jelly jewel judge kayak knife koala label large laugh layer learn level lilac linen liver llama local lodge logic loyal lucky magic major march marsh match mayor melon mercy merit metal meter mimic minor mixer model moral motor mount movie nurse oasis onset orbit order other otter owner panda panel party pasta patch pause peach pedal penny perch petal piece pinch pixel place plaza plumb poem point polar porch pouch pound power press price prime print prism proof proud pulse punch pupil quack quart quest quick quill quilt quote raven ready realm reef relax reply rider ridge rifle right rinse risen roast rocky rodeo royal ruler rural saint salsa sandy satin sauce scarf scene scent scoop score scout seven shade shake shape share sharp sheet shell shift shoal short shout sight since siren skill slate sleep slice slide slope small smart smoke snack solar solid solve sound south space spade spark speak spear speed spell spend spike spine split spoke squad stack staff stain stake stamp stand stare start state steel steep steer stern stick still sting stock stoop store stork stout stove straw strip study stuff style suite super surge swamp swarm sweep swift swing sword syrup tabby taste teach tempo tenor thank theme thick thing think third thorn three throw thumb tidal tight timer title today token tonic tooth topaz topic total touch tough towel trail trait tramp tray tread trend trial tribe trick troop trout truce truck trunk truth tulip tunic turbo tutor twice twist ultra umbra under union unite until upper urban usage usher usual vague valid valve vapor vault venue verse vigor villa vinyl viola viper virus visit vital vivid vocal vodka vogue voter vowel wafer wagon waist waltz waste weary weave wedge weigh weird wharf where which while whisk whole widow width wield windy wiser witch witty woman woven wrap wreck wrist write wrong yacht yearn yeast yield youth zesty zonal').filter(w => /^[a-z]{5}$/.test(w));
const THEMES = {
  Animals: wordsOf('TIGER OTTER PANDA GECKO SHARK WHALE HORSE CAMEL KOALA ZEBRA EAGLE MONKEY RABBIT TURTLE'),
  Food: wordsOf('MANGO DURIAN SATAY LAKSA NOODLE RICE BREAD HONEY LEMON PEACH SALAD TOFU PRAWN SAMBAL'),
  Places: wordsOf('BEACH MARKET GARDEN HARBOUR ISLAND TEMPLE CHURCH MUSEUM BRIDGE SCHOOL HOTEL PARK RIVER AIRPORT'),
  Sport: wordsOf('TENNIS HOCKEY SOCCER ROWING BOXING SKATING SQUASH CYCLING RUNNING NETBALL DIVING SAILING')
};

/* ---------- Word Vault ---------- */
(() => {
  function clue(secret, g) {
    let exact = 0; const a = {}, b = {};
    for (let i = 0; i < 5; i++) if (secret[i] === g[i]) exact++; else { a[secret[i]] = (a[secret[i]] || 0) + 1; b[g[i]] = (b[g[i]] || 0) + 1; }
    return [exact, Object.keys(b).reduce((n, k) => n + Math.min(a[k] || 0, b[k]), 0)];
  }
  Games.vault = {
    cat: 'Dice and solo', name: 'Word Vault', icon: '⚿', colour: '#355c7d', blurb: 'Crack the five-letter code word.', clue,
    rules: 'Find the hidden five-letter word in 12 tries. Each guess tells you only how many letters are locked (right letter, right place) and how many are loose (in the word, wrong place), not which ones. Tap a letter in your notes strip to mark it out or keep it.',
    init() { return { word: WORDS5[rnd(WORDS5.length)].toUpperCase(), tries: [], cur: '', marks: {} }; },
    render(root, S) {
      const won = S.tries.includes(S.word), over = won || S.tries.length >= 12;
      const type = k => {
        if (over) return;
        if (k === 'Enter') { if (S.cur.length === 5) { S.tries.push(S.cur); S.cur = ''; } } else if (k === 'Backspace') S.cur = S.cur.slice(0, -1); else if (S.cur.length < 5) S.cur += k;
        App.draw();
      };
      App.type = type;
      root.append(msgEl(won ? `Vault open in ${S.tries.length}!` : over ? `Out of tries. The word was ${S.word}.` : `Try ${S.tries.length + 1} of 12`));
      root.append(h('div', { className: 'vault' }, S.tries.map(g => { const [a, b] = clue(S.word, g); return h('div', { className: 'guess' }, h('b', {}, g), h('span', { className: 'lock' }, `${a} locked`), h('span', { className: 'loose' }, `${b} loose`)); }),
        over ? null : h('div', { className: 'guess now' }, h('b', {}, S.cur.padEnd(5, '·')))));
      if (over) return root.append(h('div', { className: 'row' }, btn('Play again', () => App.restart())));
      root.append(h('div', { className: 'keys notes' }, [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => h('button', { type: 'button', className: 'key m' + (S.marks[l] || 0), ariaLabel: `mark ${l}`, on: () => { S.marks[l] = ((S.marks[l] || 0) + 1) % 3; App.draw(); } }, l))));
      root.append(note('Above: your notes. Below: keyboard.'));
      for (const row of ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']) root.append(h('div', { className: 'keys' }, [...row].map(l => h('button', { type: 'button', className: 'key', on: () => type(l) }, l))));
      root.append(h('div', { className: 'row' }, btn('Delete', () => type('Backspace'), 'ghost'), btn('Guess', () => type('Enter'), '', S.cur.length !== 5)));
    }
  };
})();

/* ---------- Word Search ---------- */
(() => {
  const N = 11, D = [[0,1],[1,0],[1,1],[-1,1]];
  function make(theme) {
    const g = Array(N*N).fill(''), words = [];
    for (const w of shuffle([...THEMES[theme]])) {
      if (words.length === 8) break;
      for (let t = 0; t < 200; t++) {
        const [a, b] = D[rnd(D.length)], r = rnd(N), c = rnd(N), er = r + a*(w.length-1), ec = c + b*(w.length-1);
        if (er < 0 || er >= N || ec >= N) continue;
        const cells = [...w].map((_, i) => (r + a*i)*N + c + b*i);
        if (cells.every((x, i) => !g[x] || g[x] === w[i])) { cells.forEach((x, i) => g[x] = w[i]); words.push({ w, cells, found: false }); break; }
      }
    }
    return { theme, g: g.map(x => x || 'ABCDEFGHIJKLMNOPRSTUVWY'[rnd(23)]), words, start: null };
  }
  Games.wordsearch = {
    cat: 'Dice and solo', name: 'Word Search', icon: '⌕', colour: '#6d4c7d', blurb: 'Find the hidden words.',
    rules: 'Words run across, down or diagonally, reading left to right or downwards, with some diagonals going up. Tap the first letter, then the last.',
    init(o, prev) { return make(o?.theme || prev?.theme || 'Animals'); },
    render(root, S) {
      const done = S.words.every(w => w.found), hit = new Set(S.words.filter(w => w.found).flatMap(w => w.cells));
      root.append(h('div', { className: 'row' }, Object.keys(THEMES).map(t => btn(t, () => App.restart({ theme: t }), S.theme === t ? '' : 'ghost'))), msgEl(done ? 'All found!' : 'Tap the first letter, then the last.'));
      root.append(h('div', { className: 'search' }, S.g.map((l, i) => h('button', { type: 'button', ariaLabel: `${l} row ${(i/N|0)+1} column ${i%N+1}`, className: `ltr ${hit.has(i) ? 'found' : ''} ${S.start === i ? 'sel' : ''}`, on: () => {
        if (S.start === null) S.start = i;
        else { const w = S.words.find(w => !w.found && ((w.cells[0] === S.start && w.cells[w.cells.length-1] === i) || (w.cells[0] === i && w.cells[w.cells.length-1] === S.start))); if (w) w.found = true; S.start = null; }
        App.draw();
      } }, l))));
      root.append(h('div', { className: 'row' }, S.words.map(w => h('span', { className: 'word' + (w.found ? ' found' : '') }, w.w))), done ? h('div', { className: 'row' }, btn('New puzzle', () => App.restart())) : '');
    }
  };
})();

/* ---------- Sliding Tiles ---------- */
(() => {
  const near = (a, b, n) => Math.abs((a/n|0) - (b/n|0)) + Math.abs(a % n - b % n) === 1;
  Games.sliding = {
    cat: 'Dice and solo', name: 'Sliding Tiles', icon: '▤', colour: '#4f6d7a', blurb: 'Put the numbers in order.',
    rules: 'Tap a tile next to the gap, or in line with it, to slide. Order the numbers left to right, top to bottom, with the gap last.',
    init(o, prev) {
      const n = o?.n || prev?.n || 4, g = [...Array(n*n).keys()].map(i => (i + 1) % (n*n)); let gap = n*n - 1, last = -1;
      for (let k = 0; k < n*n*25; k++) { const opts = [...g.keys()].filter(i => near(i, gap, n) && i !== last), i = opts[rnd(opts.length)]; [g[i], g[gap]] = [g[gap], g[i]]; last = gap; gap = i; }
      return { n, g, moves: 0 };
    },
    render(root, S) {
      const won = S.g.every((v, i) => v === (i + 1) % (S.n*S.n));
      const slide = i => {
        const n = S.n; let gap = S.g.indexOf(0);
        const step = (i/n|0) === (gap/n|0) ? Math.sign(i - gap) : i % n === gap % n ? Math.sign(i - gap) * n : 0;
        if (!step || won) return;
        while (gap !== i) { [S.g[gap], S.g[gap + step]] = [S.g[gap + step], 0]; gap += step; S.moves++; }
        App.draw();
      };
      root.append(h('div', { className: 'row' }, [3, 4, 5].map(n => btn(`${n}×${n}`, () => App.restart({ n }), S.n === n ? '' : 'ghost'))), msgEl(won ? `Solved in ${S.moves} moves!` : `${S.moves} moves`));
      const grid = h('div', { className: 'slide' }, S.g.map((v, i) => v ? h('button', { type: 'button', className: 'tile', on: () => slide(i) }, String(v)) : h('div')));
      grid.style.gridTemplateColumns = `repeat(${S.n},1fr)`; root.append(grid);
    }
  };
})();

/* ---------- Memory Match (you against the computer) ---------- */
(() => {
  const PICS = ['🍋','🐢','⚓','🎈','🌵','🍩','🚲','🔔','🐙','🌙','🎲','🍄'];
  function flip(S, i) {
    S.open.push(i); if (!S.seen.includes(i)) S.seen.push(i); if (S.seen.length > S.recall) S.seen.shift();
    if (S.open.length < 2) return;
    const [a, b] = S.open;
    if (S.g[a] === S.g[b]) { S.got[a] = S.got[b] = S.turn + 1; S.pairs[S.turn]++; S.open = []; S.seen = S.seen.filter(x => x !== a && x !== b); }
  }
  Games.memory = {
    cat: 'Board', name: 'Memory Match', icon: '❖', colour: '#b0573d', blurb: 'Remember the pairs better than the computer.',
    rules: 'Turn over two tiles. A matching pair is yours and you go again; otherwise they turn back. Most pairs wins. The computer only remembers tiles it has seen recently.',
    init(o, prev) { const level = prev?.level || 2; return { g: shuffle([...PICS, ...PICS]), got: Array(24).fill(0), open: [], seen: [], pairs: [0, 0], turn: 0, level, recall: [3, 6, 12][level - 1] }; },
    render(root, S) {
      const over = S.got.every(Boolean), wait = S.open.length === 2;
      root.append(levelRow(S), msgEl(`You ${S.pairs[0]} · Computer ${S.pairs[1]}`, h('br'), over ? (S.pairs[0] > S.pairs[1] ? 'You win!' : S.pairs[0] < S.pairs[1] ? 'The computer wins.' : 'Draw.') : S.turn ? 'Computer’s turn.' : 'Your turn.'));
      S.recall = [3, 6, 12][S.level - 1];
      root.append(h('div', { className: 'memory' }, S.g.map((p, i) => { const up = S.got[i] || S.open.includes(i); return h('button', { type: 'button', className: `flip ${up ? 'up' : ''} p${S.got[i]}`, ariaLabel: `tile ${i + 1}`, on: () => { if (!over && !S.turn && !wait && !up) { flip(S, i); App.draw(); } } }, up ? p : ''); })));
    },
    tick(S) {
      if (S.got.every(Boolean)) return;
      if (S.open.length === 2) return App.later(() => { S.open = []; S.turn = 1 - S.turn; }, 1100);
      if (S.turn === 1) App.later(() => {
        const hidden = [...S.g.keys()].filter(i => !S.got[i] && !S.open.includes(i)), known = S.seen.filter(i => hidden.includes(i));
        const fresh = hidden.filter(i => !S.seen.includes(i)), pool = fresh.length ? fresh : hidden;
        let pick;
        if (S.open.length) pick = known.find(i => S.g[i] === S.g[S.open[0]]);
        else pick = known.find(i => known.some(j => j !== i && S.g[j] === S.g[i]));
        flip(S, pick ?? pool[rnd(pool.length)]);
      }, 700);
    }
  };
})();

/* ---------- Snakes and Ladders ---------- */
(() => {
  const JUMP = { 3: 22, 11: 34, 20: 41, 36: 57, 51: 68, 71: 92, 30: 9, 47: 25, 63: 18, 74: 53, 89: 66, 97: 78 };
  function step(S) {
    const p = S.turn, d = 1 + rnd(6), who = p ? 'Computer' : 'You'; S.die = d;
    let to = S.pos[p] + d; if (to > 100) to = 200 - to;
    let msg = `${who} rolled ${d}.`;
    if (JUMP[to]) { msg += JUMP[to] > to ? ' Up a ladder!' : ' Down a snake.'; to = JUMP[to]; }
    S.pos[p] = to; S.msg = msg;
    if (to === 100) { S.over = true; S.msg += p ? ' The computer wins.' : ' You win!'; } else if (d !== 6) S.turn = 1 - p;
  }
  const xy = n => { const r = (n - 1) / 10 | 0, c = (n - 1) % 10; return [(r % 2 ? 9 - c : c) + .5, 9 - r + .5]; };
  Games.ladders = {
    cat: 'Board', name: 'Snakes and Ladders', icon: '𝄜', colour: '#3f7d4e', blurb: 'Race to 100.',
    rules: 'Roll and move. Ladders carry you up, snakes drop you down. A six earns another roll. You must land exactly on 100 or bounce back.',
    init() { return { pos: [0, 0], turn: 0, die: 1, over: false, msg: 'Your roll.' }; },
    render(root, S) {
      root.append(msgEl(S.msg, h('br'), `You: ${S.pos[0]} · Computer: ${S.pos[1]}`));
      const lines = Object.entries(JUMP).map(([a, b]) => `<path class="${b > +a ? 'up' : 'down'}" d="M${xy(+a)}L${xy(b)}"/>`).join('');
      const board = h('div', { className: 'ladder', innerHTML: `<svg viewBox="0 0 10 10" aria-hidden="true">${Array.from({ length: 100 }, (_, i) => { const [x, y] = xy(i + 1); return `<rect x="${x - .5}" y="${y - .5}" width="1" height="1" class="${(i + (i / 10 | 0)) % 2 ? 'a' : 'b'}"/><text x="${x - .42}" y="${y - .18}">${i + 1}</text>`; }).join('')}${lines}${S.pos.map((n, p) => { const [x, y] = n ? xy(n) : [.4 + p * .5, 9.8]; return `<circle cx="${x + (p ? .16 : -.16)}" cy="${y + .08}" r=".24" class="p${p}"/>`; }).join('')}</svg>` });
      root.append(board, h('div', { className: 'row' }, dieEl(S.die), S.over ? btn('Play again', () => App.restart()) : btn('Roll', () => { step(S); App.draw(); }, '', S.turn !== 0)));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => step(S), 900); }
  };
})();

/* ---------- Island Kampong: an original island-building game ---------- */
(() => {
  const N = 4; // 4×4 plots, 5×5 house sites
  const GOODS = ['Timber', 'Rattan', 'Rice', 'Fish', 'Tin'], ICON = ['🪵', '🎋', '🌾', '🐟', '⛏'], TINT = ['#6b8f45', '#b59a4c', '#d9c65a', '#4e93a8', '#8d8f99'];
  const COST = { walk: [1,1,0,0,0], house: [2,1,0,1,0], shop: [0,0,2,1,2] };
  const GOAL = 8;
  const site = (r, c) => r * (N+1) + c;
  const EDGES = [];
  for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) { if (c < N) EDGES.push([site(r,c), site(r,c+1)]); if (r < N) EDGES.push([site(r,c), site(r+1,c)]); }
  const SITES = (N+1) * (N+1);
  const plotsAt = s => { const r = s / (N+1) | 0, c = s % (N+1); return [[r-1,c-1],[r-1,c],[r,c-1],[r,c]].filter(([a,b]) => a >= 0 && a < N && b >= 0 && b < N).map(([a,b]) => a*N + b); };
  const nbr = s => EDGES.filter(e => e.includes(s)).map(e => e[0] === s ? e[1] : e[0]);
  const odds = n => n ? (6 - Math.abs(7 - n)) : 0;
  const total = h => h.reduce((a, b) => a + b, 0);
  const has = (S, p, cost) => cost.every((n, g) => S.hand[p][g] >= n);
  const pay = (S, p, cost) => cost.forEach((n, g) => S.hand[p][g] -= n);
  const freeSite = (S, s) => !S.built[s] && nbr(s).every(x => !S.built[x]);
  const reaches = (S, p, s) => EDGES.some((e, i) => S.walk[i] === p + 1 && e.includes(s));
  const houseSpots = (S, p) => [...Array(SITES).keys()].filter(s => freeSite(S, s) && (S.phase === 'setup' || reaches(S, p, s)));
  function walkSpots(S, p, from) {
    return EDGES.map((e, i) => i).filter(i => !S.walk[i] && (from !== undefined ? EDGES[i].includes(from) :
      EDGES[i].some(s => S.built[s]?.p === p || (!S.built[s] && reaches(S, p, s)))));
  }
  const mine = (S, p) => [...Array(SITES).keys()].filter(s => S.built[s]?.p === p);
  const variety = (S, p) => new Set(mine(S, p).flatMap(plotsAt).map(i => S.plots[i].good).filter(g => g >= 0)).size;
  const points = (S, p) => mine(S, p).reduce((a, s) => a + S.built[s].level, 0) + (S.market === p ? 2 : 0);
  function check(S) {
    for (const p of [0, 1]) if (S.market === null && variety(S, p) === 5 && S.phase !== 'setup') { S.market = p; S.msg += ` ${p ? 'Computer' : 'You'} got the market bonus.`; }
    for (const p of [0, 1]) if (points(S, p) >= GOAL) { S.phase = 'over'; S.msg = p ? 'The computer wins.' : 'You win!'; }
  }
  function setupHouse(S, p, s) {
    S.built[s] = { p, level: 1 }; S.last = s; S.need = 'walk';
    if (S.step >= 2) for (const i of plotsAt(s)) if (S.plots[i].good >= 0) S.hand[p][S.plots[i].good]++;
  }
  const ORDER = [0, 1, 1, 0];
  function setupWalk(S, i) {
    S.walk[i] = S.turn + 1; S.step++; S.need = 'house';
    if (S.step >= 4) { S.phase = 'roll'; S.turn = 0; S.need = null; S.msg = 'Your turn. Roll the dice.'; check(S); }
    else { S.turn = ORDER[S.step]; S.msg = S.turn ? 'Computer is placing.' : 'Place a house.'; }
  }
  function roll(S) {
    const a = 1 + rnd(6), b = 1 + rnd(6), n = a + b, p = S.turn; S.dice = [a, b];
    S.msg = `${p ? 'Computer' : 'You'} rolled ${n}.`;
    if (n === 7) {
      for (const q of [0, 1]) if (total(S.hand[q]) > 8) { let drop = total(S.hand[q]) >> 1; S.msg += ` ${q ? 'Computer' : 'You'} lost ${drop} goods to the flood.`; while (drop--) { const g = S.hand[q].indexOf(Math.max(...S.hand[q])); S.hand[q][g]--; } }
      S.phase = 'monsoon'; if (!p) S.msg += ' Tap a plot to move the monsoon.';
      return;
    }
    const got = [[], []];
    S.plots.forEach((plot, i) => {
      if (plot.n !== n || i === S.storm) return;
      for (let s = 0; s < SITES; s++) if (S.built[s] && plotsAt(s).includes(i)) { const { p: q, level } = S.built[s]; S.hand[q][plot.good] += level; got[q].push(ICON[plot.good].repeat(level)); }
    });
    S.msg += ` You got ${got[0].join('') || 'nothing'}; computer got ${got[1].length ? got[1].join('') : 'nothing'}.`;
    S.phase = 'build';
  }
  function monsoon(S, i) {
    S.storm = i; const o = 1 - S.turn;
    if (total(S.hand[o]) && mine(S, o).some(s => plotsAt(s).includes(i))) {
      const pool = S.hand[o].flatMap((n, g) => Array(n).fill(g)), g = pool[rnd(pool.length)]; S.hand[o][g]--; S.hand[S.turn][g]++; S.msg += ` A crate washed over to ${S.turn ? 'the computer' : 'you'}.`;
    }
    S.phase = 'build';
  }
  const endTurn = S => { S.turn = 1 - S.turn; S.phase = 'roll'; S.mode = null; };
  const siteValue = (S, p, s) => plotsAt(s).reduce((a, i) => { const q = S.plots[i]; if (q.good < 0) return a; const have = mine(S, p).flatMap(plotsAt).some(j => S.plots[j].good === q.good); return a + odds(q.n) * (have ? 1 : 1.5); }, 0);
  const bestOf = (list, f) => list.map(x => [f(x), x]).sort((a, b) => b[0] - a[0])[0]?.[1];
  function botBuild(S) { // one action per call; false when done
    const p = 1;
    const ups = mine(S, p).filter(s => S.built[s].level === 1);
    if (ups.length && has(S, p, COST.shop)) { pay(S, p, COST.shop); S.built[bestOf(ups, s => siteValue(S, p, s))].level = 2; S.msg = 'Computer raised a shophouse.'; return true; }
    const spots = houseSpots(S, p);
    if (spots.length && has(S, p, COST.house)) { pay(S, p, COST.house); const s = bestOf(spots, s => siteValue(S, p, s)); S.built[s] = { p, level: 1 }; S.msg = 'Computer built a stilt house.'; return true; }
    const walks = walkSpots(S, p);
    if (!spots.length && walks.length && has(S, p, COST.walk)) {
      pay(S, p, COST.walk);
      const reach = i => Math.max(...EDGES[i].map(s => freeSite(S, s) ? 20 + siteValue(S, p, s) : Math.max(0, ...nbr(s).filter(x => freeSite(S, x)).map(x => siteValue(S, p, x)))));
      S.walk[bestOf(walks, reach)] = 2; S.msg = 'Computer laid a boardwalk.'; return true;
    }
    // trade a spare good at the market, 3 for 1, toward the next thing to build
    const goal = ups.length && S.hand[p][4] + S.hand[p][2] > 1 ? COST.shop : spots.length ? COST.house : COST.walk;
    const want = goal.findIndex((n, g) => S.hand[p][g] < n), spare = S.hand[p].findIndex((n, g) => n - goal[g] >= 3);
    if (want >= 0 && spare >= 0) { S.hand[p][spare] -= 3; S.hand[p][want]++; S.msg = 'Computer traded at the market.'; return true; }
    return false;
  }
  function makeMap() {
    const goods = shuffle([...[0,1,2,3,4].flatMap(g => [g,g,g]), -1]), nums = shuffle([2,3,4,4,5,5,6,6,8,8,9,9,10,11,12]);
    return goods.map(g => ({ good: g, n: g < 0 ? 0 : nums.pop() }));
  }
  Games.kampong = {
    cat: 'Board', name: 'Island Kampong', icon: '⌂', colour: '#1f7a6d', blurb: 'Build a village, trade goods, beat the computer.', setupHouse, setupWalk, roll, monsoon, botBuild, houseSpots, walkSpots, points,
    rules: `Each side starts with two stilt houses and boardwalks. Every turn, roll two dice: houses beside a plot with that number collect its goods (shophouses collect two). Boardwalk: 1 timber, 1 rattan. Stilt house (1 point): 2 timber, 1 rattan, 1 fish, on your boardwalk and never next to another house. Shophouse (2 points): 2 rice, 1 fish, 2 tin. Market: any 3 alike for 1. A 7 brings the monsoon: holdings over 8 are halved and the storm blocks a plot. Touching all five goods first earns a 2-point market bonus. First to ${GOAL} points wins.`,
    init() { return { plots: makeMap(), built: Array(SITES).fill(null), walk: EDGES.map(() => 0), hand: [[0,0,0,0,0], [0,0,0,0,0]], phase: 'setup', need: 'house', step: 0, turn: 0, storm: -1, market: null, mode: null, give: null, dice: [1, 1], last: -1, msg: 'Place your first stilt house: tap a dot.' }; },
    render(root, S) {
      const your = S.turn === 0 && S.phase !== 'over', setup = S.phase === 'setup';
      const spotsH = your && ((setup && S.need === 'house') || S.mode === 'house') ? houseSpots(S, 0) : [];
      const spotsW = your && ((setup && S.need === 'walk') || S.mode === 'walk') ? walkSpots(S, 0, setup ? S.last : undefined) : [];
      const spotsS = your && S.mode === 'shop' ? mine(S, 0).filter(s => S.built[s].level === 1) : [];
      root.append(msgEl(S.msg), note(`Points: you ${points(S, 0)} · computer ${points(S, 1)} (first to ${GOAL})`));
      const map = h('div', { className: 'island' });
      const at = (e, x, y) => { e.style.left = (6 + x * 22) + '%'; e.style.top = (6 + y * 22) + '%'; map.append(e); };
      S.plots.forEach((q, i) => {
        const e = h('button', { type: 'button', className: 'plot', ariaLabel: `plot ${i} ${q.good < 0 ? 'sandbar' : GOODS[q.good] + ' ' + q.n}`, on: () => { if (your && S.phase === 'monsoon' && i !== S.storm) { monsoon(S, i); check(S); App.draw(); } } },
          q.good < 0 ? '🏝' : [h('span', {}, ICON[q.good]), h('b', { className: odds(q.n) === 5 ? 'hot' : '' }, String(q.n))], i === S.storm ? h('i', {}, '🌀') : null);
        e.style.background = q.good < 0 ? '#e6d3a3' : TINT[q.good]; at(e, i % N + .5, (i / N | 0) + .5);
      });
      EDGES.forEach(([a, b], i) => {
        const flat = b - a === 1, can = spotsW.includes(i);
        if (!S.walk[i] && !can) return;
        const e = h('button', { type: 'button', ariaLabel: `boardwalk spot ${i}`, className: `walk ${flat ? 'flat' : 'tall'} ${S.walk[i] ? 'o' + S.walk[i] : 'can'}`, on: () => {
          if (!can) return;
          if (setup) setupWalk(S, i); else { pay(S, 0, COST.walk); S.walk[i] = 1; S.mode = null; check(S); }
          App.draw();
        } });
        at(e, (a % (N+1)) + (flat ? .5 : 0), (a / (N+1) | 0) + (flat ? 0 : .5));
      });
      for (let s = 0; s < SITES; s++) {
        const b = S.built[s], can = spotsH.includes(s) || spotsS.includes(s);
        const e = h('button', { type: 'button', ariaLabel: `site ${s}`, className: `site ${b ? 'b' + b.p : ''} ${can ? 'can' : ''}`, on: () => {
          if (!can) return;
          if (setup) setupHouse(S, 0, s);
          else { if (S.mode === 'house') { pay(S, 0, COST.house); S.built[s] = { p: 0, level: 1 }; } else { pay(S, 0, COST.shop); S.built[s].level = 2; } S.mode = null; check(S); }
          if (setup) S.msg = 'Now lay a boardwalk from it.';
          App.draw();
        } }, b ? (b.level === 2 ? '🏬' : '🏠') : '');
        at(e, s % (N+1), s / (N+1) | 0);
      }
      root.append(map);
      root.append(h('div', { className: 'goods' }, GOODS.map((g, k) => h('div', {}, h('span', {}, ICON[k]), h('b', {}, String(S.hand[0][k])), h('small', {}, g)))));
      root.append(note(`Computer holds ${total(S.hand[1])} goods`));
      if (S.phase === 'over') return root.append(h('div', { className: 'row' }, btn('Play again', () => App.restart())));
      if (your && S.phase === 'roll') root.append(h('div', { className: 'row' }, btn('Roll dice', () => { roll(S); App.draw(); })));
      if (your && S.phase === 'build') {
        const mode = (m, t, cost, spots) => btn(t, () => { S.mode = S.mode === m ? null : m; App.draw(); }, S.mode === m ? '' : 'ghost', !has(S, 0, cost) || !spots);
        root.append(h('div', { className: 'row' }, mode('walk', 'Boardwalk', COST.walk, walkSpots(S, 0).length), mode('house', 'Stilt house', COST.house, houseSpots(S, 0).length), mode('shop', 'Shophouse', COST.shop, mine(S, 0).some(s => S.built[s].level === 1))));
        root.append(h('div', { className: 'row' }, 'Market 3:1 give', GOODS.map((g, k) => btn(ICON[k], () => { S.give = k; App.draw(); }, S.give === k ? '' : 'ghost', S.hand[0][k] < 3))));
        if (S.give !== null && S.hand[0][S.give] >= 3) root.append(h('div', { className: 'row' }, 'for', GOODS.map((g, k) => k === S.give ? null : btn(ICON[k], () => { S.hand[0][S.give] -= 3; S.hand[0][k]++; S.give = null; App.draw(); }, 'ghost'))));
        root.append(h('div', { className: 'row' }, btn('End turn', () => { endTurn(S); S.give = null; App.draw(); })));
      }
    },
    tick(S) {
      if (S.turn !== 1 || S.phase === 'over') return;
      App.later(() => {
        if (S.phase === 'setup') {
          if (S.need === 'house') setupHouse(S, 1, bestOf(houseSpots(S, 1), s => siteValue(S, 1, s)));
          else setupWalk(S, bestOf(walkSpots(S, 1, S.last), i => Math.random()));
        } else if (S.phase === 'roll') roll(S);
        else if (S.phase === 'monsoon') monsoon(S, bestOf(S.plots.map((_, i) => i).filter(i => i !== S.storm), i => { let v = 0; for (let s = 0; s < SITES; s++) if (S.built[s] && plotsAt(s).includes(i)) v += (S.built[s].p ? -2 : 1) * odds(S.plots[i].n) * S.built[s].level; return v; }));
        else if (!botBuild(S)) { endTurn(S); S.msg += ' Your turn.'; return; }
        check(S);
      }, 800);
    }
  };
})();
document.addEventListener('keydown', e => { if (App.id === 'vault' && App.type) { const k = e.key.length === 1 ? e.key.toUpperCase() : e.key; if (/^([A-Z]|Enter|Backspace)$/.test(k)) { e.preventDefault(); App.type(k); } } });
