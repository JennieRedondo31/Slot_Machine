/* =========================================================
   GALACTIC JACKPOT — script.js
   All game logic lives here: starfield background, symbol
   config, reel spinning animation, win evaluation, credits/
   bet management, and UI wiring (buttons, lever, modals).
   ========================================================= */

/* ---------------------------------------------------------
   1. STARFIELD BACKGROUND
   A lightweight canvas animation that drifts and twinkles.
   Purely decorative — does not touch game state.
--------------------------------------------------------- */
(function starfield() {
  const canvas = document.getElementById('starfield');
  const ctx = canvas.getContext('2d');
  let stars = [];
  let width, height;

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    const count = Math.floor((width * height) / 9000);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.4 + 0.3,
      speed: Math.random() * 0.15 + 0.02,
      twinkleSpeed: Math.random() * 0.02 + 0.005,
      twinklePhase: Math.random() * Math.PI * 2,
    }));
  }

  function tick(time) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#e9ecff';
    for (const s of stars) {
      const opacity = 0.4 + 0.6 * Math.abs(Math.sin(time * s.twinkleSpeed + s.twinklePhase));
      ctx.globalAlpha = opacity;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      s.y += s.speed;
      if (s.y > height) { s.y = 0; s.x = Math.random() * width; }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(tick);
})();

/* ---------------------------------------------------------
   2. SYMBOL CONFIGURATION
   Each symbol has a rarity weight (higher = more common)
   and payout multipliers for 3-in-a-row / 2-in-a-row.
   Rarer symbols pay more — classic slot-machine risk curve.
--------------------------------------------------------- */
const SYMBOLS = [
  { icon: '🚀', name: 'Rocket',      weight: 30, payout3: 2,   payout2: 1  },
  { icon: '⭐', name: 'Star',        weight: 25, payout3: 3,   payout2: 1  },
  { icon: '🪐', name: 'Planet',      weight: 20, payout3: 5,   payout2: 2  },
  { icon: '☄️', name: 'Comet',       weight: 15, payout3: 8,   payout2: 2  },
  { icon: '👽', name: 'Alien',       weight: 10, payout3: 15,  payout2: 3  },
  { icon: '💎', name: 'Crystal',     weight: 6,  payout3: 30,  payout2: 5  },
  { icon: '7️⃣', name: 'Lucky Seven', weight: 3,  payout3: 100, payout2: 10 },
];

const BET_STEPS = [10, 25, 50, 100, 250];

/* Picks one symbol at random, weighted by rarity. */
function weightedRandomSymbol() {
  const totalWeight = SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const sym of SYMBOLS) {
    if (roll < sym.weight) return sym;
    roll -= sym.weight;
  }
  return SYMBOLS[SYMBOLS.length - 1];
}

/* ---------------------------------------------------------
   3. GAME STATE
--------------------------------------------------------- */
const state = {
  credits: 100,
  betIndex: 0,       // index into BET_STEPS
  lastWin: 0,
  isSpinning: false,
};

/* ---------------------------------------------------------
   4. DOM REFERENCES
--------------------------------------------------------- */
const el = {
  reels: [0, 1, 2].map(i => document.getElementById(`strip-${i}`)),
  reelBoxes: Array.from(document.querySelectorAll('.reel')),
  creditsValue: document.getElementById('creditsValue'),
  betValue: document.getElementById('betValue'),
  winValue: document.getElementById('winValue'),
  messageStrip: document.getElementById('messageStrip'),
  messageText: document.getElementById('messageText'),
  spinBtn: document.getElementById('spinBtn'),
  leverBtn: document.getElementById('leverBtn'),
  betUpBtn: document.getElementById('betUpBtn'),
  betDownBtn: document.getElementById('betDownBtn'),
  maxBetBtn: document.getElementById('maxBetBtn'),
  payTableBtn: document.getElementById('payTableBtn'),
  payTableModal: document.getElementById('payTableModal'),
  payTableClose: document.getElementById('payTableClose'),
  paytableList: document.getElementById('paytableList'),
  brokeModal: document.getElementById('brokeModal'),
  restockBtn: document.getElementById('restockBtn'),
};

/* ---------------------------------------------------------
   5. RENDER HELPERS
--------------------------------------------------------- */
function renderCredits() {
  el.creditsValue.textContent = state.credits;
}

function renderBet() {
  el.betValue.textContent = BET_STEPS[state.betIndex];
}

function renderWin(amount) {
  el.winValue.textContent = amount;
  el.winValue.classList.toggle('is-active', amount > 0);
}

function setMessage(text, kind) {
  el.messageText.textContent = text;
  el.messageStrip.classList.remove('is-win', 'is-lose');
  if (kind) el.messageStrip.classList.add(kind === 'win' ? 'is-win' : 'is-lose');
}

