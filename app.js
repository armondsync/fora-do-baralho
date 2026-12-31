// Fora do Baralho — motor de interações e animações v1.4
document.documentElement.classList.add('js-ready');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// =========================================================================
// 0. SINTETIZADOR LEVE DE EFEITOS DE CARTA (Web Audio API — zero arquivos)
// =========================================================================
let sfxEnabled = true;
let audioCtx = null;

function ensureAudio() {
  if (!sfxEnabled) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function playCardSnap(pitch = 1) {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const len = Math.floor(ac.sampleRate * 0.055);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filt = ac.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.value = 1750 * pitch;
  filt.Q.value = 1.4;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
  src.connect(filt).connect(gain).connect(ac.destination);
  src.start(now);
}

function playChime(ok = true) {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const freqs = ok ? [523.25, 659.25, 783.99] : [220, 174.6];
  freqs.forEach((f, idx) => {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = ok ? 'triangle' : 'sawtooth';
    osc.frequency.value = f;
    g.gain.setValueAtTime(0.001, now + idx * 0.07);
    g.gain.linearRampToValueAtTime(ok ? 0.09 : 0.06, now + idx * 0.07 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.28);
    osc.connect(g).connect(ac.destination);
    osc.start(now + idx * 0.07);
    osc.stop(now + idx * 0.07 + 0.3);
  });
}

const sfxToggle = document.getElementById('sfxToggle');
const sfxLabel = document.getElementById('sfxLabel');
if (sfxToggle) {
  sfxToggle.addEventListener('click', () => {
    sfxEnabled = !sfxEnabled;
    sfxToggle.classList.toggle('muted', !sfxEnabled);
    if (sfxLabel) sfxLabel.textContent = sfxEnabled ? 'Som' : 'Mudo';
    if (sfxEnabled) playCardSnap(1.15);
  });
}

// =========================================================================
// 1. CANVAS DE BRASAS DOURADAS + EXPLOSÃO DE FAÍSCAS AO CLICAR
// =========================================================================
const canvas = document.getElementById('dust-canvas');
const ctx = canvas ? canvas.getContext('2d') : null;
const sparks = [];

function spawnBurst(x, y, count = 14, color = '#f0b75a') {
  if (REDUCED || !ctx) return;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const sp = 1.6 + Math.random() * 4.2;
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 1.2,
      life: 1,
      decay: 0.022 + Math.random() * 0.02,
      r: 2 + Math.random() * 2.8,
      color,
    });
  }
}

