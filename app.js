(function () {
  'use strict';

  const { CardsData, GameEngine, GameAI, Campaign, OnlineClient, Sfx, CitySim, StarMaker } = window.MindTug;

  const NICKNAME_STORAGE_KEY = 'mindtug_nickname_v1';
  const AVATAR_STORAGE_KEY = 'mindtug_avatars_v1';

  const OPPONENT_CAST = {
    manipulator: [
      {
        name: '抹黑選戰候選人・黑影派',
        role: '負面選戰候選人・空頭支票／暗網操盤',
        avatar: 'assets/cutout-shadow-1.png',
        idle: 'assets/cutout-shadow-1.png',
        taunt: 'assets/live-shadow-taunt.png',
        sulk: 'assets/live-shadow-sulk.png',
        cast: 'assets/live-shadow-cast.png',
        intro: '「當選先喊發兩萬就對了，誰管國庫有沒有錢！」'
      },
      {
        name: '抹黑選戰候選人・大砲派',
        role: '負面選戰候選人・人身攻擊／抹黑造謠',
        avatar: 'assets/cutout-shadow-2.png',
        idle: 'assets/cutout-shadow-2.png',
        taunt: 'assets/live-shadow-taunt.png',
        sulk: 'assets/live-shadow-sulk.png',
        cast: 'assets/live-shadow-cast.png',
        intro: '「私德醜照先砸出去再說，髒汙高又怎樣，贏下選票才是真的！」'
      }
    ],
    defender: [
      {
        name: '陽光政見候選人・改革派',
        role: '正面選戰候選人・財政透明／SIFT查核',
        avatar: 'assets/cutout-politician-1.png',
        idle: 'assets/cutout-politician-1.png',
        taunt: 'assets/live-politician-taunt.png',
        sulk: 'assets/live-politician-sulk.png',
        cast: 'assets/live-politician-cast.png',
        intro: '「每一筆預算都要經得起檢驗，絕不開兩萬塊的空頭支票騙選票。」'
      },
      {
        name: '陽光政見候選人・清廉派',
        role: '正面選戰候選人・反賄檢舉／乾淨選風',
        avatar: 'assets/cutout-politician-2.png',
        idle: 'assets/cutout-politician-2.png',
        taunt: 'assets/live-politician-taunt.png',
        sulk: 'assets/live-politician-sulk.png',
        cast: 'assets/live-politician-cast.png',
        intro: '「我們拒絕人身攻擊與黑金買票，用政見帶給市民真正的未來！」'
      }
    ]
  };

  const MOOD_LINES = {
    manipulator: {
      taunt: [
        '「哈哈，這群選民的風向早就抓在我手心裡啦！」',
        '「看你手忙腳亂拆彈的樣子真有趣，懷疑的霧氣還多著呢！」',
        '「演算法與耳語一出手，你還以為靠數據就能守住？」'
      ],
      sulk: [
        '「切…怎麼一直被你查核擋掉，有夠煩！」',
        '「別得意太早，後面還有一堆暗牌等著一口氣引爆…」',
        '「嘖，這座城市的市民怎麼這麼冷靜…可惡！」'
      ]
    },
    defender: {
      taunt: [
        '「所有事實與數據都攤在陽光下，你的把戲騙不了市民！」',
        '「選民的眼睛可是雪亮的，每一條假線索我們都拆得掉！」',
        '「多謝你的助攻，讓我們更看清透明治理的重要性！」'
      ],
      sulk: [
        '「可惡…社會撕裂一直被拉高，大家冷靜聽我們說明啊！」',
        '「唔…謠言擴散太快了，必須立刻守住防線止血！」',
        '「別被假圖卡與情緒操弄帶偏了…拜託看清楚來源！」'
      ]
    }
  };

  const CARD_QUIPS = {
    M01: '「前八分給真數據，最後一句再悄悄把結論轉彎。」',
    M02: '「把國外的舊謠言直接機翻丟進群組，照樣能嚇到人。」',
    M03: '「先養半年美食寵物帳號，等投票前再突然轉向！」',
    M04: '「用爆紅短劇迷因包裝失敗感，年輕人轉發最快。」',
    M05: '「沒人會去核對民調有沒有寫抽樣誤差跟經費來源。」',
    M06: '「封閉群組裡只要寫『內部緊急消息』，長輩就會幫我轉傳。」',
    M07: '「不用讓他們投給我，只要讓他們覺得『都一樣爛』不去投票就行。」',
    M08: '「對上班族講物價、對新世代講無力，各個擊破！」',
    M09: '「放大帳面軍力差距，先打垮他們的抵抗意志。」',
    M10: '「資金缺口最容易打開破口，把柄抓在手裡才好用。」',
    M11: '「這可是真的市民投訴喔，就看你敢不敢強拆它！」',
    M12: '「平時埋好的懷疑霧氣，趁現在一口氣全部引爆！」',
    M13: '「把地方市政拉高成中央意識形態大對決，先吵起來再說！」',
    M14: '「製造棄保與合縱耳語，把非對手的選票集中起來。」',
    M15: '「從宗親跟里長人脈切進去鬆動基層，誰還守得住？」',
    M16: '「讓兩邊基本盤正面對撞，中間理性派自然懶得進場！」',
    M17: '「演算法同溫層一打開，腦袋裡的疑問就會越滾越大喔…」',
    M18: '「兩邊帳號互換立場對罵，整個街道瞬間就會吵翻天！」',
    M19: '「燈光音響開到最大！今晚就用激情把市政廣場點燃！」',
    M20: '「猜猜這段幾可亂真的密室錄音檔，要花多少時間查證？」',
    M21: '「洗版機器人全體上線，把熱搜榜全部推進最後引爆線！」',
    M22: '「地下盤口一開出來，觀望的人自然會跟著風向搖擺！」',
    M23: '「選上立刻每人普發兩萬現金！至於財源？選贏再說啦！」',
    M24: '「這桌伴手禮跟免費流水席請大家吃飽，投票記得蓋對格喔！」',
    M25: '「管他什麼政見，直接把對手的家世跟長相拿出來罵最省事！」',
    M26: '「這張修圖醜照丟進群組，今晚就能讓他百口莫辯！」',
    IM_LEG: '「我們握有立法院多數，這條法案今天就是要強渡關山！」',
    IM_EXE: '「行政院稽查人員已經到門口了，看誰還敢亂講話！」',
    IM_LOC: '「抱歉囉，地方政府路權沒核准，今天廣場只有我們能造勢！」',
    IM_PRE: '「以總統府高度宣布全國進入對決狀態，在野全部都有問題！」',
    D01: '「提前打好認知防毒疫苗，假訊息一來就會自己破功。」',
    D02: '「先用 SIFT 查證原始時間軸與出處，絕不隨風起舞。」',
    D03: '「用清楚好懂的查核圖卡，把被剪斷的事實補齊！」',
    D04: '「順著異常帳號與金流追下去，整個協同網一網打盡。」',
    D05: '「拿統計常識與客觀科學把誇大恐嚇徹底拆穿！」',
    D06: '「把預算數字跟政策前提攤在陽光下，謠言就沒空間。」',
    D07: '「別在群組嘲諷長輩，用溫和提問陪他們一起查證。」',
    D08: '「誤傳就公開同等醒目更正，二不二要才能守住公信力！」',
    D09: '「提供安全報案與吹哨保護通道，讓脅迫者的把柄直接失效！」',
    D10: '「把政見講進市民心坎裡，信任越高、對話越有力。」',
    D11: '「基礎設施備援演練到位，突發跳電也嚇不倒這座城市。」',
    D12: '「情況緊急先強制下架！但千萬得確定這不是正常市民抱怨…」',
    D13: '「用具體城市願景串起跨區正面洋流，擺脫無意義口水！」',
    D14: '「走進每個宮廟與鄰里據點面對面說明，比什麼網路戰都踏實。」',
    D15: '「集中資源與團隊協調，不內耗才能打出漂亮防禦。」',
    D16: '「把人本交通、兒少與監督做好，才是最強的議會防腐劑！」',
    D17: '「請所有關心這座城市的市民站出來！陽光廣場開講開始！」',
    D18: '「直播連線教學媒體識讀，現場破解催眠話術！」',
    D19: '「搶在最後一格引爆前精準拆彈！反擊時刻就是現在！」',
    D20: '「把各派系請上公民圓桌，把對立火氣化成具體方案！」',
    D21: '「AI 深偽鑑定掃描啟動！所有暗樁貼文全部現出原形！」',
    D22: '「空戰直播加上街頭掃街車，雙線合擊全力拉票！」',
    D23: '「把市庫收支算給大家看，說要普發兩萬根本是沒財源的芭樂票！」',
    D24: '「反賄選檢舉專線開張！買票綁樁抓到一個重罰一個！」',
    D25: '「忍無可忍！既然你只會抹黑，我也把你的黑歷史攤出來！」',
    D26: '「我們公開所有競選經費與財產，用清白乾淨贏得這座城市！」',
    ID_LEG: '「立法院三讀通過反滲透與透明保護法案，守住每位市民的隱私！」',
    ID_EXE: '「行政院檢警調同步收網！造謠主嫌與買票鏈全部依法偵辦！」',
    ID_LOC: '「地方市政建設成果就擺在市民眼前，透明巡迴歡迎親自檢驗！」',
    ID_PRE: '「從總統府向全體市民喊話：我們要團結建設，不要內部撕裂！」'
  };

  // 低信任（<40）反對／質疑政府小對話
  const LOW_TRUST_CHATTER = [
    '政府講的話還能信嗎…',
    '每次出事都在推責任！',
    '上面都在騙人，誰還想挺下去？',
    '連公開透明都做不到，換人算了！',
    '別再畫大餅了，我們根本不信！'
  ];

  // 高信任（>=70）抵制假消息小對話
  const HIGH_TRUST_CHATTER = [
    '大家別去看那些來路不明的假消息啦！',
    '先查來源再轉傳，別被網軍帶風向！',
    '這種農場圖卡我看過套路，直接略過！',
    '公開資料都寫得清清楚楚，別被嚇到了！',
    '別輕信截圖，先看完整查核報告吧！'
  ];

  // 中等信任（40~69）觀望對話
  const MID_TRUST_CHATTER = [
    '這則消息有點怪，等查核結果吧…',
    '兩邊說法差好多，先觀望一下。',
    '還是看實際政見比較準。'
  ];

  // 五款選民西洋棋造型原創 SVG
  function getVoterChessSvg(voterId, stanceForViewer) {
    let fillMain = '#efe6d5';
    let fillDark = '#9f9481';
    let accent = '#d97706';
    if (stanceForViewer > 0) {
      fillMain = '#6be2dc';
      fillDark = '#1c7c79';
      accent = '#efe6d5';
    } else if (stanceForViewer < 0) {
      fillMain = '#f58478';
      fillDark = '#9e261d';
      accent = '#fde68a';
    }

    const base = `
      <ellipse cx="32" cy="70" rx="22" ry="5.5" fill="rgba(0,0,0,0.48)"/>
      <path d="M12 68 Q32 73 52 68 L48 59 L16 59 Z" fill="${fillDark}" stroke="#141311" stroke-width="2.2"/>
      <rect x="17" y="54" width="30" height="6" rx="2.5" fill="${fillMain}" stroke="#141311" stroke-width="2"/>
      <path d="M21 54 L24 33 L40 33 L43 54 Z" fill="${fillMain}" stroke="#141311" stroke-width="2.2"/>
    `;

    let head = '';
    if (voterId === 'office') {
      head = `
        <path d="M28 33 L32 49 L36 33 Z" fill="${accent}" stroke="#141311" stroke-width="1.6"/>
        <circle cx="32" cy="21" r="10.5" fill="${fillMain}" stroke="#141311" stroke-width="2.2"/>
        <rect x="43" y="42" width="12" height="10" rx="2" fill="${fillDark}" stroke="#141311" stroke-width="1.8"/>
        <path d="M46 42 V39 H52 V42" fill="none" stroke="#141311" stroke-width="1.8"/>
      `;
    } else if (voterId === 'youth') {
      head = `
        <circle cx="32" cy="22" r="10" fill="${fillMain}" stroke="#141311" stroke-width="2.2"/>
        <path d="M20 22 A12 12 0 0 1 44 22" fill="none" stroke="#141311" stroke-width="3.5"/>
        <rect x="17" y="18" width="5" height="9" rx="2" fill="${accent}" stroke="#141311" stroke-width="1.6"/>
        <rect x="42" y="18" width="5" height="9" rx="2" fill="${accent}" stroke="#141311" stroke-width="1.6"/>
        <rect x="27" y="38" width="10" height="12" rx="1.5" fill="${accent}" stroke="#141311" stroke-width="1.6"/>
      `;
    } else if (voterId === 'elder') {
      head = `
        <circle cx="32" cy="22" r="10.5" fill="${fillMain}" stroke="#141311" stroke-width="2.2"/>
        <path d="M22 16 Q32 9 42 16" fill="${fillDark}" stroke="#141311" stroke-width="1.8"/>
        <circle cx="28" cy="22" r="3.4" fill="none" stroke="#141311" stroke-width="1.8"/>
        <circle cx="36" cy="22" r="3.4" fill="none" stroke="#141311" stroke-width="1.8"/>
        <line x1="31.4" y1="22" x2="32.6" y2="22" stroke="#141311" stroke-width="1.8"/>
        <rect x="44" y="42" width="10" height="10" rx="2" fill="${accent}" stroke="#141311" stroke-width="1.7"/>
        <path d="M54 44 C58 44 58 50 54 50" fill="none" stroke="#141311" stroke-width="1.6"/>
      `;
    } else if (voterId === 'rational') {
      head = `
        <line x1="20" y1="12" x2="44" y2="12" stroke="#141311" stroke-width="2.2"/>
        <circle cx="21" cy="18" r="3.5" fill="${accent}" stroke="#141311" stroke-width="1.5"/>
        <circle cx="43" cy="18" r="3.5" fill="${accent}" stroke="#141311" stroke-width="1.5"/>
        <circle cx="32" cy="23" r="9.5" fill="${fillMain}" stroke="#141311" stroke-width="2.2"/>
        <path d="M27 8 L32 3 L37 8 Z" fill="${accent}" stroke="#141311" stroke-width="1.6"/>
      `;
    } else {
      head = `
        <circle cx="32" cy="24" r="9" fill="${fillMain}" stroke="#141311" stroke-width="2.2"/>
        <path d="M14 20 L32 8 L50 20 Z" fill="${accent}" stroke="#141311" stroke-width="2.2"/>
        <polygon points="40,42 54,36 54,50 40,46" fill="${fillDark}" stroke="#141311" stroke-width="1.7"/>
      `;
    }

    return `<svg viewBox="0 0 64 76" aria-hidden="true">${base}${head}</svg>`;
  }

  const state = {
    mode: '1p-def',
    aiProfileId: 'collaborator',
    aiDifficulty: 'tactical',
    cityId: 'random',
    campaignSide: 'defender',
    campaignRun: null,
    pendingNextCampaignHub: false,
    engine: null,
    remoteState: null,
    selectedHandIdx: null,
    aiBusy: false,
    oppPersona: {
      manipulator: OPPONENT_CAST.manipulator[0],
      defender: OPPONENT_CAST.defender[0]
    },
    prevStances: {},
    prevLogCount: 0,
    recentExplosions: [],
    voterReactions: {}, // { voterId: { text, mood: 'anti'|'aware'|'shock', anim: 'happy'|'shocked', expiresAt } }
    atkSpeech: '「螢幕後面的鍵盤敲一下，整座城市的風向就會開始轉動…」',
    defSpeech: '「把原始來源與完整時間軸攤在桌上，謠言自然現形。」',
    live: {
      forceMood: null,
      forcedUntil: 0,
      lastAutoMood: 'idle'
    },
    avatars: {
      self: { mode: 'preset', starId: 'star-ming', faceDataUrl: '' },
      opp: { mode: 'preset', starId: 'star-hao', faceDataUrl: '' },
      editingTarget: 'self',
      previewMood: 'idle'
    },
    institutions: {
      mode: 'random',
      legislative: 'defender',
      executive: 'defender',
      local: 'manipulator',
      presidential: 'manipulator'
    },
    online: {
      client: null,
      connStatus: 'disconnected',
      statusText: '尚未連線',
      stats: { onlineUsers: 0, queueCount: 0, waitingRooms: 0, activeMatches: 0 },
      roomCode: '',
      mySide: 'defender',
      myNickname: '公民玩家',
      oppNickname: '線上對手',
      myAvatar: null,
      oppAvatar: null,
      isPublicMatch: false,
      oppConnected: true,
      inQueue: false,
      waitingRoomCode: '',
      actionPending: false,
      chatMessages: [],
      unreadChat: 0,
      activeWingTab: 'log',
      rematchSelfReady: false,
      rematchOppReady: false
    }
  };

  const setupModal = document.getElementById('setup-modal');
  const handoffModal = document.getElementById('handoff-modal');
  const rulesModal = document.getElementById('rules-modal');
  const resultModal = document.getElementById('result-modal');

  const aiProfileSection = document.getElementById('ai-profile-section');
  const aiProfileOptions = document.getElementById('ai-profile-options');
  const aiDifficultySection = document.getElementById('ai-difficulty-section');
  const onlineLobbySection = document.getElementById('online-lobby-section');
  const campaignSetupSection = document.getElementById('campaign-setup-section');
  const campaignHubModal = document.getElementById('campaign-hub-modal');
  const startGameBtn = document.getElementById('start-game-btn');

  function getCurrentPublicState() {
    if (state.mode === 'online') return state.remoteState;
    if (!state.engine) return null;
    return state.engine.getPublicState(getViewerSide());
  }

  function loadSavedAvatars() {
    try {
      const raw = localStorage.getItem(AVATAR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.self) state.avatars.self = parsed.self;
        if (parsed && parsed.opp) state.avatars.opp = parsed.opp;
      }
    } catch (_) {}
  }

  function saveAvatars() {
    try {
      localStorage.setItem(
        AVATAR_STORAGE_KEY,
        JSON.stringify({ self: state.avatars.self, opp: state.avatars.opp })
      );
    } catch (_) {}
  }

  function getInstitutionsPayload() {
    if (state.institutions.mode === 'random') return 'random';
    return {
      mode: 'custom',
      legislative: state.institutions.legislative,
      executive: state.institutions.executive,
      local: state.institutions.local,
      presidential: state.institutions.presidential
    };
  }

  function getAvatarConfigForSide(side, viewerSide) {
    if (state.mode === 'online') {
      return side === viewerSide
        ? state.online.myAvatar || state.avatars.self
        : state.online.oppAvatar || state.avatars.opp;
    }
    if (state.mode === '2p') {
      return side === 'defender' ? state.avatars.self : state.avatars.opp;
    }
    return side === viewerSide ? state.avatars.self : state.avatars.opp;
  }

  function loadSavedNickname() {
    try {
      const saved = localStorage.getItem(NICKNAME_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim().slice(0, 16);
    } catch (_) {}
    return `市民${Math.floor(100 + Math.random() * 900)}`;
  }

  function saveNickname(name) {
    const cleaned = String(name || '').trim().slice(0, 16);
    if (!cleaned) return state.online.myNickname;
    state.online.myNickname = cleaned;
    try {
      localStorage.setItem(NICKNAME_STORAGE_KEY, cleaned);
    } catch (_) {}
    return cleaned;
  }

  function readNicknameInput() {
    const input = document.getElementById('player-nickname-input');
    const val = input ? input.value.trim() : '';
    return saveNickname(val || state.online.myNickname || '公民玩家');
  }

  function showOnlineAlert(msg, isInfo) {
    const box = document.getElementById('online-alert');
    if (!box) return;
    box.textContent = msg;
    box.className = 'online-alert' + (isInfo ? ' info' : '');
    box.classList.remove('hidden');
  }

  function hideOnlineAlert() {
    const box = document.getElementById('online-alert');
    if (box) box.classList.add('hidden');
  }

  function copyToClipboard(text, successMsg) {
    const str = String(text || '');
    if (!str) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(str).then(
        () => showOnlineAlert(successMsg, true),
        () => fallbackCopy(str, successMsg)
      );
    } else {
      fallbackCopy(str, successMsg);
    }
  }

  function fallbackCopy(str, successMsg) {
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showOnlineAlert(successMsg, true);
    } catch (_) {
      showOnlineAlert(`請手動複製：${str}`, true);
    }
  }

  function pushSystemChat(text) {
    state.online.chatMessages.push({
      id: `sys-${Date.now()}-${Math.random()}`,
      fromSide: 'system',
      nickname: '系統通知',
      text,
      ts: Date.now()
    });
    if (state.online.chatMessages.length > 50) {
      state.online.chatMessages.shift();
    }
    if (state.online.activeWingTab !== 'chat') {
      state.online.unreadChat += 1;
    }
    renderChatPanel();
    renderWingTabs();
  }

  function setWingTab(tabName) {
    const targetTab = state.mode === 'online' && tabName === 'chat' ? 'chat' : 'log';
    state.online.activeWingTab = targetTab;
    if (targetTab === 'chat') {
      state.online.unreadChat = 0;
    }
    renderWingTabs();
  }

  function renderWingTabs() {
    const logBtn = document.getElementById('tab-log-btn');
    const chatBtn = document.getElementById('tab-chat-btn');
    const logList = document.getElementById('log-list');
    const chatPanel = document.getElementById('chat-panel');
    const unreadBadge = document.getElementById('chat-unread-badge');

    const isOnline = state.mode === 'online';
    if (chatBtn) chatBtn.classList.toggle('hidden', !isOnline);

    const activeTab = isOnline ? state.online.activeWingTab : 'log';
    if (logBtn) logBtn.classList.toggle('active', activeTab === 'log');
    if (chatBtn) chatBtn.classList.toggle('active', activeTab === 'chat');
    if (logList) logList.classList.toggle('hidden', activeTab !== 'log');
    if (chatPanel) chatPanel.classList.toggle('hidden', activeTab !== 'chat');

    if (unreadBadge) {
      if (isOnline && state.online.unreadChat > 0 && activeTab !== 'chat') {
        unreadBadge.textContent = String(state.online.unreadChat);
        unreadBadge.classList.remove('hidden');
      } else {
        unreadBadge.classList.add('hidden');
      }
    }
  }

  function renderChatPanel() {
    const listEl = document.getElementById('chat-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (state.online.chatMessages.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'track-empty-msg';
      empty.textContent = '尚未有對話，點下方快捷語錄或輸入訊息跟對手打招呼！';
      listEl.appendChild(empty);
      return;
    }

    state.online.chatMessages.forEach((m) => {
      const wrap = document.createElement('div');
      let cls = 'chat-msg';
      if (m.fromSide === 'system') cls += ' from-sys';
      else if (m.fromSide !== state.online.mySide) cls += ' from-opp';
      wrap.className = cls;

      const meta = document.createElement('div');
      meta.className = 'chat-msg-meta';
      const roleTag =
        m.fromSide === 'system'
          ? '系統'
          : m.fromSide === state.online.mySide
          ? '我方'
          : '對家';
      meta.textContent = `${m.nickname}（${roleTag}）`;

      const body = document.createElement('div');
      body.className = 'chat-msg-text';
      body.textContent = m.text;

      wrap.appendChild(meta);
      wrap.appendChild(body);
      listEl.appendChild(wrap);
    });
    listEl.scrollTop = listEl.scrollHeight;
  }

  function renderLobby() {
    const dot = document.getElementById('online-status-dot');
    const statusText = document.getElementById('online-status-text');
    const statsPill = document.getElementById('online-stats-pill');
    const qmBtn = document.getElementById('quick-match-btn');
    const qmWaitingBox = document.getElementById('qm-waiting-box');
    const createBtn = document.getElementById('create-room-btn');
    const joinBtn = document.getElementById('join-room-btn');
    const waitingRoomBox = document.getElementById('waiting-room-box');
    const createdCodeEl = document.getElementById('created-room-code');

    const isConn = state.online.connStatus === 'connected';
    if (dot) dot.className = `status-dot ${state.online.connStatus}`;
    if (statusText) statusText.textContent = state.online.statusText;
    if (statsPill) {
      const s = state.online.stats;
      statsPill.textContent = `線上 ${s.onlineUsers} 人｜配對中 ${s.queueCount}｜對戰中 ${s.activeMatches} 桌`;
    }

    if (qmBtn) qmBtn.disabled = !isConn || state.online.inQueue;
    if (createBtn) createBtn.disabled = !isConn;
    if (joinBtn) joinBtn.disabled = !isConn;

    if (qmWaitingBox) qmWaitingBox.classList.toggle('hidden', !state.online.inQueue);
    if (waitingRoomBox) waitingRoomBox.classList.toggle('hidden', !state.online.waitingRoomCode);
    if (createdCodeEl && state.online.waitingRoomCode) {
      createdCodeEl.textContent = state.online.waitingRoomCode;
    }
  }

  function ensureOnlineClient() {
    if (state.online.client || !OnlineClient) return state.online.client;
    const client = new OnlineClient({
      onStatusChange: (status, text) => {
        state.online.connStatus = status;
        state.online.statusText = text;
        if (status !== 'connected') {
          state.online.inQueue = false;
          state.online.waitingRoomCode = '';
          state.online.actionPending = false;
        } else {
          hideOnlineAlert();
        }
        renderLobby();
        if (state.mode === 'online' && state.remoteState) {
          render();
        }
      },
      onMessage: handleServerMessage,
      onError: (errMsg) => {
        showOnlineAlert(errMsg, false);
      }
    });
    state.online.client = client;
    return client;
  }

  function handleServerMessage(msg) {
    if (!msg || !msg.type) return;

    switch (msg.type) {
      case 'welcome': {
        if (msg.stats) state.online.stats = msg.stats;
        renderLobby();
        break;
      }
      case 'lobby_stats': {
        if (msg.stats) state.online.stats = msg.stats;
        renderLobby();
        break;
      }
      case 'room_created': {
        state.online.waitingRoomCode = msg.code || '';
        state.online.inQueue = false;
        hideOnlineAlert();
        renderLobby();
        break;
      }
      case 'queue_status': {
        state.online.inQueue = !!msg.queued;
        if (msg.queued) state.online.waitingRoomCode = '';
        if (msg.stats) state.online.stats = msg.stats;
        const qText = document.getElementById('qm-waiting-text');
        if (qText && msg.queued) {
          qText.textContent = `正在公開配對佇列中尋找對手（目前排隊順序第 ${msg.position || 1} 位）…`;
        }
        hideOnlineAlert();
        renderLobby();
        break;
      }
      case 'match_started': {
        selectMode('online', true);
        setupModal.classList.add('hidden');
        resultModal.classList.add('hidden');
        handoffModal.classList.add('hidden');
        hideOnlineAlert();

        state.aiBusy = false;
        state.engine = null;
        state.selectedHandIdx = null;
        state.prevStances = {};
        state.prevLogCount = 0;
        state.recentExplosions = [];
        state.voterReactions = {};

        state.online.roomCode = msg.roomCode || '';
        state.online.mySide = msg.mySide || 'defender';
        state.online.myNickname = msg.myNickname || state.online.myNickname;
        state.online.oppNickname = msg.oppNickname || '線上對手';
        state.online.myAvatar = msg.myAvatar || state.avatars.self;
        state.online.oppAvatar = msg.oppAvatar || null;
        state.online.isPublicMatch = !!msg.isPublicMatch;
        state.online.oppConnected = msg.oppConnected !== false;
        state.online.inQueue = false;
        state.online.waitingRoomCode = '';
        state.online.actionPending = false;
        state.online.chatMessages = [];
        state.online.unreadChat = 0;
        state.online.activeWingTab = 'log';
        state.online.rematchSelfReady = false;
        state.online.rematchOppReady = false;

        const personas = msg.personas || { manipulator: 0, defender: 0 };
        state.oppPersona.manipulator =
          OPPONENT_CAST.manipulator[personas.manipulator] || OPPONENT_CAST.manipulator[0];
        state.oppPersona.defender =
          OPPONENT_CAST.defender[personas.defender] || OPPONENT_CAST.defender[0];
        state.atkSpeech = state.oppPersona.manipulator.intro;
        state.defSpeech = state.oppPersona.defender.intro;

        renderLobby();
        renderChatPanel();
        renderWingTabs();
        if (CitySim) CitySim.resetEntities();
        break;
      }
      case 'state_sync': {
        const pub = msg.state;
        if (!pub) break;
        const firstSync = Object.keys(state.prevStances).length === 0;
        state.remoteState = pub;
        state.online.actionPending = false;

        if (firstSync) {
          pub.voters.forEach((v) => {
            state.prevStances[v.id] = v.stance;
          });
          state.prevLogCount = pub.logs.length;
          triggerTrustChatter(pub.trust);
          if (pub.lastEvents && pub.lastEvents.length > 0) {
            processFxEvents(pub.lastEvents, pub);
          }
        } else {
          syncNewExplosionsFromLogs(pub);
        }

        render();
        if (pub.gameOver) {
          showResultModal();
        } else {
          resultModal.classList.add('hidden');
        }
        break;
      }
      case 'card_played': {
        if (msg.hiddenTrack) {
          state.atkSpeech = '「我剛剛往群組丟了一則耐人尋味的貼文…你分得出真假嗎？」';
        } else if (msg.card) {
          updateSpeechBubble(msg.side, msg.card);
        }
        applyCardReaction(msg.side, msg.card, msg.targetId, msg.message || '', !!msg.hiddenTrack);
        const pubNow = getCurrentPublicState();
        if (msg.fxEvents && msg.fxEvents.length > 0 && pubNow) {
          processFxEvents(msg.fxEvents, pubNow);
        }
        render();
        break;
      }
      case 'turn_ended': {
        const pub = getCurrentPublicState();
        if (pub) triggerTrustChatter(pub.trust);
        if (msg.fxEvents && msg.fxEvents.length > 0 && pub) {
          processFxEvents(msg.fxEvents, pub);
        }
        render();
        break;
      }
      case 'action_error': {
        state.online.actionPending = false;
        const errText = msg.message || '操作失敗，請稍後再試。';
        if (!setupModal.classList.contains('hidden')) {
          showOnlineAlert(errText, false);
        } else {
          const hintBar = document.getElementById('action-hint-bar');
          if (hintBar) {
            hintBar.textContent = `⚠️ ${errText}`;
            hintBar.classList.remove('hidden');
            setTimeout(() => render(), 2400);
          }
        }
        render();
        break;
      }
      case 'chat_history': {
        state.online.chatMessages = Array.isArray(msg.messages) ? msg.messages.slice() : [];
        renderChatPanel();
        renderWingTabs();
        break;
      }
      case 'chat_message': {
        state.online.chatMessages.push(msg);
        if (state.online.chatMessages.length > 50) {
          state.online.chatMessages.shift();
        }
        if (msg.fromSide && msg.fromSide !== state.online.mySide && msg.fromSide !== 'system') {
          if (msg.fromSide === 'manipulator') state.atkSpeech = `「${msg.text}」`;
          else state.defSpeech = `「${msg.text}」`;
          if (state.online.activeWingTab !== 'chat') {
            state.online.unreadChat += 1;
          }
          render();
        }
        renderChatPanel();
        renderWingTabs();
        break;
      }
      case 'opponent_status': {
        state.online.oppConnected = !!msg.connected;
        pushSystemChat(
          msg.connected
            ? '對手已重新連回牌桌，對戰繼續！'
            : `對手暫時斷線，系統保留席位 ${msg.graceSeconds || 45} 秒等待重連…`
        );
        render();
        break;
      }
      case 'opponent_left': {
        state.online.oppConnected = false;
        state.online.actionPending = false;
        const reason = msg.reason || '對手已離開房間，對戰結束。';
        pushSystemChat(reason);
        showOnlineAlert(reason, false);
        render();
        updateRematchUI();
        break;
      }
      case 'rematch_status': {
        state.online.rematchSelfReady = !!msg.selfReady;
        state.online.rematchOppReady = !!msg.oppReady;
        updateRematchUI();
        break;
      }
      default:
        break;
    }
  }

  function updateRematchUI() {
    const rematchBtn = document.getElementById('rematch-btn');
    const rematchStatus = document.getElementById('rematch-status-text');
    const isOnline = state.mode === 'online';
    if (!rematchBtn || !rematchStatus) return;

    rematchBtn.classList.toggle('hidden', !isOnline);
    rematchStatus.classList.toggle('hidden', !isOnline);
    if (!isOnline) return;

    if (!state.online.oppConnected) {
      rematchBtn.disabled = true;
      rematchStatus.textContent = '對手已離線，請返回大廳開新局';
      return;
    }

    rematchBtn.disabled = state.online.rematchSelfReady;
    if (state.online.rematchSelfReady && !state.online.rematchOppReady) {
      rematchStatus.textContent = '已提出交換陣營再戰，等待對手確認…';
    } else if (!state.online.rematchSelfReady && state.online.rematchOppReady) {
      rematchStatus.textContent = '對手邀請你交換陣營再戰一局！';
    } else if (state.online.rematchSelfReady && state.online.rematchOppReady) {
      rematchStatus.textContent = '雙方已同意！正在開新局…';
    } else {
      rematchStatus.textContent = '對局結束，可邀請對手互換陣營再戰一局';
    }
  }

  function refreshCampaignResumeBox() {
    const box = document.getElementById('campaign-resume-box');
    const info = document.getElementById('campaign-resume-info');
    if (!box || !Campaign) return;
    const saved = Campaign.loadRun();
    if (saved && (saved.status === 'playing' || saved.status === 'hub')) {
      const st = Campaign.CAMPAIGN_STAGES[saved.stageIndex] || Campaign.CAMPAIGN_STAGES[0];
      const sideLabel = saved.playerSide === 'defender' ? '☀️ 陽光候選人' : '🎭 抹黑候選人';
      if (info) {
        info.textContent = `存檔：${sideLabel}｜${st.title}｜💰 ${saved.funds} 獻金｜牌庫 ${saved.deck.length} 張｜幕僚 ${saved.relicIds.length} 位`;
      }
      box.classList.remove('hidden');
    } else {
      box.classList.add('hidden');
    }
  }

  function selectMode(mode, skipLeave) {
    const prevMode = state.mode;
    state.mode = mode;

    document.querySelectorAll('#mode-options .option-btn').forEach((b) => {
      b.classList.toggle('selected', b.dataset.mode === mode);
    });

    aiProfileSection.classList.toggle('hidden', mode !== '1p-def');
    aiDifficultySection.classList.toggle('hidden', mode === '2p' || mode === 'online' || mode === 'campaign');
    if (onlineLobbySection) onlineLobbySection.classList.toggle('hidden', mode !== 'online');
    if (campaignSetupSection) campaignSetupSection.classList.toggle('hidden', mode !== 'campaign');
    const instSetup = document.getElementById('inst-setup-section');
    if (instSetup) instSetup.classList.toggle('hidden', mode === 'campaign');
    if (startGameBtn) {
      startGameBtn.classList.toggle('hidden', mode === 'online');
      startGameBtn.textContent = mode === 'campaign' ? '🏆 開啟全新選戰之路（第 1 關）' : '坐上牌桌・開始選戰';
    }
    if (mode === 'campaign') refreshCampaignResumeBox();

    if (prevMode === 'online' && mode !== 'online' && !skipLeave && state.online.client) {
      state.online.client.leaveRoom();
      state.online.inQueue = false;
      state.online.waitingRoomCode = '';
    }

    if (mode === 'online') {
      const client = ensureOnlineClient();
      if (client) {
        client.connect(undefined, readNicknameInput());
      }
      renderLobby();
    }
  }

  function renderSideMoodFx(el, mood) {
    if (!el) return;
    const activeMood = mood === 'taunt' || mood === 'sulk' || mood === 'cast' ? mood : 'idle';
    if (el.dataset.mood === activeMood) return;
    el.dataset.mood = activeMood;

    if (activeMood === 'taunt') {
      el.innerHTML =
        '<div class="mood-flank-left">' +
        '<span class="mood-fx-icon anim-float-up">✨</span>' +
        '<span class="mood-fx-icon anim-float-up" style="animation-delay:0.35s;">🎵</span>' +
        '</div>' +
        '<div class="mood-flank-right">' +
        '<span class="mood-fx-icon anim-bounce-happy">😆</span>' +
        '<span class="mood-fx-chip taunt">心情超好</span>' +
        '</div>';
    } else if (activeMood === 'sulk') {
      el.innerHTML =
        '<div class="mood-flank-left">' +
        '<span class="mood-fx-icon anim-tremble">⛈️</span>' +
        '<span class="mood-fx-icon anim-drop-sweat">💦</span>' +
        '</div>' +
        '<div class="mood-flank-right">' +
        '<span class="mood-fx-icon anim-pulse-angry">💢</span>' +
        '<span class="mood-fx-icon anim-tremble">😤</span>' +
        '<span class="mood-fx-chip sulk">氣噗噗</span>' +
        '</div>';
    } else if (activeMood === 'cast') {
      el.innerHTML =
        '<div class="mood-flank-left">' +
        '<span class="mood-fx-icon anim-surge-up">🔥</span>' +
        '<span class="mood-fx-icon anim-surge-up" style="animation-delay:0.2s;">⚡</span>' +
        '</div>' +
        '<div class="mood-flank-right">' +
        '<span class="mood-fx-icon anim-pulse-angry">💥</span>' +
        '<span class="mood-fx-chip cast">放大招!</span>' +
        '</div>';
    } else {
      el.innerHTML =
        '<div class="mood-flank-left"></div>' +
        '<div class="mood-flank-right">' +
        '<span class="mood-fx-icon anim-gentle-breath">🙂</span>' +
        '<span class="mood-fx-chip idle">穩住</span>' +
        '</div>';
    }
  }

  function renderStarStageUI() {
    if (!StarMaker) return;
    const target = state.avatars.editingTarget;
    const current = state.avatars[target];
    const sideHint =
      state.mode === '1p-atk'
        ? target === 'self'
          ? 'manipulator'
          : 'defender'
        : target === 'self'
        ? 'defender'
        : 'manipulator';

    const selfTab = document.getElementById('star-tab-self');
    const oppTab = document.getElementById('star-tab-opp');
    if (selfTab) selfTab.classList.toggle('active', target === 'self');
    if (oppTab) oppTab.classList.toggle('active', target === 'opp');

    const grid = document.getElementById('star-preset-grid');
    if (grid) {
      grid.innerHTML = '';
      StarMaker.STAR_PRESETS.forEach((p) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className =
          'star-preset-card' +
          (!current.faceDataUrl && current.starId === p.id ? ' selected' : '');
        const imgUrl = StarMaker.getSpriteUrl({ mode: 'preset', starId: p.id }, p.side, 'idle');
        const sideLabel = p.side === 'defender' ? '☀️ 陽光' : '🎭 抹黑';
        card.innerHTML = `
          <img src="${imgUrl}" alt="${p.name}" />
          <div class="star-preset-name">${p.name}</div>
          <span class="star-preset-side ${p.side}">${sideLabel}</span>
        `;
        card.addEventListener('click', () => {
          const badgeOnly = document.getElementById('badge-only-check');
          current.starId = p.id;
          current.faceDataUrl = '';
          current.mode = badgeOnly && badgeOnly.checked ? 'badge_only' : 'preset';
          saveAvatars();
          renderStarStageUI();
        });
        grid.appendChild(card);
      });
    }

    const previewImg = document.getElementById('star-preview-img');
    const previewName = document.getElementById('star-preview-name');
    const previewDesc = document.getElementById('star-preview-desc');
    const clearBtn = document.getElementById('clear-photo-btn');
    const badgeCheck = document.getElementById('badge-only-check');

    if (badgeCheck) badgeCheck.checked = current.mode === 'badge_only';
    if (clearBtn) clearBtn.classList.toggle('hidden', !current.faceDataUrl);

    const previewMood = state.avatars.previewMood || 'idle';
    const previewMoodFxEl = document.getElementById('star-preview-mood-fx');
    if (previewMoodFxEl) renderSideMoodFx(previewMoodFxEl, previewMood);
    document.querySelectorAll('.star-mood-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.previewMood === previewMood);
    });

    if (current.faceDataUrl) {
      if (previewImg) {
        previewImg.src = StarMaker.getSpriteUrl(current, sideHint, previewMood, (readyUrl) => {
          previewImg.src = readyUrl;
        });
      }
      if (previewName) previewName.textContent = target === 'self' ? '自訂上傳候選人' : '自訂對手候選人';
      if (previewDesc) previewDesc.textContent = current.mode === 'badge_only' ? '旁側圓頭像模式（保留 2D 立繪）' : '臉部無遮擋・兩側動態顯示心情！';
    } else {
      const preset = StarMaker.getPreset(current.starId);
      if (previewImg) previewImg.src = StarMaker.getSpriteUrl(current, preset.side, previewMood);
      if (previewName) previewName.textContent = preset.name;
      if (previewDesc) previewDesc.textContent = preset.tag;
    }

    const atkBannerImg = document.getElementById('banner-atk-img');
    const defBannerImg = document.getElementById('banner-def-img');
    if (atkBannerImg) {
      const atkCfg = getAvatarConfigForSide('manipulator', 'defender');
      atkBannerImg.src = StarMaker.getSpriteUrl(atkCfg, 'manipulator', 'taunt', (u) => { atkBannerImg.src = u; });
    }
    if (defBannerImg) {
      const defCfg = getAvatarConfigForSide('defender', 'defender');
      defBannerImg.src = StarMaker.getSpriteUrl(defCfg, 'defender', 'idle', (u) => { defBannerImg.src = u; });
    }
  }

  function pickRandomOpponents() {
    const mIdx = Math.floor(Math.random() * OPPONENT_CAST.manipulator.length);
    const dIdx = Math.floor(Math.random() * OPPONENT_CAST.defender.length);
    state.oppPersona.manipulator = OPPONENT_CAST.manipulator[mIdx];
    state.oppPersona.defender = OPPONENT_CAST.defender[dIdx];
    state.atkSpeech = state.oppPersona.manipulator.intro;
    state.defSpeech = state.oppPersona.defender.intro;
  }

  function initSetupUI() {
    loadSavedAvatars();
    state.online.myNickname = loadSavedNickname();
    const nickInput = document.getElementById('player-nickname-input');
    if (nickInput) {
      nickInput.value = state.online.myNickname;
      nickInput.addEventListener('change', () => {
        const nick = saveNickname(nickInput.value);
        if (state.online.client && state.online.connStatus === 'connected') {
          state.online.client.hello(nick, state.avatars.self);
        }
      });
    }

    // 明星三缺一舞台與上傳照片綁定
    const starTabSelf = document.getElementById('star-tab-self');
    const starTabOpp = document.getElementById('star-tab-opp');
    document.querySelectorAll('.star-mood-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.avatars.previewMood = btn.dataset.previewMood || 'idle';
        renderStarStageUI();
      });
    });
    if (starTabSelf) {
      starTabSelf.addEventListener('click', () => {
        state.avatars.editingTarget = 'self';
        renderStarStageUI();
      });
    }
    if (starTabOpp) {
      starTabOpp.addEventListener('click', () => {
        state.avatars.editingTarget = 'opp';
        renderStarStageUI();
      });
    }

    const uploadBtn = document.getElementById('upload-photo-btn');
    const uploadInput = document.getElementById('photo-upload-input');
    const clearPhotoBtn = document.getElementById('clear-photo-btn');
    const badgeOnlyCheck = document.getElementById('badge-only-check');

    if (uploadBtn && uploadInput) {
      uploadBtn.addEventListener('click', () => uploadInput.click());
      uploadInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file || !StarMaker) return;
        StarMaker.processUploadedPhoto(file).then(
          (faceDataUrl) => {
            const targetObj = state.avatars[state.avatars.editingTarget];
            targetObj.faceDataUrl = faceDataUrl;
            targetObj.mode = badgeOnlyCheck && badgeOnlyCheck.checked ? 'badge_only' : 'photo';
            saveAvatars();
            renderStarStageUI();
            if (state.online.client && state.online.connStatus === 'connected' && state.avatars.editingTarget === 'self') {
              state.online.client.hello(readNicknameInput(), state.avatars.self);
            }
          },
          (err) => {
            showOnlineAlert(err.message || '圖片處理失敗', false);
          }
        );
        uploadInput.value = '';
      });
    }

    if (clearPhotoBtn) {
      clearPhotoBtn.addEventListener('click', () => {
        const targetObj = state.avatars[state.avatars.editingTarget];
        targetObj.faceDataUrl = '';
        targetObj.mode = badgeOnlyCheck && badgeOnlyCheck.checked ? 'badge_only' : 'preset';
        saveAvatars();
        renderStarStageUI();
      });
    }

    if (badgeOnlyCheck) {
      badgeOnlyCheck.addEventListener('change', () => {
        const targetObj = state.avatars[state.avatars.editingTarget];
        targetObj.mode = badgeOnlyCheck.checked
          ? 'badge_only'
          : targetObj.faceDataUrl
          ? 'photo'
          : 'preset';
        saveAvatars();
        renderStarStageUI();
      });
    }

    // 四大憲政機關開局設定
    const instModeSelect = document.getElementById('inst-mode-select');
    const instCustomGrid = document.getElementById('inst-custom-grid');
    if (instModeSelect && instCustomGrid) {
      instModeSelect.addEventListener('change', () => {
        state.institutions.mode = instModeSelect.value;
        instCustomGrid.classList.toggle('hidden', state.institutions.mode !== 'custom');
      });
    }
    ['legislative', 'executive', 'local', 'presidential'].forEach((id) => {
      const sel = document.getElementById(`inst-${id}`);
      if (sel) {
        sel.addEventListener('change', () => {
          state.institutions[id] = sel.value;
        });
      }
    });

    renderStarStageUI();

    aiProfileOptions.innerHTML = '';
    CardsData.AI_PROFILES.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn' + (idx === 0 ? ' selected' : '');
      btn.dataset.profile = p.id;
      btn.innerHTML = `<div class="opt-title">${p.name}</div><div class="opt-desc">${p.desc}</div>`;
      btn.addEventListener('click', () => {
        document.querySelectorAll('#ai-profile-options .option-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.aiProfileId = p.id;
      });
      aiProfileOptions.appendChild(btn);
    });

    document.querySelectorAll('#mode-options .option-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectMode(btn.dataset.mode);
      });
    });

    // 選戰之路陣營與存檔控制
    document.querySelectorAll('#campaign-side-options .option-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#campaign-side-options .option-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.campaignSide = btn.dataset.cside || 'defender';
      });
    });

    const campResumeBtn = document.getElementById('campaign-resume-btn');
    if (campResumeBtn) {
      campResumeBtn.addEventListener('click', () => {
        if (!Campaign) return;
        const saved = Campaign.loadRun();
        if (!saved) return;
        state.mode = 'campaign';
        state.campaignRun = saved;
        if (saved.status === 'hub') {
          setupModal.classList.add('hidden');
          if (campaignHubModal) campaignHubModal.classList.remove('hidden');
          renderCampaignHub();
        } else {
          startCampaignStage(saved);
        }
      });
    }

    const campResetBtn = document.getElementById('campaign-reset-btn');
    if (campResetBtn) {
      campResetBtn.addEventListener('click', () => {
        if (Campaign) Campaign.clearRun();
        state.campaignRun = null;
        refreshCampaignResumeBox();
      });
    }

    const hubSkipBtn = document.getElementById('hub-skip-reward-btn');
    if (hubSkipBtn) {
      hubSkipBtn.addEventListener('click', () => {
        if (!Campaign || !state.campaignRun) return;
        if (Campaign.skipRewardForFunds(state.campaignRun)) {
          if (Sfx) Sfx.click();
          renderCampaignHub();
        }
      });
    }

    const hubNextBtn = document.getElementById('campaign-hub-next-btn');
    if (hubNextBtn) {
      hubNextBtn.addEventListener('click', () => {
        if (!Campaign || !state.campaignRun) return;
        Campaign.advanceToNextStage(state.campaignRun);
        if (campaignHubModal) campaignHubModal.classList.add('hidden');
        startCampaignStage(state.campaignRun);
      });
    }

    const hubLobbyBtn = document.getElementById('campaign-hub-lobby-btn');
    if (hubLobbyBtn) {
      hubLobbyBtn.addEventListener('click', () => {
        if (Campaign && state.campaignRun) Campaign.saveRun(state.campaignRun);
        if (campaignHubModal) campaignHubModal.classList.add('hidden');
        setupModal.classList.remove('hidden');
        refreshCampaignResumeBox();
      });
    }

    document.querySelectorAll('#ai-difficulty-options .option-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#ai-difficulty-options .option-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.aiDifficulty = btn.dataset.diff;
      });
    });

    const citySelect = document.getElementById('city-select');
    CardsData.TAIWAN_CITIES.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.name}（${c.officeTitle}選戰｜${c.regionTag}）`;
      citySelect.appendChild(opt);
    });
    citySelect.addEventListener('change', () => {
      state.cityId = citySelect.value;
    });

    document.getElementById('start-game-btn').addEventListener('click', startNewGame);
    document.getElementById('restart-btn').addEventListener('click', () => {
      if (state.mode === 'online' && state.online.roomCode) {
        const leaveOk = window.confirm('確定要離開目前的連線對局並返回設定大廳嗎？');
        if (!leaveOk) return;
        if (state.online.client) state.online.client.leaveRoom();
        state.online.roomCode = '';
        state.remoteState = null;
      }
      setupModal.classList.remove('hidden');
      renderLobby();
    });
    document.getElementById('play-again-btn').addEventListener('click', () => {
      resultModal.classList.add('hidden');
      if (state.pendingNextCampaignHub && state.mode === 'campaign' && state.campaignRun) {
        state.pendingNextCampaignHub = false;
        if (campaignHubModal) campaignHubModal.classList.remove('hidden');
        renderCampaignHub();
        return;
      }
      state.pendingNextCampaignHub = false;
      if (state.mode === 'online' && state.online.client) {
        state.online.client.leaveRoom();
        state.online.roomCode = '';
        state.remoteState = null;
      }
      setupModal.classList.remove('hidden');
      refreshCampaignResumeBox();
      renderLobby();
    });

    const rematchBtn = document.getElementById('rematch-btn');
    if (rematchBtn) {
      rematchBtn.addEventListener('click', () => {
        if (state.mode === 'online' && state.online.client) {
          state.online.rematchSelfReady = true;
          state.online.client.requestRematch(true);
          updateRematchUI();
        }
      });
    }

    document.getElementById('rules-btn').addEventListener('click', () => rulesModal.classList.remove('hidden'));
    document.getElementById('open-rules-from-setup').addEventListener('click', () => rulesModal.classList.remove('hidden'));
    document.getElementById('close-rules-btn').addEventListener('click', () => rulesModal.classList.add('hidden'));

    document.getElementById('handoff-ready-btn').addEventListener('click', () => {
      handoffModal.classList.add('hidden');
      render();
    });

    document.getElementById('cancel-select-btn').addEventListener('click', () => {
      state.selectedHandIdx = null;
      render();
    });

    document.getElementById('end-turn-btn').addEventListener('click', handleEndTurn);

    // 連線大廳與聊天綁定
    const customServerInput = document.getElementById('custom-server-input');
    const client = ensureOnlineClient();
    if (customServerInput && client) {
      customServerInput.value = client.customUrl || '';
    }

    const reconnectBtn = document.getElementById('reconnect-server-btn');
    if (reconnectBtn) {
      reconnectBtn.addEventListener('click', () => {
        const c = ensureOnlineClient();
        if (!c) return;
        const val = customServerInput ? customServerInput.value.trim() : '';
        c.disconnect();
        c.everConnected = false;
        c.reconnectAttempts = 0;
        c.connect(val, readNicknameInput());
      });
    }

    const resetServerBtn = document.getElementById('reset-server-btn');
    if (resetServerBtn) {
      resetServerBtn.addEventListener('click', () => {
        if (customServerInput) customServerInput.value = '';
        const c = ensureOnlineClient();
        if (!c) return;
        c.disconnect();
        c.everConnected = false;
        c.reconnectAttempts = 0;
        c.connect('', readNicknameInput());
      });
    }

    const qmBtn = document.getElementById('quick-match-btn');
    if (qmBtn) {
      qmBtn.addEventListener('click', () => {
        const c = ensureOnlineClient();
        if (!c || state.online.connStatus !== 'connected') {
          showOnlineAlert('尚未連上對戰伺服器，請先啟動連線伺服器後再試。', false);
          return;
        }
        const sidePref = document.getElementById('qm-side-select').value;
        if (Sfx) Sfx.unlock();
        c.quickMatch(readNicknameInput(), sidePref, state.cityId, getInstitutionsPayload(), state.avatars.self);
      });
    }

    const cancelQmBtn = document.getElementById('cancel-qm-btn');
    if (cancelQmBtn) {
      cancelQmBtn.addEventListener('click', () => {
        if (state.online.client) state.online.client.cancelQueue();
      });
    }

    const createRoomBtn = document.getElementById('create-room-btn');
    if (createRoomBtn) {
      createRoomBtn.addEventListener('click', () => {
        const c = ensureOnlineClient();
        if (!c || state.online.connStatus !== 'connected') {
          showOnlineAlert('尚未連上對戰伺服器，請先啟動連線伺服器後再試。', false);
          return;
        }
        const hostPref = document.getElementById('host-side-select').value;
        if (Sfx) Sfx.unlock();
        c.createRoom(readNicknameInput(), hostPref, state.cityId, getInstitutionsPayload(), state.avatars.self);
      });
    }

    const copyCodeBtn = document.getElementById('copy-code-btn');
    if (copyCodeBtn) {
      copyCodeBtn.addEventListener('click', () => {
        if (state.online.waitingRoomCode) {
          copyToClipboard(state.online.waitingRoomCode, `已複製房號：${state.online.waitingRoomCode}`);
        }
      });
    }

    const copyLinkBtn = document.getElementById('copy-link-btn');
    if (copyLinkBtn) {
      copyLinkBtn.addEventListener('click', () => {
        if (!state.online.waitingRoomCode) return;
        let shareUrl;
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('room', state.online.waitingRoomCode);
          shareUrl = url.toString();
        } catch (_) {
          shareUrl = `?room=${state.online.waitingRoomCode}`;
        }
        copyToClipboard(shareUrl, '已複製專屬邀請連結！好友點開即可自動帶入房號。');
      });
    }

    const closeRoomBtn = document.getElementById('close-room-btn');
    if (closeRoomBtn) {
      closeRoomBtn.addEventListener('click', () => {
        if (state.online.client) state.online.client.leaveRoom();
        state.online.waitingRoomCode = '';
        renderLobby();
      });
    }

    const joinRoomInput = document.getElementById('join-room-input');
    const joinRoomBtn = document.getElementById('join-room-btn');
    function submitJoinRoom() {
      const c = ensureOnlineClient();
      if (!c || state.online.connStatus !== 'connected') {
        showOnlineAlert('尚未連上對戰伺服器，請先啟動連線伺服器後再試。', false);
        return;
      }
      const code = joinRoomInput ? joinRoomInput.value.trim().toUpperCase() : '';
      if (!code) {
        showOnlineAlert('請輸入好友提供的 6 碼房號。', false);
        return;
      }
      if (Sfx) Sfx.unlock();
      c.joinRoom(code, readNicknameInput(), state.avatars.self);
    }
    if (joinRoomBtn) joinRoomBtn.addEventListener('click', submitJoinRoom);
    if (joinRoomInput) {
      joinRoomInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submitJoinRoom();
      });
    }

    const roomBadge = document.getElementById('room-badge');
    if (roomBadge) {
      roomBadge.addEventListener('click', () => {
        if (state.online.roomCode) {
          copyToClipboard(state.online.roomCode, `已複製房號：${state.online.roomCode}`);
        }
      });
    }

    const tabLogBtn = document.getElementById('tab-log-btn');
    const tabChatBtn = document.getElementById('tab-chat-btn');
    if (tabLogBtn) tabLogBtn.addEventListener('click', () => setWingTab('log'));
    if (tabChatBtn) tabChatBtn.addEventListener('click', () => setWingTab('chat'));

    const chatInput = document.getElementById('chat-input');
    const chatSendBtn = document.getElementById('chat-send-btn');
    function sendChatInput() {
      if (state.mode !== 'online' || !state.online.client || !chatInput) return;
      const text = chatInput.value.trim();
      if (!text) return;
      state.online.client.sendChat(text, false);
      chatInput.value = '';
    }
    if (chatSendBtn) chatSendBtn.addEventListener('click', sendChatInput);
    if (chatInput) {
      chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') sendChatInput();
      });
    }

    document.querySelectorAll('#quick-quips .quick-quip-btn').forEach((qBtn) => {
      qBtn.addEventListener('click', () => {
        if (state.mode !== 'online' || !state.online.client) return;
        const quip = qBtn.dataset.quip || qBtn.textContent;
        state.online.client.sendChat(quip, true);
      });
    });

    // 解析邀請連結 ?room=XXXXXX，或偵測重連 token
    let invitedRoom = '';
    try {
      const params = new URLSearchParams(window.location.search);
      invitedRoom = (params.get('room') || '').trim().toUpperCase().slice(0, 6);
    } catch (_) {}

    if (invitedRoom) {
      if (joinRoomInput) joinRoomInput.value = invitedRoom;
      selectMode('online', true);
      showOnlineAlert(`已從邀請連結帶入房號「${invitedRoom}」，連線就緒後點選「加入房間」即可開戰！`, true);
    } else if (client && client.token) {
      // 若瀏覽器保留了上次斷線重連 token，背景嘗試接回進行中的對局
      client.connect(undefined, state.online.myNickname);
    }

    // 初始化 Web Audio 解鎖與音效切換按鈕、城市模擬引擎
    document.addEventListener('pointerdown', () => {
      if (Sfx) Sfx.unlock();
    }, { once: true });

    const sfxBtn = document.getElementById('sfx-toggle-btn');
    const bgmBtn = document.getElementById('bgm-toggle-btn');
    const bgmNextBtn = document.getElementById('bgm-next-btn');

    function updateAudioLabels() {
      if (sfxBtn && Sfx) {
        sfxBtn.textContent = Sfx.isMuted() ? '🔇' : '🔊';
        sfxBtn.title = Sfx.isMuted() ? '全部音效已靜音（點擊開啟）' : '音效已開啟（點擊靜音）';
      }
      if (bgmBtn && Sfx) {
        const active = Sfx.isBgmEnabled() && !Sfx.isMuted();
        bgmBtn.textContent = active ? `🎵 ${Sfx.getBgmName().slice(0, 6)}` : '🔇 戰歌關';
        bgmBtn.title = `台灣選舉戰歌（目前：${Sfx.getBgmName()}）— 點擊開關`;
      }
    }

    if (Sfx) {
      updateAudioLabels();
      if (sfxBtn) {
        sfxBtn.addEventListener('click', () => {
          Sfx.toggleMute();
          Sfx.unlock();
          updateAudioLabels();
        });
      }
      if (bgmBtn) {
        bgmBtn.addEventListener('click', () => {
          Sfx.toggleBgm();
          updateAudioLabels();
        });
      }
      if (bgmNextBtn) {
        bgmNextBtn.addEventListener('click', () => {
          const name = Sfx.nextBgm();
          updateAudioLabels();
          if (state.mode === 'online' && !setupModal.classList.contains('hidden')) {
            showOnlineAlert(`已切換台灣選舉戰歌：${name}`, true);
          }
        });
      }
    }

    if (CitySim) {
      CitySim.init({
        npcLayer: document.getElementById('city-npc-layer'),
        fxLayer: document.getElementById('city-fx-layer'),
        plazaStage: document.getElementById('city-plaza-stage'),
        chessStage: document.getElementById('city-chess-stage')
      });
    }

    // 2.5D 對家立繪滑鼠視差微傾
    document.addEventListener('mousemove', (e) => {
      const actor = document.getElementById('opp-actor-box');
      if (!actor) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      actor.style.setProperty('--px', nx.toFixed(2));
      actor.style.setProperty('--py', ny.toFixed(2));
    });
  }

  function isHumanTurn() {
    if (state.mode === 'online') {
      return !!(
        state.remoteState &&
        !state.remoteState.gameOver &&
        state.online.connStatus === 'connected' &&
        !state.online.actionPending &&
        state.remoteState.activeSide === state.online.mySide
      );
    }
    if (!state.engine || state.engine.gameOver || state.aiBusy) return false;
    if (state.mode === '2p') return true;
    if (state.mode === '1p-def') return state.engine.activeSide === 'defender';
    if (state.mode === '1p-atk') return state.engine.activeSide === 'manipulator';
    if (state.mode === 'campaign' && state.campaignRun) {
      return state.engine.activeSide === state.campaignRun.playerSide;
    }
    return false;
  }

  function getViewerSide() {
    if (state.mode === 'online') return state.online.mySide;
    if (state.mode === '1p-def') return 'defender';
    if (state.mode === '1p-atk') return 'manipulator';
    if (state.mode === 'campaign' && state.campaignRun) return state.campaignRun.playerSide;
    return state.engine ? state.engine.activeSide : 'defender';
  }

  let cutinHideTimer = null;
  function showCutInBanner(title, detail, side, badgeText) {
    const banner = document.getElementById('cutin-banner');
    const brush = document.getElementById('cutin-brush');
    const badge = document.getElementById('cutin-badge');
    const titleEl = document.getElementById('cutin-title');
    const detailEl = document.getElementById('cutin-detail');
    if (!banner || !brush) return;

    badge.textContent = badgeText || 'TACTICAL CHAIN';
    titleEl.textContent = title || '';
    detailEl.textContent = detail || '';
    brush.className = 'cutin-brush side-' + (side === 'defender' ? 'defender' : side === 'neutral' ? 'neutral' : 'manipulator');

    banner.classList.remove('hidden');
    brush.style.animation = 'none';
    void brush.offsetWidth;
    brush.style.animation = '';

    clearTimeout(cutinHideTimer);
    cutinHideTimer = setTimeout(() => {
      banner.classList.add('hidden');
    }, 2200);
  }

  function triggerScreenShake() {
    const shell = document.getElementById('app-shell');
    if (!shell) return;
    shell.classList.remove('arena-shake');
    void shell.offsetWidth;
    shell.classList.add('arena-shake');
  }

  function triggerLiveAction(mood, customLine, durationMs) {
    state.live.forceMood = mood;
    state.live.forcedUntil = Date.now() + (durationMs || 2800);
    const oppSide = getViewerSide() === 'defender' ? 'manipulator' : 'defender';
    if (customLine) {
      if (oppSide === 'manipulator') state.atkSpeech = customLine;
      else state.defSpeech = customLine;
    }
  }

  function processFxEvents(fxEvents, pub) {
    if (!Array.isArray(fxEvents) || fxEvents.length === 0) return;
    const viewer = getViewerSide();
    const oppSide = viewer === 'defender' ? 'manipulator' : 'defender';
    const cityName = pub && pub.city ? pub.city.name : '本市';

    fxEvents.forEach((ev) => {
      switch (ev.kind) {
        case 'combo': {
          showCutInBanner(ev.title, ev.detail, ev.side, `CHAIN x${Math.max(2, ev.comboLevel || 2)}`);
          if (Sfx) Sfx.combo(ev.comboLevel || 2);
          triggerScreenShake();
          if (CitySim) CitySim.spawnFloatingPopup(ev.title, ev.side, 50, 32);
          if (ev.side === viewer) {
            const sulkLines = MOOD_LINES[oppSide].sulk;
            triggerLiveAction('sulk', sulkLines[Math.floor(Math.random() * sulkLines.length)], 3400);
          } else {
            const tauntLines = MOOD_LINES[oppSide].taunt;
            triggerLiveAction('taunt', tauntLines[Math.floor(Math.random() * tauntLines.length)], 3200);
          }
          break;
        }
        case 'rally': {
          if (CitySim) CitySim.triggerRally(ev.side, cityName, ev.title);
          if (Sfx) Sfx.rally();
          showCutInBanner(ev.title, ev.detail, ev.side, '🎤 廣場大造勢！');
          break;
        }
        case 'hypnosis': {
          if (CitySim) CitySim.triggerHypnosis(ev.targetVoterId);
          if (Sfx) Sfx.hypnosis();
          break;
        }
        case 'awaken': {
          if (CitySim) CitySim.triggerAwaken(ev.targetVoterId);
          if (Sfx) Sfx.shieldCounter();
          break;
        }
        case 'shield_counter': {
          if (CitySim) CitySim.triggerAwaken(ev.targetVoterId);
          if (Sfx) Sfx.shieldCounter();
          showCutInBanner(ev.title, ev.detail, 'defender', '🛡️ COUNTER！');
          if (oppSide === 'manipulator') {
            triggerLiveAction('sulk', '「嘖！竟然剛好撞上清醒護盾…被反將一軍了！」', 3200);
          }
          break;
        }
        case 'polarization': {
          if (CitySim) CitySim.triggerBrawl(2);
          if (Sfx) Sfx.polarization();
          triggerScreenShake();
          showCutInBanner(ev.title, ev.detail, 'manipulator', '🔥 社會撕裂警報');
          break;
        }
        case 'trap_jackpot': {
          if (CitySim) CitySim.triggerBrawl(2);
          if (Sfx) Sfx.explosion();
          triggerScreenShake();
          showCutInBanner(ev.title, ev.detail, 'manipulator', '🎣 JACKPOT！');
          if (oppSide === 'manipulator') {
            triggerLiveAction('taunt', '「哈哈哈哈！上鉤了！竟然自己刪掉市民抱怨！」', 3600);
          } else {
            triggerLiveAction('sulk', '「糟了…那居然是真實市民心聲，民調要反彈了…」', 3600);
          }
          break;
        }
        case 'explosion': {
          if (CitySim) CitySim.triggerHypnosis(ev.targetVoterId);
          if (Sfx) Sfx.explosion();
          triggerScreenShake();
          break;
        }
        case 'news': {
          if (Sfx) Sfx.newsBanner();
          showCutInBanner(ev.title, ev.detail, 'neutral', '📺 突發頭條新聞');
          break;
        }
        case 'bribe': {
          if (Sfx) Sfx.bribeCoins();
          showCutInBanner(ev.title, ev.detail, ev.side, '💸 賄選空頭支票');
          if (CitySim) CitySim.triggerHypnosis(ev.targetVoterId);
          break;
        }
        case 'mud_attack': {
          if (Sfx) Sfx.mudSlap();
          triggerScreenShake();
          if (CitySim) CitySim.triggerBrawl(2);
          showCutInBanner(ev.title, ev.detail, ev.side, '💩 人身攻擊抹黑');
          break;
        }
        case 'gavel': {
          if (Sfx) Sfx.gavelStrike();
          triggerScreenShake();
          showCutInBanner(ev.title, ev.detail, ev.side, '🏛️ 憲政機關特權');
          break;
        }
        case 'arrest': {
          if (Sfx) Sfx.policeSiren();
          triggerScreenShake();
          showCutInBanner(ev.title, ev.detail, 'defender', '🚓 檢調出動執法');
          if (oppSide === 'manipulator') {
            triggerLiveAction('sulk', '「可惡…檢調居然真的查過來了！！」', 3400);
          }
          break;
        }
        case 'dirt_backlash': {
          if (Sfx) { Sfx.mudSlap(); Sfx.crowdArgue(); }
          triggerScreenShake();
          if (CitySim) CitySim.triggerBrawl(2);
          showCutInBanner(ev.title, ev.detail, ev.side, '🤢 選風髒汙反噬！');
          break;
        }
        default:
          break;
      }
    });
  }

  function triggerOppAnim(animType, emoteChar) {
    const actor = document.getElementById('opp-actor-box');
    const emote = document.getElementById('opp-emote');
    if (!actor || !emote) return;
    actor.classList.remove('opp-casting', 'opp-shaken');
    void actor.offsetWidth;
    actor.classList.add(animType === 'shaken' ? 'opp-shaken' : 'opp-casting');
    emote.textContent = emoteChar || '⚡';
    emote.classList.remove('hidden');
    if (animType === 'casting') {
      triggerLiveAction('cast', null, 1300);
    } else if (animType === 'shaken') {
      triggerLiveAction('sulk', null, 2000);
    }
    clearTimeout(actor._emoteTimer);
    actor._emoteTimer = setTimeout(() => {
      emote.classList.add('hidden');
      actor.classList.remove('opp-casting', 'opp-shaken');
    }, 1050);
  }

  function updateSpeechBubble(side, card) {
    if (!card) return;
    const text = CARD_QUIPS[card.id] || `「啟動戰術：${card.name}！」`;
    if (side === 'manipulator') {
      state.atkSpeech = text;
    } else {
      state.defSpeech = text;
    }
  }

  function setVoterReaction(voterId, text, mood, anim, durationMs) {
    if (!voterId) return;
    state.voterReactions[voterId] = {
      text,
      mood: mood || 'shock',
      anim: anim || 'shocked',
      expiresAt: Date.now() + (durationMs || 4600)
    };
  }

  function triggerTrustChatter(trust) {
    const pub = getCurrentPublicState();
    if (!pub) return;
    const pool =
      trust < 40
        ? { list: LOW_TRUST_CHATTER, mood: 'anti' }
        : trust >= 70
        ? { list: HIGH_TRUST_CHATTER, mood: 'aware' }
        : { list: MID_TRUST_CHATTER, mood: 'shock' };

    const available = pub.voters.filter((v) => {
      const r = state.voterReactions[v.id];
      return !r || Date.now() > r.expiresAt;
    });
    if (available.length === 0) return;

    const pickCount = trust < 40 || trust >= 70 ? Math.min(2, available.length) : 1;
    for (let i = 0; i < pickCount; i++) {
      const idx = Math.floor(Math.random() * available.length);
      const v = available.splice(idx, 1)[0];
      const line = pool.list[Math.floor(Math.random() * pool.list.length)];
      state.voterReactions[v.id] = {
        text: line,
        mood: pool.mood,
        anim: '',
        expiresAt: Date.now() + 7000
      };
    }
  }

  function applyCardReaction(side, card, targetId, outcomeMsg, isHiddenTrack) {
    const viewer = getViewerSide();
    const isOppAction = side !== viewer;
    if (isOppAction) {
      triggerOppAnim('casting', side === 'manipulator' ? '⚡' : '🔍');
    } else if (card && (card.id === 'D02' || card.id === 'D03' || card.id === 'D04' || card.id === 'D12')) {
      triggerOppAnim('shaken', '💦');
    }

    if (isHiddenTrack) {
      if (Sfx) {
        if (isOppAction) Sfx.opponentCardPlay(side);
        else Sfx.cardPlay(side);
      }
      if (targetId) {
        setVoterReaction(targetId, '咦？群組突然出現一則怪貼文，是真的嗎…', 'shock', 'shocked');
      }
      return;
    }

    if (!card) return;
    if (Sfx) {
      if (isOppAction) Sfx.opponentCardPlay(side);
      else Sfx.cardPlay(side);
    }

    if (side === 'manipulator') {
      if (card.goesToTrack && targetId) {
        if (card.isLure) {
          setVoterReaction(targetId, '我們巷口施工真的拖太久了吧！', 'shock', 'shocked');
        } else {
          setVoterReaction(targetId, '咦？群組傳這個是真的嗎…好不安', 'shock', 'shocked');
        }
      } else if (card.id === 'M10' && targetId) {
        if (outcomeMsg.includes('清醒護盾')) {
          setVoterReaction(targetId, '辦證免還貸款？一聽就是詐騙把柄！', 'aware', 'happy');
        } else {
          setVoterReaction(targetId, '糟了…他們拿債據跟證件威脅我！', 'anti', 'shocked');
        }
      } else if (card.id === 'M07' && targetId) {
        setVoterReaction(targetId, '整天吵這個…乾脆別去投票了。', 'anti', 'shocked');
      } else if (card.id === 'M03' && targetId) {
        setVoterReaction(targetId, '追蹤的網紅最近怎麼一直轉發政治文？', 'shock', 'shocked');
      } else if (card.id === 'M08' || card.id === 'M13') {
        setVoterReaction('office', '物價跟意識形態吵不完，壓力好大…', 'shock', 'shocked');
        setVoterReaction('youth', '又在對立了，好煩不想投！', 'anti', 'shocked');
      } else if (card.id === 'M14' && targetId) {
        setVoterReaction(targetId, '難道真的要照耳語說的棄保嗎？', 'shock', 'shocked');
      } else if (card.id === 'M15' && targetId) {
        setVoterReaction(targetId, '地方樁腳好像在私下動搖了…', 'shock', 'shocked');
      } else if (card.id === 'M16') {
        setVoterReaction('rational', '兩邊互撞成這樣，理性討論空間沒了…', 'anti', 'shocked');
      } else if (card.id === 'M17' && targetId) {
        setVoterReaction(targetId, '只看到同溫層的貼文…越看越焦慮！', 'shock', 'shocked');
      } else if (card.id === 'M18' && targetId) {
        setVoterReaction(targetId, '留言區吵翻天了！到底是誰帶頭鬧事？！', 'anti', 'shocked');
      } else if (card.id === 'M19' && targetId) {
        setVoterReaction(targetId, '造勢晚會現場火氣超大！群眾都被點燃了！', 'anti', 'shocked');
      } else if (card.id === 'M21') {
        setVoterReaction('youth', '怎麼熱搜榜突然全被同一批貼文洗滿了？！', 'shock', 'shocked');
      } else if (card.id === 'M22' && targetId) {
        setVoterReaction(targetId, '聽說地下盤口風向變了，真的假的？', 'shock', 'shocked');
      } else if (card.id === 'M23' && targetId) {
        setVoterReaction(targetId, '真的要普發兩萬嗎？！有點心動耶…', 'shock', 'shocked');
      } else if (card.id === 'M24' && targetId) {
        setVoterReaction(targetId, '免費餐會跟禮品拿得好不好意思…', 'shock', 'shocked');
      } else if (card.id === 'M25' && targetId) {
        setVoterReaction(targetId, '罵人家長相與家人真的太難聽了吧！', 'anti', 'shocked');
      } else if (card.id === 'IM_LEG' || card.id === 'IM_EXE' || card.id === 'IM_LOC' || card.id === 'IM_PRE') {
        setVoterReaction('rational', '居然動用公權力與法案強壓對手！', 'anti', 'shocked');
      } else if (card.id === 'M12') {
        const pubNow = getCurrentPublicState();
        if (pubNow) {
          pubNow.voters.forEach((v) => {
            setVoterReaction(v.id, '果然出事了！之前擔心的全是真的！', 'anti', 'shocked');
          });
        }
      }
    } else {
      if (card.id === 'D01' && targetId) {
        setVoterReaction(targetId, '學會這招心理防毒，假圖卡騙不到我！', 'aware', 'happy');
      } else if (card.id === 'D02') {
        if (outcomeMsg.includes('正常市民抱怨')) {
          setVoterReaction('rational', '原來是真實市民意見，還好有查證沒亂刪！', 'aware', 'happy');
        } else {
          setVoterReaction('rational', 'SIFT 查完出處就破案了，大家別亂傳！', 'aware', 'happy');
        }
      } else if (card.id === 'D03') {
        if (outcomeMsg.includes('無效')) {
          setVoterReaction('rational', '這不是假訊息耶，不要亂貼查核圖卡！', 'anti', 'shocked');
        } else {
          setVoterReaction('office', '看到澄清圖卡了，差點被騙！', 'aware', 'happy');
        }
      } else if (card.id === 'D04') {
        setVoterReaction('youth', '抓到背後異常協同網了！別看那些洗版號！', 'aware', 'happy');
      } else if (card.id === 'D05' && targetId) {
        setVoterReaction(targetId, '看過統計數據跟常識就安心多了！', 'aware', 'happy');
      } else if (card.id === 'D06') {
        setVoterReaction('office', '財政收支攤開來講清楚，確實比較放心！', 'aware', 'happy');
      } else if (card.id === 'D07' && targetId) {
        setVoterReaction(targetId, '原來如此～我把這張正確圖轉給親友看！', 'aware', 'happy');
      } else if (card.id === 'D08') {
        setVoterReaction('rational', '有錯就公開更正，這樣的團隊才值得信賴！', 'aware', 'happy');
      } else if (card.id === 'D09' && targetId) {
        setVoterReaction(targetId, '有吹哨保護通道，我終於不用怕威脅了！', 'aware', 'happy');
      } else if ((card.id === 'D10' || card.id === 'D16') && targetId) {
        setVoterReaction(targetId, '這項政見有講到我們心坎裡，願意支持！', 'aware', 'happy');
      } else if (card.id === 'D12') {
        if (outcomeMsg.includes('獵巫反彈')) {
          setVoterReaction('rational', '只是抱怨路沒鋪好幹嘛強拆？！太離譜！', 'anti', 'shocked');
          setVoterReaction('youth', '亂刪市民貼文貼標籤，太失望了！', 'anti', 'shocked');
        } else {
          setVoterReaction('rational', '高危假訊息拆掉了，但程序還是得透明啊。', 'shock', 'shocked');
        }
      } else if (card.id === 'D13') {
        setVoterReaction('youth', '終於看到具體城市願景而不是口水戰！', 'aware', 'happy');
      } else if (card.id === 'D14') {
        setVoterReaction('grassroots', '親自走進宮廟跟鄰里說明，最有誠意！', 'aware', 'happy');
        setVoterReaction('elder', '面對面講清楚，我們老人家才聽得懂啦！', 'aware', 'happy');
      } else if (card.id === 'D17') {
        setVoterReaction('office', '萬人廣場政見會氣氛超正向！', 'aware', 'happy');
        setVoterReaction('rational', '看到這麼多理性市民聚集，安心多了！', 'aware', 'happy');
      } else if (card.id === 'D18' && targetId) {
        setVoterReaction(targetId, '看完直播識讀教學，腦袋瞬間清醒！', 'aware', 'happy');
      } else if (card.id === 'D19') {
        setVoterReaction('rational', '在引爆前夕精準拆彈！太漂亮了！', 'aware', 'happy');
      } else if (card.id === 'D20') {
        setVoterReaction('office', '各派系坐下來圓桌對話，火氣終於降下來了。', 'aware', 'happy');
      } else if (card.id === 'D21') {
        setVoterReaction('rational', 'AI 鑑定把幕後暗樁貼文一次揭露出來了！', 'aware', 'happy');
      } else if (card.id === 'D22' && targetId) {
        setVoterReaction(targetId, '掃街車跟直播雙管齊下，很有感！', 'aware', 'happy');
      } else if (card.id === 'D23' && targetId) {
        setVoterReaction(targetId, '算完財政預算才知道發兩萬根本畫大餅！', 'aware', 'happy');
      } else if (card.id === 'D24') {
        setVoterReaction('grassroots', '檢舉賄選重罰！大家不要再拿走路工了！', 'aware', 'happy');
      } else if (card.id === 'D25' && targetId) {
        setVoterReaction(targetId, '兩位候選人都互相揭黑料了，火藥味好重…', 'shock', 'shocked');
      } else if (card.id === 'D26') {
        setVoterReaction('rational', '公開帳目承諾不抹黑，選風終於清流一點！', 'aware', 'happy');
      } else if (card.id === 'ID_LEG' || card.id === 'ID_EXE' || card.id === 'ID_LOC' || card.id === 'ID_PRE') {
        setVoterReaction('office', '終於看到公權力依法抓假消息、保護市民！', 'aware', 'happy');
      }
    }
  }

  function syncNewExplosionsFromLogs(pubOverride) {
    const pub = pubOverride || getCurrentPublicState();
    if (!pub) return;
    const logs = pub.logs;
    const newCount = logs.length - state.prevLogCount;
    if (newCount > 0) {
      const freshLogs = logs.slice(0, newCount);
      let explodedNow = false;
      freshLogs.forEach((line) => {
        if (line.includes('【輿論引爆】')) {
          explodedNow = true;
          state.recentExplosions.unshift(line);
          // 找出受引爆影響的選民給他震驚氣泡
          pub.voters.forEach((v) => {
            if (line.includes(v.name)) {
              setVoterReaction(v.id, '天啊！整個社群都在瘋傳這件事！', 'anti', 'shocked', 5500);
            }
          });
        } else if (line.includes('【跳電認知突變】')) {
          explodedNow = true;
          state.recentExplosions.unshift(line);
          pub.voters.forEach((v) => {
            if (line.includes(v.name)) {
              setVoterReaction(v.id, '停電了！跟之前傳的謠言一模一樣！', 'anti', 'shocked', 6000);
            }
          });
        }
      });
      if (state.recentExplosions.length > 2) {
        state.recentExplosions = state.recentExplosions.slice(0, 2);
      }
      if (explodedNow) {
        const box3 = document.getElementById('track-stage-3-box');
        if (box3) {
          box3.classList.remove('boom-flash');
          void box3.offsetWidth;
          box3.classList.add('boom-flash');
        }
        const viewer = getViewerSide();
        if (viewer === 'defender') triggerOppAnim('casting', '💥');
      }
    }
    state.prevLogCount = logs.length;
  }

  function startCampaignStage(run) {
    if (!Campaign || !run) return;
    if (Sfx) Sfx.unlock();
    setupModal.classList.add('hidden');
    resultModal.classList.add('hidden');
    handoffModal.classList.add('hidden');
    if (campaignHubModal) campaignHubModal.classList.add('hidden');

    state.mode = 'campaign';
    state.campaignRun = run;
    run.status = 'playing';
    Campaign.saveRun(run);

    const opts = Campaign.buildStageEngineOptions(run);
    state.aiProfileId = opts.aiProfileId;
    state.aiDifficulty = opts.aiDifficulty;
    state.remoteState = null;
    state.engine = new GameEngine(opts);
    state.selectedHandIdx = null;
    state.aiBusy = false;
    state.prevStances = {};
    state.prevLogCount = state.engine.logs.length;
    state.recentExplosions = [];
    state.voterReactions = {};
    state.engine.voters.forEach((v) => {
      state.prevStances[v.id] = v.stance;
    });
    pickRandomOpponents();
    state.live = { forceMood: null, forcedUntil: 0, lastAutoMood: 'idle' };
    triggerTrustChatter(state.engine.trust);
    if (CitySim) CitySim.resetEntities();
    renderWingTabs();
    render();
    checkAndRunAiTurn();
  }

  function renderCampaignHub() {
    if (!Campaign || !state.campaignRun) return;
    const run = state.campaignRun;
    const hub = run.pendingHub || {};
    const curStage = Campaign.CAMPAIGN_STAGES[run.stageIndex] || Campaign.CAMPAIGN_STAGES[0];
    const nextStage = Campaign.CAMPAIGN_STAGES[run.stageIndex + 1] || curStage;

    const titleEl = document.getElementById('campaign-hub-title');
    const subEl = document.getElementById('campaign-hub-sub');
    const fundsEl = document.getElementById('campaign-hub-funds');
    const nextBtn = document.getElementById('campaign-hub-next-btn');
    const skipBtn = document.getElementById('hub-skip-reward-btn');

    if (titleEl) titleEl.textContent = `🏛️ 競選總部整備室（已通過：${curStage.officeLabel}選舉）`;
    if (subEl) subEl.textContent = `本戰賺得 +${hub.earnedFunds || 0} 獻金｜下一站：${nextStage.title}`;
    if (fundsEl) fundsEl.textContent = `💰 政治獻金：${run.funds}`;
    if (nextBtn) nextBtn.textContent = `🚀 出征 ${nextStage.title}`;
    if (skipBtn) skipBtn.disabled = !!hub.rewardPicked;

    const routeEl = document.getElementById('campaign-hub-route');
    if (routeEl) {
      routeEl.innerHTML = '';
      Campaign.CAMPAIGN_STAGES.forEach((st, idx) => {
        const div = document.createElement('div');
        div.className =
          'hub-route-step' +
          (idx <= run.stageIndex ? ' done' : idx === run.stageIndex + 1 ? ' current' : '');
        div.textContent = `${idx <= run.stageIndex ? '✅ ' : idx === run.stageIndex + 1 ? '🎯 ' : ''}${st.officeLabel}（${st.maxTurns}回）`;
        routeEl.appendChild(div);
      });
    }

    const rewardEl = document.getElementById('campaign-hub-reward');
    if (rewardEl) {
      rewardEl.innerHTML = '';
      if (hub.rewardPicked) {
        rewardEl.innerHTML = '<div style="grid-column:1/-1;color:#99f6e4;font-weight:800;">✅ 本關戰利品已領取完成！</div>';
      } else {
        (hub.rewardChoices || []).forEach((c, idx) => {
          const box = document.createElement('div');
          box.className = 'hub-choice-card';
          box.innerHTML = `
            <div>
              <strong>${c.name}</strong>
              <div style="color:#fbbf24;font-weight:800;margin:2px 0;">費用 ${c.cost} AP｜${c.code}</div>
              <div style="color:#cbd5e1;line-height:1.35;">${c.description}</div>
            </div>
            <button type="button" class="btn-primary" style="padding:6px 10px;font-size:12px;">加入牌庫</button>
          `;
          box.querySelector('button').addEventListener('click', () => {
            Campaign.pickRewardCard(run, idx);
            if (Sfx) Sfx.click();
            renderCampaignHub();
          });
          rewardEl.appendChild(box);
        });
      }
    }

    const eventEl = document.getElementById('campaign-hub-event');
    if (eventEl) {
      const ev = Campaign.CAMPAIGN_EVENTS.find((e) => e.id === hub.eventId);
      if (!ev) {
        eventEl.innerHTML = '<div style="color:var(--text-muted);">本回合風平浪靜，可專心整理牌組。</div>';
      } else if (hub.eventResolved) {
        eventEl.innerHTML = `
          <div><strong>${ev.title}</strong></div>
          <div style="margin-top:8px;color:#99f6e4;font-weight:800;">✅ 結果：${hub.eventOutcome}</div>
        `;
      } else {
        eventEl.innerHTML = `
          <div><strong>${ev.title}</strong></div>
          <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0;">${ev.desc}</p>
          <div class="hub-event-choices"></div>
        `;
        const chWrap = eventEl.querySelector('.hub-event-choices');
        ev.choices.forEach((ch, cIdx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn-secondary';
          btn.style.textAlign = 'left';
          btn.textContent = ch.label;
          if (ch.requiresFunds && run.funds < ch.requiresFunds) btn.disabled = true;
          btn.addEventListener('click', () => {
            const res = Campaign.resolveEventChoice(run, cIdx);
            if (res.ok) {
              if (Sfx) Sfx.click();
              renderCampaignHub();
            }
          });
          chWrap.appendChild(btn);
        });
      }
    }

    const ownedTxt = document.getElementById('hub-owned-relics-txt');
    if (ownedTxt) {
      ownedTxt.textContent =
        run.relicIds.length === 0
          ? '尚無幕僚'
          : run.relicIds
              .map((rid) => {
                const r = Campaign.CAMPAIGN_RELICS.find((x) => x.id === rid);
                return r ? `${r.icon}${r.name}` : rid;
              })
              .join('、');
    }

    const relicGrid = document.getElementById('campaign-hub-relics');
    if (relicGrid) {
      relicGrid.innerHTML = '';
      if (!hub.shopRelics || hub.shopRelics.length === 0) {
        relicGrid.innerHTML = '<div style="grid-column:1/-1;color:var(--text-muted);">本輪幕僚名額已招募完畢。</div>';
      } else {
        hub.shopRelics.forEach((rel) => {
          const box = document.createElement('div');
          box.className = 'hub-choice-card';
          box.innerHTML = `
            <div>
              <strong>${rel.icon} ${rel.name}</strong>
              <div style="color:#fbbf24;font-weight:800;margin:2px 0;">招募費：${rel.cost} 獻金</div>
              <div style="color:#cbd5e1;line-height:1.35;">${rel.desc}</div>
            </div>
            <button type="button" class="btn-secondary" style="padding:6px 10px;font-size:12px;">招募幕僚（💰${rel.cost}）</button>
          `;
          const btn = box.querySelector('button');
          if (run.funds < rel.cost) btn.disabled = true;
          btn.addEventListener('click', () => {
            const res = Campaign.buyRelic(run, rel.id);
            if (res.ok) {
              if (Sfx) Sfx.click();
              renderCampaignHub();
            }
          });
          relicGrid.appendChild(box);
        });
      }
    }

    const deckCountEl = document.getElementById('hub-deck-count');
    if (deckCountEl) deckCountEl.textContent = String(run.deck.length);

    const deckGrid = document.getElementById('campaign-hub-deck');
    if (deckGrid) {
      deckGrid.innerHTML = '';
      run.deck.forEach((card) => {
        const item = document.createElement('div');
        item.className = 'hub-deck-item' + (card.upgraded ? ' upgraded' : '');
        item.innerHTML = `
          <div>
            <div style="display:flex;justify-content:space-between;gap:4px;">
              <strong>${card.name}</strong>
              <span style="color:#fbbf24;font-weight:900;">${card.cost}AP</span>
            </div>
            <div style="color:#cbd5e1;font-size:11.5px;margin-top:3px;line-height:1.3;">${card.description}</div>
          </div>
          <div class="hub-deck-actions">
            <button type="button" class="hub-mini-btn upg-btn">${card.upgraded ? '已升級' : `⬆️ 升級 (${run.upgradeCost})`}</button>
            <button type="button" class="hub-mini-btn rem-btn">🗑️ 移除 (${run.removeCost})</button>
          </div>
        `;
        const upgBtn = item.querySelector('.upg-btn');
        const remBtn = item.querySelector('.rem-btn');
        if (card.upgraded || run.funds < (run.upgradeCost || 60)) upgBtn.disabled = true;
        if (run.deck.length <= 6 || run.funds < (run.removeCost || 50)) remBtn.disabled = true;
        upgBtn.addEventListener('click', () => {
          if (Campaign.upgradeDeckCard(run, card.uid).ok) {
            if (Sfx) Sfx.click();
            renderCampaignHub();
          }
        });
        remBtn.addEventListener('click', () => {
          if (Campaign.removeDeckCard(run, card.uid).ok) {
            if (Sfx) Sfx.click();
            renderCampaignHub();
          }
        });
        deckGrid.appendChild(item);
      });
    }
  }

  function startNewGame() {
    if (state.mode === 'online') return;
    if (state.mode === 'campaign' && Campaign) {
      const freshRun = Campaign.createRun(state.campaignSide);
      Campaign.saveRun(freshRun);
      startCampaignStage(freshRun);
      return;
    }
    if (Sfx) Sfx.unlock();
    setupModal.classList.add('hidden');
    resultModal.classList.add('hidden');
    handoffModal.classList.add('hidden');
    state.remoteState = null;
    state.engine = new GameEngine({
      cityId: state.cityId,
      institutions: getInstitutionsPayload()
    });
    state.selectedHandIdx = null;
    state.aiBusy = false;
    state.prevStances = {};
    state.prevLogCount = state.engine.logs.length;
    state.recentExplosions = [];
    state.voterReactions = {};
    state.engine.voters.forEach((v) => {
      state.prevStances[v.id] = v.stance;
    });
    pickRandomOpponents();
    state.live = { forceMood: null, forcedUntil: 0, lastAutoMood: 'idle' };
    triggerTrustChatter(state.engine.trust);
    if (CitySim) CitySim.resetEntities();
    renderWingTabs();
    render();
    checkAndRunAiTurn();
  }

  function checkAndRunAiTurn() {
    if (!state.engine || state.engine.gameOver) return;
    const active = state.engine.activeSide;
    const shouldAiAct =
      (state.mode === '1p-def' && active === 'manipulator') ||
      (state.mode === '1p-atk' && active === 'defender') ||
      (state.mode === 'campaign' && state.campaignRun && active !== state.campaignRun.playerSide);

    if (!shouldAiAct) return;

    state.aiBusy = true;
    render();

    const stepDelay = 950;
    function stepAi() {
      if (!state.engine || state.engine.gameOver) {
        state.aiBusy = false;
        render();
        return;
      }
      const move = GameAI.pickBestAction(state.engine, active, state.aiProfileId, state.aiDifficulty);
      if (move) {
        const res = state.engine.playCard(active, move.handIndex, move.targetId);
        if (res.ok) {
          updateSpeechBubble(active, res.card);
          applyCardReaction(active, res.card, move.targetId, res.message);
          processFxEvents(res.fxEvents, state.engine.getPublicState(getViewerSide()));
        }
        syncNewExplosionsFromLogs();
        render();
        setTimeout(stepAi, stepDelay);
      } else {
        setTimeout(() => {
          state.aiBusy = false;
          const endRes = state.engine.endSideTurn();
          syncNewExplosionsFromLogs();
          triggerTrustChatter(state.engine.trust);
          if (endRes.fxEvents) {
            processFxEvents(endRes.fxEvents, state.engine.getPublicState(getViewerSide()));
          }
          render();
          if (endRes.gameOver) {
            showResultModal();
          } else {
            checkAndRunAiTurn();
          }
        }, 550);
      }
    }

    setTimeout(stepAi, 620);
  }

  function handleEndTurn() {
    if (!isHumanTurn()) return;
    state.selectedHandIdx = null;

    if (state.mode === 'online') {
      if (state.online.client) {
        state.online.actionPending = true;
        render();
        state.online.client.endTurn();
      }
      return;
    }

    const res = state.engine.endSideTurn();
    syncNewExplosionsFromLogs();
    triggerTrustChatter(state.engine.trust);
    if (res.fxEvents) {
      processFxEvents(res.fxEvents, state.engine.getPublicState(getViewerSide()));
    }

    if (res.gameOver) {
      render();
      showResultModal();
      return;
    }

    if (state.mode === '2p') {
      const nextName = state.engine.activeSide === 'manipulator' ? '暗線操盤手（操弄方）' : '公民防禦方';
      document.getElementById('handoff-title').textContent = `請交由「${nextName}」坐上主桌`;
      document.getElementById('handoff-desc').textContent = `第 ${state.engine.turn} 回合｜確認對手已移開視線後再按按鈕查看手牌。`;
      handoffModal.classList.remove('hidden');
    }

    render();
    checkAndRunAiTurn();
  }

  function handleCardClick(handIndex) {
    if (!isHumanTurn()) return;
    const pub = getCurrentPublicState();
    if (!pub) return;
    const viewer = getViewerSide();
    const card = pub.players[viewer].hand[handIndex];
    const effectiveCost =
      viewer === 'defender' && pub.nextDefCostDiscount > 0
        ? Math.max(0, card.cost - pub.nextDefCostDiscount)
        : card ? card.cost : 0;
    if (!card || pub.players[viewer].ap < effectiveCost) return;

    if (card.targetType === 'none') {
      state.selectedHandIdx = null;
      if (state.mode === 'online') {
        if (state.online.client) {
          state.online.actionPending = true;
          render();
          state.online.client.playCard(handIndex, null);
        }
        return;
      }

      const res = state.engine.playCard(viewer, handIndex, null);
      if (res.ok) {
        updateSpeechBubble(viewer, res.card);
        applyCardReaction(viewer, res.card, null, res.message);
        processFxEvents(res.fxEvents, state.engine.getPublicState(viewer));
        syncNewExplosionsFromLogs();
      }
      render();
      return;
    }

    if (card.targetType === 'track' && pub.track.length === 0) {
      return;
    }

    if (state.selectedHandIdx === handIndex) {
      state.selectedHandIdx = null;
    } else {
      state.selectedHandIdx = handIndex;
    }
    render();
  }

  function handleTargetClick(targetType, targetId) {
    if (!isHumanTurn() || state.selectedHandIdx === null) return;
    const pub = getCurrentPublicState();
    if (!pub) return;
    const viewer = getViewerSide();
    const card = pub.players[viewer].hand[state.selectedHandIdx];
    if (!card || card.targetType !== targetType) return;

    const handIdx = state.selectedHandIdx;
    state.selectedHandIdx = null;

    if (state.mode === 'online') {
      if (state.online.client) {
        state.online.actionPending = true;
        render();
        state.online.client.playCard(handIdx, targetId);
      }
      return;
    }

    const res = state.engine.playCard(viewer, handIdx, targetId);
    if (res.ok) {
      updateSpeechBubble(viewer, res.card);
      applyCardReaction(viewer, res.card, targetId, res.message);
      processFxEvents(res.fxEvents, state.engine.getPublicState(viewer));
      syncNewExplosionsFromLogs();
      render();
    }
  }

  function showResultModal() {
    const pub = getCurrentPublicState();
    if (!pub) return;
    const votes = pub.votes;
    const winSide = pub.winner;
    const titleEl = document.getElementById('result-title');
    const summaryEl = document.getElementById('result-summary');
    const tbody = document.getElementById('result-tbody');

    const playAgainBtn = document.getElementById('play-again-btn');
    state.pendingNextCampaignHub = false;
    if (playAgainBtn) playAgainBtn.textContent = '返回大廳 / 開新局';

    const city = pub.city;
    if (state.mode === 'campaign' && state.campaignRun && Campaign) {
      const run = state.campaignRun;
      const won = winSide === run.playerSide;
      if (won) {
        const campRes = Campaign.completeStageVictory(run, votes, pub.dirt);
        if (campRes.finishedCampaign) {
          titleEl.textContent = `👑 選戰之路全破！榮登總統府寶座！`;
          titleEl.style.color = 'var(--amber-ink)';
          summaryEl.textContent = `歷經 4 關大選最終以 ${votes.defVotes} vs ${votes.atkVotes} 票奪冠！累積 ${run.relicIds.length} 位幕僚、構築 ${run.deck.length} 張牌庫！`;
          Campaign.clearRun();
          state.campaignRun = null;
        } else {
          const curSt = Campaign.CAMPAIGN_STAGES[run.stageIndex] || Campaign.CAMPAIGN_STAGES[0];
          titleEl.textContent = `🏆 贏得 ${curSt.title}！`;
          titleEl.style.color = 'var(--def-ink)';
          summaryEl.textContent = `本關賺得 +${campRes.earnedFunds} 政治獻金（總計 ${run.funds}）！防禦方 ${votes.defVotes} 票 vs 操弄方 ${votes.atkVotes} 票`;
          state.pendingNextCampaignHub = true;
          if (playAgainBtn) {
            playAgainBtn.textContent = `🏛️ 進入競選總部整備（前往第 ${run.stageIndex + 2} 關）`;
          }
        }
      } else {
        const curSt = Campaign.CAMPAIGN_STAGES[run.stageIndex] || Campaign.CAMPAIGN_STAGES[0];
        titleEl.textContent = `💔 止步於 ${curSt.title}`;
        titleEl.style.color = 'var(--atk-ink)';
        summaryEl.textContent = `防禦方 ${votes.defVotes} 票 vs 操弄方 ${votes.atkVotes} 票｜本輪選戰之路挑戰結束，可返回大廳重抽流派再戰！`;
        Campaign.clearRun();
        state.campaignRun = null;
      }
    } else if (winSide === 'defender') {
      titleEl.textContent = `最終開票：透明防禦方守住${city.name}！`;
      titleEl.style.color = 'var(--def-ink)';
      summaryEl.textContent = `防禦方 ${votes.defVotes} 票 vs 操弄方 ${votes.atkVotes} 票（棄權未投 ${votes.abstainVotes} 票｜信任存摺 ${pub.trust}）`;
    } else {
      titleEl.textContent = `最終開票：認知操弄方贏得${city.name}${city.officeTitle}選戰！`;
      titleEl.style.color = 'var(--atk-ink)';
      summaryEl.textContent = `防禦方 ${votes.defVotes} 票 vs 操弄方 ${votes.atkVotes} 票（棄權未投 ${votes.abstainVotes} 票｜信任存摺 ${pub.trust}）`;
    }

    tbody.innerHTML = '';
    votes.breakdown.forEach((b) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${b.name}</strong></td>
        <td>${b.effectiveVotes} / ${b.baseVotes}</td>
        <td style="color: var(--atk-ink); font-weight: 800;">${b.atkVotes}</td>
        <td style="color: var(--def-ink); font-weight: 800;">${b.defVotes}</td>
        <td style="color: var(--paper-muted);">${b.abstainVotes}</td>
      `;
      tbody.appendChild(tr);
    });

    updateRematchUI();
    resultModal.classList.remove('hidden');
    if (Sfx) {
      const won = winSide === getViewerSide();
      Sfx.victory(won);
    }
  }

  function canTriggerComboPreview(card, pub, viewer) {
    if (!card || !pub) return false;
    const tags = pub.playedTags || [];
    const comboLv = pub.comboCount || 0;
    const polar = pub.polarization != null ? pub.polarization : 25;

    if (viewer === 'manipulator') {
      if (comboLv >= 1 && card.isHypnosis && (tags.includes('fog') || tags.includes('hypnosis'))) return true;
      if (comboLv >= 1 && polar >= 55 && card.tags && card.tags.includes('polarize')) return true;
      if (card.id === 'M12' && pub.voters.reduce((a, v) => a + (v.shield ? 0 : v.fog), 0) >= 3) return true;
      if (card.id === 'M19' && polar >= 50) return true;
      if (card.id === 'M17' && pub.voters.some((v) => v.fog > 0)) return true;
      if (card.id === 'M22' && pub.votes.atkVotes < pub.votes.defVotes) return true;
      return false;
    } else {
      if (card.tags && card.tags.includes('shield') && (tags.includes('factcheck') || pub.voters.some((v) => v.fog > 0))) return true;
      if (comboLv >= 1 && card.tags && (card.tags.includes('repair') || card.tags.includes('policy')) && (tags.includes('factcheck') || tags.includes('shield'))) return true;
      if (card.isRally && (pub.trust >= 70 || tags.includes('factcheck') || tags.includes('repair'))) return true;
      if ((card.id === 'D02' || card.id === 'D03' || card.id === 'D19') && pub.track.some((t) => t.stage === 2)) return true;
      if (card.id === 'D09' && pub.voters.some((v) => v.coerced)) return true;
      if (card.id === 'D22' && (tags.includes('factcheck') || tags.includes('repair'))) return true;
      return false;
    }
  }

  function render() {
    const pub = getCurrentPublicState();
    if (!pub) return;
    const viewer = getViewerSide();
    const oppSide = viewer === 'defender' ? 'manipulator' : 'defender';
    const humanCanAct = isHumanTurn();

    // 頂部 HUD
    document.getElementById('turn-badge').textContent = `第 ${pub.turn} / ${pub.maxTurns} 回合`;
    document.getElementById('city-badge').textContent = `202X ${pub.city.name}｜${pub.city.regionTag}`;

    const roomBadge = document.getElementById('room-badge');
    if (roomBadge) {
      if (state.mode === 'online' && state.online.roomCode) {
        roomBadge.classList.remove('hidden');
        if (!state.online.oppConnected) {
          roomBadge.className = 'room-badge offline-warn';
          roomBadge.textContent = `房號 ${state.online.roomCode}（對手斷線中）`;
        } else if (state.online.connStatus !== 'connected') {
          roomBadge.className = 'room-badge offline-warn';
          roomBadge.textContent = `房號 ${state.online.roomCode}（重連中…）`;
        } else {
          roomBadge.className = 'room-badge';
          roomBadge.textContent = `房號 ${state.online.roomCode}`;
        }
      } else {
        roomBadge.classList.add('hidden');
      }
    }

    const sideLabel = document.getElementById('active-side-label');
    sideLabel.className = 'side-indicator ' + pub.activeSide;
    if (pub.gameOver) {
      sideLabel.textContent = '開票結束';
    } else if (state.mode === 'online') {
      sideLabel.textContent =
        pub.activeSide === viewer
          ? `輪到你出牌！（${state.online.myNickname}）`
          : `等待 ${state.online.oppNickname} 行動…`;
    } else {
      sideLabel.textContent = pub.activeSide === viewer ? '輪到你出牌！' : '等待對家行動…';
    }

    document.getElementById('atk-vote-label').textContent = `抹黑候選人：${pub.votes.atkVotes} 票`;
    document.getElementById('abs-vote-label').textContent = `棄權：${pub.votes.abstainVotes}`;
    document.getElementById('def-vote-label').textContent = `陽光候選人：${pub.votes.defVotes} 票`;
    document.getElementById('bar-atk').style.width = `${pub.votes.atkVotes}%`;
    document.getElementById('bar-abs').style.width = `${pub.votes.abstainVotes}%`;
    document.getElementById('bar-def').style.width = `${pub.votes.defVotes}%`;

    const trustEl = document.getElementById('trust-pill');
    const trustStatusEl = document.getElementById('trust-status-tag');
    const trustFillEl = document.getElementById('trust-bar-fill');
    const trustMeterEl = document.getElementById('trust-meter');

    trustEl.textContent = `信任存摺：${pub.trust} / 100`;
    trustFillEl.style.width = `${pub.trust}%`;
    if (pub.trust >= 75) {
      trustEl.style.color = 'var(--def-ink)';
      trustFillEl.style.background = 'var(--def-ink)';
      trustStatusEl.textContent = '高公信紅利';
      trustStatusEl.className = 'trust-status-tag high';
    } else if (pub.trust < 30) {
      trustEl.style.color = 'var(--atk-ink)';
      trustFillEl.style.background = 'var(--atk-ink)';
      trustStatusEl.textContent = '公信危機！';
      trustStatusEl.className = 'trust-status-tag low';
    } else {
      trustEl.style.color = 'var(--paper-cream)';
      trustFillEl.style.background = 'var(--amber-ink)';
      trustStatusEl.textContent = '公信正常';
      trustStatusEl.className = 'trust-status-tag';
    }
    trustMeterEl.title = `【信任存摺：${pub.trust} / 100（開局 55）】\n• >= 75 高公信紅利：D05 科學闢謠、D10 有感政見額外 +1 立場\n• < 30 公信危機：D03 查核回復信任降為 +1，D06 透明簡報僅能拉動 1 個群體`;

    // 社會撕裂度量表
    const polarVal = pub.polarization != null ? pub.polarization : 25;
    const polarEl = document.getElementById('polar-pill');
    const polarTagEl = document.getElementById('polar-status-tag');
    const polarFillEl = document.getElementById('polar-bar-fill');
    const polarMeterEl = document.getElementById('polar-meter');
    if (polarEl && polarTagEl && polarFillEl) {
      polarEl.textContent = `社會撕裂：${polarVal} / 100`;
      polarFillEl.style.width = `${polarVal}%`;
      if (polarVal >= 75) {
        polarEl.style.color = 'var(--atk-ink)';
        polarFillEl.style.background = 'var(--atk-ink)';
        polarTagEl.textContent = '極度撕裂！';
        polarTagEl.className = 'trust-status-tag low';
      } else if (polarVal >= 45) {
        polarEl.style.color = 'var(--amber-ink)';
        polarFillEl.style.background = 'var(--amber-ink)';
        polarTagEl.textContent = '街頭吵架中';
        polarTagEl.className = 'trust-status-tag';
      } else if (polarVal <= 25) {
        polarEl.style.color = 'var(--def-ink)';
        polarFillEl.style.background = 'var(--def-ink)';
        polarTagEl.textContent = '公民和解';
        polarTagEl.className = 'trust-status-tag high';
      } else {
        polarEl.style.color = 'var(--paper-cream)';
        polarFillEl.style.background = 'var(--amber-ink)';
        polarTagEl.textContent = '對立平穩';
        polarTagEl.className = 'trust-status-tag';
      }
      if (polarMeterEl) {
        polarMeterEl.title = `【社會撕裂度：${polarVal} / 100（開局 25）】\n• >= 45：城市街頭紅藍 NPC 面對面互嗆吵架\n• >= 75：【🔥 社會大撕裂】理性派 +1 冷感、操弄方抽 1 牌\n• <= 25：【🌈 公民大和解】防禦方信任 +8、全場清 1 層霧氣`;
      }
    }

    // 四大憲政機關控制權橫條
    const instBar = document.getElementById('institutions-bar');
    if (instBar && pub.institutions && CardsData.INSTITUTIONS) {
      instBar.innerHTML = '';
      CardsData.INSTITUTIONS.forEach((inst) => {
        const owner = pub.institutions[inst.id] || 'neutral';
        const pill = document.createElement('span');
        pill.className = `inst-pill owner-${owner}`;
        const ownerTxt = owner === 'defender' ? '☀️ 陽光方掌控' : owner === 'manipulator' ? '🎭 抹黑方掌控' : '⚖️ 中立';
        pill.textContent = `${inst.icon} ${inst.name}：${ownerTxt}`;
        pill.title = inst.desc;
        instBar.appendChild(pill);
      });
    }

    // 選戰之路關卡與幕僚遺物條
    const campBar = document.getElementById('campaign-hud-bar');
    if (campBar) {
      if (pub.campaign && Campaign) {
        campBar.classList.remove('hidden');
        const relicPills = (pub.campaign.relicIds || [])
          .map((rid) => {
            const rel = Campaign.CAMPAIGN_RELICS.find((r) => r.id === rid);
            return rel
              ? `<span class="campaign-relic-pill" title="${rel.desc}">${rel.icon} ${rel.name}</span>`
              : '';
          })
          .join('');
        const bossHtml = pub.campaign.bossName
          ? `<span class="campaign-boss-pill" title="${pub.campaign.bossDesc || ''}">👑 Boss：${pub.campaign.bossName}</span>`
          : '';
        campBar.innerHTML = `<span>🏆 ${pub.campaign.stageTitle}</span>${bossHtml}${relicPills || '<span style="color:var(--text-muted);">幕僚：無（過關後招募）</span>'}`;
      } else {
        campBar.classList.add('hidden');
        campBar.innerHTML = '';
      }
    }

    const banner = document.getElementById('event-banner');
    if (pub.turnEvent) {
      banner.classList.remove('hidden');
      banner.innerHTML = `<strong>${pub.turnEvent.title}</strong> — ${pub.turnEvent.desc}`;
    } else {
      banner.classList.add('hidden');
    }

    // 對家 2D Live 多動作動態席位（依優勢/劣勢/出招自動切換立繪與語錄）
    const oppSeat = document.getElementById('opponent-seat');
    const oppActorBox = document.getElementById('opp-actor-box');
    const oppPersona = state.oppPersona[oppSide];
    const oppInfo = pub.players[oppSide];
    const myTotalVotes = viewer === 'defender' ? pub.votes.defVotes : pub.votes.atkVotes;
    const oppTotalVotes = viewer === 'defender' ? pub.votes.atkVotes : pub.votes.defVotes;
    const voteDiff = oppTotalVotes - myTotalVotes;

    let activeMood = 'idle';
    if (Date.now() < state.live.forcedUntil && state.live.forceMood) {
      activeMood = state.live.forceMood;
    } else if (voteDiff >= 6) {
      activeMood = 'taunt';
      if (state.live.lastAutoMood !== 'taunt') {
        const lines = MOOD_LINES[oppSide].taunt;
        const line = lines[Math.floor(Math.random() * lines.length)];
        if (oppSide === 'manipulator') state.atkSpeech = line;
        else state.defSpeech = line;
      }
      state.live.lastAutoMood = 'taunt';
    } else if (voteDiff <= -6) {
      activeMood = 'sulk';
      if (state.live.lastAutoMood !== 'sulk') {
        const lines = MOOD_LINES[oppSide].sulk;
        const line = lines[Math.floor(Math.random() * lines.length)];
        if (oppSide === 'manipulator') state.atkSpeech = line;
        else state.defSpeech = line;
      }
      state.live.lastAutoMood = 'sulk';
    } else {
      state.live.lastAutoMood = 'idle';
    }

    oppSeat.className =
      'opponent-stage side-' + oppSide + (pub.activeSide === oppSide && !pub.gameOver ? ' opp-acting' : '');
    if (oppActorBox) {
      oppActorBox.classList.remove('mood-idle', 'mood-taunt', 'mood-sulk', 'mood-cast');
      oppActorBox.classList.add('mood-' + activeMood);
    }

    const avatarImg = document.getElementById('opp-avatar');
    const oppAvatarCfg = getAvatarConfigForSide(oppSide, viewer);
    let targetSrc = oppPersona[activeMood] || oppPersona.avatar;
    if (StarMaker && oppAvatarCfg && oppAvatarCfg.mode !== 'badge_only') {
      targetSrc = StarMaker.getSpriteUrl(oppAvatarCfg, oppSide, activeMood, (readyUrl) => {
        if (avatarImg) avatarImg.src = readyUrl;
      });
    }
    if (avatarImg.getAttribute('src') !== targetSrc) {
      avatarImg.src = targetSrc;
    }

    const oppBadgeEl = document.getElementById('opp-badge-avatar');
    if (oppBadgeEl && StarMaker) {
      const badgeSrc = StarMaker.getFaceBadgeUrl(oppAvatarCfg, oppSide);
      if (oppBadgeEl.getAttribute('src') !== badgeSrc) oppBadgeEl.src = badgeSrc;
    }

    const oppDirt = pub.dirt ? pub.dirt[oppSide] || 0 : 0;
    const oppDirtPill = document.getElementById('opp-dirt-pill');
    const oppDirtFill = document.getElementById('opp-dirt-fill');
    const oppDirtMeter = document.getElementById('opp-dirt-meter');
    if (oppDirtPill) oppDirtPill.textContent = `💩 對手髒汙值：${oppDirt} / 100`;
    if (oppDirtFill) oppDirtFill.style.width = `${oppDirt}%`;
    if (oppDirtMeter) {
      oppDirtMeter.title = `【對手髒汙值：${oppDirt} / 100】\n• >= 50：拖累社會信任 -6、撕裂 +6\n• >= 75：引發選民公憤反噬倒戈！`;
    }

    const moodBadgeEl = document.getElementById('opp-mood-badge');
    const moodFxEl = document.getElementById('opp-mood-fx');
    const oppSeatBadge = document.getElementById('opp-seat-badge');
    if (oppSeatBadge && pub.roles) {
      const oppRole = pub.roles[oppSide] || 'opposition';
      oppSeatBadge.className = 'seat-role-badge ' + (oppRole === 'incumbent' ? 'seat-incumbent' : 'seat-opposition');
      const office =
        pub.campaign && pub.campaign.officeLabel
          ? pub.campaign.officeLabel
          : pub.city
          ? `${pub.city.name}${pub.city.officeTitle}`
          : '市長';
      oppSeatBadge.textContent = oppRole === 'incumbent' ? `👑 現任${office}` : '🔥 在野黨挑戰者';
    }
    if (moodBadgeEl) {
      moodBadgeEl.className = 'opp-mood-badge ' + activeMood;
      moodBadgeEl.textContent =
        activeMood === 'taunt'
          ? '😏 優勢嘲諷中'
          : activeMood === 'sulk'
          ? '💢 劣勢生悶氣'
          : activeMood === 'cast'
          ? '⚡ 發動戰術中'
          : '👀 觀察局勢';
    }
    if (moodFxEl) {
      renderSideMoodFx(moodFxEl, activeMood);
    }

    const comboStandee = document.getElementById('combo-counter-card');
    if (comboStandee) {
      if ((pub.comboCount || 0) >= 2) {
        comboStandee.classList.remove('hidden');
        comboStandee.textContent = `CHAIN x${pub.comboCount}`;
      } else {
        comboStandee.classList.add('hidden');
      }
    }
    const oppPresetName =
      StarMaker && oppAvatarCfg && oppAvatarCfg.starId && !oppAvatarCfg.faceDataUrl
        ? StarMaker.getPreset(oppAvatarCfg.starId).name
        : oppPersona.name;
    document.getElementById('opp-name').textContent =
      state.mode === 'online' ? `${oppPresetName}｜${state.online.oppNickname}` : oppPresetName;

    const profileObj = CardsData.AI_PROFILES.find((p) => p.id === state.aiProfileId);
    document.getElementById('opp-role-tag').textContent =
      state.mode === 'online'
        ? state.online.oppConnected
          ? `連線對手｜${state.online.isPublicMatch ? '公開快速配對' : '好友房號對戰'}`
          : '⚠️ 對手暫時斷線，等待重連中…'
        : oppSide === 'manipulator' && state.mode === '1p-def' && profileObj
        ? `抹黑候選人・${profileObj.name}`
        : oppPersona.role;
    document.getElementById('opp-ap-pill').textContent = `AP ${oppInfo.ap}/${oppInfo.maxAp}`;
    document.getElementById('opp-speech').textContent = oppSide === 'manipulator' ? state.atkSpeech : state.defSpeech;

    const backsWrap = document.getElementById('opp-hand-backs');
    backsWrap.innerHTML = '';
    for (let i = 0; i < oppInfo.handCount; i++) {
      const b = document.createElement('span');
      b.className = 'mini-card-back';
      backsWrap.appendChild(b);
    }

    // 城市陣營方向標籤
    const topZone = document.getElementById('top-zone-label');
    const bottomZone = document.getElementById('bottom-zone-label');
    const diorama = document.getElementById('city-diorama');
    if (viewer === 'defender') {
      topZone.textContent = '▲ 對家陣營區（操弄方領地）';
      topZone.className = 'city-zone-label top-zone';
      bottomZone.textContent = '▼ 我方陣營區（把棋子拉回下方即贏得選民！）';
      bottomZone.className = 'city-zone-label bottom-zone';
      diorama.classList.remove('flipped-sides');
    } else {
      topZone.textContent = '▲ 對家陣營區（政治家防守區）';
      topZone.className = 'city-zone-label top-zone as-defender-opp';
      bottomZone.textContent = '▼ 我方陣營區（把棋子拉近下方即拉攏選民！）';
      bottomZone.className = 'city-zone-label bottom-zone as-manipulator-self';
      diorama.classList.add('flipped-sides');
    }

    const activePlayer = pub.players[viewer];
    const selectedCard =
      humanCanAct && state.selectedHandIdx !== null ? activePlayer.hand[state.selectedHandIdx] : null;

    if (CitySim) {
      CitySim.updateWorldState(pub, viewer, !!(selectedCard && selectedCard.targetType === 'voter'));
    }

    // 橫向 1 -> 2 -> 3 💥 謠言擴散進度軌
    const s1 = document.getElementById('track-stage-1');
    const s2 = document.getElementById('track-stage-2');
    const s3 = document.getElementById('track-stage-3');
    s1.innerHTML = '';
    s2.innerHTML = '';
    s3.innerHTML = '';

    pub.track.forEach((item) => {
      const div = document.createElement('div');
      const isTarget = selectedCard && selectedCard.targetType === 'track';
      div.className = 'track-card' + (isTarget ? ' targetable' : '');
      const pillClass = item.stage === 1 ? 'p1' : 'p2';
      const pillText = item.stage === 1 ? '擴散 1/3｜剛萌芽' : '擴散 2/3｜下回必爆!';
      div.innerHTML = `
        <span class="track-progress-pill ${pillClass}">${pillText}</span>
        <div class="track-card-head">
          <span>${item.cardName} (${item.cardCode})</span>
          <span class="track-target-tag">→ ${item.targetVoterName}</span>
        </div>
        <div class="track-clue">${item.clueText}</div>
      `;
      if (isTarget) {
        div.addEventListener('click', () => handleTargetClick('track', item.uid));
      }
      if (item.stage === 1) s1.appendChild(div);
      else s2.appendChild(div);
    });
    if (s1.children.length === 0) s1.innerHTML = '<div class="track-empty-msg">尚無第 1 格貼文</div>';
    if (s2.children.length === 0) s2.innerHTML = '<div class="track-empty-msg">尚無第 2 格貼文（目前安全）</div>';

    if (state.recentExplosions.length > 0) {
      state.recentExplosions.forEach((line) => {
        const expEl = document.createElement('div');
        expEl.className = 'track-card exploded-card';
        expEl.innerHTML = `<div class="track-clue">💥 ${line}</div>`;
        s3.appendChild(expEl);
      });
    } else {
      s3.innerHTML = '<div class="track-empty-msg">尚未有貼文推進至第 3 格引爆</div>';
    }

    // 中央微型城市：5 顆選民西洋棋棋子走動＋即時反應＋信任自發小對話
    const chessStage = document.getElementById('city-chess-stage');
    const laneXs = [13, 31.5, 50, 68.5, 87];
    const now = Date.now();

    pub.voters.forEach((v, idx) => {
      const voteInfo = pub.votes.breakdown[idx];
      const isTarget = selectedCard && selectedCard.targetType === 'voter';
      const myStance = viewer === 'defender' ? v.stance : -v.stance;
      const finalTopPct = 47 + myStance * 5.6;

      const moved = state.prevStances[v.id] !== undefined && state.prevStances[v.id] !== v.stance;
      state.prevStances[v.id] = v.stance;

      let pieceEl = chessStage.querySelector(`[data-voter-id="${v.id}"]`);
      if (!pieceEl) {
        pieceEl = document.createElement('div');
        pieceEl.dataset.voterId = v.id;
        chessStage.appendChild(pieceEl);
      }

      const react = state.voterReactions[v.id];
      const activeReact = react && now < react.expiresAt ? react : null;
      const reactAnimClass = activeReact && activeReact.anim ? `react-${activeReact.anim}` : '';

      pieceEl.className = [
        'chess-piece',
        isTarget ? 'targetable' : '',
        moved ? 'just-moved' : '',
        reactAnimClass,
        v.shield ? 'has-shield' : '',
        v.fog > 0 ? 'has-fog' : '',
        v.coerced ? 'has-coerced' : '',
        v.apathy >= 2 ? 'high-apathy' : ''
      ]
        .filter(Boolean)
        .join(' ');
      pieceEl.style.left = `${laneXs[idx]}%`;
      pieceEl.style.top = `${finalTopPct}%`;
      pieceEl.title = `${v.name}｜${v.trait}`;

      let badgesHtml = '';
      if (v.shield) {
        badgesHtml += '<span class="mini-badge shield" title="【清醒護盾】抵擋下一次假訊息、把柄脅迫或霧氣引爆">護盾</span>';
      }
      if (v.fog > 0) {
        badgesHtml += `<span class="mini-badge fog" title="【懷疑霧氣 x${v.fog}】跳電事件或認知突變時引爆，每層扣 1 立場">霧x${v.fog}</span>`;
      }
      if (v.apathy > 0) {
        badgesHtml += `<span class="mini-badge apathy" title="【冷感棄權 x${v.apathy}】每層降低 25% 有效投票率">冷x${v.apathy}</span>`;
      }
      if (v.coerced) {
        badgesHtml += '<span class="mini-badge coerced" title="【受脅迫節點】操弄方每回合 +1 AP 且立場 -1，唯 D09 可解">把柄!</span>';
      }

      const stanceLabel = myStance > 0 ? `偏我 +${myStance}` : myStance < 0 ? `偏敵 ${myStance}` : '中立 0';
      const stanceColor = myStance > 0 ? 'var(--def-ink)' : myStance < 0 ? 'var(--atk-ink)' : 'var(--paper-cream)';
      const myVotes = viewer === 'defender' ? voteInfo.defVotes : voteInfo.atkVotes;
      const oppVotes = viewer === 'defender' ? voteInfo.atkVotes : voteInfo.defVotes;

      const bubbleHtml = activeReact
        ? `<div class="chess-bubble mood-${activeReact.mood}">${activeReact.text}</div>`
        : '';

      const sizeBadge =
        v.baseVotes >= 28
          ? '<span class="bloc-size-tag major" title="本區核心大票倉">🔥大票倉</span>'
          : v.baseVotes <= 11
          ? '<span class="bloc-size-tag minor" title="本區少數族群">小眾</span>'
          : '';

      pieceEl.innerHTML = `
        ${bubbleHtml}
        <div class="chess-figure-wrap">
          ${getVoterChessSvg(v.id, myStance)}
        </div>
        <div class="chess-plate">
          <div class="chess-plate-top">
            <span>${v.name}${sizeBadge}</span>
            <span class="chess-votes-mini">${voteInfo.effectiveVotes}/${v.baseVotes}</span>
          </div>
          <div class="chess-stance-mini">
            <span style="color: var(--def-ink);">我${myVotes}</span>
            <span style="color: ${stanceColor};">${stanceLabel}</span>
            <span style="color: var(--atk-ink);">敵${oppVotes}</span>
          </div>
          ${badgesHtml ? `<div class="chess-badges">${badgesHtml}</div>` : ''}
        </div>
      `;

      pieceEl.onclick = isTarget ? () => handleTargetClick('voter', v.id) : null;
    });

    // 右翼：我方氣泡、代表頭像、髒汙值與戰情電報
    const selfSideLabel = viewer === 'defender' ? '我方：陽光政見候選人' : '我方：抹黑選戰候選人';
    document.getElementById('self-role-tag').textContent =
      state.mode === 'online' ? `${selfSideLabel}｜${state.online.myNickname}` : selfSideLabel;
    const selfSeatBadge = document.getElementById('self-seat-badge');
    if (selfSeatBadge && pub.roles) {
      const myRole = pub.roles[viewer] || 'incumbent';
      selfSeatBadge.className = 'seat-role-badge ' + (myRole === 'incumbent' ? 'seat-incumbent' : 'seat-opposition');
      const office =
        pub.campaign && pub.campaign.officeLabel
          ? pub.campaign.officeLabel
          : pub.city
          ? `${pub.city.name}${pub.city.officeTitle}`
          : '市長';
      selfSeatBadge.textContent = myRole === 'incumbent' ? `👑 現任${office}` : '🔥 在野黨挑戰者';
    }

    const selfBadgeEl = document.getElementById('self-badge-avatar');
    if (selfBadgeEl && StarMaker) {
      const selfCfg = getAvatarConfigForSide(viewer, viewer);
      const selfBadgeSrc = StarMaker.getFaceBadgeUrl(selfCfg, viewer);
      if (selfBadgeEl.getAttribute('src') !== selfBadgeSrc) selfBadgeEl.src = selfBadgeSrc;
    }

    const selfDirt = pub.dirt ? pub.dirt[viewer] || 0 : 0;
    const selfDirtPill = document.getElementById('self-dirt-pill');
    const selfDirtFill = document.getElementById('self-dirt-fill');
    if (selfDirtPill) {
      selfDirtPill.textContent = `💩 我方髒汙值：${selfDirt} / 100（>=50 扣信任、>=75 反噬）`;
    }
    if (selfDirtFill) selfDirtFill.style.width = `${selfDirt}%`;

    renderWingTabs();
    document.getElementById('self-speech').textContent = viewer === 'defender' ? state.defSpeech : state.atkSpeech;
    document.getElementById('ap-display').textContent = `行動點數：${activePlayer.ap} / ${activePlayer.maxAp}`;

    const logList = document.getElementById('log-list');
    logList.innerHTML = '';
    pub.logs.forEach((line) => {
      const entry = document.createElement('div');
      entry.className = 'log-entry';
      entry.textContent = line;
      logList.appendChild(entry);
    });

    // 底部第一人稱扇形手牌
    document.getElementById('hand-owner-title').textContent =
      (viewer === 'manipulator' ? '抹黑候選人戰術手牌' : '陽光候選人政見手牌') + '（滑鼠滑上卡片發亮拉起）';

    const hintBar = document.getElementById('action-hint-bar');
    const cancelBtn = document.getElementById('cancel-select-btn');
    if (selectedCard) {
      hintBar.classList.remove('hidden');
      cancelBtn.classList.remove('hidden');
      hintBar.textContent =
        selectedCard.targetType === 'voter'
          ? `已拉起「${selectedCard.name}」— 請點擊城市裡發光的【選民棋子】！`
          : `已拉起「${selectedCard.name}」— 請點擊上方擴散軌的【謠言剪報】！`;
    } else {
      hintBar.classList.add('hidden');
      cancelBtn.classList.add('hidden');
    }

    const endBtn = document.getElementById('end-turn-btn');
    endBtn.disabled = !humanCanAct || pub.gameOver;
    if (state.mode === 'online') {
      endBtn.textContent = state.online.actionPending
        ? '同步中…'
        : !humanCanAct && !pub.gameOver
        ? '等待對手…'
        : '結束本回合';
    } else {
      endBtn.textContent = '結束本回合';
    }

    const handGrid = document.getElementById('hand-grid');
    handGrid.innerHTML = '';
    const count = activePlayer.hand.length;
    const oppSideKey = viewer === 'manipulator' ? 'defender' : 'manipulator';
    const oppDirtNow = (pub.dirt && pub.dirt[oppSideKey]) || 0;
    activePlayer.hand.forEach((card, idx) => {
      const noTrackTarget = card.targetType === 'track' && pub.track.length === 0;
      const effectiveCost =
        viewer === 'defender' && pub.nextDefCostDiscount > 0
          ? Math.max(0, card.cost - pub.nextDefCostDiscount)
          : card.cost;
      const isDiscounted = effectiveCost < card.cost;
      const disabled = !humanCanAct || activePlayer.ap < effectiveCost || noTrackTarget;
      const willCombo = canTriggerComboPreview(card, pub, viewer);
      const dirtBoostActive = card.dirtScale === 'opp' && oppDirtNow >= (card.dirtThreshold || 30);

      const offset = idx - (count - 1) / 2;
      const rot = offset * 4.5;
      const dropY = Math.abs(offset) * Math.abs(offset) * 5;

      const div = document.createElement('div');
      div.className =
        'hand-card ' +
        (viewer === 'manipulator' ? 'side-manipulator' : 'side-defender') +
        (card.isInstitution ? ' is-institution' : '') +
        (card.isRoleCard ? ` is-role-card role-${card.roleType || 'incumbent'}` : '') +
        (dirtBoostActive && !disabled ? ' dirt-boosted' : '') +
        (disabled ? ' disabled' : '') +
        (willCombo && !disabled ? ' can-combo' : '') +
        (state.selectedHandIdx === idx ? ' selected' : '');
      div.style.setProperty('--fan-rot', `${rot.toFixed(2)}deg`);
      div.style.setProperty('--fan-y', `${dropY.toFixed(1)}px`);
      div.style.setProperty('--fan-z', `${idx + 1}`);

      div.innerHTML = `
        <div>
          <div class="card-top">
            <div>
              <span class="card-code">${card.code}</span>
              ${card.isRoleCard ? `<span class="card-role-tag ${card.roleType || 'incumbent'}">${card.roleType === 'incumbent' ? '👑現任' : '🔥在野'}</span>` : ''}
              ${willCombo ? '<span class="card-combo-tag">⚡連鎖</span>' : ''}
              ${card.dirtGain ? `<span class="card-dirt-tag">💩+${card.dirtGain}</span>` : ''}
              ${card.oppDirtGain ? `<span class="card-opp-dirt-tag">🎯敵汙+${card.oppDirtGain}</span>` : ''}
              ${card.selfDirtDelta < 0 ? `<span class="card-clean-tag">🧼自汙${card.selfDirtDelta}</span>` : ''}
              ${card.dirtScale === 'opp' ? `<span class="card-dirt-boost${dirtBoostActive ? ' active' : ''}">${dirtBoostActive ? '🔥髒汙增幅!' : '💩髒汙增幅'}</span>` : ''}
            </div>
            <span class="card-cost${isDiscounted ? ' discounted' : ''}" title="${isDiscounted ? `原價 ${card.cost}，聯防減費為 ${effectiveCost}` : ''}">${effectiveCost}</span>
          </div>
          <div class="card-name">${card.name}</div>
          <div class="card-desc">${card.description}</div>
        </div>
        <div class="card-target-label">
          ${card.targetType === 'voter' ? '目標：城市選民棋子' : card.targetType === 'track' ? '目標：上方擴散剪報' : '點選立即全場生效'}
        </div>
      `;
      if (!disabled) {
        div.addEventListener('mouseenter', () => {
          if (Sfx) Sfx.hover();
        });
        div.addEventListener('click', () => handleCardClick(idx));
      }
      handGrid.appendChild(div);
    });
  }

  document.addEventListener('DOMContentLoaded', initSetupUI);
})();