/* Builds a single symbol element for the reel strip. */
function makeSymbolEl(symbol, isCenter) {
  const div = document.createElement('div');
  div.className = 'symbol' + (isCenter ? ' symbol--center' : '');
  div.textContent = symbol.icon;
  div.dataset.name = symbol.name;
  return div;
}

/* ---------------------------------------------------------
   6. AUDIO (tiny, self-contained beeps — no external files)
--------------------------------------------------------- */
let audioCtx = null;
function beep(freq, duration, type = 'square', gainLevel = 0.05) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainLevel;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    /* Audio isn't critical to gameplay — fail silently. */
  }
}

/* ---------------------------------------------------------
   7. REEL SPINNING ANIMATION
   Strategy: build a tall strip of random symbols ending in
   [aboveSymbol, resultSymbol, belowSymbol], animate it
   sliding upward so resultSymbol lands centered, then snap
   back down to a lightweight 3-symbol strip for next spin.
--------------------------------------------------------- */
function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function spinReel(reelIndex, resultSymbol, duration) {
  const stripEl = el.reels[reelIndex];
  const reelBox = el.reelBoxes[reelIndex];
  const symbolHeight = reelBox.clientHeight / 3;

  // Build the strip: ~22 random symbols, then the fixed final 3.
  const randomCount = 20 + Math.floor(Math.random() * 4);
  const above = weightedRandomSymbol();
  const below = weightedRandomSymbol();

  stripEl.innerHTML = '';
  stripEl.style.transition = 'none';
  stripEl.style.transform = 'translateY(0)';

  for (let i = 0; i < randomCount; i++) {
    stripEl.appendChild(makeSymbolEl(weightedRandomSymbol(), false));
  }
  stripEl.appendChild(makeSymbolEl(above, false));
  const centerEl = makeSymbolEl(resultSymbol, true);
  stripEl.appendChild(centerEl);
  stripEl.appendChild(makeSymbolEl(below, false));

  const totalItems = randomCount + 3;
  const targetTranslate = -(totalItems - 3) * symbolHeight;

  // Force layout so the browser registers the start position
  // before we change the transform (otherwise no transition fires).
  // eslint-disable-next-line no-unused-expressions
  stripEl.offsetHeight;

  stripEl.style.transition = `transform ${duration}ms cubic-bezier(0.17, 0.67, 0.2, 1)`;
  stripEl.style.transform = `translateY(${targetTranslate}px)`;

  await wait(duration);

  // Snap back to a clean 3-item strip (no visible jump — same symbols).
  stripEl.style.transition = 'none';
  stripEl.innerHTML = '';
  stripEl.appendChild(makeSymbolEl(above, false));
  const finalCenter = makeSymbolEl(resultSymbol, true);
  stripEl.appendChild(finalCenter);
  stripEl.appendChild(makeSymbolEl(below, false));
  stripEl.style.transform = 'translateY(0)';

  return finalCenter;
}

/* ---------------------------------------------------------
   8. WIN EVALUATION
   Checks the three center symbols. 3 matching = big payout.
   Exactly 2 matching = small consolation payout.
--------------------------------------------------------- */
function evaluateWin(results, bet) {
  const [a, b, c] = results;

  if (a.name === b.name && b.name === c.name) {
    return { amount: a.payout3 * bet, kind: 'triple', symbol: a };
  }

  // Check every pair for a 2-of-a-kind match.
  const pairs = [[a, b], [b, c], [a, c]];
  for (const [x, y] of pairs) {
    if (x.name === y.name) {
      return { amount: x.payout2 * bet, kind: 'pair', symbol: x };
    }
  }

  return { amount: 0, kind: 'none', symbol: null };
}