if (canvas && ctx && !REDUCED) {
  let w = 0;
  let h = 0;
  const resize = () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  const motes = Array.from({ length: 42 }, () => ({
    x: Math.random() * 1920,
    y: Math.random() * 1080,
    r: 1.1 + Math.random() * 2.4,
    vy: 8 + Math.random() * 18,
    ph: Math.random() * Math.PI * 2,
    a: 0.16 + Math.random() * 0.34,
    warm: Math.random() < 0.3,
  }));

  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) {
      spawnBurst(e.clientX, e.clientY, 10, '#ffd894');
    }
  });

  const drawCanvas = (t) => {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      const mx = ((m.x + Math.sin(t * 0.00055 + m.ph) * 42) % w + w) % w;
      const my = ((m.y - t * 0.001 * m.vy) % h + h) % h;
      const alpha = m.a * (0.5 + 0.5 * Math.sin(t * 0.002 + m.ph));
      ctx.fillStyle = m.warm
        ? `rgba(233, 67, 79, ${(alpha * 0.85).toFixed(3)})`
        : `rgba(255, 224, 158, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.09;
      s.life -= s.decay;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = s.life;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * s.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(drawCanvas);
  };
  requestAnimationFrame(drawCanvas);
}

// =========================================================================
// 2. DAMA REAL CORRENDO NA BARRA DE ROLAGEM (8 QUADROS DO JOGO)
// =========================================================================
const scrollFill = document.getElementById('scrollFill');
const scrollRunner = document.getElementById('scrollRunner');
const runnerSprite = document.getElementById('runnerSprite');
const RUN_FRAMES = Array.from({ length: 8 }, (_, i) => `assets/img/corre_${i}.png`);
RUN_FRAMES.forEach((src) => { const im = new Image(); im.src = src; });

let lastScrollY = window.scrollY;
let runFrame = 0;
let runAcc = 0;

function updateRunner() {
  const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const y = window.scrollY;
  const pct = Math.min(1, Math.max(0, y / maxY));
  if (scrollFill) scrollFill.style.transform = `scaleX(${pct.toFixed(4)})`;
  if (scrollRunner) {
    const trackW = Math.max(0, window.innerWidth - 52);
    scrollRunner.style.transform = `translateX(${(pct * trackW).toFixed(1)}px)`;
    const dy = y - lastScrollY;
    if (Math.abs(dy) > 1) {
      scrollRunner.classList.toggle('going-left', dy < 0);
      runAcc += Math.abs(dy);
      if (runAcc > 22) {
        runAcc = 0;
        runFrame = (runFrame + 1) % RUN_FRAMES.length;
        if (runnerSprite) runnerSprite.src = RUN_FRAMES[runFrame];
      }
    }
  }
  lastScrollY = y;
}
window.addEventListener('scroll', updateRunner, { passive: true });
window.addEventListener('resize', updateRunner);
updateRunner();

// Scroll-spy nos links do menu
const navLinks = Array.from(document.querySelectorAll('.nav-links a'));
const sections = navLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
if ('IntersectionObserver' in window && sections.length) {
  const spy = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (en.isIntersecting) {
        const id = '#' + en.target.id;
        navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === id));
      }
    }
  }, { rootMargin: '-35% 0px -55% 0px' });
  sections.forEach((s) => spy.observe(s));
}

// =========================================================================
// 3. ALTERNADOR DE CURSOR COPAS / ESPADAS
// =========================================================================
const cursorToggle = document.getElementById('cursorToggle');
const cursorIcon = document.getElementById('cursorIcon');
const cursorLabel = document.getElementById('cursorLabel');
let isCopas = true;
if (cursorToggle) {
  cursorToggle.addEventListener('click', () => {
    isCopas = !isCopas;
    document.body.classList.toggle('cursor-copas', isCopas);
    document.body.classList.toggle('cursor-espadas', !isCopas);
    cursorIcon.src = isCopas ? 'assets/img/T_Cursor_Copas.png' : 'assets/img/T_Cursor_Espadas.png';
    cursorLabel.textContent = isCopas ? 'Copas' : 'Espadas';
    playCardSnap(1.25);
  });
}

// =========================================================================
// 4. LEQUE INTERATIVO 3D DO HERO (CLIQUE PARA TROCAR A CARTA DA FRENTE)
// =========================================================================
const heroDeck = document.getElementById('heroDeck');
const cycleDeckBtn = document.getElementById('cycleDeckBtn');
if (heroDeck) {
  const deckCards = Array.from(heroDeck.querySelectorAll('.stage-card'));
  const POS = ['pos-back', 'pos-mid', 'pos-front'];
  let frontIdx = 2;

  function renderHeroDeck() {
    deckCards.forEach((c, i) => {
      c.classList.remove(...POS);
      const rel = (i - frontIdx + 3) % 3;
      const cls = rel === 0 ? 'pos-front' : rel === 1 ? 'pos-mid' : 'pos-back';
      c.classList.add(cls);
    });
  }

  function nextHeroCard() {
    frontIdx = (frontIdx + 1) % deckCards.length;
    renderHeroDeck();
    playCardSnap(0.95 + frontIdx * 0.1);
  }

  deckCards.forEach((card, i) => {
    card.addEventListener('click', () => {
      if (frontIdx === i) nextHeroCard();
      else {
        frontIdx = i;
        renderHeroDeck();
        playCardSnap(1.05);
      }
    });
  });

  if (cycleDeckBtn) cycleDeckBtn.addEventListener('click', nextHeroCard);

  // Ao passar o mouse sobre o leque do hero, a carta da frente gira suavemente em 3D (360° mostrando o verso real!)
  if (!REDUCED) {
    let deckHovered = false;
    let spinY = 0;
    let tiltX = 0;
    let targetTiltX = 0;
    let spinSpeed = 78; // graus por segundo ao passar o mouse
    let lastSpinT = performance.now();

    heroDeck.addEventListener('pointerenter', () => {
      deckHovered = true;
      playCardSnap(1.12);
    });
    heroDeck.addEventListener('pointerleave', () => {
      deckHovered = false;
      targetTiltX = 0;
    });
    heroDeck.addEventListener('pointermove', (e) => {
      const r = heroDeck.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      // quanto mais para a direita/esquerda do centro, mais rapido gira naquela direcao
      spinSpeed = Math.abs(nx) < 0.08 ? 72 : (nx >= 0 ? 68 + nx * 170 : -68 + nx * 170);
      targetTiltX = -ny * 18;
    });

    const hero = document.querySelector('.hero');
    if (hero) {
      hero.addEventListener('pointermove', (e) => {
        const rect = hero.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        deckCards.forEach((card) => {
          const depth = parseFloat(card.dataset.depth || '0.03');
          card.style.marginLeft = `${(nx * depth * 360).toFixed(1)}px`;
          card.style.marginTop = `${(ny * depth * 220).toFixed(1)}px`;
        });
      });
    }

    function tickHeroSpin(now) {
      const dt = Math.min(0.05, (now - lastSpinT) / 1000);
      lastSpinT = now;
      if (deckHovered) {
        spinY += spinSpeed * dt;
      } else {
        // ao sair o mouse, volta suavemente para a frente mais proxima (multiplo de 360°)
        const nearest = Math.round(spinY / 360) * 360;
        spinY += (nearest - spinY) * Math.min(1, dt * 6.5);
        if (Math.abs(nearest - spinY) < 0.08) spinY = nearest;
      }
      tiltX += (targetTiltX - tiltX) * Math.min(1, dt * 8);

      deckCards.forEach((card, i) => {
        const inner = card.querySelector('.stage-card-inner');
        if (!inner) return;
        if (i === frontIdx) {
          inner.style.transform = `rotateY(${spinY.toFixed(1)}deg) rotateX(${tiltX.toFixed(1)}deg)`;
        } else {
          // cartas de tras acompanham de leve em contra-rotacao quando o mouse gira o leque
          const sideY = deckHovered ? Math.sin((spinY * Math.PI) / 180) * 14 : 0;
          inner.style.transform = `rotateY(${sideY.toFixed(1)}deg)`;
        }
      });
      requestAnimationFrame(tickHeroSpin);
    }
    requestAnimationFrame(tickHeroSpin);
  }
}

// =========================================================================
// 5. TILT 3D + BRILHO HOLOGRÁFICO NAS CARTAS
// =========================================================================
if (!REDUCED) {
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      card.style.transform = `perspective(760px) rotateY(${((px - 0.5) * 11).toFixed(1)}deg) rotateX(${(-(py - 0.5) * 9).toFixed(1)}deg) translateY(-5px)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });
}

