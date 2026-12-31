// Fora do Baralho — interações do site (cutscene narrada, tilt 3D, código de cartas, cursor e download)
document.documentElement.classList.add('js-ready');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. Poeira dourada ambiente no canvas
const canvas = document.getElementById('dust-canvas');
const ctx = canvas ? canvas.getContext('2d') : null;
if (canvas && ctx && !REDUCED) {
  let w = 0;
  let h = 0;
  const resize = () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  const motes = Array.from({ length: 30 }, () => ({
    x: Math.random() * 1920,
    y: Math.random() * 1080,
    r: 1.2 + Math.random() * 2.2,
    vy: 6 + Math.random() * 14,
    ph: Math.random() * Math.PI * 2,
    a: 0.14 + Math.random() * 0.28,
  }));

  const drawDust = (t) => {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      const mx = ((m.x + Math.sin(t * 0.00045 + m.ph) * 34) % w + w) % w;
      const my = ((m.y - t * 0.001 * m.vy) % h + h) % h;
      const alpha = m.a * (0.55 + 0.45 * Math.sin(t * 0.0018 + m.ph));
      ctx.fillStyle = `rgba(255, 226, 168, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(drawDust);
  };
  requestAnimationFrame(drawDust);
}

// 2. Alternador de cursor Copas / Espadas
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
  });
}

// 3. Parallax suave nas cartas do hero
if (!REDUCED) {
  const stageCards = Array.from(document.querySelectorAll('.stage-card'));
  const hero = document.querySelector('.hero');
  if (hero && stageCards.length) {
    hero.addEventListener('pointermove', (e) => {
      const rect = hero.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      for (const card of stageCards) {
        const depth = parseFloat(card.dataset.depth || '0.02');
        card.style.marginLeft = `${(nx * depth * 420).toFixed(1)}px`;
        card.style.marginTop = `${(ny * depth * 280).toFixed(1)}px`;
      }
    });
  }
}

// 4. Tilt 3D nas 4 cartas de regra
if (!REDUCED) {
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(700px) rotateY(${(px * 12).toFixed(1)}deg) rotateX(${(-py * 10).toFixed(1)}deg) translateY(-6px)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });
}

// 5. Cutscene interativa com Beethoven e narracao PT-BR
const SCENES = [
  {
    title: 'As quatro cartas de costas',
    text: 'De costas, as quatro cartas parecem iguais. Guarde bem os naipes, pois a partida está prestes a começar.',
    voice: 'assets/audio/voz_01.mp3',
    dur: 8.9,
  },
  {
    title: 'As Damas pularam da mesa!',
    text: 'Quando o silêncio caiu na casa, as quatro Damas viraram e pularam da mesa, mas os Coringas já estão à espreita.',
    voice: 'assets/audio/voz_02.mp3',
    dur: 8.9,
  },
  {
    title: 'Quatro fugitivas à solta',
    text: 'Copas, Ouros, Paus e Espadas fugiram pela sala antiga, entre a lareira acesa, o tapete e a madeira que range.',
    voice: 'assets/audio/voz_03.mp3',
    dur: 8.9,
  },
  {
    title: 'De lado ou deitada no chão!',
    text: 'O truque é simples: de lado você quase some, e deitada no chão parece apenas uma carta solta.',
    voice: 'assets/audio/voz_04.mp3',
    dur: 8.5,
  },
  {
    title: 'Fora do baralho!',
    text: 'Vire quatro fichas douradas para abrir a saída e corra junto com as suas amigas. Fora do baralho!',
    voice: 'assets/audio/voz_05.mp3',
    dur: 8.1,
  },
];

const slides = Array.from(document.querySelectorAll('.cinema-slide'));
const chapterBtns = Array.from(document.querySelectorAll('.chapter-btn'));
const sceneTitle = document.getElementById('sceneTitle');
const sceneText = document.getElementById('sceneText');
const sceneBar = document.getElementById('sceneBar');
const cinemaPlayBtn = document.getElementById('cinemaPlayBtn');
const cinemaMuteBtn = document.getElementById('cinemaMuteBtn');
const bgMusic = document.getElementById('bgMusic');
const narration = document.getElementById('narration');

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
  sceneTitle.textContent = sc.title;
  sceneText.textContent = sc.text;
  if (withVoice && playingAudio && !isMuted && narration) {
    narration.pause();
    narration.src = sc.voice;
    narration.currentTime = 0;
    narration.play().catch(() => {});
  }
}

chapterBtns.forEach((btn) => {
  btn.addEventListener('click', () => showScene(parseInt(btn.dataset.scene, 10), true));
});

if (cinemaPlayBtn) {
  cinemaPlayBtn.addEventListener('click', () => {
    playingAudio = !playingAudio;
    cinemaPlayBtn.textContent = playingAudio ? 'Pausar história' : 'Ouvir história';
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
  if (sceneBar) {
    sceneBar.style.transform = `scaleX(${frac.toFixed(4)})`;
  }
  if (!playingAudio && sceneElapsed >= dur) {
    showScene(curScene + 1, false);
  }
  requestAnimationFrame(tickCinema);
}
requestAnimationFrame(tickCinema);

// 6. Embaralhador de codigo de 4 cartas (online)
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
    el.classList.add('flipping');
    setTimeout(() => {
      const { s, v } = hand[idx];
      el.classList.toggle('is-red', s.red);
      el.querySelector('.code-card-val').textContent = v;
      el.querySelector('.code-card-pip').src = `assets/img/T_Pip_${s.key}.png`;
      el.querySelector('.code-card-foot').textContent = s.name;
      el.classList.remove('flipping');
    }, 160 + idx * 50);
  });
  codeReadout.textContent = hand.map((h) => h.v + h.s.code).join('-');
}

if (shuffleBtn && miniDeck) shuffleBtn.addEventListener('click', dealCode);
if (copyCodeBtn && codeReadout) {
  copyCodeBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(codeReadout.textContent);
      copyCodeBtn.textContent = 'Código copiado!';
      setTimeout(() => { copyCodeBtn.textContent = 'Copiar código'; }, 1800);
    } catch {
      copyCodeBtn.textContent = codeReadout.textContent;
    }
  });
}

// 7. Revelacao suave no scroll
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
  }, { threshold: 0.12 });
  reveals.forEach((el) => io.observe(el));
}

// 8. Download: o zip traz o abridor (0,3 MB), que baixa o jogo completo da VPS e o mantem atualizado
const downloadBtn = document.getElementById('downloadBtn');
const dlStatus = document.getElementById('dlStatus');
const dlModal = document.getElementById('dlModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const copyPathBtn = document.getElementById('copyPathBtn');
const pkgPath = document.getElementById('pkgPath');

if (downloadBtn && dlModal) {
  // o proprio link baixa o arquivo; aqui so aparecem os passos
  downloadBtn.addEventListener('click', () => {
    dlModal.classList.add('open');
    if (dlStatus) dlStatus.textContent = 'O download começou. Veja na sua pasta Downloads.';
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
if (copyPathBtn && pkgPath) {
  copyPathBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pkgPath.textContent);
      copyPathBtn.textContent = 'Copiado!';
      setTimeout(() => { copyPathBtn.textContent = 'Copiar caminho'; }, 1800);
    } catch {
      copyPathBtn.textContent = 'Selecione o texto';
    }
  });
}
