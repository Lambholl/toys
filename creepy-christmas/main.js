(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ramp = (x, a, b) => clamp((x - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad = (n) => String(n).padStart(2, '0');
  const isReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  // 访问 ?reset 可以清掉"欢迎回来"状态，方便发给朋友前自己先看一遍
  if (location.search.includes('reset')) {
    ['xmas-returned', 'xmas-stay', 'xmas-visits'].forEach((k) => localStorage.removeItem(k));
  }

  const state = {
    L: 0,
    hasReturned: localStorage.getItem('xmas-returned') === '1',
    start: Date.now(),
    mouse: { x: innerWidth / 2, y: innerHeight / 2 },
    isEnded: false,
    isFinalSilent: false,
    negStart: 0,
    userMsg: '',
  };

  /* ================= 日期 ================= */

  const today = new Date();
  const isXmasEve = today.getMonth() === 11 && today.getDate() === 24;
  const isXmasDay = today.getMonth() === 11 && today.getDate() === 25;

  function festiveEyebrow() {
    const y = today.getFullYear();
    if (isXmasDay) return `${y} · 圣诞节`;
    if (isXmasEve) return `${y} · 平安夜`;
    return `${y} · 圣诞季`;
  }
  $('#hero-eyebrow').textContent = festiveEyebrow();

  /* ================= SVG 素材 ================= */

  const ORN = [[100, 62, '#d33'], [82, 90, '#f2c14e'], [120, 86, '#4a90e2'], [70, 136, '#fff'], [132, 140, '#d33'],
    [100, 122, '#f2c14e'], [56, 202, '#4a90e2'], [148, 206, '#f2c14e'], [96, 182, '#d33'], [122, 216, '#fff'], [78, 218, '#d33']];

  function treeSVG(isDead) {
    // --dy 是挂饰掉到地面要移动的距离，枯树状态下用
    return `<svg class="tree${isDead ? ' dead' : ''}" viewBox="0 0 200 270" aria-hidden="true">
      <polygon class="leaf" points="100,30 150,100 50,100"/>
      <polygon class="leaf" points="100,64 170,160 30,160"/>
      <polygon class="leaf" points="100,108 190,232 10,232"/>
      <rect class="trunk" x="86" y="230" width="28" height="34" rx="3"/>
      <polygon class="star" points="100,6 106,22 123,22 109,32 114,48 100,38 86,48 91,32 77,22 94,22"/>
      ${ORN.map(([x, y, c], i) => `<circle class="orn" style="--i:${i};--dy:${262 - y + (i % 3) * 2}px" cx="${x}" cy="${y}" r="6" fill="${c}"/>`).join('')}
    </svg>`;
  }

  function santaSVG() {
    return `<svg class="santa" viewBox="0 0 120 150" aria-hidden="true">
      <path class="hat" d="M22 52 C30 24 58 6 92 12 L86 52 Z"/>
      <circle class="pom" cx="94" cy="12" r="8"/>
      <circle class="face" cx="60" cy="74" r="27"/>
      <path class="beard" d="M32 78 C30 120 48 146 60 148 C72 146 90 120 88 78 C80 94 70 98 60 98 C50 98 40 94 32 78 Z"/>
      <rect class="brim" x="18" y="46" width="84" height="14" rx="7"/>
      <g class="eye"><circle class="white" cx="49" cy="72" r="5.5" fill="#fff"/><circle class="pupil" cx="49" cy="72" r="2.6"/></g>
      <g class="eye"><circle class="white" cx="71" cy="72" r="5.5" fill="#fff"/><circle class="pupil" cx="71" cy="72" r="2.6"/></g>
      <circle cx="41" cy="82" r="4" fill="#f4a7a0" opacity=".7"/><circle cx="79" cy="82" r="4" fill="#f4a7a0" opacity=".7"/>
      <path class="mustache" d="M60 87 C52 82 40 86 38 94 C46 92 54 94 60 90 C66 94 74 92 82 94 C80 86 68 82 60 87Z"/>
      <circle cx="60" cy="83" r="4" fill="#e98f7f"/>
    </svg>`;
  }

  function faceSVG() {
    let beard = '';
    for (let i = 0; i < 34; i++) {
      const x = 62 + i * 5.3 + (Math.random() - .5) * 6;
      const len = 60 + Math.random() * 70;
      const bend = (Math.random() - .5) * 30;
      beard += `<path d="M${x} 290 q${bend} ${len / 2} ${bend / 2} ${len}" stroke="rgba(120,112,100,${.35 + Math.random() * .4})" stroke-width="${1 + Math.random() * 2}" fill="none"/>`;
    }
    // 牙齿沿嘴的弧线排开，y 用正弦近似二次曲线的下沿
    let teeth = '';
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = 62 + t * 176;
      const y = 266 + Math.sin(t * Math.PI) * 30;
      teeth += `<line x1="${x}" y1="${y - 4}" x2="${x}" y2="${y + 6}" stroke="#bdb3a2" stroke-width="2.2"/>`;
    }
    return `<svg viewBox="0 0 300 420" aria-hidden="true">
      <defs>
        <radialGradient id="skin" cx="50%" cy="42%" r="62%">
          <stop offset="0" stop-color="#cbc3b6"/><stop offset=".65" stop-color="#857c70"/><stop offset="1" stop-color="#1c1915"/>
        </radialGradient>
        <radialGradient id="hole" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#000"/><stop offset=".75" stop-color="#050202"/><stop offset="1" stop-color="#2a221d" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="150" cy="205" rx="108" ry="140" fill="url(#skin)"/>
      ${beard}
      <path d="M38 122 C58 40 176 -4 262 38 L254 122 Z" fill="#2e0909"/>
      <circle cx="262" cy="40" r="20" fill="#5f594f"/>
      <rect x="28" y="108" width="244" height="34" rx="17" fill="#4e483f"/>
      <ellipse cx="106" cy="196" rx="27" ry="38" fill="url(#hole)"/>
      <ellipse cx="194" cy="196" rx="27" ry="38" fill="url(#hole)"/>
      <circle cx="110" cy="202" r="2.3" fill="#e8e2d6"/><circle cx="190" cy="202" r="2.3" fill="#e8e2d6"/>
      <path d="M54 262 Q150 352 246 262 Q150 300 54 262 Z" fill="#070303"/>
      ${teeth}
    </svg>`;
  }

  $$('[data-tree]').forEach((el) => { el.innerHTML = treeSVG(el.dataset.tree === 'dead'); });
  $$('[data-santa]').forEach((el) => { el.innerHTML = santaSVG(); });
  $('#face').innerHTML = faceSVG();

  /* ================= 驯鹿 ================= */

  $('#deer1').innerHTML = '<span>🦌</span>'.repeat(8) + '<span class="late shadow">🦌</span>';
  $('#deer3').innerHTML = '<span>🦌</span>'.repeat(13);

  // 用户盯着第一排看两秒后，悄悄多出第 9 只，下面的"共 8 只"不变
  new IntersectionObserver((entries, ob) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    ob.disconnect();
    setTimeout(() => $('#deer1 .late').classList.add('in'), 2200);
  }, { threshold: 0.7 }).observe($('#deer1'));

  /* ================= 礼物 ================= */

  function elapsedText() {
    const sec = Math.floor((Date.now() - state.start) / 1000);
    return `${Math.floor(sec / 60)} 分 ${sec % 60} 秒`;
  }

  $$('.gift').forEach((g) => {
    g.addEventListener('click', () => {
      if (g.dataset.dynamic) {
        // 时间只在本地读取、本地显示，不发往任何地方
        const d = new Date();
        g.dataset.shown = `现在是 ${pad(d.getHours())}:${pad(d.getMinutes())}。\n你在这里已经待了 ${elapsedText()}。\n你应该已经睡了。`;
      } else {
        g.dataset.shown = g.dataset.note;
      }
      g.classList.toggle('open');
    });
  });

  /* ================= 留言墙 ================= */

  function messageItem(name, text, time, cls = '') {
    const el = document.createElement('li');
    if (cls) el.className = cls;
    const b = document.createElement('b'); b.textContent = name;
    const s = document.createElement('span'); s.textContent = text;
    const t = document.createElement('time'); t.textContent = time;
    el.append(b, s, t);
    return el;
  }

  // 留言只追加到本页 DOM，不上传；后面第二面留言墙会把它"复读"出来
  $('#wall-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#wall-input');
    const text = input.value.trim();
    if (!text) return;
    const d = new Date();
    state.userMsg = text;
    $('#wall1').append(messageItem('你', text, `12-24 ${pad(d.getHours())}:${pad(d.getMinutes())}`));
    input.value = '';
    input.disabled = true;
    input.placeholder = '已发送。';
    setTimeout(() => $('#wall1').append(messageItem('匿名', '我看到你了。', '12-24 23:59')), 2600);
  });

  let isWall2Rendered = false;
  function renderWall2() {
    if (isWall2Rendered) return;
    isWall2Rendered = true;
    const w = $('#wall2');
    w.append(
      messageItem('匿名', '今年终于下雪了。雪一直没有停。', '12-24 23:59'),
      messageItem('匿名', '祝大家平安。祝大家平安。祝大家', '12-24 23:59'),
      messageItem('妈妈', '别开门。', '12-24 23:59'),
      messageItem('匿名', '有人一起去看灯吗？灯都灭了。', '12-24 23:59'),
      messageItem('匿名', '他今年也会来的。', '12-24 23:59'),
    );
    if (state.userMsg) {
      w.append(messageItem('你', state.userMsg, '12-24 23:59', 'you'), messageItem('你', state.userMsg, '12-24 23:59', 'you'));
    }
    w.append(messageItem('你', '我在这里。', '12-24 23:59', 'you'), messageItem('匿名', '我们都在这里。', '12-25 00:00'));
  }
  // 提前 300px 渲染，保证用户滚到时内容已经在了，不会看到它"长出来"导致跳动
  new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) renderWall2(); }, { rootMargin: '300px' })
    .observe($('#wall2'));

  /* ================= 往上爬的字 ================= */

  const RISE_TEXTS = ['他看见你了', '早点睡', '门锁好了吗', '圣诞快乐', '你还在吗', '不要回头', '他知道', '圣诞快乐圣诞快乐', '你听见铃声了吗'];
  const riseField = $('#rise');
  for (let i = 0; i < 22; i++) {
    const s = document.createElement('span');
    s.className = 'rise';
    s.textContent = RISE_TEXTS[i % RISE_TEXTS.length];
    s.style.left = `${Math.random() * 92}%`;
    s.style.fontSize = `${14 + Math.random() * 22}px`;
    s.style.animationDuration = `${9 + Math.random() * 10}s`;
    s.style.animationDelay = `${-Math.random() * 18}s`;
    riseField.append(s);
  }

  /* ================= 走廊 ================= */

  const corridorStage = $('#corridor-stage');
  const FRAME_TEXT = { 2: '往前走。', 5: '礼物在最里面。', 8: '不要回头。', 11: '它是给你的。' };
  const FRAME_COUNT = 14;
  const FRAME_SPACING = 620;
  const frames = [];
  for (let i = 0; i < FRAME_COUNT; i++) {
    const f = document.createElement('div');
    f.className = 'frame';
    f.textContent = FRAME_TEXT[i] || '';
    // prepend 让远处的门框排在 DOM 前面，近处的盖在上面
    corridorStage.prepend(f);
    frames.push(f);
  }
  const figure = $('#figure');

  function updateCorridor(t) {
    const travel = (FRAME_COUNT - 1) * FRAME_SPACING + 300;
    frames.forEach((f, i) => {
      const z = -i * FRAME_SPACING + t * travel;
      const op = z > 0 ? 1 - ramp(z, 0, 450) : clamp(1 + z / 5200);
      f.style.transform = `translate3d(0,0,${z}px)`;
      f.style.opacity = op.toFixed(3);
    });
    const fz = -FRAME_COUNT * FRAME_SPACING + t * travel + 200;
    figure.style.transform = `translate3d(0,0,${fz}px)`;
    figure.style.opacity = clamp(1 + fz / 5000).toFixed(3);
  }

  /* ================= 终局 ================= */

  const finalA = $('#final-a');
  const finalQ = $('#final-q');
  const candle = $('#candle');
  const face = $('#face');

  function updateFinal(t) {
    finalA.style.opacity = (ramp(t, 0.02, 0.1) * (1 - ramp(t, 0.16, 0.22))).toFixed(3);
    finalQ.style.opacity = (ramp(t, 0.24, 0.32) * (1 - ramp(t, 0.44, 0.5))).toFixed(3);
    const isOut = t > 0.5;
    candle.style.opacity = isOut ? '0' : (t > 0.44 && Math.random() < 0.3 ? '0.3' : '1');
    state.isFinalSilent = isOut;
    const f = ramp(t, 0.56, 0.94);
    face.style.opacity = (f * 0.95).toFixed(3);
    face.style.transform = `translate(-50%, -50%) scale(${lerp(0.55, 1.3, f * f)})`;
    face.style.filter = `blur(${lerp(10, 0, f).toFixed(1)}px)`;
    if (t > 0.975 && !state.isEnded) endSequence();
  }

  function endSequence() {
    state.isEnded = true;
    setTimeout(() => { $('#endmsg').classList.add('show'); endNote(); }, 1800);
    setTimeout(() => $('#blackout').classList.add('on'), 5200);
    setTimeout(() => {
      localStorage.setItem('xmas-returned', '1');
      localStorage.setItem('xmas-stay', elapsedText());
      localStorage.setItem('xmas-visits', String(+(localStorage.getItem('xmas-visits') || 1) + 1));
      state.hasReturned = true;
      applyReturned();
      $('#endmsg').classList.remove('show');
      window.scrollTo(0, 0);
    }, 6800);
    setTimeout(() => { $('#blackout').classList.remove('on'); state.isEnded = false; }, 7600);
  }

  function applyReturned() {
    if (!state.hasReturned) return;
    document.body.classList.add('returned');
    $('#hero-title').textContent = '欢迎回来。';
    const stay = localStorage.getItem('xmas-stay');
    $('#hero-sub').textContent = stay ? `我们一直在等你。上次你在这里待了 ${stay}。` : '我们一直在等你。';
    $('#hero-eyebrow').textContent = `${festiveEyebrow()} · 第 ${localStorage.getItem('xmas-visits') || 2} 次`;
  }
  applyReturned();

  /* ================= 文字替换 ================= */

  const swaps = $$('.swap[data-at]');
  function checkSwaps(L) {
    swaps.forEach((el) => {
      if (el.dataset.done || L < +el.dataset.at) return;
      el.dataset.done = '1';
      el.classList.add('glitching');
      setTimeout(() => {
        el.textContent = el.dataset.alt;
        el.classList.remove('glitching');
        el.classList.add('swapped');
      }, isReducedMotion ? 0 : 380);
    });
  }

  /* ================= 圣诞老人的眼睛 ================= */

  addEventListener('mousemove', (e) => { state.mouse.x = e.clientX; state.mouse.y = e.clientY; });
  addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (t) { state.mouse.x = t.clientX; state.mouse.y = t.clientY; }
  }, { passive: true });

  const santas = $$('[data-santa]');
  function updateEyes(L) {
    santas.forEach((s) => {
      const isTrack = s.dataset.mode === 'track';
      const isTracking = isTrack ? L > 0.12 || state.hasReturned : state.hasReturned;
      s.querySelectorAll('.eye').forEach((eye) => {
        const pupil = eye.querySelector('.pupil');
        // 首屏的圣诞老人平时看着左下方的树，大图的圣诞老人平时看天上
        let ox = isTrack ? 0 : -2;
        let oy = isTrack ? -1.5 : 1.6;
        if (isTracking) {
          const r = eye.querySelector('.white').getBoundingClientRect();
          if (r.width) {
            const dx = state.mouse.x - (r.left + r.width / 2);
            const dy = state.mouse.y - (r.top + r.height / 2);
            const d = Math.hypot(dx, dy) || 1;
            const k = Math.min(2.8, d / 40);
            ox = (dx / d) * k; oy = (dy / d) * k;
          }
        }
        pupil.setAttribute('transform', `translate(${ox.toFixed(2)} ${oy.toFixed(2)})`);
      });
    });
  }

  /* ================= 倒计时 ================= */

  function formatDuration(sec) {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400);
    const h = Math.floor(sec / 3600) % 24;
    const m = Math.floor(sec / 60) % 60;
    return `${pad(d)} 天 ${pad(h)}:${pad(m)}:${pad(sec % 60)}`;
  }

  // 导航栏正常状态的文字。平安夜和圣诞当天不倒计时，直接写节日；
  // 其余日子倒数到下一个 12 月 25 日 0 点。
  function normalCountdown(now) {
    if (isXmasDay) return '今天就是圣诞节 🎄';
    if (isXmasEve) return '今晚是平安夜 🌟';
    const d = new Date(now);
    let target = new Date(d.getFullYear(), 11, 25);
    if (target <= d) target = new Date(d.getFullYear() + 1, 11, 25);
    return `距圣诞 ${formatDuration((target - d) / 1000)}`;
  }

  // 第一阶段导航栏偶尔闪一下的内容
  const FLICKER_TEXT = isXmasDay || isXmasEve ? '他今晚来' : '距圣诞 00 天 00:00:00';
  let flickerUntil = 0;

  setInterval(() => {
    const L = state.L;
    const cd = $('#cd');
    const now = Date.now();
    if (L >= 0.55 && !state.negStart) state.negStart = now;
    // 负数倒计时以 17 倍速往下走，起点 +3 秒避免一开始显示 -00:00:00
    const neg = state.negStart ? '-' + formatDuration(((now - state.negStart) / 1000) * 17 + 3) : '00 天 00:00:00';
    $('#cd2').textContent = neg;

    if (L >= 0.82) cd.textContent = '他到了';
    else if (L >= 0.55) cd.textContent = neg;
    else if (state.hasReturned && L < 0.3) cd.textContent = '他已经到了';
    else {
      if (L > 0.12 && now > flickerUntil && Math.random() < 0.05 + L * 0.1) flickerUntil = now + 140;
      cd.textContent = now < flickerUntil ? FLICKER_TEXT : normalCountdown(now);
    }
  }, 100);

  /* ================= 标题与品牌 ================= */

  const brand = $('.brand');
  function updateChrome(L) {
    document.body.classList.toggle('late', L > 0.62);
    brand.classList.toggle('glitch', L > 0.5);
    const txt = L > 0.82 ? '别开门' : '❄ 雪夜小屋';
    if (brand.textContent !== txt) { brand.textContent = txt; brand.dataset.text = txt; }
    if (!document.hidden) {
      document.title = L > 0.82 ? '别回头' : L > 0.6 ? '圣诞快乐圣诞快乐圣诞快乐' : '圣诞快乐 · 雪夜小屋';
    }
    const m = $('#music');
    if (audio.ctx) m.textContent = audio.isOn ? (L > 0.7 ? '🔕 他还在唱' : '🔔 暂停音乐') : '🔔 继续播放';
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.L > 0.45) document.title = '回来。';
  });

  /* ================= 手 ================= */

  const hand = $('#hand');
  setInterval(() => {
    if (state.L < 0.74 || state.isEnded || Math.random() > 0.2) return;
    const x = state.mouse.x + (Math.random() < 0.5 ? -170 : 50) + Math.random() * 40;
    const y = state.mouse.y - 60 + Math.random() * 80;
    hand.style.transform = `translate(${x}px, ${y}px) rotate(${(Math.random() - .5) * 60}deg)`;
    hand.classList.add('show');
    setTimeout(() => hand.classList.remove('show'), 1100);
  }, 1400);

  /* ================= 滚动阻力 ================= */

  // 只拦截滚轮；键盘和触屏不受影响，保证总能滚动离开
  addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;
    if (state.isEnded) { e.preventDefault(); return; }
    const L = state.L;
    if (L < 0.5 || L > 0.99) return;
    e.preventDefault();
    const f = 1 - 0.5 * ramp(L, 0.5, 0.8);
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    window.scrollBy(0, e.deltaY * unit * f);
  }, { passive: false });

  /* ================= 雪 / 灰烬 ================= */

  const cv = $('#snow');
  const cx = cv.getContext('2d');
  let W = 0;
  let H = 0;
  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  addEventListener('resize', resize);

  // k 是每片雪的固定随机数，k 小于当前"上飘比例"的那几片会往上飘
  const flakes = Array.from({ length: isReducedMotion ? 60 : 150 }, () => ({
    x: Math.random() * innerWidth, y: Math.random() * innerHeight,
    r: 1 + Math.random() * 2.6, s: 0.4 + Math.random() * 1.1, ph: Math.random() * 6.28, k: Math.random(),
  }));

  function drawSnow(L) {
    cx.clearRect(0, 0, W, H);
    const fadeOut = 1 - ramp(L, 0.9, 0.97);
    if (fadeOut <= 0) return;
    const ash = ramp(L, 0.45, 0.65);
    const ember = ramp(L, 0.72, 0.9);
    const r = lerp(lerp(205, 110, ash), 150, ember);
    const g = lerp(lerp(222, 104, ash), 28, ember);
    const b = lerp(lerp(242, 98, ash), 24, ember);
    cx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${(0.85 * fadeOut).toFixed(3)})`;
    const upFrac = L < 0.12 ? 0 : ramp(L, 0.12, 0.45) * 0.08 + ramp(L, 0.7, 0.92) * 0.65;
    const slow = 1 - 0.5 * ramp(L, 0.5, 0.8);
    const size = 1 + 0.6 * ash;
    for (const f of flakes) {
      const isUp = f.k < upFrac;
      f.ph += 0.012;
      f.y += (isUp ? -1 : 1) * f.s * slow;
      f.x += Math.sin(f.ph) * 0.4;
      if (f.y > H + 10) { f.y = -10; f.x = Math.random() * W; }
      if (f.y < -10) { f.y = H + 10; f.x = Math.random() * W; }
      cx.beginPath();
      cx.arc(f.x, f.y, f.r * size, 0, 6.283);
      cx.fill();
    }
  }

  /* ================= 声音（Web Audio 现场合成） ================= */

  // 公有领域旋律 Jingle Bells 副歌，[音名, 拍数]
  const NOTES = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0 };
  const MELODY = [['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', .5], ['E4', 4],
    ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', .5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', .5], ['E4', .5], ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2]];
  const MASTER_VOLUME = 0.55;
  const audio = { ctx: null, master: null, drone: null, isOn: false, idx: 0, next: 0 };

  // 铃声音色：基频加一个 2.76 倍的非谐波泛音，像小钟
  function bell(t, f, dur, vol) {
    const { ctx, master } = audio;
    const g = ctx.createGain();
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o1.type = 'sine'; o1.frequency.value = f;
    o2.type = 'sine'; o2.frequency.value = f * 2.76;
    g2.gain.value = 0.22;
    o1.connect(g); o2.connect(g2).connect(g); g.connect(master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  function thump(t, vol) {
    const { ctx, master } = audio;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(62, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.3);
  }

  function startAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    audio.ctx = ctx;
    audio.master = ctx.createGain();
    audio.master.gain.value = MASTER_VOLUME;
    audio.master.connect(ctx.destination);

    // 低频嗡鸣：两个相近频率的锯齿波互相"拍"出忽强忽弱的不安感
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 260;
    audio.drone = ctx.createGain();
    audio.drone.gain.value = 0;
    [55, 57.3].forEach((fr) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(lp); o.start(); });
    lp.connect(audio.drone).connect(audio.master);

    audio.next = ctx.currentTime + 0.1;
    audio.isOn = true;
    setInterval(audioTick, 80);
  }

  // 提前 0.3 秒排好音符，定时器抖动时也不会断拍
  function audioTick() {
    const { ctx } = audio;
    const L = state.L;
    const now = ctx.currentTime;
    if (audio.next < now) audio.next = now + 0.05;
    while (audio.next < now + 0.3) {
      const t = audio.next;
      if (state.isFinalSilent || state.isEnded) { audio.next += 0.5; continue; }
      if (L < 0.8) {
        const [n, b] = MELODY[audio.idx++ % MELODY.length];
        const beat = 0.26 / (1 - L * 0.65);
        const semi = -L * 7 + (L > 0.3 ? (Math.random() - 0.5) * L * 1.8 : 0);
        const f = NOTES[n] * 2 * 2 ** (semi / 12);
        const isSkipped = L > 0.45 && Math.random() < (L - 0.45) * 0.7;
        if (!isSkipped) {
          bell(t, f, Math.max(0.6, b * beat * 2.2), 0.2 * (1 - L * 0.4));
          // 低一个八度再降大七度的和音，听起来"错"
          if (L > 0.35) bell(t, f * 2 ** (-11 / 12) / 2, b * beat * 2, 0.1 * L);
        }
        audio.next += b * beat;
      } else {
        const gap = lerp(1.1, 0.6, ramp(L, 0.8, 0.98));
        thump(t, 0.6); thump(t + 0.22, 0.4);
        audio.next += gap;
      }
    }
    const dv = state.isFinalSilent || state.isEnded ? 0 : ramp(L, 0.5, 0.85) * 0.13;
    audio.drone.gain.setTargetAtTime(dv, now, 0.6);
  }

  function endNote() {
    if (!audio.ctx || !audio.isOn) return;
    const t = audio.ctx.currentTime + 0.05;
    // 两个相差半音的低音同时响
    bell(t, NOTES.E4 * 2 ** (-7 / 12), 5, 0.25);
    bell(t, NOTES.E4 * 2 ** (-6 / 12), 5, 0.12);
  }

  $('#music').addEventListener('click', () => {
    if (!audio.ctx) { startAudio(); return; }
    audio.isOn = !audio.isOn;
    if (audio.isOn) audio.ctx.resume();
    audio.master.gain.setTargetAtTime(audio.isOn ? MASTER_VOLUME : 0, audio.ctx.currentTime, 0.1);
  });

  /* ================= 主循环：滚动 → 异常程度 ================= */

  const sections = $$('main > section[data-level]');
  const corridor = $('#corridor');
  const finalSec = $('#final');

  function localProgress(sec) {
    const span = sec.offsetHeight - innerHeight;
    return clamp((scrollY - sec.offsetTop) / span);
  }

  // 每个版块标了 data-level，按视口中线所在位置在相邻版块之间插值
  function computeLevel() {
    const y = scrollY + innerHeight / 2;
    let L = 0;
    for (let i = 0; i < sections.length; i++) {
      const s = sections[i];
      const top = s.offsetTop;
      const h = s.offsetHeight;
      const a = +s.dataset.level;
      const b = i + 1 < sections.length ? +sections[i + 1].dataset.level : a;
      if (y >= top + h) { L = b; continue; }
      if (y >= top) L = lerp(a, b, (y - top) / h);
      break;
    }
    // 回来之后，一开始就不完全正常了
    if (state.hasReturned) L = Math.max(L, 0.15);
    return L;
  }

  function frame() {
    const L = computeLevel();
    state.L = L;
    root.style.setProperty('--L', L.toFixed(4));
    root.style.setProperty('--sat', (1 - 0.88 * ramp(L, 0.25, 0.7)).toFixed(3));
    root.style.setProperty('--hue', `${(-18 * ramp(L, 0.3, 0.7)).toFixed(1)}deg`);
    root.style.setProperty('--tilt', ramp(L, 0.48, 0.7).toFixed(3));
    root.style.setProperty('--dark', (0.92 * ramp(L, 0.6, 0.9)).toFixed(3));
    root.style.setProperty('--shk', isReducedMotion ? '0px' : `${(3 * ramp(L, 0.54, 0.7)).toFixed(2)}px`);
    root.style.setProperty('--grain', (0.22 * ramp(L, 0.4, 0.8)).toFixed(3));

    checkSwaps(L);
    updateEyes(L);
    updateChrome(L);
    drawSnow(L);
    updateCorridor(localProgress(corridor));
    updateFinal(localProgress(finalSec));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