// =========================================================================
// 6. ESCOLHA SEU LADO: DAMAS (SIMULADOR 3D) VS CORINGA (BOSS v1.4)
// =========================================================================
const roleTabs = Array.from(document.querySelectorAll('.role-tab'));
const rolePanels = Array.from(document.querySelectorAll('.role-panel'));
roleTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const role = tab.dataset.role;
    roleTabs.forEach((t) => {
      const on = t.dataset.role === role;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    rolePanels.forEach((p) => p.classList.toggle('active', p.id === `panel-${role}`));
    playCardSnap(role === 'damas' ? 1.2 : 0.8);
  });
});

// Simulador da carta das Damas
const labCard3d = document.getElementById('labCard3d');
const labVisLabel = document.getElementById('labVisLabel');
const labPct = document.getElementById('labPct');
const labMeterFill = document.getElementById('labMeterFill');
const STANCES = {
  frente: { label: 'De frente · 100% visível', pct: 100 },
  meio: { label: 'Meio virada · 55% visível', pct: 55 },
  lado: { label: 'De lado · 12% quase some!', pct: 12 },
  deitada: { label: 'Deitada no chão · 4% só uma carta', pct: 4 },
};

document.querySelectorAll('.lab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const st = btn.dataset.stance;
    document.querySelectorAll('.lab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    if (labCard3d) {
      labCard3d.classList.remove('stance-frente', 'stance-meio', 'stance-lado', 'stance-deitada');
      labCard3d.classList.add(`stance-${st}`);
    }
    const info = STANCES[st];
    if (info) {
      if (labVisLabel) labVisLabel.textContent = info.label;
      if (labPct) labPct.textContent = `${info.pct}%`;
      if (labMeterFill) labMeterFill.style.transform = `scaleX(${Math.max(0.04, info.pct / 100)})`;
    }
    playCardSnap(st === 'deitada' ? 0.82 : 1.12);
  });
});

