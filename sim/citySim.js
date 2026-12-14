(function (root) {
  'use strict';

  const NPC_ROLES = [
    { id: 'worker', label: '通勤族', color: '#cbd5e1', hat: '#475569' },
    { id: 'student', label: '大學生', color: '#fde68a', hat: '#0284c7' },
    { id: 'shop', label: '攤商老闆', color: '#fed7aa', hat: '#d97706' },
    { id: 'grandma', label: '買菜阿嬤', color: '#fbcfe8', hat: '#be185d' },
    { id: 'rider', label: '外送騎士', color: '#bae6fd', hat: '#0d9488' },
    { id: 'reporter', label: '街頭記者', color: '#e2e8f0', hat: '#7c3aed' }
  ];

  const STREET_CHAT_PAIRS_HIGH_TRUST = [
    ['剛才看到查核懶人包了！', '對啊！來源交代超清楚，別被假圖騙！'],
    ['市政預算表其實都公開耶。', '有查證比較安心，大家理性看政見！'],
    ['群組長輩圖又在傳謠言了…', '我剛傳SIFT查核圖給大家看，成功煞車！'],
    ['這場辯論比政策實績好讚！', '只要講得出數據，我就願意聽！']
  ];

  const STREET_CHAT_PAIRS_MID = [
    ['最近社群都在討論這個耶…', '先看看兩邊說法再決定吧！'],
    ['這條施工進度到底真的假的？', '去市府公開平台對一下時間軸！'],
    ['昨晚群組訊息也太多了點。', '別急著轉發，先等查核報告！'],
    ['你要去市政廣場聽政見嗎？', '走啊！現場聽候選人怎麼說比較準。']
  ];

  const STREET_CHAT_PAIRS_LOW_TRUST = [
    ['上面講的話還能信多少啊…', '每次都等出事才出來澄清，唉。'],
    ['看來看去感覺都在演戲。', '真的，大家信任感都快耗光了。'],
    ['那份外流音檔是真的嗎？', '不知道耶，但整個社區都在瘋傳…'],
    ['這樣吵下去到底誰要負責？', '難怪越來越多人不想投票了！']
  ];

  const BRAWL_DIALOGUES = [
    ['你們根本被演算法洗腦了啦！', '少扣帽子！你們才是網軍帶風向！'],
    ['這種抹黑圖卡你也敢轉傳？', '事實擺在眼前，你們就是不敢面對！'],
    ['整天只會搞對立，市政顧了沒？', '不換掉根本沒救，別再護航了！'],
    ['拜託查證一下來源好不好！', '官方數據都是造假的啦，誰信啊！'],
    ['別再當街發傳單造謠了！', '這叫言論自由，怕被看穿嗎？！']
  ];

  const RALLY_CHANTS_DEF = [
    '凍蒜！透明治理護家園！',
    '拒絕造謠！我們要看政見！',
    '理性對話！守住這座城市！',
    '真相必勝！大家站出來！'
  ];

  const RALLY_CHANTS_ATK = [
    '翻轉！徹底打破舊體制！',
    '下架護航！別再被官腔騙！',
    '棄保集中！最後決戰時刻！',
    '群眾覺醒！風向已經轉向！'
  ];

  const HYPNO_LINES = [
    '咦…頭好暈，剛剛那則訊息是真的嗎…',
    '大家都在轉傳，難道其實出大事了？',
    '為什麼兩邊說得好像都有道理…好混亂！'
  ];

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function buildNpcSvg(role) {
    return `
      <svg viewBox="0 0 28 34" aria-hidden="true">
        <ellipse cx="14" cy="31" rx="8" ry="2.6" fill="rgba(0,0,0,0.45)"/>
        <path d="M8 30 L10 17 L18 17 L20 30 Z" fill="${role.hat}" stroke="#121212" stroke-width="1.6"/>
        <circle cx="14" cy="11" r="5.5" fill="${role.color}" stroke="#121212" stroke-width="1.6"/>
        <path d="M9 9 Q14 4 19 9" fill="${role.hat}" stroke="#121212" stroke-width="1.2"/>
      </svg>
    `;
  }

  class CitySimulation {
    constructor() {
      this.npcLayer = null;
      this.fxLayer = null;
      this.plazaStage = null;
      this.chessStage = null;

      this.npcs = [];
      this.voterOffsets = {}; // { voterId: { x, y, phase, pauseUntil, hypnoUntil, awakenUntil } }
      this.brawls = []; // [{ npcAId, npcBId, cx, cy, until, lineIdx, lastSwap }]
      this.activeChat = null; // { npcAId, npcBId, until, step }
      this.rally = null; // { side, cardName, cityName, until, nextChantAt }

      this.trust = 55;
      this.polarization = 25;
      this.viewerSide = 'defender';
      this.pauseVotersForTargeting = false;
      this.running = false;
      this.rafId = null;
      this.lastTick = 0;
      this.nextChatAt = 0;
      this.nextBrawlCheckAt = 0;
    }

    init(elements) {
      this.npcLayer = elements.npcLayer;
      this.fxLayer = elements.fxLayer;
      this.plazaStage = elements.plazaStage;
      this.chessStage = elements.chessStage;
      this.resetEntities();
      this.start();
    }

    resetEntities() {
      this.npcs = [];
      this.brawls = [];
      this.activeChat = null;
      this.rally = null;
      if (this.plazaStage) {
        this.plazaStage.innerHTML = '';
        this.plazaStage.className = 'city-plaza-stage hidden';
      }
      if (this.fxLayer) this.fxLayer.innerHTML = '';

      if (this.npcLayer) {
        this.npcLayer.innerHTML = '';
        for (let i = 0; i < 12; i++) {
          const role = NPC_ROLES[i % NPC_ROLES.length];
          const x = randRange(9, 91);
          const y = randRange(20, 82);
          const el = document.createElement('div');
          el.className = 'city-npc';
          el.innerHTML = `
            <div class="npc-bubble hidden"></div>
            <div class="npc-hypno-mark hidden">🌀</div>
            <div class="npc-body">${buildNpcSvg(role)}</div>
          `;
          this.npcLayer.appendChild(el);

          this.npcs.push({
            id: `npc-${i}`,
            role,
            el,
            bubbleEl: el.querySelector('.npc-bubble'),
            hypnoEl: el.querySelector('.npc-hypno-mark'),
            x,
            y,
            tx: randRange(10, 90),
            ty: randRange(22, 82),
            speed: randRange(2.4, 4.4),
            phase: Math.random() * Math.PI * 2,
            facing: 1,
            faction: i % 3 === 0 ? 'atk' : i % 3 === 1 ? 'def' : 'neu',
            hypnoUntil: 0,
            brawlPartnerId: null,
            brawlSide: 0,
            pauseUntil: 0,
            bubbleText: '',
            bubbleMood: 'neu',
            bubbleUntil: 0
          });
        }
      }

      ['office', 'youth', 'elder', 'rational', 'grassroots'].forEach((id, idx) => {
        this.voterOffsets[id] = {
          phase: idx * 1.3,
          hypnoUntil: 0,
          awakenUntil: 0
        };
      });
    }

    updateWorldState(pub, viewerSide, pauseVoters) {
      if (!pub) return;
      this.trust = pub.trust;
      this.polarization = pub.polarization != null ? pub.polarization : 25;
      this.viewerSide = viewerSide || 'defender';
      this.pauseVotersForTargeting = !!pauseVoters;
    }

    triggerHypnosis(voterId) {
      const now = performance.now();
      const targets = voterId
        ? [voterId]
        : ['office', 'youth', 'elder', 'rational', 'grassroots'];
      targets.forEach((id) => {
        if (this.voterOffsets[id]) {
          this.voterOffsets[id].hypnoUntil = now + 5000;
          this.voterOffsets[id].awakenUntil = 0;
        }
      });

      // 讓附近 3 位市民 NPC 跟著出現催眠暈眩圈與自言自語
      let count = 0;
      for (const npc of this.npcs) {
        if (count >= 3) break;
        if (npc.brawlPartnerId) continue;
        npc.hypnoUntil = now + 4800;
        npc.bubbleText = HYPNO_LINES[count % HYPNO_LINES.length];
        npc.bubbleMood = 'hypno';
        npc.bubbleUntil = now + 3800;
        count++;
      }

      if (this.fxLayer) {
        const ring = document.createElement('div');
        ring.className = 'city-wave-ring hypno';
        ring.style.left = voterId ? `${this._voterX(voterId)}%` : '50%';
        ring.style.top = '50%';
        this.fxLayer.appendChild(ring);
        setTimeout(() => ring.remove(), 1100);
      }
    }

    triggerAwaken(voterId) {
      const now = performance.now();
      const targets = voterId
        ? [voterId]
        : ['office', 'youth', 'elder', 'rational', 'grassroots'];
      targets.forEach((id) => {
        if (this.voterOffsets[id]) {
          this.voterOffsets[id].hypnoUntil = 0;
          this.voterOffsets[id].awakenUntil = now + 2600;
        }
      });
      this.npcs.forEach((npc) => {
        npc.hypnoUntil = 0;
      });

      if (this.fxLayer) {
        const ring = document.createElement('div');
        ring.className = 'city-wave-ring awaken';
        ring.style.left = voterId ? `${this._voterX(voterId)}%` : '50%';
        ring.style.top = '50%';
        this.fxLayer.appendChild(ring);
        setTimeout(() => ring.remove(), 1100);
      }
    }

    triggerBrawl(intensity) {
      const now = performance.now();
      const wantPairs = clamp(intensity || 1, 1, 3);
      for (let k = 0; k < wantPairs; k++) {
        if (this.brawls.length >= 3) break;
        this._spawnOneBrawlPair(now, 5200);
      }
    }

    triggerRally(side, cityName, cardName) {
      const now = performance.now();
      this.rally = {
        side,
        cityName: cityName || '本市',
        cardName: cardName || '大型廣場造勢',
        until: now + 6500,
        nextChantAt: now
      };
      this._renderPlazaStage(now);

      // 召集 6 名沒在吵架的市民 NPC 湧向中央市政廣場圍觀搖旗
      let gathered = 0;
      this.npcs.forEach((npc) => {
        if (gathered >= 6 || npc.brawlPartnerId) return;
        const angle = (gathered / 6) * Math.PI * 2;
        npc.tx = 50 + Math.cos(angle) * randRange(9, 16);
        npc.ty = 52 + Math.sin(angle) * randRange(8, 14);
        npc.pauseUntil = 0;
        gathered++;
      });
    }

    spawnFloatingPopup(text, colorClass, xPct, yPct) {
      if (!this.fxLayer) return;
      const el = document.createElement('div');
      el.className = `city-float-pop ${colorClass || ''}`;
      el.style.left = `${xPct || 50}%`;
      el.style.top = `${yPct || 48}%`;
      el.textContent = text;
      this.fxLayer.appendChild(el);
      setTimeout(() => el.remove(), 1600);
    }

    _voterX(voterId) {
      const ids = ['office', 'youth', 'elder', 'rational', 'grassroots'];
      const xs = [13, 31.5, 50, 68.5, 87];
      const idx = ids.indexOf(voterId);
      return idx >= 0 ? xs[idx] : 50;
    }

    _renderPlazaStage(now) {
      if (!this.plazaStage) return;
      if (!this.rally || now > this.rally.until) {
        this.plazaStage.classList.add('hidden');
        this.plazaStage.innerHTML = '';
        this.rally = null;
        return;
      }

      const isDef = this.rally.side === 'defender';
      const title = isDef ? '公民改革候選人・現場造勢！' : '在野操盤領袖・廣場集結！';
      const colorMain = isDef ? '#35bbb6' : '#e85d50';
      const colorDark = isDef ? '#0f5e5b' : '#7f1d1d';
      const bannerTxt = isDef ? '透明正義' : '全面翻轉';

      this.plazaStage.className = `city-plaza-stage side-${this.rally.side}`;
      this.plazaStage.innerHTML = `
        <div class="plaza-spotlight"></div>
        <div class="plaza-podium">
          <svg class="candidate-chess-svg" viewBox="0 0 80 86" aria-hidden="true">
            <ellipse cx="40" cy="80" rx="26" ry="5.5" fill="rgba(0,0,0,0.55)"/>
            <path d="M18 78 L23 66 L57 66 L62 78 Z" fill="${colorDark}" stroke="#fff" stroke-width="2"/>
            <path d="M26 66 L30 38 L50 38 L54 66 Z" fill="${colorMain}" stroke="#fff" stroke-width="2"/>
            <path d="M30 38 L46 66" stroke="#fde047" stroke-width="4"/>
            <circle cx="40" cy="24" r="11" fill="#fef3c7" stroke="#141414" stroke-width="2.2"/>
            <polygon points="30,15 35,6 40,12 45,6 50,15" fill="#fde047" stroke="#141414" stroke-width="1.6"/>
            <g class="cand-flag-arm">
              <line x1="54" y1="45" x2="70" y2="14" stroke="#fff" stroke-width="2.4"/>
              <polygon points="70,14 70,32 54,26" fill="${colorMain}" stroke="#fff" stroke-width="1.4"/>
            </g>
            <circle cx="23" cy="36" r="4" fill="#1f2937" stroke="#fff" stroke-width="1.4"/>
            <line x1="25" y1="39" x2="31" y2="46" stroke="#fff" stroke-width="2"/>
          </svg>
          <div class="plaza-tag">${title}｜${bannerTxt}</div>
          <div class="plaza-chants" id="plaza-chants"></div>
        </div>
      `;
    }

    _spawnOneBrawlPair(now, durationMs) {
      const free = this.npcs.filter(
        (n) => !n.brawlPartnerId && now > n.hypnoUntil && (!this.activeChat || (n.id !== this.activeChat.npcAId && n.id !== this.activeChat.npcBId))
      );
      if (free.length < 2) return false;

      const a = free[Math.floor(Math.random() * free.length)];
      const others = free.filter((n) => n.id !== a.id);
      if (others.length === 0) return false;
      const b = others[Math.floor(Math.random() * others.length)];

      const cx = clamp((a.x + b.x) / 2, 16, 84);
      const cy = clamp((a.y + b.y) / 2, 26, 76);

      a.brawlPartnerId = b.id;
      a.brawlSide = -1;
      a.faction = 'atk';
      a.tx = cx - 3.6;
      a.ty = cy;

      b.brawlPartnerId = a.id;
      b.brawlSide = 1;
      b.faction = 'def';
      b.tx = cx + 3.6;
      b.ty = cy;

      const lineIdx = Math.floor(Math.random() * BRAWL_DIALOGUES.length);
      const pair = BRAWL_DIALOGUES[lineIdx];
      a.bubbleText = pair[0];
      a.bubbleMood = 'brawl-atk';
      a.bubbleUntil = now + durationMs;

      b.bubbleText = pair[1];
      b.bubbleMood = 'brawl-def';
      b.bubbleUntil = now + durationMs;

      let clashEl = null;
      if (this.fxLayer) {
        clashEl = document.createElement('div');
        clashEl.className = 'npc-clash-badge';
        clashEl.style.left = `${cx}%`;
        clashEl.style.top = `${cy - 6}%`;
        clashEl.textContent = '⚡💢';
        this.fxLayer.appendChild(clashEl);
      }

      this.brawls.push({
        npcAId: a.id,
        npcBId: b.id,
        cx,
        cy,
        until: now + durationMs,
        clashEl
      });
      return true;
    }

    _tryStreetDialogue(now) {
      if (this.activeChat || now < this.nextChatAt) return;
      this.nextChatAt = now + randRange(2500, 4200);

      const candidates = this.npcs.filter((n) => !n.brawlPartnerId && now > n.hypnoUntil && now > n.bubbleUntil);
      if (candidates.length < 2) return;

      for (let i = 0; i < candidates.length; i++) {
        const a = candidates[i];
        const partner = candidates.find(
          (b) => b.id !== a.id && Math.hypot(a.x - b.x, a.y - b.y) < 22
        );
        if (partner) {
          const pool =
            this.trust >= 70
              ? STREET_CHAT_PAIRS_HIGH_TRUST
              : this.trust < 40
              ? STREET_CHAT_PAIRS_LOW_TRUST
              : STREET_CHAT_PAIRS_MID;
          const pair = pool[Math.floor(Math.random() * pool.length)];

          a.pauseUntil = now + 3200;
          partner.pauseUntil = now + 3200;
          a.facing = partner.x >= a.x ? 1 : -1;
          partner.facing = a.x >= partner.x ? 1 : -1;

          a.bubbleText = pair[0];
          a.bubbleMood = this.trust >= 70 ? 'aware' : this.trust < 40 ? 'anti' : 'neu';
          a.bubbleUntil = now + 3000;

          setTimeout(() => {
            if (!this.running || partner.brawlPartnerId) return;
            partner.bubbleText = pair[1];
            partner.bubbleMood = a.bubbleMood;
            partner.bubbleUntil = performance.now() + 2600;
          }, 750);

          let lineEl = null;
          if (this.fxLayer) {
            lineEl = document.createElement('div');
            lineEl.className = 'npc-chat-link';
            const minX = Math.min(a.x, partner.x);
            const dx = partner.x - a.x;
            const dy = partner.y - a.y;
            const dist = Math.hypot(dx, dy);
            const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
            lineEl.style.left = `${a.x}%`;
            lineEl.style.top = `${a.y}%`;
            lineEl.style.width = `${dist}%`;
            lineEl.style.transform = `rotate(${ang}deg)`;
            this.fxLayer.appendChild(lineEl);
          }

          this.activeChat = {
            npcAId: a.id,
            npcBId: partner.id,
            until: now + 3100,
            lineEl
          };
          break;
        }
      }
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTick = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.08, (now - this.lastTick) / 1000);
        this.lastTick = now;
        this._step(dt, now);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    _step(dt, now) {
      // 1. 檢查並更新吵架組
      for (let i = this.brawls.length - 1; i >= 0; i--) {
        const br = this.brawls[i];
        if (now >= br.until) {
          const a = this.npcs.find((n) => n.id === br.npcAId);
          const b = this.npcs.find((n) => n.id === br.npcBId);
          if (a) { a.brawlPartnerId = null; a.brawlSide = 0; }
          if (b) { b.brawlPartnerId = null; b.brawlSide = 0; }
          if (br.clashEl) br.clashEl.remove();
          this.brawls.splice(i, 1);
        }
      }

      if (now >= this.nextBrawlCheckAt) {
        this.nextBrawlCheckAt = now + 2200;
        const targetBrawls = this.polarization >= 70 ? 2 : this.polarization >= 45 ? 1 : 0;
        if (this.brawls.length < targetBrawls) {
          this._spawnOneBrawlPair(now, 4600);
        }
      }

      // 2. 清理完成對話連線
      if (this.activeChat && now >= this.activeChat.until) {
        if (this.activeChat.lineEl) this.activeChat.lineEl.remove();
        this.activeChat = null;
      }
      this._tryStreetDialogue(now);

      // 3. 廣場造勢舞台與加油彈幕
      if (this.rally) {
        if (now >= this.rally.until) {
          this._renderPlazaStage(now);
        } else if (now >= this.rally.nextChantAt) {
          this.rally.nextChantAt = now + 1350;
          const chantsEl = document.getElementById('plaza-chants');
          if (chantsEl) {
            const list = this.rally.side === 'defender' ? RALLY_CHANTS_DEF : RALLY_CHANTS_ATK;
            const c = document.createElement('span');
            c.className = 'plaza-chant-pill';
            c.textContent = list[Math.floor(Math.random() * list.length)];
            chantsEl.appendChild(c);
            setTimeout(() => c.remove(), 2200);
          }
        }
      }

      // 4. 更新 12 個迷你市民 NPC 走動、吵架頂撞與催眠醉步
      this.npcs.forEach((npc) => {
        const isHypno = now < npc.hypnoUntil;
        const isBrawl = !!npc.brawlPartnerId;
        const isPaused = now < npc.pauseUntil;

        if (!isPaused) {
          const dx = npc.tx - npc.x;
          const dy = npc.ty - npc.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 1.2) {
            if (!isBrawl) {
              if (this.rally && now < this.rally.until && Math.random() < 0.6) {
                npc.tx = randRange(36, 64);
                npc.ty = randRange(40, 66);
              } else {
                npc.tx = randRange(8, 92);
                npc.ty = randRange(20, 82);
              }
            }
          } else {
            const spd = isBrawl ? npc.speed * 2.4 : isHypno ? npc.speed * 0.75 : npc.speed;
            const stepDist = Math.min(dist, spd * dt);
            let vx = (dx / dist) * stepDist;
            let vy = (dy / dist) * stepDist;
            if (isHypno) {
              vx += Math.sin(now * 0.012 + npc.phase) * 0.35;
              vy += Math.cos(now * 0.015 + npc.phase) * 0.22;
            }
            npc.x = clamp(npc.x + vx, 6, 94);
            npc.y = clamp(npc.y + vy, 16, 86);
            if (!isBrawl && Math.abs(vx) > 0.01) {
              npc.facing = vx >= 0 ? 1 : -1;
            }
          }
        }

        const hop = isPaused ? 0 : Math.abs(Math.sin(now * 0.008 + npc.phase)) * -3.5;
        const brawlBump = isBrawl ? Math.sin(now * 0.025) * 4 * npc.brawlSide : 0;
        const hypnoTilt = isHypno ? Math.sin(now * 0.014 + npc.phase) * 14 : 0;

        npc.el.style.left = `${npc.x.toFixed(2)}%`;
        npc.el.style.top = `${npc.y.toFixed(2)}%`;
        npc.el.style.transform = `translate(calc(-50% + ${brawlBump.toFixed(1)}px), calc(-50% + ${hop.toFixed(1)}px)) rotate(${hypnoTilt.toFixed(1)}deg)`;
        npc.el.className = [
          'city-npc',
          isHypno ? 'is-hypno' : '',
          isBrawl ? 'is-brawling' : '',
          this.rally && now < this.rally.until ? 'is-cheering' : ''
        ]
          .filter(Boolean)
          .join(' ');

        const body = npc.el.querySelector('.npc-body');
        if (body) {
          body.style.transform = `scaleX(${isBrawl ? -npc.brawlSide : npc.facing})`;
        }
        if (npc.hypnoEl) {
          npc.hypnoEl.classList.toggle('hidden', !isHypno);
        }
        if (npc.bubbleEl) {
          if (now < npc.bubbleUntil && npc.bubbleText) {
            npc.bubbleEl.textContent = npc.bubbleText;
            npc.bubbleEl.className = `npc-bubble mood-${npc.bubbleMood}`;
            npc.bubbleEl.classList.remove('hidden');
          } else {
            npc.bubbleEl.classList.add('hidden');
          }
        }
      });

      // 5. 讓中央 5 大選民核心棋子平順漫步或進入催眠搖擺
      if (this.chessStage) {
        const pieces = this.chessStage.querySelectorAll('.chess-piece');
        pieces.forEach((pieceEl) => {
          const id = pieceEl.dataset.voterId;
          const vState = this.voterOffsets[id];
          if (!vState) return;

          const isHypno = now < vState.hypnoUntil;
          const isAwaken = now < vState.awakenUntil;
          pieceEl.classList.toggle('is-hypnotized', isHypno);
          pieceEl.classList.toggle('is-awakened', isAwaken);

          const isHovered = pieceEl.matches(':hover');
          if (isHovered || this.pauseVotersForTargeting) {
            pieceEl.style.setProperty('--walk-x', '0px');
            pieceEl.style.setProperty('--walk-y', '0px');
            pieceEl.style.setProperty('--walk-rot', '0deg');
            return;
          }

          if (isHypno) {
            const wx = Math.sin(now * 0.008 + vState.phase) * 15;
            const wy = Math.cos(now * 0.011 + vState.phase) * 7;
            const rot = Math.sin(now * 0.012 + vState.phase) * 8;
            pieceEl.style.setProperty('--walk-x', `${wx.toFixed(1)}px`);
            pieceEl.style.setProperty('--walk-y', `${wy.toFixed(1)}px`);
            pieceEl.style.setProperty('--walk-rot', `${rot.toFixed(1)}deg`);
          } else {
            const wx = Math.sin(now * 0.0014 + vState.phase) * 13;
            const wy = Math.abs(Math.sin(now * 0.0045 + vState.phase)) * -4.5;
            const rot = Math.sin(now * 0.002 + vState.phase) * 2.2;
            pieceEl.style.setProperty('--walk-x', `${wx.toFixed(1)}px`);
            pieceEl.style.setProperty('--walk-y', `${wy.toFixed(1)}px`);
            pieceEl.style.setProperty('--walk-rot', `${rot.toFixed(1)}deg`);
          }
        });
      }
    }
  }

  root.MindTug = root.MindTug || {};
  root.MindTug.CitySim = new CitySimulation();
})(typeof window !== 'undefined' ? window : globalThis);
