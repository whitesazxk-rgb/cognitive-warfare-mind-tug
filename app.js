(function () {
  'use strict';

  const {
    CardsData,
    GameEngine,
    GameAI,
    Campaign,
    OnlineClient,
    Sfx,
    CitySim,
    StarMaker,
    Live2DRig
  } = window.MindTug;

  const NICKNAME_STORAGE_KEY = 'mindtug_nickname_v2';
  const PHOTO_STORAGE_KEY = 'mindtug_custom_photo_v1';
  const SUNSHINE_NAME_KEY = 'mindtug_sunshine_name_v1';
  const SMEAR_NAME_KEY = 'mindtug_smear_name_v1';

  const TUTORIAL_SLIDES = [
    {
      title: '從基層里長打進市政府大位！',
      body: '歡迎來到政論對決現場！在「選戰之路」中，你將起手僅帶 10 張核心底牌，依序迎戰「里長 ➔ 議員 ➔ 立委 ➔ 市長」四道關卡！地方政府、立法院與行政院、總統府資源也會隨晉級逐關開放！',
      highlight: '💡 每一局勝利都能賺取「參選金」，用來抽隨機卡包擴充牌庫、購買幕僚與貼上卡片鍍層！'
    },
    {
      title: '政黨歸屬・家庭・學歷・人脈命盤',
      body: '每場對戰固定由「💚 綠黨（宅洋）」對決「💙 藍黨（鼠寶）」，並隨機抽出家庭（政治／富豪／角頭／普通人）、學歷與人脈網。普通人免疫特權抹黑且起手更清白！',
      highlight: '🃏 當你與對手恰好撞見對應或相同的背景時，將自動解鎖「互剋反制牌」與高爆發「同背景衝突牌」！'
    },
    {
      title: '預判敵方意圖 × 聲量倍率 × 詛咒＆能力',
      body: '對手頭頂會預告下動戰術（Slay the Spire 風格）！同回合連出多張牌會堆高「🔥 聲量倍率（x1.0～x3.0）」，達 x2.0 以上可額外推動立場！小心對手塞進你手裡的「☠️ 詛咒卡」，留手會扣信任加髒汙！',
      highlight: '⚡ 商店抽到的「永久能力卡」打出後整局每回合自動觸發，越早啟動收益越高！'
    },
    {
      title: '黃金／熱搜／玻璃鍍層 打造終極牌組',
      body: '每打贏一場選舉，記得在休整商店善用參選金：65 金抽隨機卡包、75 金為關鍵牌貼上「🔥 熱搜(+0.5倍率) / 💎 黃金(留手+15金) / ⚡ 玻璃(+1爆發且消耗)」，還能招募最多 4 位競選幕僚！',
      highlight: '🚀 準備好了嗎？現在就點選「開始選戰」抽出你的第一位候選人身份吧！'
    }
  ];

  const MOOD_QUIPS = {
    manipulator: {
      taunt: ['「這群選民的風向早就握在我手心了！」', '「再買幾張同溫層熱搜，看你怎麼拆彈！」'],
      sulk: ['「切…居然被你查核擋下來了！」', '「別得意太早，後面還有更猛的爆料…」'],
      cast: ['「快看這條獨家消息，全網都在轉傳囉！」', '「選舉嘛，先把對方形象打爛再說！」']
    },
    defender: {
      taunt: ['「事實與預算攤在陽光下，謠言自然破功！」', '「市民眼睛很雪亮，別再用空頭支票唬人！」'],
      sulk: ['「糟了…社會撕裂一直被拉高，大家冷靜！」', '「一定要守住關鍵票倉，絕不退讓！」'],
      cast: ['「SIFT 來源查核完畢！請看公開透明報告！」', '「乾淨選風＋實質政見，才是一座城市的未來！」']
    }
  };

  const state = {
    currentScreen: 'screen-home',
    mode: 'free', // 'story' | 'free' | 'online'
    charReturnScreen: 'screen-single-menu',
    selectedCharChoice: 'sunshine', // 'sunshine' | 'smear' | 'custom'
    customSide: 'defender',
    customPhotoUrl: '',
    sunshineName: '',
    smearName: '',
    customCandidateName: '',
    playerSide: 'defender',
    aiSide: 'manipulator',
    engine: null,
    campaignRun: null,
    aiDifficulty: 'tactical',
    aiProfileId: 'whisper_algorithm',
    selectedHandIdx: null,
    inspectingHandIdx: null,
    pendingTargetType: null,
    redrawMode: false,
    redrawSelected: [],
    aiTurnBusy: false,
    resultShown: false,
    oppMood: 'idle',
    oppSpeech: '「民意可是很現實的，準備接招吧！」',
    moodTimer: null,
    tutIndex: 0,
    audioUnlocked: false,
    onlineClient: null,
    onlineState: null,
    onlineLobby: null,
    onlineMeta: {
      roomCode: '',
      roomName: '',
      mySide: 'defender',
      myNickname: '',
      myChar: 'sunshine',
      oppChar: 'smear',
      oppNickname: '線上對手',
      myAvatar: null,
      oppAvatar: null
    },
    lobbyCharChoice: 'random',
    lobbyReady: false,
    unreadChat: 0,
    drawerTab: 'status',
    railInspectFilter: 'all',
    hubTool: 'coat',
    hubCoatType: 'hot'
  };

  const $ = (id) => document.getElementById(id);

  function showToast(msg, ms) {
    const el = $('mobile-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.classList.add('hidden');
    }, ms || 2600);
  }

  function unlockAudioOnce() {
    if (state.audioUnlocked) return;
    state.audioUnlocked = true;
    try {
      if (Sfx) {
        if (typeof Sfx.unlock === 'function') Sfx.unlock();
        if (typeof Sfx.isBgmEnabled === 'function' && Sfx.isBgmEnabled() && !Sfx.isMuted()) {
          Sfx.startBgm();
        }
      }
    } catch (_) {}
  }

  function syncAudioButtons() {
    const muteBtn = $('mute-btn');
    const bgmBtn = $('bgm-btn');
    if (Sfx && muteBtn) {
      muteBtn.textContent = Sfx.isMuted() ? '🔇' : '🔊';
      muteBtn.classList.toggle('active', !Sfx.isMuted());
    }
    if (Sfx && bgmBtn) {
      bgmBtn.textContent = Sfx.isBgmEnabled() ? '🎵 戰歌開' : '🎵 靜音';
      bgmBtn.classList.toggle('active', Sfx.isBgmEnabled() && !Sfx.isMuted());
    }
  }

  function switchScreen(screenId) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    const target = $(screenId);
    if (target) target.classList.add('active');
    state.currentScreen = screenId;
  }

  function getStoredNickname() {
    try {
      return localStorage.getItem(NICKNAME_STORAGE_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function saveNickname(val) {
    try {
      localStorage.setItem(NICKNAME_STORAGE_KEY, String(val || '').trim());
    } catch (_) {}
  }

  function loadCustomPhoto() {
    try {
      const saved = localStorage.getItem(PHOTO_STORAGE_KEY) || '';
      if (saved) {
        state.customPhotoUrl = saved;
        const img = $('custom-photo-preview-img');
        if (img) img.src = saved;
      }
    } catch (_) {}
  }

  function buildAvatarPayload() {
    if (state.selectedCharChoice === 'custom' && state.customPhotoUrl) {
      return {
        mode: 'photo',
        starId: state.customSide === 'manipulator' ? 'star-hao' : 'star-ming',
        faceDataUrl: state.customPhotoUrl
      };
    }
    return {
      mode: 'preset',
      starId: state.selectedCharChoice === 'smear' ? 'star-hao' : 'star-ming',
      faceDataUrl: ''
    };
  }

  function resolveLive2DSrc(charId, mood, onReady) {
    if (Live2DRig && typeof Live2DRig.getCutoutUrl === 'function') {
      return Live2DRig.getCutoutUrl(charId, mood || 'idle', onReady);
    }
    return charId === 'smear' ? 'assets/live2d/smear/idle.png' : 'assets/live2d/sunshine/idle.png';
  }

  function refreshHomeCutouts() {
    const smearEl = $('home-smear-img');
    const sunEl = $('home-sunshine-img');
    if (smearEl) smearEl.src = resolveLive2DSrc('smear', 'idle', (u) => { smearEl.src = u; });
    if (sunEl) sunEl.src = resolveLive2DSrc('sunshine', 'idle', (u) => { sunEl.src = u; });

    const cardSun = document.querySelector('#pick-char-sunshine img');
    const cardSmear = document.querySelector('#pick-char-smear img');
    if (cardSun) cardSun.src = resolveLive2DSrc('sunshine', 'idle', (u) => { cardSun.src = u; });
    if (cardSmear) cardSmear.src = resolveLive2DSrc('smear', 'idle', (u) => { cardSmear.src = u; });
  }

  function populateSelectors() {
    const cities = (CardsData && CardsData.TAIWAN_CITIES) || [];
    ['free-city-select', 'multi-city-select'].forEach((id) => {
      const sel = $(id);
      if (!sel) return;
      sel.innerHTML = '<option value="random">🎲 隨機台灣縣市</option>';
      cities.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = `${c.name}（${c.officeTitle}）`;
        sel.appendChild(opt);
      });
    });

    const rawSun = loadStorageValue(SUNSHINE_NAME_KEY);
    const rawSmear = loadStorageValue(SMEAR_NAME_KEY);
    const savedSun = rawSun === '林明軒' ? '' : rawSun;
    const savedSmear = rawSmear === '蔣致遠' ? '' : rawSmear;
    if (rawSun === '林明軒') saveStorageValue(SUNSHINE_NAME_KEY, '');
    if (rawSmear === '蔣致遠') saveStorageValue(SMEAR_NAME_KEY, '');

    state.sunshineName = savedSun;
    state.smearName = savedSmear;

    const sunInp = $('sunshine-name-input');
    const smearInp = $('smear-name-input');
    if (sunInp && savedSun) sunInp.value = savedSun;
    if (smearInp && savedSmear) smearInp.value = savedSmear;

    const rawNick = getStoredNickname();
    const savedName = rawNick === '林明軒' || rawNick === '蔣致遠' ? '' : rawNick;
    state.customCandidateName = savedName || savedSun;

    const nickInput = $('multi-nickname-input');
    if (nickInput) {
      nickInput.value = savedName || savedSun || `台灣選民${Math.floor(10 + Math.random() * 89)}`;
    }
    syncCandidateNameDisplays();
  }

  function loadStorageValue(key) {
    try {
      return localStorage.getItem(key) || '';
    } catch (_) {
      return '';
    }
  }

  function saveStorageValue(key, val) {
    try {
      const cleaned = String(val || '').trim();
      if (cleaned) localStorage.setItem(key, cleaned);
      else localStorage.removeItem(key);
    } catch (_) {}
  }

  function getCandidateName(side) {
    const isManip = side === 'manipulator';
    const inp = $(isManip ? 'smear-name-input' : 'sunshine-name-input');
    const raw = (inp && inp.value) || (isManip ? state.smearName : state.sunshineName) || '';
    const cleaned = String(raw).replace(/[\r\n\t]/g, ' ').trim().slice(0, 12);
    if (cleaned) return cleaned;
    return isManip ? '鼠寶' : '宅洋';
  }

  function getEffectivePlayerName(side) {
    return getCandidateName(side);
  }

  function syncCandidateNameDisplays() {
    const sunName = getCandidateName('defender');
    const smearName = getCandidateName('manipulator');
    if ($('home-sunshine-name')) $('home-sunshine-name').textContent = sunName;
    if ($('home-smear-name')) $('home-smear-name').textContent = smearName;
    if ($('char-sunshine-title')) $('char-sunshine-title').textContent = `${sunName}（陽光候選人）`;
    if ($('char-smear-title')) $('char-smear-title').textContent = `${smearName}（抹黑候選人）`;
    if ($('tut-sunshine-label')) $('tut-sunshine-label').textContent = sunName;
    if ($('tut-smear-label')) $('tut-smear-label').textContent = smearName;
    TUTORIAL_SLIDES[1].body = `每場對戰固定由「💚 綠黨（${sunName}）」對決「💙 藍黨（${smearName}）」，並隨機抽出家庭（政治／富豪／角頭／普通人）、學歷與人脈網。普通人免疫特權抹黑且起手更清白！`;
  }

  function refreshCampaignResumePanel() {
    const panel = $('campaign-resume-panel');
    const sum = $('campaign-resume-summary');
    if (!panel || !Campaign) return;
    const saved = Campaign.loadRun();
    if (!saved || saved.status === 'won') {
      panel.classList.add('hidden');
      return;
    }
    const stage = Campaign.CAMPAIGN_STAGES[saved.stageIndex] || Campaign.CAMPAIGN_STAGES[0];
    const sideLabel = saved.playerSide === 'defender' ? '☀️ 陽光政見' : '🎭 抹黑選戰';
    const cName = saved.playerName ? `「${saved.playerName}」` : '';
    sum.textContent = `進度：${cName}第 ${saved.stageIndex + 1}/4 關【${stage.officeLabel}】｜${sideLabel}｜💰 參選金 ${saved.funds}`;
    panel.classList.remove('hidden');
  }

  function selectCharCard(choice) {
    state.selectedCharChoice = choice;
    document.querySelectorAll('.char-pick-card').forEach((el) => {
      el.classList.toggle('selected', el.dataset.char === choice);
    });
    if (choice === 'sunshine') state.playerSide = 'defender';
    else if (choice === 'smear') state.playerSide = 'manipulator';
    else state.playerSide = state.customSide;
    state.aiSide = state.playerSide === 'defender' ? 'manipulator' : 'defender';
  }

  function renderTutorialSlide() {
    const s = TUTORIAL_SLIDES[state.tutIndex] || TUTORIAL_SLIDES[0];
    $('tut-step-pill').textContent = `教學 ${state.tutIndex + 1} / ${TUTORIAL_SLIDES.length}`;
    $('tut-title').textContent = s.title;
    $('tut-body').textContent = s.body;
    $('tut-highlight').textContent = s.highlight;
    $('tut-prev-btn').disabled = state.tutIndex === 0;
    $('tut-next-btn').textContent =
      state.tutIndex >= TUTORIAL_SLIDES.length - 1 ? '進入首場選舉 ▶' : '下一頁 ▶';

    const dots = $('tut-dots');
    dots.innerHTML = '';
    for (let i = 0; i < TUTORIAL_SLIDES.length; i++) {
      const d = document.createElement('span');
      d.className = 'tut-dot' + (i === state.tutIndex ? ' active' : '');
      dots.appendChild(d);
    }

    const leftImg = document.querySelector('.tut-avatar-box.left img');
    const rightImg = document.querySelector('.tut-avatar-box.right img');
    const sunMood = state.tutIndex === 2 ? 'sulk' : 'taunt';
    const smearMood = state.tutIndex === 1 ? 'taunt' : state.tutIndex === 3 ? 'sulk' : 'cast';
    if (leftImg) leftImg.src = resolveLive2DSrc('sunshine', sunMood, (u) => { leftImg.src = u; });
    if (rightImg) rightImg.src = resolveLive2DSrc('smear', smearMood, (u) => { rightImg.src = u; });
  }

  function buildFreeInstitutionsConfig(preset) {
    if (preset === 'all_neutral') {
      return { legislative: 'neutral', executive: 'neutral', local: 'neutral', presidential: 'neutral' };
    }
    if (preset === 'defender_fav') {
      return { legislative: 'defender', executive: 'neutral', local: 'defender', presidential: 'neutral' };
    }
    if (preset === 'manipulator_fav') {
      return { legislative: 'neutral', executive: 'manipulator', local: 'manipulator', presidential: 'neutral' };
    }
    return 'random';
  }

  function startNewStoryAfterChar() {
    const charId = state.selectedCharChoice === 'smear' ? 'smear' : 'sunshine';
    const names = {
      defender: getCandidateName('defender'),
      manipulator: getCandidateName('manipulator')
    };
    state.campaignRun = Campaign.createRun(state.playerSide, charId, names);
    state.tutIndex = 0;
    renderTutorialSlide();
    switchScreen('screen-tutorial');
  }

  function launchStoryStageMatch() {
    if (!state.campaignRun) return;
    const opts = Campaign.buildStageEngineOptions(state.campaignRun);
    state.mode = 'story';
    state.playerSide = state.campaignRun.playerSide;
    state.aiSide = state.playerSide === 'defender' ? 'manipulator' : 'defender';
    state.aiDifficulty = opts.aiDifficulty || 'tactical';
    state.aiProfileId = CardsData.AI_PROFILES[state.campaignRun.stageIndex % CardsData.AI_PROFILES.length].id;
    state.resultShown = false;
    state.selectedHandIdx = null;
    state.pendingTargetType = null;
    state.engine = new GameEngine(opts);
    showProfileRevealScreen();
  }

  function launchFreeMatch() {
    state.mode = 'free';
    state.aiSide = state.playerSide === 'defender' ? 'manipulator' : 'defender';
    state.aiDifficulty = ($('free-diff-select') && $('free-diff-select').value) || 'tactical';
    state.aiProfileId = CardsData.AI_PROFILES[Math.floor(Math.random() * CardsData.AI_PROFILES.length)].id;
    state.resultShown = false;
    state.selectedHandIdx = null;
    state.pendingTargetType = null;
    const cityId = ($('free-city-select') && $('free-city-select').value) || 'random';
    const instPreset = ($('free-inst-select') && $('free-inst-select').value) || 'random';
    state.engine = new GameEngine({
      cityId,
      institutions: buildFreeInstitutionsConfig(instPreset),
      playerNames: {
        defender: getCandidateName('defender'),
        manipulator: getCandidateName('manipulator')
      }
    });
    showProfileRevealScreen();
  }

  function formatProfileSheetHtml(label, side, profile, roleCode, displayName) {
    const pObj = CardsData.PARTIES || {};
    const fObj = CardsData.FAMILY_BACKGROUNDS || {};
    const eObj = CardsData.EDUCATION_BACKGROUNDS || {};
    const nObj = CardsData.NETWORK_BACKGROUNDS || {};
    const partyDef = pObj[profile.party] || pObj.green || { id: 'green', name: '綠黨', icon: '💚' };
    const famDef = fObj[profile.family] || fObj.ordinary || { id: 'ordinary', name: '普通素人', icon: '🌱', desc: '清白素人' };
    const eduDef = eObj[profile.education] || eObj.practical || { id: 'practical', name: '基層實務', icon: '🔧' };
    const netDef = nObj[profile.network] || nObj.solo || { id: 'solo', name: '清廉獨行', icon: '🧭' };
    const sideTitle = side === 'defender' ? '☀️ 陽光政見' : '🎭 抹黑選戰';
    const titleStr = displayName ? `${displayName}（${sideTitle}）` : `${sideTitle}候選人`;
    const roleLabel = roleCode === 'incumbent' ? '👑 現任執政者' : '🔥 在野挑戰者';

    return `
      <div class="profile-sheet-head">
        <strong>${label}｜${titleStr}</strong>
        <span class="party-badge ${partyDef.id}">${partyDef.icon} ${partyDef.name}・${roleLabel}</span>
      </div>
      <div class="profile-traits-grid">
        <div class="trait-chip"><small>家庭背景</small><strong>${famDef.icon} ${famDef.name}</strong></div>
        <div class="trait-chip"><small>學經歷</small><strong>${eduDef.icon} ${eduDef.name}</strong></div>
        <div class="trait-chip"><small>核心人脈</small><strong>${netDef.icon} ${netDef.name}</strong></div>
        <div class="trait-chip"><small>特殊庇佑</small><strong>${famDef.id === 'ordinary' ? '✅ 免疫特權抹黑' : String(famDef.desc || '').slice(0, 14) + '…'}</strong></div>
      </div>
    `;
  }

  function showProfileRevealScreen() {
    const pub = getActivePublicState();
    if (!pub || !pub.profiles) {
      enterBattleScreen();
      return;
    }
    const mySide = state.playerSide;
    const oppSide = mySide === 'defender' ? 'manipulator' : 'defender';
    const banner = $('reveal-stage-banner');
    if (state.mode === 'story' && state.campaignRun) {
      const stage = Campaign.CAMPAIGN_STAGES[state.campaignRun.stageIndex] || Campaign.CAMPAIGN_STAGES[0];
      banner.textContent = `${stage.title}｜${stage.officeLabel}選戰（${pub.city ? pub.city.name : ''}）`;
    } else {
      banner.textContent = `自由對局｜${pub.city ? pub.city.name : '台灣縣市'}（${pub.city ? pub.city.officeTitle : '市長'}）`;
    }

    const myDisplayName =
      (pub.players && pub.players[mySide] && pub.players[mySide].name) ||
      (state.mode === 'online' ? state.onlineMeta.myNickname : getCandidateName(mySide));
    const oppDisplayName =
      (pub.players && pub.players[oppSide] && pub.players[oppSide].name) ||
      (state.mode === 'online' ? state.onlineMeta.oppNickname : getCandidateName(oppSide));

    $('reveal-self-card').innerHTML = formatProfileSheetHtml('我方角色', mySide, pub.profiles[mySide], pub.roles[mySide], myDisplayName);
    $('reveal-opp-card').innerHTML = formatProfileSheetHtml('本場對手', oppSide, pub.profiles[oppSide], pub.roles[oppSide], oppDisplayName);

    const dynEl = $('reveal-dynamic-list');
    dynEl.innerHTML = '';
    const sum = pub.dynamicCardSummary || { manipulator: [], defender: [] };
    const myDyn = sum[mySide] || [];
    const oppDyn = sum[oppSide] || [];

    if (myDyn.length === 0 && oppDyn.length === 0) {
      dynEl.innerHTML = '<span class="dyn-chip">雙方皆以清廉平民底牌公平對決！（普通人信任／防汙加持）</span>';
    } else {
      myDyn.forEach((c) => {
        const chip = document.createElement('span');
        chip.className = 'dyn-chip';
        const label = typeof c === 'string' ? c : c.name || '';
        chip.textContent = `我方：${label}`;
        dynEl.appendChild(chip);
      });
      oppDyn.forEach((c) => {
        const chip = document.createElement('span');
        chip.className = 'dyn-chip';
        chip.style.borderColor = 'rgba(244, 63, 94, 0.45)';
        const label = typeof c === 'string' ? c : c.name || '';
        chip.textContent = `敵方：${label}`;
        dynEl.appendChild(chip);
      });
    }
    switchScreen('screen-profile-reveal');
  }

  function enterBattleScreen() {
    switchScreen('screen-battle');
    if (CitySim && typeof CitySim.init === 'function') {
      CitySim.init({
        npcLayer: $('city-npc-layer'),
        fxLayer: $('city-fx-layer'),
        plazaStage: $('city-plaza-stage'),
        chessStage: $('city-chess-stage')
      });
    }
    setOppMood('idle', '「選戰正式鳴槍，來看看誰能帶動全場風向！」');
    renderBattle();

    const pub = getActivePublicState();
    if (state.mode !== 'online' && pub && !pub.gameOver && pub.activeSide === state.aiSide) {
      scheduleAiTurn();
    }
  }

  function getActivePublicState() {
    if (state.mode === 'online') return state.onlineState;
    return state.engine ? state.engine.getPublicState(state.playerSide) : null;
  }

  function setOppMood(mood, speech) {
    state.oppMood = mood || 'idle';
    if (speech) state.oppSpeech = speech;
    clearTimeout(state.moodTimer);
    if (mood && mood !== 'idle') {
      state.moodTimer = setTimeout(() => {
        state.oppMood = 'idle';
        updateOppAvatarDisplay();
      }, 2400);
    }
    updateOppAvatarDisplay();
  }

  function updateOppAvatarDisplay() {
    const img = $('opp-live-img');
    const moodFloater = $('opp-side-mood');
    const speechEl = $('opp-speech-bubble');
    if (speechEl) speechEl.textContent = state.oppSpeech || '';

    const oppSide = state.playerSide === 'defender' ? 'manipulator' : 'defender';
    const oppAvatar = state.mode === 'online' ? state.onlineMeta.oppAvatar : null;

    if (oppAvatar && oppAvatar.mode === 'photo' && oppAvatar.faceDataUrl && img) {
      img.classList.add('photo-face');
      img.src = oppAvatar.faceDataUrl;
      if (moodFloater) {
        moodFloater.classList.remove('hidden');
        moodFloater.textContent =
          state.oppMood === 'taunt' ? '😏' : state.oppMood === 'sulk' ? '😡' : state.oppMood === 'cast' ? '⚡' : '🙂';
      }
      return;
    }

    if (moodFloater) moodFloater.classList.add('hidden');
    if (!img) return;
    img.classList.remove('photo-face');

    const charId =
      state.mode === 'online'
        ? state.onlineMeta.oppChar || (oppSide === 'smear' ? 'smear' : 'sunshine')
        : oppSide === 'manipulator'
        ? 'smear'
        : 'sunshine';

    let rigMood = 'idle';
    if (charId === 'sunshine') {
      if (state.oppMood === 'sulk') rigMood = 'shock';
      else if (state.oppMood === 'taunt' || state.oppMood === 'cast') rigMood = 'glasses';
    } else {
      if (state.oppMood === 'sulk') rigMood = 'serious';
      else if (state.oppMood === 'taunt') rigMood = 'wink';
      else if (state.oppMood === 'cast') rigMood = 'ok';
    }
    img.src = resolveLive2DSrc(charId, rigMood, (u) => { img.src = u; });
  }

  function updateSelfAvatarDisplay() {
    const badge = $('self-live-badge');
    if (!badge) return;
    if (state.selectedCharChoice === 'custom' && state.customPhotoUrl) {
      badge.src = state.customPhotoUrl;
      return;
    }
    const charId = state.playerSide === 'manipulator' ? 'smear' : 'sunshine';
    badge.src = resolveLive2DSrc(charId, 'idle', (u) => { badge.src = u; });
  }

  function reactToEvents(pub) {
    if (!pub || !Array.isArray(pub.lastEvents)) return;
    pub.lastEvents.forEach((ev) => {
      if (ev.kind === 'hypnosis') {
        if (CitySim) CitySim.triggerHypnosis(ev.targetVoterId);
        if (Sfx) Sfx.hypnosis();
      } else if (ev.kind === 'awaken') {
        if (CitySim) CitySim.triggerAwaken(ev.targetVoterId);
        if (Sfx) Sfx.shieldCounter();
      } else if (ev.kind === 'brawl') {
        if (CitySim) CitySim.triggerBrawl(2);
        if (Sfx) Sfx.polarization();
      } else if (ev.kind === 'rally') {
        if (CitySim) CitySim.triggerRally(ev.side, pub.city ? pub.city.name : '本市', ev.title);
        if (Sfx) Sfx.rallyCrowd();
      } else if (ev.kind === 'bribe') {
        if (Sfx) Sfx.bribeCoins();
      } else if (ev.kind === 'mud') {
        if (Sfx) Sfx.mudSlap();
      } else if (ev.kind === 'gavel') {
        if (Sfx) Sfx.gavelStrike();
      } else if (ev.kind === 'siren') {
        if (Sfx) Sfx.policeSiren();
      } else if (ev.kind === 'explosion') {
        if (Sfx) Sfx.explosion();
      }
    });
  }

  function renderBattle() {
    const pub = getActivePublicState();
    if (!pub) return;

    const mySide = state.playerSide;
    const oppSide = mySide === 'defender' ? 'manipulator' : 'defender';
    const isMyTurn = !pub.gameOver && pub.activeSide === mySide;

    // 1. 頂部 HUD
    const TIER_MAP = {
      village: '里長選戰',
      council: '議員選戰',
      legislator: '立委選戰',
      mayor: '市長選戰'
    };
    $('hud-turn').textContent = `第 ${pub.turn}/${pub.maxTurns} 回`;
    const tierText = pub.officeTier ? TIER_MAP[pub.officeTier] || pub.officeTier : '';
    const tierBadge = tierText ? `【${tierText}】` : '';
    $('hud-city').textContent = `${pub.city ? pub.city.name : ''}${tierBadge}`;

    const hypeVal = Number((pub.hypeMult && pub.hypeMult[mySide]) || 1.0);
    const hypeEl = $('hud-hype');
    hypeEl.textContent = `🔥 x${hypeVal.toFixed(1)}`;
    hypeEl.classList.toggle('overdrive', hypeVal >= 2.0);

    const neuVotes = pub.votes.abstainVotes != null ? pub.votes.abstainVotes : pub.votes.neuVotes || 0;
    const totalVotes = Math.max(1, (pub.votes.atkVotes || 0) + neuVotes + (pub.votes.defVotes || 0));
    $('hud-atk-votes').textContent = `${pub.votes.atkVotes} 票`;
    $('hud-def-votes').textContent = `${pub.votes.defVotes} 票`;
    $('vote-fill-atk').style.width = `${(pub.votes.atkVotes / totalVotes) * 100}%`;
    $('vote-fill-neu').style.width = `${(neuVotes / totalVotes) * 100}%`;
    $('vote-fill-def').style.width = `${(pub.votes.defVotes / totalVotes) * 100}%`;

    $('hud-trust').textContent = `🛡️ 信任 ${pub.trust}`;
    $('hud-polar').textContent = `⚡ 撕裂 ${pub.polarization}`;
    $('hud-undecided').textContent = `❔ 觀望 ${neuVotes}`;

    const turnOwner = $('hud-active-side');
    turnOwner.textContent = pub.gameOver ? '對局結束' : isMyTurn ? '輪到你出牌' : '對手思考中';
    turnOwner.classList.toggle('enemy', !isMyTurn);

    // 2. 對手資訊與意圖
    const oppPlayerObj = pub.players && pub.players[oppSide];
    const oppCharName =
      (oppPlayerObj && oppPlayerObj.name) ||
      (oppSide === 'manipulator' ? '鼠寶（抹黑方）' : '宅洋（陽光方）');
    $('opp-name').textContent =
      state.mode === 'online' ? `${state.onlineMeta.oppNickname || oppCharName}` : oppCharName;

    const oppProfile = pub.profiles && pub.profiles[oppSide];
    const oppParty = (oppProfile && oppProfile.party) || (oppSide === 'manipulator' ? 'blue' : 'green');
    const oppPartyBadge = $('opp-party-badge');
    oppPartyBadge.className = `party-badge ${oppParty}`;
    oppPartyBadge.textContent = oppParty === 'green' ? '💚 綠黨' : '💙 藍黨';
    $('opp-office-badge').textContent =
      pub.roles && pub.roles[oppSide] === 'incumbent' ? '👑 現任執政者' : '🔥 在野挑戰者';

    const oppDirt = (pub.dirt && pub.dirt[oppSide]) || 0;
    $('opp-dirt-text').textContent = `💩 髒汙 ${oppDirt}`;
    $('opp-dirt-fill').style.width = `${Math.min(100, oppDirt)}%`;

    if (state.mode !== 'online' && state.engine && GameAI && typeof GameAI.previewIntent === 'function') {
      const intent = GameAI.previewIntent(state.engine, oppSide, state.aiProfileId, state.aiDifficulty);
      $('opp-intent-icon').textContent = intent.icon || '🎯';
      $('opp-intent-label').textContent = intent.label || '盤算戰略中';
      $('opp-intent-detail').textContent = intent.detail || '';
    } else {
      $('opp-intent-icon').textContent = isMyTurn ? '👀' : '⚡';
      $('opp-intent-label').textContent = isMyTurn ? '連線對手觀戰中' : '連線對手正在操作…';
      $('opp-intent-detail').textContent = isMyTurn ? '把握行動點奪下關鍵票倉' : '請稍候對手出牌或結束回合';
    }

    updateOppAvatarDisplay();
    updateSelfAvatarDisplay();

    // 3. 4 格幕僚遺物條 + 永久能力
    const relicBar = $('battle-relic-bar');
    relicBar.innerHTML = '';
    const ownedRelics =
      (pub.campaign && Array.isArray(pub.campaign.relicIds) ? pub.campaign.relicIds : null) ||
      (state.mode === 'story' && state.campaignRun ? state.campaignRun.relicIds : []) ||
      [];
    for (let i = 0; i < 4; i++) {
      const rid = ownedRelics[i];
      const def = rid && Campaign ? Campaign.CAMPAIGN_RELICS.find((r) => r.id === rid) : null;
      const slot = document.createElement('div');
      slot.className = 'relic-slot' + (def ? ' filled' : '');
      slot.textContent = def ? `${def.icon} ${def.name.slice(0, 4)}` : `空幕僚 ${i + 1}`;
      slot.title = def ? `${def.name}：${def.desc}` : '未招募幕僚';
      relicBar.appendChild(slot);
    }

    const powersBar = $('battle-powers-bar');
    const myPowers = (pub.activePowers && pub.activePowers[mySide]) || [];
    if (myPowers.length > 0) {
      powersBar.classList.remove('hidden');
      powersBar.innerHTML = '';
      myPowers.forEach((p) => {
        const chip = document.createElement('span');
        chip.className = 'power-chip';
        chip.textContent = `⚡ ${p.name}`;
        chip.title = p.desc;
        powersBar.appendChild(chip);
      });
    } else {
      powersBar.classList.add('hidden');
    }

    // 4. 突發事件橫幅
    const newsEl = $('news-banner-mini');
    if (pub.turnEvent) {
      newsEl.classList.remove('hidden');
      newsEl.textContent = `📰 ${pub.turnEvent.title}：${pub.turnEvent.desc}`;
    } else {
      newsEl.classList.add('hidden');
    }

    // 5. 1-2-3 輿論發酵軌（點擊任意格子或貼文可放大檢視完整訊息）
    $('rail-total-count').textContent = `${pub.track.length} 則貼文`;
    [1, 2, 3].forEach((stageNum) => {
      const colEl = $(`rail-stage-${stageNum}`);
      colEl.innerHTML = '';
      const items = pub.track.filter((t) => t.stage === stageNum);
      items.forEach((t) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'track-post-pill' + (state.pendingTargetType === 'track' ? ' targetable' : '');
        const canSee = t.revealed || mySide === 'manipulator';
        const label = canSee ? t.cardName || t.clueText || '可疑貼文' : t.clueText || '未檢驗輿論貼文';
        btn.textContent = label;
        btn.title = `${label}（點擊放大查看詳細消息）`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openRailInspectModal(String(stageNum));
        });
        colEl.appendChild(btn);
      });
    });

    if (!$('rail-inspect-modal').classList.contains('hidden')) {
      renderRailInspectList();
    }

    // 6. 城市動態 & 5 大選民群體
    if (CitySim && typeof CitySim.updateWorldState === 'function') {
      CitySim.updateWorldState(pub, mySide, !!state.pendingTargetType);
    }
    const votersGrid = $('voters-grid');
    votersGrid.innerHTML = '';
    const maxVotes = Math.max.apply(null, pub.voters.map((v) => v.baseVotes));
    pub.voters.forEach((v) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isMega = v.baseVotes >= maxVotes;
      btn.className =
        'voter-card-mobile' +
        (isMega ? ' mega-hub' : '') +
        (state.pendingTargetType === 'voter' ? ' targetable' : '');
      const stanceClass = v.stance > 0 ? 'def' : v.stance < 0 ? 'atk' : 'neu';
      const stanceStr = v.stance > 0 ? `+${v.stance}` : `${v.stance}`;
      const flags =
        (v.shield ? '🛡️' : '') +
        (Math.abs(v.stance) >= 2 ? '💪' : '') +
        (v.fog > 0 ? `🌫️${v.fog}` : '') +
        (v.apathy > 0 ? `😶${v.apathy}` : '') +
        (v.coerced ? '⚠️' : '');
      btn.innerHTML = `
        <div class="voter-name-line">${isMega ? '🔥' : ''}${v.name.slice(0, 4)}</div>
        <div class="voter-votes-line">${v.baseVotes} 票</div>
        <div class="voter-stance-pill ${stanceClass}">${stanceStr}</div>
        <div class="voter-flags-line">${flags || '平靜'}</div>
      `;
      btn.title = `${v.name}｜立場 ${stanceStr}｜${v.quote || ''}`;
      btn.addEventListener('click', () => {
        if (state.pendingTargetType === 'voter' && state.selectedHandIdx !== null) {
          executePlayCard(state.selectedHandIdx, v.id);
        } else {
          showToast(`${v.name}（${v.baseVotes}票）：「${v.quote || '觀望政見中'}」`);
        }
      });
      votersGrid.appendChild(btn);
    });

    // 7. 我方狀態、AP、手牌
    const selfProfile = pub.profiles && pub.profiles[mySide];
    const selfParty = (selfProfile && selfProfile.party) || (mySide === 'manipulator' ? 'blue' : 'green');
    const selfPartyBadge = $('self-party-badge');
    selfPartyBadge.className = `party-badge ${selfParty}`;
    selfPartyBadge.textContent = selfParty === 'green' ? '💚 綠黨' : '💙 藍黨';
    $('self-office-badge').textContent =
      pub.roles && pub.roles[mySide] === 'incumbent' ? '👑 現任執政者' : '🔥 在野挑戰者';

    const selfDirt = (pub.dirt && pub.dirt[mySide]) || 0;
    $('self-dirt-text').textContent = `💩 髒汙 ${selfDirt}`;
    $('self-dirt-fill').style.width = `${Math.min(100, selfDirt)}%`;

    const myPlayer = pub.players && pub.players[mySide];
    const selfDisplay =
      (myPlayer && myPlayer.name) ||
      (state.mode === 'online' ? state.onlineMeta.myNickname : getEffectivePlayerName(mySide));
    const selfNameEl = $('self-name-label');
    if (selfNameEl) selfNameEl.textContent = selfDisplay;
    $('ap-display').textContent = `AP ${myPlayer ? myPlayer.ap : 0}/${myPlayer ? myPlayer.maxAp : 4}`;

    const endTurnBtn = $('end-turn-btn');
    endTurnBtn.disabled = !isMyTurn || state.aiTurnBusy;

    const redrawsLeft = pub.redrawsLeft != null ? pub.redrawsLeft : 0;
    const redrawBtn = $('btn-redraw-mode');
    const redrawConfirmBtn = $('btn-redraw-confirm');
    if (redrawBtn) {
      redrawBtn.disabled = !isMyTurn || state.aiTurnBusy || (redrawsLeft <= 0 && !state.redrawMode);
      redrawBtn.classList.toggle('active', state.redrawMode);
      redrawBtn.textContent = state.redrawMode ? '取消換牌' : `🔄 換牌${redrawsLeft > 0 ? '' : '(0)'}`;
    }
    if (redrawConfirmBtn) {
      redrawConfirmBtn.classList.toggle('hidden', !state.redrawMode || state.redrawSelected.length === 0);
      redrawConfirmBtn.textContent = `確認換(${state.redrawSelected.length})`;
    }

    const hintBar = $('action-hint-bar');
    const cancelBtn = $('cancel-select-btn');
    if (state.redrawMode) {
      hintBar.classList.remove('hidden');
      hintBar.textContent = `🔄 換牌模式：點選 1～2 張非詛咒手牌後按「確認換」(${state.redrawSelected.length}/2)`;
      cancelBtn.classList.add('hidden');
    } else if (state.pendingTargetType) {
      const selCard =
        myPlayer && Array.isArray(myPlayer.hand) && state.selectedHandIdx !== null
          ? myPlayer.hand[state.selectedHandIdx]
          : null;
      const selLabel = selCard ? `「${selCard.name}」` : '';
      hintBar.classList.remove('hidden');
      hintBar.textContent =
        state.pendingTargetType === 'voter'
          ? `🎯 已選${selLabel}：請點擊上方任一【選民群體】發動此卡！`
          : `🎯 已選${selLabel}：請點擊輿論發酵軸上的任一【貼文】！`;
      cancelBtn.classList.remove('hidden');
    } else {
      hintBar.classList.add('hidden');
      cancelBtn.classList.add('hidden');
    }

    const handGrid = $('hand-grid');
    const prevScrollLeft = handGrid.scrollLeft || 0;
    handGrid.innerHTML = '';
    const hand = (myPlayer && myPlayer.hand) || [];
    const hintCountEl = $('hand-count-hint');
    if (hintCountEl) {
      hintCountEl.textContent =
        hand.length > 3 ? `🃏 手牌 ${hand.length} 張（可左右滑動／拖曳檢視）` : `🃏 手牌 ${hand.length} 張`;
    }
    hand.forEach((card, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const discount = mySide === 'defender' ? pub.nextDefCostDiscount || 0 : 0;
      const cost = Math.max(0, (card.cost || 0) - discount);
      const canAfford = isMyTurn && !state.aiTurnBusy && myPlayer.ap >= cost;
      const coatInfo = card.coating && CardsData.CARD_COATINGS ? CardsData.CARD_COATINGS[card.coating] : null;
      const isSelected = state.selectedHandIdx === idx;
      const isRedrawPicked = state.redrawMode && state.redrawSelected.includes(idx);
      btn.className =
        'hand-card-mobile' +
        (isSelected ? ' selected' : '') +
        (isRedrawPicked ? ' redraw-picked' : '') +
        (!canAfford && !state.redrawMode ? ' unplayable' : '') +
        (card.isCurse ? ' is-curse' : '') +
        (card.isPower ? ' is-power' : '');

      const badgeText = isRedrawPicked
        ? '🔄 已選換牌'
        : card.isCurse
        ? '☠️ 詛咒'
        : card.isPower
        ? '⚡ 永久'
        : coatInfo
        ? `${coatInfo.icon} ${coatInfo.name.replace('鍍層', '')}`
        : card.upgraded
        ? '⬆️ 強化'
        : card.category || card.code || '戰術';

      btn.innerHTML = `
        <div class="hand-card-top">
          <span class="card-cost-pill">${cost}</span>
          <span class="card-coat-badge">${badgeText}</span>
        </div>
        <div class="hand-card-name">${card.name}</div>
        <div class="hand-card-desc">${card.description || card.desc || ''}</div>
      `;

      btn.addEventListener('click', () => {
        unlockAudioOnce();
        if (state.redrawMode) {
          if (card.isCurse) {
            showToast('☠️ 詛咒卡無法免費換牌，請花 1 AP 澄清銷毀！');
            return;
          }
          const pos = state.redrawSelected.indexOf(idx);
          if (pos !== -1) {
            state.redrawSelected.splice(pos, 1);
          } else if (state.redrawSelected.length >= 2) {
            showToast('每次最多選 2 張手牌進行更換！');
            return;
          } else {
            state.redrawSelected.push(idx);
          }
          if (Sfx) Sfx.hover();
          renderBattle();
          return;
        }
        openCardInspectModal(idx);
      });
      handGrid.appendChild(btn);
    });
    handGrid.scrollLeft = prevScrollLeft;

    // 8. 抽屜內情報（機關、雙方詳細身世、電報）
    renderDrawerIntel(pub);

    // 9. 結算檢測
    if (pub.gameOver && !state.resultShown) {
      state.resultShown = true;
      showBattleResultModal(pub);
    }
  }

  function renderDrawerIntel(pub) {
    const instGrid = $('drawer-inst-grid');
    if (instGrid && CardsData.INSTITUTIONS) {
      instGrid.innerHTML = '';
      CardsData.INSTITUTIONS.forEach((def) => {
        const owner = pub.institutions ? pub.institutions[def.id] : 'neutral';
        const ownerTxt =
          owner === 'defender' ? '☀️ 陽光執政' : owner === 'manipulator' ? '🎭 抹黑把持' : '⚖️ 中立制衡';
        const card = document.createElement('div');
        card.className = 'inst-card-mini';
        card.innerHTML = `<strong>${def.icon} ${def.name}</strong><div style="margin-top:3px;color:#cbd5e1;">${ownerTxt}</div>`;
        instGrid.appendChild(card);
      });
    }

    const profDetail = $('drawer-profiles-detail');
    if (profDetail && pub.profiles) {
      const mySide = state.playerSide;
      const oppSide = mySide === 'defender' ? 'manipulator' : 'defender';
      const myName =
        (pub.players && pub.players[mySide] && pub.players[mySide].name) ||
        getEffectivePlayerName(mySide);
      const oppName =
        (pub.players && pub.players[oppSide] && pub.players[oppSide].name) ||
        (oppSide === 'manipulator' ? '鼠寶' : '宅洋');
      profDetail.innerHTML =
        formatProfileSheetHtml('我方', mySide, pub.profiles[mySide], pub.roles[mySide], myName) +
        '<div style="height:8px"></div>' +
        formatProfileSheetHtml('對手', oppSide, pub.profiles[oppSide], pub.roles[oppSide], oppName);
    }

    const logList = $('log-list');
    if (logList && Array.isArray(pub.logs)) {
      logList.innerHTML = '';
      pub.logs.slice(0, 20).forEach((entry) => {
        const div = document.createElement('div');
        div.className = 'log-item-mobile';
        div.textContent = typeof entry === 'string' ? entry : entry.text || '';
        logList.appendChild(div);
      });
    }
  }

  function closeRailInspectModal() {
    const modal = $('rail-inspect-modal');
    if (modal) modal.classList.add('hidden');
  }

  function openRailInspectModal(stageFilter) {
    state.railInspectFilter = stageFilter || 'all';
    renderRailInspectList();
    $('rail-inspect-modal').classList.remove('hidden');
  }

  function renderRailInspectList() {
    const pub = getActivePublicState();
    const listEl = $('rail-inspect-list');
    if (!pub || !listEl) return;

    const mySide = state.playerSide;
    const track = Array.isArray(pub.track) ? pub.track : [];
    $('rf-cnt-all').textContent = String(track.length);
    $('rf-cnt-1').textContent = String(track.filter((t) => t.stage === 1).length);
    $('rf-cnt-2').textContent = String(track.filter((t) => t.stage === 2).length);
    $('rf-cnt-3').textContent = String(track.filter((t) => t.stage === 3).length);

    document.querySelectorAll('#rail-filter-tabs .tool-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.rstage === String(state.railInspectFilter));
    });

    const filtered =
      state.railInspectFilter === 'all'
        ? track.slice().sort((a, b) => b.stage - a.stage)
        : track.filter((t) => String(t.stage) === String(state.railInspectFilter));

    listEl.innerHTML = '';
    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="rail-empty-box">目前此格子沒有滯留任何輿論貼文。</div>';
      return;
    }

    const myPlayer = pub.players && pub.players[mySide];
    const pendingCard =
      state.pendingTargetType === 'track' && myPlayer && state.selectedHandIdx !== null
        ? myPlayer.hand[state.selectedHandIdx]
        : null;

    filtered.forEach((t) => {
      const canSee = t.revealed || mySide === 'manipulator';
      const stageLabel =
        t.stage === 1 ? '第 1 格・匿名發酵' : t.stage === 2 ? '第 2 格 ⚠️ 下回將引爆' : '第 3 格 💥 全面引爆';
      const titleText = canSee ? t.cardName || '已查核貼文' : '未檢驗匿名輿論貼文';
      const clueFull = t.clueText || '暫無更多線索描述。';
      const statusBadge = canSee
        ? t.isLure ? '🟢 正常市民投訴' : '🔴 已查核識別'
        : '🕵️ 來源尚未核實';

      const card = document.createElement('div');
      card.className = `rail-detail-card stage-${t.stage}`;
      card.innerHTML = `
        <div class="rail-detail-top">
          <span class="rail-stage-pill">${stageLabel}</span>
          <span class="tag-pill neutral">${statusBadge}</span>
        </div>
        <h4 class="rail-detail-title">${titleText}</h4>
        <div style="font-size:12px;color:#93c5fd;font-weight:700;">🎯 鎖定族群：${t.targetVoterName || '關鍵選民'}</div>
        <p class="rail-detail-clue">${clueFull}</p>
      `;

      if (pendingCard) {
        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className = 'btn-solid primary small full-width';
        pickBtn.textContent = `🎯 指定此貼文打出「${pendingCard.name}」`;
        pickBtn.addEventListener('click', () => {
          closeRailInspectModal();
          executePlayCard(state.selectedHandIdx, t.uid);
        });
        card.appendChild(pickBtn);
      }

      listEl.appendChild(card);
    });
  }

  function closeCardInspectModal() {
    state.inspectingHandIdx = null;
    const modal = $('card-inspect-modal');
    if (modal) modal.classList.add('hidden');
  }

  function openCardInspectModal(idx) {
    const pub = getActivePublicState();
    if (!pub || !pub.players) return;
    const mySide = state.playerSide;
    const myPlayer = pub.players[mySide];
    const hand = (myPlayer && myPlayer.hand) || [];
    const card = hand[idx];
    if (!card) return;

    state.inspectingHandIdx = idx;
    const discount = mySide === 'defender' ? pub.nextDefCostDiscount || 0 : 0;
    const cost = Math.max(0, (card.cost || 0) - discount);
    const isMyTurn = !pub.gameOver && pub.activeSide === mySide;
    const coatInfo = card.coating && CardsData.CARD_COATINGS ? CardsData.CARD_COATINGS[card.coating] : null;

    const frame = $('inspect-card-frame');
    frame.className =
      'inspect-card-frame' +
      (card.isCurse ? ' is-curse' : '') +
      (card.isPower ? ' is-power' : '') +
      (coatInfo ? ' has-coat' : '');

    $('inspect-card-cost').textContent = String(cost);
    $('inspect-card-badge').textContent = card.isCurse
      ? '☠️ 負面詛咒'
      : card.isPower
      ? '⚡ 永久能力'
      : coatInfo
      ? `${coatInfo.icon} ${coatInfo.name}`
      : card.code || card.category || '戰術牌';
    $('inspect-card-name').textContent = card.name || '';

    const targetLabel =
      card.targetType === 'voter'
        ? '🎯 需選擇 1 群【選民群體】作為目標'
        : card.targetType === 'track'
        ? '📡 需選擇輿論發酵軸上 1 則【貼文】作為目標'
        : '⚡ 無需指定目標・立即全場發動';
    $('inspect-card-target').textContent = targetLabel;
    $('inspect-card-desc').textContent = card.description || card.desc || '';

    const metaEl = $('inspect-card-meta');
    metaEl.innerHTML = '';
    const chips = [];
    if (coatInfo) chips.push(`${coatInfo.icon} ${coatInfo.name}：${coatInfo.desc}`);
    if (card.upgraded) chips.push('⬆️ 強化版卡片');
    if (card.goesToTrack) chips.push('📡 埋入輿論發酵軸');
    if (card.exhaust || card.coating === 'glass' || card.isPower || card.isCurse) chips.push('🔥 打出後本場消耗移除');
    if (card.dirtGain) chips.push(`💩 自身髒汙 +${card.dirtGain}`);
    if (card.oppDirtGain) chips.push(`🎯 對手髒汙 +${card.oppDirtGain}`);
    if (card.selfDirtDelta && card.selfDirtDelta < 0) chips.push(`🧼 淨化自身髒汙 ${card.selfDirtDelta}`);
    chips.forEach((txt) => {
      const span = document.createElement('span');
      span.className = 'inspect-meta-chip';
      span.textContent = txt;
      metaEl.appendChild(span);
    });

    const playBtn = $('btn-inspect-play');
    const noTrackTargets = card.targetType === 'track' && (!pub.track || pub.track.length === 0);
    if (!isMyTurn || state.aiTurnBusy) {
      playBtn.disabled = true;
      playBtn.textContent = '⏳ 目前為對手回合（僅供檢視）';
    } else if (!myPlayer || myPlayer.ap < cost) {
      playBtn.disabled = true;
      playBtn.textContent = `⚠️ 行動點不足（需要 ${cost} AP）`;
    } else if (noTrackTargets) {
      playBtn.disabled = true;
      playBtn.textContent = '📡 發酵軸目前無貼文可指定';
    } else if (card.targetType === 'voter') {
      playBtn.disabled = false;
      playBtn.textContent = `🎯 選擇目標選民並打出（${cost} AP）`;
    } else if (card.targetType === 'track') {
      playBtn.disabled = false;
      playBtn.textContent = `📡 選擇發酵軸貼文並打出（${cost} AP）`;
    } else {
      playBtn.disabled = false;
      playBtn.textContent = `⚡ 確認打出此牌（${cost} AP）`;
    }

    if (Sfx) Sfx.hover();
    const inspectRedrawBtn = $('btn-inspect-redraw');
    if (inspectRedrawBtn) {
      const canRedrawThis = isMyTurn && !state.aiTurnBusy && (pub.redrawsLeft || 0) > 0 && !card.isCurse;
      inspectRedrawBtn.classList.toggle('hidden', !canRedrawThis);
    }
    $('card-inspect-modal').classList.remove('hidden');
  }

  function executeRedrawCards(indices) {
    closeCardInspectModal();
    state.redrawMode = false;
    state.redrawSelected = [];
    if (state.mode === 'online' && state.onlineClient) {
      state.onlineClient.redrawCards(indices);
      if (Sfx) Sfx.drawCard();
      return;
    }
    if (!state.engine) return;
    const res = state.engine.redrawCards(state.playerSide, indices);
    if (!res.ok) {
      showToast(res.message || '換牌失敗');
    } else {
      if (Sfx) Sfx.drawCard();
      showToast(`🔄 已更換 ${res.discardedCount} 張手牌！`);
    }
    renderBattle();
  }

  function executePlayCard(handIndex, targetId) {
    closeCardInspectModal();
    closeRailInspectModal();
    state.redrawMode = false;
    state.redrawSelected = [];
    state.selectedHandIdx = null;
    state.pendingTargetType = null;

    if (state.mode === 'online' && state.onlineClient) {
      state.onlineClient.playCard(handIndex, targetId);
      if (Sfx) Sfx.cardPlay(state.playerSide);
      return;
    }
    if (!state.engine) return;
    const res = state.engine.playCard(state.playerSide, handIndex, targetId);
    if (!res.ok) {
      showToast(res.message || '無法打出此牌');
      renderBattle();
      return;
    }
    if (Sfx) Sfx.cardPlay(state.playerSide);
    const pub = getActivePublicState();
    reactToEvents(pub);

    // 對手微表情互動
    const oppSide = state.aiSide;
    if (res.card && (res.card.dirtGain || res.card.oppDirtGain || res.card.id.startsWith('ATK_'))) {
      const lines = (MOOD_QUIPS[oppSide] && MOOD_QUIPS[oppSide].sulk) || ['「可惡…」'];
      setOppMood('sulk', lines[Math.floor(Math.random() * lines.length)]);
    }
    renderBattle();
  }

  function handleEndTurnClick() {
    unlockAudioOnce();
    closeCardInspectModal();
    closeRailInspectModal();
    state.redrawMode = false;
    state.redrawSelected = [];
    state.selectedHandIdx = null;
    state.pendingTargetType = null;

    if (state.mode === 'online' && state.onlineClient) {
      state.onlineClient.endTurn();
      return;
    }
    if (!state.engine || state.aiTurnBusy) return;
    if (state.engine.activeSide !== state.playerSide) {
      showToast('目前尚未輪到你行動！');
      return;
    }
    state.engine.endSideTurn();
    const pub = getActivePublicState();
    reactToEvents(pub);
    renderBattle();

    if (!pub.gameOver && pub.activeSide === state.aiSide) {
      scheduleAiTurn();
    }
  }

  function scheduleAiTurn() {
    if (state.aiTurnBusy || !state.engine) return;
    state.aiTurnBusy = true;

    const stepDelay = () => {
      if (!state.engine || state.engine.gameOver || state.engine.activeSide !== state.aiSide) {
        state.aiTurnBusy = false;
        renderBattle();
        return;
      }
      const move = GameAI.pickBestAction(state.engine, state.aiSide, state.aiProfileId, state.aiDifficulty);
      if (!move) {
        state.engine.endSideTurn();
        state.aiTurnBusy = false;
        const pubAfter = getActivePublicState();
        reactToEvents(pubAfter);
        renderBattle();
        return;
      }

      const res = state.engine.playCard(state.aiSide, move.handIndex, move.targetId);
      if (!res.ok) {
        state.engine.endSideTurn();
        state.aiTurnBusy = false;
        renderBattle();
        return;
      }
      if (Sfx) Sfx.opponentCardPlay(state.aiSide);
      const lines = (MOOD_QUIPS[state.aiSide] && MOOD_QUIPS[state.aiSide].cast) || ['「接我這招！」'];
      setOppMood('cast', lines[Math.floor(Math.random() * lines.length)]);
      const pubStep = getActivePublicState();
      reactToEvents(pubStep);
      renderBattle();
      setTimeout(stepDelay, 680);
    };

    setTimeout(stepDelay, 550);
  }

  function showBattleResultModal(pub) {
    const won = pub.winner === state.playerSide;
    if (Sfx && typeof Sfx.victory === 'function') Sfx.victory(won);

    const myVotes = state.playerSide === 'defender' ? pub.votes.defVotes : pub.votes.atkVotes;
    const oppVotes = state.playerSide === 'defender' ? pub.votes.atkVotes : pub.votes.defVotes;
    const charId = state.playerSide === 'manipulator' ? 'smear' : 'sunshine';
    const resultImg = $('result-char-img');
    if (resultImg) {
      resultImg.src =
        state.selectedCharChoice === 'custom' && state.customPhotoUrl
          ? state.customPhotoUrl
          : resolveLive2DSrc(charId, won ? 'idle' : 'shock');
    }

    const myDisplay =
      (pub.players && pub.players[state.playerSide] && pub.players[state.playerSide].name) ||
      getCandidateName(state.playerSide);
    const oppSide = state.playerSide === 'defender' ? 'manipulator' : 'defender';
    const oppDisplay =
      (pub.players && pub.players[oppSide] && pub.players[oppSide].name) ||
      (state.mode === 'online' ? state.onlineMeta.oppNickname : getCandidateName(oppSide));
    $('result-title').textContent = won ? `🎉 ${myDisplay} 開票勝選！當選成功！` : `💔 ${myDisplay} 惜敗落選，捲土重來`;
    $('result-subtitle').textContent = `${pub.city ? pub.city.name : ''}｜${myDisplay} ${myVotes} 票 vs ${oppDisplay} ${oppVotes} 票`;

    const statsGrid = $('result-stats-grid');
    statsGrid.innerHTML = `
      <div class="trait-chip"><small>我方得票</small><strong>${myVotes} 票</strong></div>
      <div class="trait-chip"><small>對手得票</small><strong>${oppVotes} 票</strong></div>
      <div class="trait-chip"><small>社會信任／撕裂</small><strong>🛡️ ${pub.trust} / ⚡ ${pub.polarization}</strong></div>
      <div class="trait-chip"><small>黃金鍍層額外收益</small><strong>🪙 +${(pub.earnedGoldFunds && pub.earnedGoldFunds[state.playerSide]) || 0} 金</strong></div>
    `;

    const actions = $('result-actions');
    actions.innerHTML = '';

    if (state.mode === 'story' && state.campaignRun) {
      if (won) {
        const goldBonus = (pub.earnedGoldFunds && pub.earnedGoldFunds[state.playerSide]) || 0;
        const outcome = Campaign.completeStageVictory(state.campaignRun, pub.votes, pub.dirt, goldBonus);
        if (outcome.finishedCampaign) {
          $('result-title').textContent = `👑 ${myDisplay} 榮登市長寶座！稱霸全關卡！`;
          $('result-subtitle').textContent = `恭喜完成「里長 ➔ 議員 ➔ 立委 ➔ 市長」巔峰政治之路！（總資金 ${state.campaignRun.funds}）`;
          const doneBtn = document.createElement('button');
          doneBtn.type = 'button';
          doneBtn.className = 'btn-solid primary';
          doneBtn.textContent = '🏠 榮耀返回首頁';
          doneBtn.addEventListener('click', () => {
            Campaign.clearRun();
            state.campaignRun = null;
            $('result-modal').classList.add('hidden');
            switchScreen('screen-home');
          });
          actions.appendChild(doneBtn);
        } else {
          const shopBtn = document.createElement('button');
          shopBtn.type = 'button';
          shopBtn.className = 'btn-solid primary';
          shopBtn.textContent = `💰 前往參選金商店（本戰獲得 +${outcome.earnedFunds} 金）▶`;
          shopBtn.addEventListener('click', () => {
            $('result-modal').classList.add('hidden');
            openCampaignHubModal();
          });
          actions.appendChild(shopBtn);
        }
      } else {
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'btn-solid accent';
        retryBtn.textContent = '🔄 重新挑戰本關選戰';
        retryBtn.addEventListener('click', () => {
          $('result-modal').classList.add('hidden');
          launchStoryStageMatch();
        });
        actions.appendChild(retryBtn);
      }
    } else if (state.mode === 'online' && state.onlineClient) {
      const rematchBtn = document.createElement('button');
      rematchBtn.type = 'button';
      rematchBtn.className = 'btn-solid primary';
      rematchBtn.textContent = '🔄 請求換邊再戰一局';
      rematchBtn.addEventListener('click', () => {
        state.onlineClient.requestRematch(true);
        rematchBtn.disabled = true;
        rematchBtn.textContent = '⏳ 等待對手確認再戰…';
      });
      actions.appendChild(rematchBtn);
    } else {
      const againBtn = document.createElement('button');
      againBtn.type = 'button';
      againBtn.className = 'btn-solid primary';
      againBtn.textContent = '⚡ 再來一場自由對局';
      againBtn.addEventListener('click', () => {
        $('result-modal').classList.add('hidden');
        launchFreeMatch();
      });
      actions.appendChild(againBtn);
    }

    const homeBtn = document.createElement('button');
    homeBtn.type = 'button';
    homeBtn.className = 'btn-outline';
    homeBtn.textContent = '🏠 返回主畫面';
    homeBtn.addEventListener('click', () => {
      if (state.mode === 'online' && state.onlineClient) state.onlineClient.leaveRoom();
      $('result-modal').classList.add('hidden');
      switchScreen('screen-home');
    });
    actions.appendChild(homeBtn);

    $('result-modal').classList.remove('hidden');
  }

  function openCampaignHubModal() {
    renderCampaignHub();
    $('campaign-hub-modal').classList.remove('hidden');
  }

  function renderCampaignHub() {
    const run = state.campaignRun;
    if (!run || !run.pendingHub) return;
    const hub = run.pendingHub;

    $('hub-funds-pill').textContent = `💰 參選金：${run.funds}`;
    $('hub-deck-count').textContent = `牌庫：${run.deck.length} 張｜幕僚 ${run.relicIds.length}/${Campaign.MAX_RELICS}`;

    // 4 關晉級條
    const ladder = $('hub-stage-ladder');
    ladder.innerHTML = '';
    Campaign.CAMPAIGN_STAGES.forEach((st, i) => {
      const d = document.createElement('div');
      d.className =
        'ladder-step' + (i <= run.stageIndex ? ' done' : i === run.stageIndex + 1 ? ' current' : '');
      d.textContent = st.officeLabel;
      ladder.appendChild(d);
    });

    // 3 選 1 戰利品
    const rewardSec = $('hub-reward-section');
    const rewardGrid = $('hub-reward-grid');
    rewardGrid.innerHTML = '';
    if (hub.rewardPicked) {
      rewardSec.classList.add('hidden');
    } else {
      rewardSec.classList.remove('hidden');
      hub.rewardChoices.forEach((c, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hub-pick-btn';
        b.innerHTML = `<strong>${c.isPower ? '⚡ ' : ''}${c.name}（${c.cost} AP）</strong><small>${c.description || c.desc || ''}</small>`;
        b.addEventListener('click', () => {
          Campaign.pickRewardCard(run, idx);
          showToast(`🎁 已將「${c.name}」加入牌庫！`);
          renderCampaignHub();
        });
        rewardGrid.appendChild(b);
      });
    }

    // 隨機卡包 3 選 1
    const packGrid = $('hub-pack-grid');
    packGrid.innerHTML = '';
    if (Array.isArray(hub.packChoices) && hub.packChoices.length > 0) {
      packGrid.classList.remove('hidden');
      hub.packChoices.forEach((c, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hub-pick-btn';
        b.innerHTML = `<strong>🎲 卡包抽出：${c.isPower ? '⚡ ' : ''}${c.name}（${c.cost} AP）</strong><small>${c.description || c.desc || ''}</small>`;
        b.addEventListener('click', () => {
          Campaign.pickPackCard(run, idx);
          showToast(`🃏 已收錄「${c.name}」！`);
          renderCampaignHub();
        });
        packGrid.appendChild(b);
      });
    } else {
      packGrid.classList.add('hidden');
    }

    // 鍍層選項顯示控制
    $('hub-coat-picker').classList.toggle('hidden', state.hubTool !== 'coat');
    document.querySelectorAll('#hub-deck-tool-tabs .tool-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === state.hubTool);
    });
    document.querySelectorAll('#hub-coat-picker .coat-btn').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.coat === state.hubCoatType);
    });

    // 牌庫列表操作
    const deckList = $('hub-deck-list');
    deckList.innerHTML = '';
    run.deck.forEach((c) => {
      const coat = c.coating && CardsData.CARD_COATINGS ? CardsData.CARD_COATINGS[c.coating] : null;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hub-deck-row';
      const actionTag =
        state.hubTool === 'coat'
          ? `點選貼【${state.hubCoatType}】75金`
          : state.hubTool === 'upgrade'
          ? c.upgraded ? '已強化' : '點選升級 60金'
          : '點選刪除 50金';
      b.innerHTML = `
        <div style="display:flex;justify-content:space-between;width:100%;">
          <strong>${c.name} (${c.cost}AP) ${coat ? coat.icon : ''}</strong>
          <small style="color:#fde68a;">${actionTag}</small>
        </div>
        <small>${c.description || c.desc || ''}</small>
      `;
      b.addEventListener('click', () => {
        if (state.hubTool === 'coat') {
          const r = Campaign.coatDeckCard(run, c.uid, state.hubCoatType);
          showToast(r.ok ? `✨ 已為「${r.card.name}」貼上鍍層！` : r.message);
        } else if (state.hubTool === 'upgrade') {
          const r = Campaign.upgradeDeckCard(run, c.uid);
          showToast(r.ok ? `⬆️ 「${r.card.name}」強化成功！` : r.message);
        } else {
          const r = Campaign.removeDeckCard(run, c.uid);
          showToast(r.ok ? `🗑️ 已移除「${r.removed.name}」` : r.message);
        }
        renderCampaignHub();
      });
      deckList.appendChild(b);
    });

    // 幕僚招募
    const relicGrid = $('hub-relic-grid');
    relicGrid.innerHTML = '';
    (hub.shopRelics || []).forEach((r) => {
      const owned = run.relicIds.includes(r.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hub-pick-btn';
      b.disabled = owned || run.relicIds.length >= Campaign.MAX_RELICS;
      b.innerHTML = `<strong>${r.icon} ${r.name}（${owned ? '已招募' : `${r.cost} 參選金`}）</strong><small>${r.desc}</small>`;
      b.addEventListener('click', () => {
        const res = Campaign.buyRelic(run, r.id);
        showToast(res.ok ? `💼 招募「${r.name}」成功！` : res.message);
        renderCampaignHub();
      });
      relicGrid.appendChild(b);
    });

    // 政治事件
    const ev = Campaign.CAMPAIGN_EVENTS.find((e) => e.id === hub.eventId);
    const evChoicesEl = $('hub-event-choices');
    evChoicesEl.innerHTML = '';
    if (ev) {
      $('hub-event-title').textContent = `📰 ${ev.title}`;
      $('hub-event-desc').textContent = hub.eventResolved ? `✅ 抉擇結果：${hub.eventOutcome}` : ev.desc;
      if (!hub.eventResolved) {
        ev.choices.forEach((ch, idx) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-outline small';
          b.textContent = ch.label;
          b.addEventListener('click', () => {
            const res = Campaign.resolveEventChoice(run, idx);
            showToast(res.ok ? res.outcome : res.message);
            renderCampaignHub();
          });
          evChoicesEl.appendChild(b);
        });
      }
    }

    const nextStage = Campaign.CAMPAIGN_STAGES[run.stageIndex + 1];
    $('hub-next-stage-btn').textContent = nextStage
      ? `🚀 晉級挑戰：${nextStage.officeLabel}選戰 ▶`
      : '🚀 前往最終決戰 ▶';
  }

  // ==================== 多人網路連線邏輯 ====================
  function ensureOnlineClient() {
    if (state.onlineClient) return state.onlineClient;
    state.onlineClient = new OnlineClient({
      onStatusChange(status, detail) {
        const pill = $('net-status-pill');
        const txt = $('net-status-text');
        if (txt) txt.textContent = detail || status;
        if (pill) {
          pill.textContent = status === 'connected' ? '已連線' : status === 'connecting' ? '連線中' : '未連線';
          pill.className = 'net-dot-pill ' + (status === 'connected' ? 'ok' : status === 'disconnected' ? 'err' : '');
        }
      },
      onError(errMsg) {
        showToast(errMsg || '連線發生異常', 3400);
      },
      onMessage(msg) {
        handleOnlineMessage(msg);
      }
    });
    return state.onlineClient;
  }

  function handleOnlineMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'welcome' || msg.type === 'lobby_stats') {
      if (msg.stats) {
        $('lobby-stats-badge').textContent = `在線：${msg.stats.onlineUsers}｜激戰：${msg.stats.activeMatches}`;
      }
    } else if (msg.type === 'action_error') {
      showToast(msg.message || '操作失敗');
    } else if (msg.type === 'queue_status') {
      $('queue-waiting-box').classList.toggle('hidden', !msg.queued);
    } else if (msg.type === 'room_created') {
      $('room-hosting-box').classList.remove('hidden');
      $('hosting-room-label').textContent = msg.roomName
        ? `房間「${msg.roomName}」等待好友加入…`
        : '私人房間等待好友加入…';
      $('hosting-room-code').textContent = `房號：${msg.code}`;
    } else if (msg.type === 'room_lobby_state') {
      state.onlineLobby = msg;
      state.lobbyCharChoice = (msg.self && msg.self.charChoice) || 'random';
      state.lobbyReady = !!(msg.self && msg.self.ready);
      renderOnlineCharLobby();
    } else if (msg.type === 'match_started') {
      $('queue-waiting-box').classList.add('hidden');
      $('room-hosting-box').classList.add('hidden');
      $('multi-char-lobby').classList.add('hidden');
      $('multi-lobby-controls').classList.remove('hidden');

      state.mode = 'online';
      state.playerSide = msg.mySide;
      state.aiSide = msg.mySide === 'defender' ? 'manipulator' : 'defender';
      state.resultShown = false;
      state.selectedHandIdx = null;
      state.pendingTargetType = null;
      state.onlineMeta = {
        roomCode: msg.roomCode,
        roomName: msg.roomName || '',
        mySide: msg.mySide,
        myNickname: msg.myNickname || state.customCandidateName || '',
        myChar: msg.myChar || (msg.mySide === 'defender' ? 'sunshine' : 'smear'),
        oppChar: msg.oppChar || (msg.mySide === 'defender' ? 'smear' : 'sunshine'),
        oppNickname: msg.oppNickname || '線上對手',
        myAvatar: msg.myAvatar || null,
        oppAvatar: msg.oppAvatar || null
      };
      $('drawer-tab-chat-btn').classList.remove('hidden');
      if (msg.tieBroken) {
        showToast('🎲 雙方撞角！系統已自動 50/50 隨機分配陣營！', 3200);
      }
      enterBattleScreen();
    } else if (msg.type === 'state_sync') {
      state.onlineState = msg.state;
      reactToEvents(msg.state);
      renderBattle();
    } else if (msg.type === 'card_played') {
      if (msg.side !== state.playerSide && Sfx) Sfx.opponentCardPlay(msg.side);
    } else if (msg.type === 'chat_message' || msg.type === 'chat_history') {
      renderOnlineChat(msg);
    } else if (msg.type === 'opponent_left') {
      showToast(msg.reason || '對手已離開房間', 3400);
      $('multi-char-lobby').classList.add('hidden');
      $('multi-lobby-controls').classList.remove('hidden');
      if (state.currentScreen === 'screen-battle') {
        switchScreen('screen-multi-menu');
      }
    }
  }

  function formatLobbyChoiceText(choice) {
    if (choice === 'sunshine') return '☀️ 宅洋';
    if (choice === 'smear') return '🎭 鼠寶';
    return '🎲 隨機分配';
  }

  function renderOnlineCharLobby() {
    const lobby = state.onlineLobby;
    if (!lobby) return;
    $('multi-lobby-controls').classList.add('hidden');
    $('multi-char-lobby').classList.remove('hidden');
    $('lobby-room-name-display').textContent = lobby.roomName
      ? `${lobby.roomName}（#${lobby.code}）`
      : `房號 #${lobby.code}`;

    $('lobby-self-nick').textContent = (lobby.self && lobby.self.nickname) || '我方';
    $('lobby-self-pick').textContent = formatLobbyChoiceText(lobby.self && lobby.self.charChoice);
    const selfReadyEl = $('lobby-self-ready');
    selfReadyEl.textContent = lobby.self && lobby.self.ready ? '✅ 已準備就緒' : '⏳ 挑選角色中';
    selfReadyEl.classList.toggle('ready', !!(lobby.self && lobby.self.ready));

    $('lobby-opp-nick').textContent = (lobby.opp && lobby.opp.nickname) || '對手';
    $('lobby-opp-pick').textContent = formatLobbyChoiceText(lobby.opp && lobby.opp.charChoice);
    const oppReadyEl = $('lobby-opp-ready');
    oppReadyEl.textContent = lobby.opp && lobby.opp.ready ? '✅ 已準備就緒' : '⏳ 挑選角色中';
    oppReadyEl.classList.toggle('ready', !!(lobby.opp && lobby.opp.ready));

    document.querySelectorAll('.lobby-char-btn').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.choice === state.lobbyCharChoice);
    });
    const readyBtn = $('btn-lobby-ready');
    readyBtn.textContent = state.lobbyReady ? '⏸️ 取消準備（改選角色）' : '✅ 鎖定並準備開戰';
  }

  function renderOnlineChat(msg) {
    const list = $('chat-list');
    if (!list) return;
    const msgs = msg.type === 'chat_history' ? msg.messages || [] : [msg];
    if (msg.type === 'chat_history') list.innerHTML = '';
    msgs.forEach((m) => {
      const div = document.createElement('div');
      div.className = 'log-item-mobile';
      div.textContent = `${m.nickname || '玩家'}：${m.text || ''}`;
      list.appendChild(div);
    });
    list.scrollTop = list.scrollHeight;
    if (msg.type === 'chat_message' && (state.drawerTab !== 'chat' || $('intel-drawer-backdrop').classList.contains('hidden'))) {
      state.unreadChat += 1;
      const badge = $('chat-unread-badge');
      badge.textContent = String(state.unreadChat);
      badge.classList.remove('hidden');
    }
  }

  // ==================== 事件綁定 ====================
  function bindEvents() {
    document.body.addEventListener('pointerdown', unlockAudioOnce, { once: true });

    $('mute-btn').addEventListener('click', () => {
      unlockAudioOnce();
      if (Sfx) Sfx.toggleMute();
      syncAudioButtons();
    });

    $('bgm-btn').addEventListener('click', () => {
      unlockAudioOnce();
      if (Sfx) Sfx.toggleBgm();
      syncAudioButtons();
    });

    $('rules-open-btn').addEventListener('click', () => $('rules-modal').classList.remove('hidden'));
    $('rules-close-btn').addEventListener('click', () => $('rules-modal').classList.add('hidden'));

    const wideBtn = $('wide-toggle-btn');
    if (wideBtn) {
      wideBtn.addEventListener('click', () => {
        $('app-viewport').classList.toggle('wide-desktop');
      });
    }

    document.querySelectorAll('[data-back]').forEach((btn) => {
      btn.addEventListener('click', () => switchScreen(btn.dataset.back));
    });

    // 首頁導流
    $('go-single-btn').addEventListener('click', () => {
      refreshCampaignResumePanel();
      switchScreen('screen-single-menu');
    });

    $('go-multi-btn').addEventListener('click', () => {
      switchScreen('screen-multi-menu');
      const client = ensureOnlineClient();
      const nick = ($('multi-nickname-input') && $('multi-nickname-input').value.trim()) || '台灣選民';
      saveNickname(nick);
      client.connect(undefined, nick);
    });

    // 單人模式
    $('btn-start-story').addEventListener('click', () => {
      state.mode = 'story';
      state.charReturnScreen = 'screen-single-menu';
      $('char-select-title').textContent = '選擇「選戰之路」主角';
      switchScreen('screen-char-select');
    });

    $('btn-resume-story').addEventListener('click', () => {
      const saved = Campaign.loadRun();
      if (!saved) return;
      state.campaignRun = saved;
      state.playerSide = saved.playerSide;
      if (saved.status === 'hub' && saved.pendingHub) {
        switchScreen('screen-single-menu');
        openCampaignHubModal();
      } else {
        launchStoryStageMatch();
      }
    });

    $('btn-reset-story').addEventListener('click', () => {
      Campaign.clearRun();
      state.campaignRun = null;
      refreshCampaignResumePanel();
      showToast('🗑️ 已清除舊進度，可隨時開新局');
    });

    $('btn-start-free').addEventListener('click', () => {
      state.mode = 'free';
      state.charReturnScreen = 'screen-single-menu';
      $('char-select-title').textContent = '選擇自由對局角色';
      switchScreen('screen-char-select');
    });

    // 選角畫面（雙方候選人姓名皆可自行輸入）
    const sunNameInp = $('sunshine-name-input');
    const smearNameInp = $('smear-name-input');
    if (sunNameInp) {
      sunNameInp.addEventListener('input', () => {
        const val = sunNameInp.value.trim();
        state.sunshineName = val;
        saveStorageValue(SUNSHINE_NAME_KEY, val);
        syncCandidateNameDisplays();
      });
    }
    if (smearNameInp) {
      smearNameInp.addEventListener('input', () => {
        const val = smearNameInp.value.trim();
        state.smearName = val;
        saveStorageValue(SMEAR_NAME_KEY, val);
        syncCandidateNameDisplays();
      });
    }

    const multiNickInp = $('multi-nickname-input');
    if (multiNickInp) {
      multiNickInp.addEventListener('input', () => {
        const val = multiNickInp.value.trim();
        state.customCandidateName = val;
        saveNickname(val);
      });
    }

    $('char-back-btn').addEventListener('click', () => switchScreen(state.charReturnScreen));
    document.querySelectorAll('.char-pick-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.custom-controls')) return;
        selectCharCard(card.dataset.char);
      });
    });

    document.querySelectorAll('#custom-side-toggle .side-mini-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.customSide = btn.dataset.side;
        document.querySelectorAll('#custom-side-toggle .side-mini-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        selectCharCard('custom');
      });
    });

    $('custom-photo-input').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file || !StarMaker) return;
      try {
        const dataUrl = await StarMaker.processUploadedPhoto(file);
        state.customPhotoUrl = dataUrl;
        $('custom-photo-preview-img').src = dataUrl;
        try { localStorage.setItem(PHOTO_STORAGE_KEY, dataUrl); } catch (_) {}
        selectCharCard('custom');
        showToast('📷 自訂大頭照已套用（絕不遮臉＋側邊動態）');
      } catch (err) {
        showToast(err.message || '圖片處理失敗');
      }
    });

    $('char-confirm-btn').addEventListener('click', () => {
      if (state.mode === 'story') {
        startNewStoryAfterChar();
      } else {
        launchFreeMatch();
      }
    });

    // 教學頁
    $('tut-prev-btn').addEventListener('click', () => {
      if (state.tutIndex > 0) {
        state.tutIndex -= 1;
        renderTutorialSlide();
      }
    });
    $('tut-next-btn').addEventListener('click', () => {
      if (state.tutIndex < TUTORIAL_SLIDES.length - 1) {
        state.tutIndex += 1;
        renderTutorialSlide();
      } else {
        launchStoryStageMatch();
      }
    });
    $('tut-skip-btn').addEventListener('click', launchStoryStageMatch);

    // 命盤揭曉進入戰鬥
    $('btn-reveal-enter-battle').addEventListener('click', enterBattleScreen);

    // 戰鬥操盤
    $('end-turn-btn').addEventListener('click', handleEndTurnClick);
    $('cancel-select-btn').addEventListener('click', () => {
      state.selectedHandIdx = null;
      state.pendingTargetType = null;
      renderBattle();
    });
    $('btn-redraw-mode').addEventListener('click', () => {
      unlockAudioOnce();
      state.selectedHandIdx = null;
      state.pendingTargetType = null;
      state.redrawMode = !state.redrawMode;
      state.redrawSelected = [];
      renderBattle();
    });
    $('btn-redraw-confirm').addEventListener('click', () => {
      if (state.redrawSelected.length > 0) {
        executeRedrawCards(state.redrawSelected.slice());
      }
    });
    $('btn-inspect-redraw').addEventListener('click', () => {
      if (state.inspectingHandIdx !== null) {
        executeRedrawCards([state.inspectingHandIdx]);
      }
    });

    initHandHorizontalScroll();

    // 手牌放大檢視確認彈窗
    $('btn-inspect-close').addEventListener('click', closeCardInspectModal);
    $('card-inspect-modal').addEventListener('click', (e) => {
      if (e.target === $('card-inspect-modal')) closeCardInspectModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!$('card-inspect-modal').classList.contains('hidden')) closeCardInspectModal();
        if (!$('rail-inspect-modal').classList.contains('hidden')) closeRailInspectModal();
      }
    });

    // 輿論發酵軸格子點擊放大檢視
    $('btn-rail-expand').addEventListener('click', () => openRailInspectModal('all'));
    document.querySelectorAll('#ferment-rail .rail-col').forEach((col) => {
      col.addEventListener('click', () => openRailInspectModal(col.dataset.stage || 'all'));
    });
    $('btn-rail-inspect-close').addEventListener('click', closeRailInspectModal);
    $('rail-inspect-modal').addEventListener('click', (e) => {
      if (e.target === $('rail-inspect-modal')) closeRailInspectModal();
    });
    document.querySelectorAll('#rail-filter-tabs .tool-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.railInspectFilter = btn.dataset.rstage || 'all';
        renderRailInspectList();
      });
    });
    $('btn-inspect-play').addEventListener('click', () => {
      const idx = state.inspectingHandIdx;
      const pub = getActivePublicState();
      const myPlayer = pub && pub.players ? pub.players[state.playerSide] : null;
      const card = myPlayer && myPlayer.hand ? myPlayer.hand[idx] : null;
      if (!card) {
        closeCardInspectModal();
        return;
      }
      if (card.targetType === 'none' || !card.targetType) {
        executePlayCard(idx, null);
      } else {
        closeCardInspectModal();
        state.selectedHandIdx = idx;
        state.pendingTargetType = card.targetType;
        renderBattle();
        showToast(
          card.targetType === 'voter'
            ? `🎯 請點選上方目標選民以打出「${card.name}」`
            : `📡 請點選發酵軸貼文以打出「${card.name}」`
        );
      }
    });

    $('btn-battle-home').addEventListener('click', () => {
      if (state.mode === 'online' && state.onlineClient) state.onlineClient.leaveRoom();
      switchScreen('screen-home');
    });

    // 戰情抽屜
    $('btn-open-intel').addEventListener('click', () => {
      $('intel-drawer-backdrop').classList.remove('hidden');
      if (state.drawerTab === 'chat') {
        state.unreadChat = 0;
        $('chat-unread-badge').classList.add('hidden');
      }
    });
    $('btn-close-intel').addEventListener('click', () => $('intel-drawer-backdrop').classList.add('hidden'));
    document.querySelectorAll('.drawer-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.drawerTab = tab.dataset.dtab;
        document.querySelectorAll('.drawer-tab').forEach((t) => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.drawer-pane').forEach((p) => {
          p.classList.toggle('active', p.id === `dtab-${state.drawerTab}`);
        });
        if (state.drawerTab === 'chat') {
          state.unreadChat = 0;
          $('chat-unread-badge').classList.add('hidden');
        }
      });
    });

    // 連線聊天室
    $('chat-send-btn').addEventListener('click', () => {
      const inp = $('chat-input');
      const txt = inp && inp.value.trim();
      if (!txt || !state.onlineClient) return;
      state.onlineClient.sendChat(txt, false);
      inp.value = '';
    });
    document.querySelectorAll('.quick-quip-btn').forEach((b) => {
      b.addEventListener('click', () => {
        if (state.onlineClient) state.onlineClient.sendChat(b.dataset.quip, true);
      });
    });

    // 多人大廳＆準備室
    $('multi-back-btn').addEventListener('click', () => {
      if (state.onlineClient) state.onlineClient.leaveRoom();
      $('multi-char-lobby').classList.add('hidden');
      $('multi-lobby-controls').classList.remove('hidden');
      $('queue-waiting-box').classList.add('hidden');
      $('room-hosting-box').classList.add('hidden');
      switchScreen('screen-home');
    });

    $('btn-public-match').addEventListener('click', () => {
      const client = ensureOnlineClient();
      const nick = $('multi-nickname-input').value.trim() || '台灣選民';
      saveNickname(nick);
      const cityId = $('multi-city-select').value || 'random';
      if (!client.connected) {
        client.connect(undefined, nick);
        showToast('正在連線伺服器，請稍候再點一次配對');
        return;
      }
      client.quickMatch(nick, 'random', cityId, 'random', buildAvatarPayload(), {
        useLobby: true,
        charChoice: 'random'
      });
    });

    $('btn-cancel-queue').addEventListener('click', () => {
      if (state.onlineClient) state.onlineClient.cancelQueue();
      $('queue-waiting-box').classList.add('hidden');
    });

    $('btn-create-named-room').addEventListener('click', () => {
      const client = ensureOnlineClient();
      const nick = $('multi-nickname-input').value.trim() || '房主';
      saveNickname(nick);
      const roomName = $('multi-room-name-input').value.trim();
      const cityId = $('multi-city-select').value || 'random';
      if (!client.connected) {
        client.connect(undefined, nick);
        showToast('正在連線伺服器，請稍候再試');
        return;
      }
      client.createRoom(nick, 'random', cityId, 'random', buildAvatarPayload(), {
        roomName,
        useLobby: true,
        charChoice: 'random'
      });
    });

    $('btn-join-named-room').addEventListener('click', () => {
      const client = ensureOnlineClient();
      const nick = $('multi-nickname-input').value.trim() || '挑戰者';
      saveNickname(nick);
      const target = $('multi-room-name-input').value.trim();
      if (!target) {
        showToast('請輸入要加入的房名或 6 碼房號！');
        return;
      }
      if (!client.connected) {
        client.connect(undefined, nick);
        showToast('正在連線伺服器，請稍候再試');
        return;
      }
      client.joinRoom(target, nick, buildAvatarPayload(), { useLobby: true, charChoice: 'random' });
    });

    $('btn-leave-hosting').addEventListener('click', () => {
      if (state.onlineClient) state.onlineClient.leaveRoom();
      $('room-hosting-box').classList.add('hidden');
    });

    document.querySelectorAll('.lobby-char-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.lobbyReady) {
          showToast('請先點「取消準備」再切換角色');
          return;
        }
        state.lobbyCharChoice = btn.dataset.choice;
        if (state.onlineClient) {
          state.onlineClient.selectChar(state.lobbyCharChoice, false, buildAvatarPayload());
        }
      });
    });

    $('btn-lobby-ready').addEventListener('click', () => {
      state.lobbyReady = !state.lobbyReady;
      if (state.onlineClient) {
        state.onlineClient.selectChar(state.lobbyCharChoice, state.lobbyReady, buildAvatarPayload());
      }
    });

    $('btn-lobby-leave').addEventListener('click', () => {
      if (state.onlineClient) state.onlineClient.leaveRoom();
      $('multi-char-lobby').classList.add('hidden');
      $('multi-lobby-controls').classList.remove('hidden');
    });

    // 商店操作
    $('hub-skip-reward-btn').addEventListener('click', () => {
      if (state.campaignRun) {
        Campaign.skipRewardForFunds(state.campaignRun);
        showToast('💰 放棄選牌，改領 +45 參選金');
        renderCampaignHub();
      }
    });

    $('hub-buy-pack-btn').addEventListener('click', () => {
      if (!state.campaignRun) return;
      const res = Campaign.buyRandomCardPack(state.campaignRun);
      if (!res.ok) showToast(res.message);
      else showToast('🎲 打開隨機卡包！請挑 1 張加入牌庫');
      renderCampaignHub();
    });

    document.querySelectorAll('#hub-deck-tool-tabs .tool-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.hubTool = btn.dataset.tool;
        renderCampaignHub();
      });
    });

    document.querySelectorAll('#hub-coat-picker .coat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.hubCoatType = btn.dataset.coat;
        renderCampaignHub();
      });
    });

    $('hub-next-stage-btn').addEventListener('click', () => {
      if (!state.campaignRun) return;
      Campaign.advanceToNextStage(state.campaignRun);
      $('campaign-hub-modal').classList.add('hidden');
      launchStoryStageMatch();
    });
  }

  function initHandHorizontalScroll() {
    const handGrid = $('hand-grid');
    if (!handGrid) return;

    let isDown = false;
    let startX = 0;
    let startScroll = 0;
    let dragged = false;
    let suppressClick = false;

    handGrid.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      isDown = true;
      dragged = false;
      startX = e.clientX;
      startScroll = handGrid.scrollLeft;
    });

    window.addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) {
        dragged = true;
        handGrid.classList.add('is-dragging');
      }
      if (dragged) {
        handGrid.scrollLeft = startScroll - dx;
      }
    });

    const endDrag = () => {
      if (!isDown) return;
      isDown = false;
      handGrid.classList.remove('is-dragging');
      if (dragged) {
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 120);
      }
      dragged = false;
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    handGrid.addEventListener(
      'click',
      (e) => {
        if (suppressClick) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );

    handGrid.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && handGrid.scrollWidth > handGrid.clientWidth) {
          e.preventDefault();
          handGrid.scrollLeft += e.deltaY;
        }
      },
      { passive: false }
    );

    const leftBtn = $('btn-hand-left');
    const rightBtn = $('btn-hand-right');
    if (leftBtn) {
      leftBtn.addEventListener('click', () => {
        handGrid.scrollBy({ left: -145, behavior: 'smooth' });
      });
    }
    if (rightBtn) {
      rightBtn.addEventListener('click', () => {
        handGrid.scrollBy({ left: 145, behavior: 'smooth' });
      });
    }
  }

  function init() {
    populateSelectors();
    loadCustomPhoto();
    bindEvents();
    syncAudioButtons();
    refreshCampaignResumePanel();
    refreshHomeCutouts();

    if (Live2DRig && typeof Live2DRig.preloadAll === 'function') {
      Promise.resolve(Live2DRig.preloadAll()).then(refreshHomeCutouts).catch(refreshHomeCutouts);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