document.querySelectorAll('.lab-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const dm = chip.dataset.dmg;
    document.querySelectorAll('.lab-chip').forEach((c) => c.classList.toggle('active', c === chip));
    if (labCard3d) {
      labCard3d.classList.remove('dmg-inteira', 'dmg-amassada', 'dmg-rasgada', 'shake');
      void labCard3d.offsetWidth;
      labCard3d.classList.add(`dmg-${dm}`, 'shake');
    }
    playCardSnap(dm === 'rasgada' ? 0.7 : 1.0);
  });
});

// Palco interativo do Coringa (Boss v1.4)
const BOSS_SKILLS = {
  agarra: {
    title: 'Agarrar com Bote',
    desc: 'Ao clicar com o botão esquerdo, o Coringa gira para a mira e dá um bote de 270 cm/s com janela ativa contínua de captura — pega correndo ou escondida aos pés.',
    cd: '1,0 s',
    range: '125 cm + bote',
    effect: 'Agarra a fugitiva',
  },
  cajado: {
    title: 'Onda de Choque do Cajado',
    desc: 'A pancada no piso revela qualquer carta a até 600 cm, quebra copos e vasos e derruba na hora quem estiver escondida a menos de 210 cm.',
    cd: '9,5 s',
    range: '600 cm (210 tombo)',
    effect: 'Revela + derruba',
  },
  agachar: {
    title: 'Agachar e Espreitar (Ctrl / C)',
    desc: 'Abaixa cápsula e câmera para inspecionar embaixo de mesas, camas e sofás, garantindo alcance extra para puxar cartas deitadas no piso.',
    cd: 'Instantâneo',
    range: '+22 cm no chão',
    effect: 'Visão baixa tática',
  },
  conferir: {
    title: 'Conferir Carta do Chão (E)',
    desc: 'Abaixa rápido (0,75 s) para checar se uma carta caída no tapete é comum ou uma fugitiva fingindo. Errou? Ela rasga e o baralho ganha tempo.',
    cd: '1,4 s',
    range: '195–220 cm',
    effect: 'Desmascara disfarce',
  },
};

const bossTitle = document.getElementById('bossSkillTitle');
const bossDesc = document.getElementById('bossSkillDesc');
const bossCd = document.getElementById('bossCd');
const bossRange = document.getElementById('bossRange');
const bossEffect = document.getElementById('bossEffect');
const bossPulse = document.getElementById('bossPulseRing');

document.querySelectorAll('.boss-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.boss;
    const info = BOSS_SKILLS[key];
    if (!info) return;
    document.querySelectorAll('.boss-btn').forEach((b) => b.classList.toggle('active', b === btn));
    if (bossTitle) bossTitle.textContent = info.title;
    if (bossDesc) bossDesc.textContent = info.desc;
    if (bossCd) bossCd.textContent = info.cd;
    if (bossRange) bossRange.textContent = info.range;
    if (bossEffect) bossEffect.textContent = info.effect;
    if (bossPulse) {
      bossPulse.classList.remove('boom');
      void bossPulse.offsetWidth;
      bossPulse.classList.add('boom');
    }
    playCardSnap(key === 'cajado' ? 0.65 : 1.05);
  });
});