/* ---------------------------------------------------------
   9. SPIN FLOW
--------------------------------------------------------- */
async function handleSpin() {
  if (state.isSpinning) return;

  const bet = BET_STEPS[state.betIndex];
  if (state.credits < bet) {
    el.brokeModal.hidden = false;
    return;
  }

  state.isSpinning = true;
  state.credits -= bet;
  renderCredits();
  renderWin(0);
  setMessage('Spinning…');
  el.spinBtn.disabled = true;
  el.betUpBtn.disabled = true;
  el.betDownBtn.disabled = true;
  el.maxBetBtn.disabled = true;
  el.spinBtn.classList.add('is-spinning');
  el.leverBtn.classList.add('is-pulled');
  el.reelBoxes.forEach(box => box.classList.remove('reel--win'));

  beep(220, 0.08, 'square', 0.04);

  // Decide results up-front so all three reels animate toward
  // a predetermined, fair outcome.
  const results = [weightedRandomSymbol(), weightedRandomSymbol(), weightedRandomSymbol()];
  const durations = [1100, 1500, 1950]; // staggered stop, classic slot feel

  const centerEls = await Promise.all(
    results.map((symbol, i) => spinReel(i, symbol, durations[i]))
  );

  el.leverBtn.classList.remove('is-pulled');

  const outcome = evaluateWin(results, bet);
  state.lastWin = outcome.amount;

  if (outcome.amount > 0) {
    state.credits += outcome.amount;
    renderWin(outcome.amount);
    const label = outcome.kind === 'triple'
      ? `Triple ${outcome.symbol.name}! +${outcome.amount} credits`
      : `Pair of ${outcome.symbol.name}s — +${outcome.amount} credits`;
    setMessage(label, 'win');
    el.reelBoxes.forEach(box => box.classList.add('reel--win'));
    beep(outcome.kind === 'triple' ? 880 : 660, 0.25, 'triangle', 0.06);
  } else {
    renderWin(0);
    setMessage('No match — spin again!', 'lose');
  }

  renderCredits();

  state.isSpinning = false;
  el.spinBtn.classList.remove('is-spinning');
  el.betUpBtn.disabled = false;
  el.betDownBtn.disabled = false;
  el.maxBetBtn.disabled = false;
  el.spinBtn.disabled = false;

  if (state.credits < BET_STEPS[0]) {
    // Give the win message a moment to be seen before the modal.
    await wait(900);
    el.brokeModal.hidden = false;
  }
}

/* ---------------------------------------------------------
   10. BET CONTROLS
--------------------------------------------------------- */
function changeBet(delta) {
  if (state.isSpinning) return;
  let next = state.betIndex + delta;
  next = Math.max(0, Math.min(BET_STEPS.length - 1, next));
  state.betIndex = next;
  renderBet();
}

function setMaxBet() {
  if (state.isSpinning) return;
  // Pick the highest step the player can currently afford.
  let bestIndex = 0;
  for (let i = 0; i < BET_STEPS.length; i++) {
    if (BET_STEPS[i] <= state.credits) bestIndex = i;
  }
  state.betIndex = bestIndex;
  renderBet();
}

/* ---------------------------------------------------------
   11. PAYTABLE MODAL
--------------------------------------------------------- */
function buildPaytable() {
  el.paytableList.innerHTML = '';
  // Sort rarest (highest payout) first for a satisfying reveal.
  const sorted = [...SYMBOLS].sort((a, b) => b.payout3 - a.payout3);
  for (const sym of sorted) {
    const li = document.createElement('li');
    li.innerHTML = `
      <span class="pt-symbols">${sym.icon}${sym.icon}${sym.icon}</span>
      <span class="pt-payout">×${sym.payout3} bet</span>
    `;
    el.paytableList.appendChild(li);
    const li2 = document.createElement('li');
    li2.innerHTML = `
      <span class="pt-symbols">${sym.icon}${sym.icon}</span>
      <span class="pt-payout">×${sym.payout2} bet</span>
    `;
    el.paytableList.appendChild(li2);
  }
}

/* ---------------------------------------------------------
   12. EVENT WIRING
--------------------------------------------------------- */
el.spinBtn.addEventListener('click', handleSpin);
el.leverBtn.addEventListener('click', handleSpin);

el.betUpBtn.addEventListener('click', () => changeBet(1));
el.betDownBtn.addEventListener('click', () => changeBet(-1));
el.maxBetBtn.addEventListener('click', setMaxBet);

el.payTableBtn.addEventListener('click', () => { el.payTableModal.hidden = false; });
el.payTableClose.addEventListener('click', () => { el.payTableModal.hidden = true; });
el.payTableModal.addEventListener('click', (e) => {
  if (e.target === el.payTableModal) el.payTableModal.hidden = true;
});

el.restockBtn.addEventListener('click', () => {
  state.credits = 100;
  state.betIndex = 0;
  renderCredits();
  renderBet();
  renderWin(0);
  setMessage('Fresh credits loaded — good luck out there.');
  el.brokeModal.hidden = true;
});

/* Keyboard support: spacebar spins, matching the lever/button. */
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat && el.payTableModal.hidden && el.brokeModal.hidden) {
    e.preventDefault();
    handleSpin();
  }
});

/* ---------------------------------------------------------
   13. INITIAL RENDER
--------------------------------------------------------- */
function initReels() {
  // Fill each reel with a static starting set of symbols.
  el.reels.forEach(stripEl => {
    stripEl.innerHTML = '';
    stripEl.appendChild(makeSymbolEl(weightedRandomSymbol(), false));
    stripEl.appendChild(makeSymbolEl(weightedRandomSymbol(), true));
    stripEl.appendChild(makeSymbolEl(weightedRandomSymbol(), false));
  });
}

renderCredits();
renderBet();
renderWin(0);
buildPaytable();
initReels();