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

document.addEventListener('keydown', e => { if (App.id === 'vault' && App.type) { const k = e.key.length === 1 ? e.key.toUpperCase() : e.key; if (/^([A-Z]|Enter|Backspace)$/.test(k)) { e.preventDefault(); App.type(k); } } });