// =========================================================================
// 7. MINIJOGO INTERATIVO: ACHE A DAMA DE COPAS!
// =========================================================================
const monteBoard = document.getElementById('monteBoard');
const monteStartBtn = document.getElementById('monteStartBtn');
const monteSpeedBtn = document.getElementById('monteSpeedBtn');
const monteMsg = document.getElementById('monteMsg');
const monteStreakEl = document.getElementById('monteStreak');
const monteBestEl = document.getElementById('monteBest');

if (monteBoard && monteStartBtn) {
  const mCards = Array.from(monteBoard.querySelectorAll('.monte-card'));
  let slotOf = [0, 1, 2, 3]; // qual posicao visual cada carta ocupa
  let mState = 'idle'; // idle | shuffling | pick
  let streak = 0;
  let best = parseInt(localStorage.getItem('fdb_monte_best') || '0', 10) || 0;
  let fastMode = false;
  if (monteBestEl) monteBestEl.textContent = String(best);

  function applyMontePositions() {
    const step = (mCards[1].offsetLeft - mCards[0].offsetLeft) || 180;
    const stepY = (mCards[2].offsetTop - mCards[0].offsetTop) || 0;
    // Suporta tanto 4 em linha (desktop) quanto 2x2 (mobile)
    const isGrid2x2 = stepY > 20;
    mCards.forEach((card, idx) => {
      const target = slotOf[idx];
      let dx = 0;
      let dy = 0;
      if (isGrid2x2) {
        const curCol = idx % 2;
        const curRow = Math.floor(idx / 2);
        const tgtCol = target % 2;
        const tgtRow = Math.floor(target / 2);
        dx = (tgtCol - curCol) * step;
        dy = (tgtRow - curRow) * stepY;
      } else {
        dx = (target - idx) * step;
      }
      card.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    });
  }

  window.addEventListener('resize', applyMontePositions);

  if (monteSpeedBtn) {
    monteSpeedBtn.addEventListener('click', () => {
      fastMode = !fastMode;
      monteSpeedBtn.textContent = fastMode ? 'Velocidade: Coringa' : 'Velocidade: Normal';
      mCards.forEach((c) => c.classList.toggle('fast-swap', fastMode));
      playCardSnap(fastMode ? 1.35 : 0.95);
    });
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function startMonte() {
    if (mState === 'shuffling') return;
    mState = 'shuffling';
    monteStartBtn.disabled = true;
    monteMsg.className = 'monte-msg';
    monteMsg.textContent = 'Olho vivo na Dama de Copas...';
    mCards.forEach((c) => c.classList.remove('win', 'lose', 'pickable', 'face-down'));
    await sleep(650);

    // Vira todas de costas
    mCards.forEach((c) => c.classList.add('face-down'));
    playCardSnap(0.95);
    await sleep(500);

    const swaps = fastMode ? 9 : 6 + Math.min(3, streak);
    const delay = fastMode ? 245 : 370;
    let lastPair = '';
    for (let s = 0; s < swaps; s++) {
      let a = Math.floor(Math.random() * 4);
      let b = Math.floor(Math.random() * 4);
      while (b === a || `${a}-${b}` === lastPair || `${b}-${a}` === lastPair) {
        a = Math.floor(Math.random() * 4);
        b = Math.floor(Math.random() * 4);
      }
      lastPair = `${a}-${b}`;
      const tmp = slotOf[a];
      slotOf[a] = slotOf[b];
      slotOf[b] = tmp;
      applyMontePositions();
      playCardSnap(0.88 + Math.random() * 0.35);
      await sleep(delay);
    }

    mState = 'pick';
    mCards.forEach((c) => c.classList.add('pickable'));
    monteMsg.textContent = 'Onde está a Dama de Copas? Clique na carta!';
    monteStartBtn.disabled = false;
  }

  mCards.forEach((card) => {
    card.addEventListener('click', (e) => {
      if (mState !== 'pick') return;
      mState = 'idle';
      mCards.forEach((c) => c.classList.remove('pickable', 'face-down'));
      const isWin = card.dataset.suit === 'copas';
      const rect = card.getBoundingClientRect();
      if (isWin) {
        streak++;
        if (streak > best) {
          best = streak;
          localStorage.setItem('fdb_monte_best', String(best));
        }
        card.classList.add('win');
        monteMsg.className = 'monte-msg is-win';
        monteMsg.textContent = streak >= 3
          ? `Olho de Coringa! ${streak} acertos seguidos — nenhuma Dama escapa!`
          : 'Acertou! Você encontrou a Dama de Copas!';
        playChime(true);
        spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 26, '#7ce28c');
        spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 18, '#f0b75a');
      } else {
        streak = 0;
        card.classList.add('lose');
        const copasCard = mCards.find((c) => c.dataset.suit === 'copas');
        if (copasCard) copasCard.classList.add('win');
        monteMsg.className = 'monte-msg is-lose';
        monteMsg.textContent = 'Carta errada! Você perdeu um guizo — a Dama de Copas escapou!';
        playChime(false);
        spawnBurst(e.clientX, e.clientY, 16, '#e9434f');
      }
      if (monteStreakEl) monteStreakEl.textContent = String(streak);
      if (monteBestEl) monteBestEl.textContent = String(best);
    });
  });

  monteStartBtn.addEventListener('click', startMonte);
}

// =========================================================================
// 8. CUTSCENE INTERATIVA COM BEETHOVEN, NARRAÇÃO E EQUALIZADOR
// =========================================================================
const SCENES = [
  { title: 'As quatro cartas de costas', text: 'De costas, as quatro cartas parecem iguais. Guarde bem os naipes, pois a partida está prestes a começar.', voice: 'assets/audio/voz_01.mp3', dur: 8.9 },
  { title: 'As Damas pularam da mesa!', text: 'Quando o silêncio caiu na casa, as quatro Damas viraram e pularam da mesa, mas os Coringas já estão à espreita.', voice: 'assets/audio/voz_02.mp3', dur: 8.9 },
  { title: 'Quatro fugitivas à solta', text: 'Copas, Ouros, Paus e Espadas fugiram pela sala antiga, entre a lareira acesa, o tapete e a madeira que range.', voice: 'assets/audio/voz_03.mp3', dur: 8.9 },
  { title: 'De lado ou deitada no chão!', text: 'O truque é simples: de lado você quase some, e deitada no chão parece apenas uma carta solta.', voice: 'assets/audio/voz_04.mp3', dur: 8.5 },
  { title: 'Fora do baralho!', text: 'Vire as fichas douradas para abrir a saída e corra junto com as suas amigas. Fora do baralho!', voice: 'assets/audio/voz_05.mp3', dur: 8.1 },
];

const slides = Array.from(document.querySelectorAll('.cinema-slide'));
const chapterBtns = Array.from(document.querySelectorAll('.chapter-btn'));
const sceneTitle = document.getElementById('sceneTitle');
const sceneText = document.getElementById('sceneText');
const sceneBar = document.getElementById('sceneBar');
const cinemaPlayBtn = document.getElementById('cinemaPlayBtn');
const cinemaMuteBtn = document.getElementById('cinemaMuteBtn');
const eqBars = document.getElementById('eqBars');
const bgMusic = document.getElementById('bgMusic');
const narration = document.getElementById('narration');
const cinePrev = document.getElementById('cinePrev');
const cineNext = document.getElementById('cineNext');

let curScene = 0;
let playingAudio = false;
let isMuted = false;
let sceneElapsed = 0;
let lastFrame = performance.now();

if (bgMusic) bgMusic.volume = 0.14;
if (narration) narration.volume = 0.92;

function showScene(i, withVoice = false) {
  curScene = (i + SCENES.length) % SCENES.length;
  sceneElapsed = 0;
  slides.forEach((sl, k) => sl.classList.toggle('active', k === curScene));
  chapterBtns.forEach((btn, k) => btn.classList.toggle('active', k === curScene));
  const sc = SCENES[curScene];
  if (sceneTitle) sceneTitle.textContent = sc.title;
  if (sceneText) sceneText.textContent = sc.text;
  if (withVoice && playingAudio && !isMuted && narration) {
    narration.pause();
    narration.src = sc.voice;
    narration.currentTime = 0;
    narration.play().catch(() => {});
  }
}

chapterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    showScene(parseInt(btn.dataset.scene, 10), true);
    playCardSnap(1.05);
  });
});

if (cinePrev) cinePrev.addEventListener('click', () => { showScene(curScene - 1, true); playCardSnap(0.95); });
if (cineNext) cineNext.addEventListener('click', () => { showScene(curScene + 1, true); playCardSnap(1.08); });

if (cinemaPlayBtn) {
  cinemaPlayBtn.addEventListener('click', () => {
    playingAudio = !playingAudio;
    cinemaPlayBtn.textContent = playingAudio ? 'Pausar história' : 'Ouvir história';
    if (eqBars) eqBars.classList.toggle('playing', playingAudio && !isMuted);
    if (playingAudio) {
      if (!isMuted) {
        bgMusic.play().catch(() => {});
        narration.src = SCENES[curScene].voice;
        narration.play().catch(() => {});
      }
    } else {
      bgMusic.pause();
      narration.pause();
    }
  });
}

if (cinemaMuteBtn) {
  cinemaMuteBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    bgMusic.muted = isMuted;
    narration.muted = isMuted;
    cinemaMuteBtn.textContent = isMuted ? 'Ligar som' : 'Mutar som';
    if (eqBars) eqBars.classList.toggle('playing', playingAudio && !isMuted);
  });
}

if (narration) {
  narration.addEventListener('ended', () => {
    if (playingAudio) {
      setTimeout(() => {
        if (playingAudio) showScene(curScene + 1, true);
      }, 900);
    }
  });
}

function tickCinema(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  const dur = SCENES[curScene].dur;
  sceneElapsed += dt;
  const frac = Math.min(1, sceneElapsed / dur);
  if (sceneBar) sceneBar.style.transform = `scaleX(${frac.toFixed(4)})`;
  if (!playingAudio && sceneElapsed >= dur) showScene(curScene + 1, false);
  requestAnimationFrame(tickCinema);
}
requestAnimationFrame(tickCinema);

// =========================================================================
// 9. EMBARALHADOR DE CÓDIGO DE 4 CARTAS ONLINE (FLIP 3D COM VERSO REAL)
// =========================================================================
const SUITS = [
  { key: 'copas', name: 'Copas', code: 'C', red: true },
  { key: 'ouros', name: 'Ouros', code: 'O', red: true },
  { key: 'paus', name: 'Paus', code: 'P', red: false },
  { key: 'espadas', name: 'Espadas', code: 'E', red: false },
];
const VALS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const miniDeck = document.getElementById('miniDeck');
const shuffleBtn = document.getElementById('shuffleBtn');
const copyCodeBtn = document.getElementById('copyCodeBtn');
const codeReadout = document.getElementById('codeReadout');

function dealCode() {
  const pool = [];
  for (const s of SUITS) for (const v of VALS) pool.push({ s, v });
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const hand = pool.slice(0, 4);
  const cards = Array.from(miniDeck.querySelectorAll('.code-card'));
  cards.forEach((el, idx) => {
    setTimeout(() => {
      el.classList.add('flipping');
      playCardSnap(0.92 + idx * 0.08);
      setTimeout(() => {
        const { s, v } = hand[idx];
        el.classList.toggle('is-red', s.red);
        el.querySelector('.code-card-val').textContent = v;
        el.querySelector('.code-card-pip').src = `assets/img/T_Pip_${s.key}.png`;
        el.querySelector('.code-card-foot').textContent = s.name;
        el.classList.remove('flipping');
      }, 220);
    }, idx * 75);
  });
  codeReadout.textContent = hand.map((h) => h.v + h.s.code).join('-');
}

if (shuffleBtn && miniDeck) shuffleBtn.addEventListener('click', dealCode);
if (copyCodeBtn && codeReadout) {
  copyCodeBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(codeReadout.textContent);
      copyCodeBtn.textContent = 'Código copiado!';
      playChime(true);
      setTimeout(() => { copyCodeBtn.textContent = 'Copiar código'; }, 1800);
    } catch {
      copyCodeBtn.textContent = codeReadout.textContent;
    }
  });
}

// =========================================================================
// 10. GALERIA COM FILTROS E LIGHTBOX EM TELA CHEIA
// =========================================================================
const filterBtns = Array.from(document.querySelectorAll('.filter-btn'));
const shotFigures = Array.from(document.querySelectorAll('.shot-figure'));

filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    filterBtns.forEach((b) => b.classList.toggle('active', b === btn));
    shotFigures.forEach((fig) => {
      const show = f === 'all' || fig.dataset.cat === f;
      fig.classList.toggle('is-hidden', !show);
    });
    playCardSnap(1.1);
  });
});

const lightbox = document.getElementById('lightbox');
const lbImg = document.getElementById('lbImg');
const lbCap = document.getElementById('lbCap');
const lbClose = document.getElementById('lbClose');
const lbPrev = document.getElementById('lbPrev');
const lbNext = document.getElementById('lbNext');
let lbIdx = 0;

function openLightbox(idx) {
  lbIdx = (idx + shotFigures.length) % shotFigures.length;
  const fig = shotFigures[lbIdx];
  const img = fig.querySelector('img');
  const cap = fig.querySelector('figcaption');
  if (lbImg && img) { lbImg.src = img.src; lbImg.alt = img.alt; }
  if (lbCap && cap) lbCap.textContent = `${lbIdx + 1} / ${shotFigures.length} — ${cap.textContent}`;
  if (lightbox) lightbox.classList.add('open');
  playCardSnap(1.15);
}

shotFigures.forEach((fig, idx) => {
  const trigger = fig.querySelector('.shot-trigger');
  if (trigger) trigger.addEventListener('click', () => openLightbox(idx));
});
if (lbClose) lbClose.addEventListener('click', () => lightbox.classList.remove('open'));
if (lbPrev) lbPrev.addEventListener('click', () => openLightbox(lbIdx - 1));
if (lbNext) lbNext.addEventListener('click', () => openLightbox(lbIdx + 1));
if (lightbox) {
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.classList.remove('open'); });
}

document.addEventListener('keydown', (e) => {
  if (lightbox && lightbox.classList.contains('open')) {
    if (e.key === 'Escape') lightbox.classList.remove('open');
    if (e.key === 'ArrowLeft') openLightbox(lbIdx - 1);
    if (e.key === 'ArrowRight') openLightbox(lbIdx + 1);
  }
  if (dlModal && dlModal.classList.contains('open') && e.key === 'Escape') {
    dlModal.classList.remove('open');
  }
});

// =========================================================================
// 11. REVELAÇÃO SUAVE NO SCROLL
// =========================================================================
const reveals = Array.from(document.querySelectorAll('.reveal'));
if ('IntersectionObserver' in window && !REDUCED) {
  reveals.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top > window.innerHeight * 0.92) el.classList.add('pending');
  });
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (en.isIntersecting) {
        en.target.classList.remove('pending');
        io.unobserve(en.target);
      }
    }
  }, { threshold: 0.1 });
  reveals.forEach((el) => io.observe(el));
}

// =========================================================================
// 12. MODAL DE DOWNLOAD
// =========================================================================
const downloadBtn = document.getElementById('downloadBtn');
const dlStatus = document.getElementById('dlStatus');
const dlModal = document.getElementById('dlModal');
const closeModalBtn = document.getElementById('closeModalBtn');

if (downloadBtn && dlModal) {
  downloadBtn.addEventListener('click', () => {
    dlModal.classList.add('open');
    if (dlStatus) dlStatus.textContent = 'O download começou! Confira a pasta Downloads.';
    playChime(true);
  });
}
if (closeModalBtn && dlModal) {
  closeModalBtn.addEventListener('click', () => dlModal.classList.remove('open'));
}
if (dlModal) {
  dlModal.addEventListener('click', (e) => {
    if (e.target === dlModal) dlModal.classList.remove('open');
  });
}
