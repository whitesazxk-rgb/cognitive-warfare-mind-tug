(function (root) {
  'use strict';

  const CardsData =
    typeof module !== 'undefined' && module.exports
      ? require('../data/cards.js')
      : root.MindTug.CardsData;

  const STORAGE_KEY = 'mind_tug_roguelike_campaign_v1';
  const MAX_RELICS = 4;
  const PACK_COST = 65;
  const COAT_COST = 75;

  const CAMPAIGN_STAGES = [
    {
      index: 0,
      id: 'village',
      officeTier: 'village',
      title: '第 1 關｜里長選舉（基層暖身戰）',
      officeLabel: '里長',
      maxTurns: 6,
      institutionsMode: 'none',
      aiDifficulty: 'standard',
      rewardFunds: 110,
      cityPool: ['taipei', 'taichung', 'tainan', 'miaoli', 'yilan', 'pingtung'],
      desc: '巷弄耳語交鋒！無中央機關干擾，熟悉 10 張起手牌庫並賺取第一筆參選金。'
    },
    {
      index: 1,
      id: 'council',
      officeTier: 'council',
      title: '第 2 關｜縣市議員選舉（選區混戰）',
      officeTierLabel: '議員',
      officeLabel: '議員',
      maxTurns: 7,
      institutionsMode: 'local_only',
      aiDifficulty: 'tactical',
      rewardFunds: 140,
      cityPool: ['new_taipei', 'taoyuan', 'hsinchu_city', 'changhua', 'yunlin', 'hualien'],
      desc: '開放【地方政府】機關！對手開始運用議員建議款與潑髒水／洗白反擊套路。'
    },
    {
      index: 2,
      id: 'legislator',
      officeTier: 'legislator',
      title: '第 3 關｜立法委員選舉（國會攻防）',
      officeLabel: '立委',
      maxTurns: 8,
      institutionsMode: 'leg_exe',
      aiDifficulty: 'tactical',
      rewardFunds: 170,
      cityPool: ['taipei', 'kaohsiung', 'taichung', 'tainan', 'hsinchu_county', 'chiayi_county'],
      desc: '開放【立法院＋行政院】雙機關！國會霸台與部會稽查全面引爆。'
    },
    {
      index: 3,
      id: 'mayor',
      officeTier: 'mayor',
      title: '第 4 關｜直轄市長大選（最終決戰）',
      officeLabel: '市長',
      maxTurns: 8,
      institutionsMode: 'boss',
      aiDifficulty: 'tactical',
      rewardFunds: 240,
      cityPool: ['taipei', 'new_taipei', 'taichung', 'kaohsiung'],
      bossMods: [
        {
          id: 'boss_media_machine',
          name: '全國媒體一條龍',
          desc: '【最終 Boss 被動】第 2、4、6 回合開始時，全場隨機 2 群選民 +1 懷疑霧氣、撕裂 +8！'
        },
        {
          id: 'boss_special_prosecutor',
          name: '司法檢調特偵組',
          desc: '【最終 Boss 被動】第 2、4、6 回合開始時，若我方髒汙 >= 35 則下回合 -1 AP 且信任 -5！'
        }
      ],
      desc: '總統府＋四大機關全開！迎戰掌控 3 個機關與強大 Boss 被動技能的現任強敵！'
    }
  ];

  const CAMPAIGN_RELICS = [
    {
      id: 'rally_host',
      icon: '🎙️',
      name: '金牌造勢主持人',
      cost: 110,
      desc: '每回合打出的第 1 張【造勢卡】額外抽 1 張牌並返還 +1 AP！'
    },
    {
      id: 'clean_cpa',
      icon: '🧾',
      name: '透明會計師',
      cost: 100,
      desc: '每回合開始我方髒汙自動 -6，且每次降低自身髒汙時額外回復 +3 社會信任。'
    },
    {
      id: 'paparazzi',
      icon: '🕵️',
      name: '資深狗仔爆料王',
      cost: 115,
      desc: '每回合開始時，若對手髒汙值 >= 40，我方該回合自動額外獲得 +1 AP！'
    },
    {
      id: 'fact_alliance',
      icon: '🛡️',
      name: '事實查核聯盟背書',
      cost: 105,
      desc: '每關開局自動替票數最高的 2 個選民群體掛上【清醒護盾】！'
    },
    {
      id: 'cyber_chief',
      icon: '📱',
      name: '數位操盤總管',
      cost: 115,
      desc: '抹黑方第 1 格暗牌直接跳進第 2 格；陽光方每關第 1 回合開局多抽 1 張手牌！'
    },
    {
      id: 'caucus_whip',
      icon: '🏛️',
      name: '黨團總召人脈',
      cost: 120,
      desc: '進入有憲政機關的關卡時，開局自動強奪對手 1 個機關轉歸我方掌控！'
    },
    {
      id: 'grassroots_boss',
      icon: '🤝',
      name: '地方派系大樁腳',
      cost: 105,
      desc: '每關開局直接讓本區票數最大的核心票倉朝我方偏轉 +1 立場！'
    },
    {
      id: 'spin_doctor',
      icon: '🎭',
      name: '危機公關操盤手',
      cost: 110,
      desc: '每回合首張帶有髒汙效果的牌打出後，自身髒汙額外 -4、對手髒汙額外 +4！'
    }
  ];

  const CAMPAIGN_EVENTS = [
    {
      id: 'secret_donor',
      title: '💼 神秘金主深夜密會',
      desc: '一名財團代表在飯店私房提出大額現金贊助，但狗仔似乎已經在門口埋伏…',
      choices: [
        {
          label: '收下暗樁政治獻金（獻金 +140，下關開局自帶 22 點髒汙）',
          apply: (run) => {
            run.funds += 140;
            run.carryOverDirt = Math.min(70, (run.carryOverDirt || 0) + 22);
            return '獲得 140 獻金，但下一關開局將帶入 +22 髒汙風險！';
          }
        },
        {
          label: '公開婉拒並召開清廉記者會（下關開局信任 +10、髒汙歸零）',
          apply: (run) => {
            run.nextStartTrustBonus = (run.nextStartTrustBonus || 0) + 10;
            run.carryOverDirt = 0;
            return '樹立清廉形象！下一關開局社會信任 +10 且髒汙歸零！';
          }
        }
      ]
    },
    {
      id: 'tv_debate',
      title: '📺 黃金時段政策辯論邀請',
      desc: '收視率最高的談話性節目邀請你上台直播直球對決！',
      choices: [
        {
          label: '準備完整戰術簡報上陣（花費 60 獻金，隨機升級牌組內 1 張牌）',
          requiresFunds: 60,
          apply: (run) => {
            run.funds -= 60;
            const upgradable = run.deck.filter((c) => !c.upgraded);
            if (upgradable.length > 0) {
              const target = upgradable[Math.floor(Math.random() * upgradable.length)];
              const idx = run.deck.findIndex((c) => c.uid === target.uid);
              run.deck[idx] = upgradeCard(target);
              return `辯論表現亮眼！「${target.name}」成功升級為 ${run.deck[idx].name}！`;
            }
            run.nextStartBonusAp = (run.nextStartBonusAp || 0) + 1;
            return '所有牌已強化！獲得下一關第 1 回合額外 +1 AP！';
          }
        },
        {
          label: '派出發言人穩住基本盤（下一關第 1 回合額外 +1 AP）',
          apply: (run) => {
            run.nextStartBonusAp = (run.nextStartBonusAp || 0) + 1;
            return '保留體力與曝光度！下一關第 1 回合獲得額外 +1 AP！';
          }
        }
      ]
    },
    {
      id: 'temple_rally',
      title: '🏮 地方廟口義賣與掃街祈福',
      desc: '廟會湧入大批鄉親，義工團隊詢問是否加碼舉辦祈福義賣會。',
      choices: [
        {
          label: '精簡競選文宣包袱（免費從牌庫移除 1 張最不順手的牌）',
          apply: (run) => {
            if (run.deck.length > 6) {
              run.deck.shift();
              return '已移除牌庫第一張基礎牌，抽牌更穩定精準！';
            }
            run.funds += 60;
            return '牌庫已極簡（6 張上限），改獲義賣捐款 +60 獻金！';
          }
        },
        {
          label: '全場發放競選小物募款（獻金 +85、開局清洗髒汙 -15）',
          apply: (run) => {
            run.funds += 85;
            run.carryOverDirt = Math.max(0, (run.carryOverDirt || 0) - 15);
            return '鄉親熱情響應！獲得 85 獻金且降低下關 15 點髒汙！';
          }
        }
      ]
    },
    {
      id: 'influencer_collab',
      title: '🎬 百萬訂閱網紅合作提案',
      desc: '當紅直播主問你要不要來一場百無禁忌的「Fast Q&A 選戰拷問」。',
      choices: [
        {
          label: '付費買下黃金聯名置入（花費 80 獻金，立即獲得隨機 1 張稀有補強卡）',
          requiresFunds: 80,
          apply: (run) => {
            run.funds -= 80;
            const pool = getCardPoolForSide(run.playerSide);
            const picked = pool[Math.floor(Math.random() * pool.length)];
            run.deck.push(makeDeckInstance(picked, run));
            return `聯名流量爆棚！將「${picked.name}」加入構築牌庫！`;
          }
        },
        {
          label: '免費開箱競選政見手冊（下關開局社會信任 +6、獻金 +45）',
          apply: (run) => {
            run.funds += 45;
            run.nextStartTrustBonus = (run.nextStartTrustBonus || 0) + 6;
            return '收穫年輕族群好感！獲得 45 獻金且下關信任 +6！';
          }
        }
      ]
    },
    {
      id: 'veteran_endorse',
      title: '🍵 跨黨派政壇大佬私下拜會',
      desc: '地方退位老議長約你泡茶，暗示可以牽線基層系統，但也可能惹議。',
      choices: [
        {
          label: '請求大佬牽線系統（下一關開局強奪 1 個中立/對手機關、自身髒汙 +12）',
          apply: (run) => {
            run.bonusInstitutionSteal = (run.bonusInstitutionSteal || 0) + 1;
            run.carryOverDirt = Math.min(70, (run.carryOverDirt || 0) + 12);
            return '談成幕後換票！下一關額外掌控 1 個機關，但開局帶入 +12 髒汙！';
          }
        },
        {
          label: '堅守原則婉拒密室交換（獻金 +65、下關第 1 回合 +1 AP）',
          apply: (run) => {
            run.funds += 65;
            run.nextStartBonusAp = (run.nextStartBonusAp || 0) + 1;
            return '支持者力讚骨氣！獲得 65 獻金且下一關首回合 +1 AP！';
          }
        }
      ]
    },
    {
      id: 'final_sprint_poll',
      title: '📊 封關民調前夜危機會議',
      desc: '距離下一場選戰只剩最後一夜，幕僚群提出兩個緊急動員方案。',
      choices: [
        {
          label: '全面投放關鍵字反制預告（花費 50 獻金，下關開局對手髒汙 +18）',
          requiresFunds: 50,
          apply: (run) => {
            run.funds -= 50;
            run.nextOppStartDirt = (run.nextOppStartDirt || 0) + 18;
            return '搶先揭露對手黑料！下一關開局對手直接背負 +18 髒汙！';
          }
        },
        {
          label: '養精蓄銳重整團隊士氣（獻金 +75、清洗全部累積髒汙）',
          apply: (run) => {
            run.funds += 75;
            run.carryOverDirt = 0;
            return '團隊狀態重回巔峰！獲得 75 獻金且累積髒汙全數歸零！';
          }
        }
      ]
    }
  ];

  const STARTER_IDS = {
    defender: ['D01', 'D02', 'D03', 'D05', 'D07', 'D10', 'D16', 'D22', 'D26', 'D27'],
    manipulator: ['M01', 'M02', 'M03', 'M05', 'M07', 'M14', 'M24', 'M25', 'M27', 'M29']
  };

  function getCardPoolForSide(side) {
    const base = side === 'manipulator' ? CardsData.MANIPULATOR_CARDS : CardsData.DEFENDER_CARDS;
    const powers = (CardsData.POWER_CARDS || [])
      .filter((p) => p.side === side || p.side === 'both')
      .map((p) => Object.assign({}, p, { side }));
    return base.concat(powers);
  }

  function makeDeckInstance(tpl, run) {
    const uid = `cmp-${run.nextCardSeq++}`;
    return Object.assign({}, tpl, { uid, upgraded: false, upgradedBonus: false, coating: tpl.coating || null });
  }

  function upgradeCard(card) {
    if (!card || card.upgraded) return card;
    const next = Object.assign({}, card, { upgraded: true });
    if (!next.name.endsWith('★+')) {
      next.name = `${next.name} ★+`;
    }
    if (next.cost >= 2) {
      next.cost = next.cost - 1;
      next.description = `【已升級：費用 -1】${next.description}`;
    } else {
      next.upgradedBonus = true;
      next.description =
        next.side === 'defender'
          ? `【已升級：目標再+1立場/全場+3信任】${next.description}`
          : `【已升級：目標再-1立場/敵汙+6】${next.description}`;
    }
    return next;
  }

  function createRun(playerSide, charId, playerNamesOrStr) {
    const side = playerSide === 'manipulator' ? 'manipulator' : 'defender';
    const pool = getCardPoolForSide(side);
    const rolled =
      typeof CardsData.rollMatchProfiles === 'function'
        ? CardsData.rollMatchProfiles()
        : { manipulator: {}, defender: {} };
    const cleanOne = (raw, fallback) => {
      const s = String(raw == null ? '' : raw).replace(/[\r\n\t]/g, ' ').trim().slice(0, 12);
      return s || fallback;
    };
    const rawNames =
      playerNamesOrStr && typeof playerNamesOrStr === 'object'
        ? playerNamesOrStr
        : playerNamesOrStr
        ? { [side]: String(playerNamesOrStr) }
        : {};
    const playerNames = {
      defender: cleanOne(rawNames.defender, '宅洋'),
      manipulator: cleanOne(rawNames.manipulator, '鼠寶')
    };

    const run = {
      id: `run-${Date.now()}`,
      playerSide: side,
      charId: charId || (side === 'defender' ? 'sunshine' : 'smear'),
      playerName: playerNames[side],
      playerNames,
      playerProfile: rolled[side],
      stageIndex: 0,
      status: 'playing', // 'playing' | 'hub' | 'won' | 'lost'
      funds: 90,
      nextCardSeq: 1,
      deck: [],
      relicIds: [],
      carryOverDirt: 0,
      nextStartTrustBonus: 0,
      nextStartBonusAp: 0,
      nextOppStartDirt: 0,
      bonusInstitutionSteal: 0,
      usedEventIds: [],
      stageCities: [],
      pendingHub: null,
      upgradeCost: 60,
      removeCost: 50,
      packCost: PACK_COST,
      coatCost: COAT_COST,
      maxRelics: MAX_RELICS
    };

    const ids = STARTER_IDS[side];
    ids.forEach((id) => {
      const tpl = pool.find((c) => c.id === id);
      if (tpl) run.deck.push(makeDeckInstance(tpl, run));
    });

    // 為 4 個關卡預選不重複台灣縣市
    CAMPAIGN_STAGES.forEach((st) => {
      const candidates = st.cityPool.filter((cid) => !run.stageCities.includes(cid));
      const list = candidates.length > 0 ? candidates : st.cityPool;
      const chosen = list[Math.floor(Math.random() * list.length)];
      run.stageCities.push(chosen);
    });

    return run;
  }

  function pickInstitutionsForStage(stage, run) {
    const ids = ['legislative', 'executive', 'local', 'presidential'];
    const pSide = run.playerSide;
    const oSide = pSide === 'defender' ? 'manipulator' : 'defender';
    const inst = {
      legislative: 'neutral',
      executive: 'neutral',
      local: 'neutral',
      presidential: 'neutral'
    };

    if (stage.institutionsMode === 'local_only') {
      inst.local = Math.random() < 0.5 ? pSide : oSide;
    } else if (stage.institutionsMode === 'leg_exe') {
      const flip = Math.random() < 0.5;
      inst.legislative = flip ? pSide : oSide;
      inst.executive = flip ? oSide : pSide;
    } else if (stage.institutionsMode === 'half') {
      const copy = ids.slice().sort(() => Math.random() - 0.5);
      inst[copy[0]] = pSide;
      inst[copy[1]] = oSide;
    } else if (stage.institutionsMode === 'random') {
      const copy = ids.slice().sort(() => Math.random() - 0.5);
      inst[copy[0]] = pSide;
      inst[copy[1]] = pSide;
      inst[copy[2]] = oSide;
      inst[copy[3]] = oSide;
    } else if (stage.institutionsMode === 'boss') {
      const copy = ids.slice().sort(() => Math.random() - 0.5);
      inst[copy[0]] = pSide;
      inst[copy[1]] = oSide;
      inst[copy[2]] = oSide;
      inst[copy[3]] = oSide;
    }

    // 幕僚「黨團總召人脈」或大佬事件額外搶奪對手機關
    const steals =
      (stage.institutionsMode !== 'none' && run.relicIds.includes('caucus_whip') ? 1 : 0) +
      (run.bonusInstitutionSteal || 0);
    if (steals > 0) {
      const scope =
        stage.institutionsMode === 'local_only'
          ? ['local']
          : stage.institutionsMode === 'leg_exe'
          ? ['legislative', 'executive']
          : ids;
      const targetIds = scope.filter((id) => inst[id] === oSide).concat(scope.filter((id) => inst[id] === 'neutral'));
      for (let i = 0; i < Math.min(steals, targetIds.length); i++) {
        inst[targetIds[i]] = pSide;
      }
    }
    return inst;
  }

  function buildStageEngineOptions(run) {
    const stage = CAMPAIGN_STAGES[run.stageIndex] || CAMPAIGN_STAGES[0];
    const cityId = run.stageCities[run.stageIndex] || 'random';
    const institutions = pickInstitutionsForStage(stage, run);
    let bossMod = null;
    if (stage.bossMods && stage.bossMods.length > 0) {
      bossMod = stage.bossMods[Math.floor(Math.random() * stage.bossMods.length)];
    }

    const aiProfiles = CardsData.AI_PROFILES || [];
    const aiProfile = aiProfiles[run.stageIndex % Math.max(1, aiProfiles.length)];
    const oppSide = run.playerSide === 'defender' ? 'manipulator' : 'defender';
    const stageProfiles =
      typeof CardsData.rollMatchProfiles === 'function'
        ? CardsData.rollMatchProfiles({ [run.playerSide]: run.playerProfile })
        : null;

    return {
      cityId,
      institutions,
      roles: {
        [run.playerSide]: 'opposition',
        [oppSide]: 'incumbent'
      },
      maxTurns: stage.maxTurns,
      aiDifficulty: stage.aiDifficulty,
      aiProfileId: aiProfile ? aiProfile.id : 'collaborator',
      officeTier: stage.officeTier,
      profiles: stageProfiles,
      playerNames: run.playerNames || (run.playerName ? { [run.playerSide]: run.playerName } : null),
      campaign: {
        stageIndex: stage.index,
        stageTitle: stage.title,
        officeLabel: stage.officeLabel,
        officeTier: stage.officeTier,
        playerSide: run.playerSide,
        charId: run.charId,
        customDeck: run.deck.map((c) => Object.assign({}, c)),
        relicIds: run.relicIds.slice(),
        startDirt: {
          [run.playerSide]: run.carryOverDirt || 0,
          [oppSide]: run.nextOppStartDirt || 0
        },
        startTrust: 55 + (run.nextStartTrustBonus || 0),
        startBonusAp: run.nextStartBonusAp || 0,
        bossMod
      }
    };
  }

  function completeStageVictory(run, votes, finalDirt, goldBonusFunds) {
    const stage = CAMPAIGN_STAGES[run.stageIndex] || CAMPAIGN_STAGES[0];
    const myVotes = run.playerSide === 'defender' ? votes.defVotes : votes.atkVotes;
    const oppVotes = run.playerSide === 'defender' ? votes.atkVotes : votes.defVotes;
    const margin = Math.max(0, myVotes - oppVotes);
    const earnedFunds = stage.rewardFunds + margin + (goldBonusFunds || 0);

    run.funds += earnedFunds;
    run.carryOverDirt = Math.min(40, Math.round(((finalDirt && finalDirt[run.playerSide]) || 0) * 0.35));
    run.nextStartTrustBonus = 0;
    run.nextStartBonusAp = 0;
    run.nextOppStartDirt = 0;
    run.bonusInstitutionSteal = 0;

    if (run.stageIndex >= CAMPAIGN_STAGES.length - 1) {
      run.status = 'won';
      run.pendingHub = null;
      saveRun(run);
      return { finishedCampaign: true, earnedFunds, run };
    }

    run.status = 'hub';
    const pool = getCardPoolForSide(run.playerSide).slice().sort(() => Math.random() - 0.5);
    const rewardChoices = pool.slice(0, 3).map((tpl) => Object.assign({}, tpl));
    const unownedRelics = CAMPAIGN_RELICS.filter((r) => !run.relicIds.includes(r.id)).sort(() => Math.random() - 0.5);
    const shopRelics = unownedRelics.slice(0, 3);

    const unusedEvents = CAMPAIGN_EVENTS.filter((ev) => !run.usedEventIds.includes(ev.id));
    const eventPool = unusedEvents.length > 0 ? unusedEvents : CAMPAIGN_EVENTS;
    const chosenEvent = eventPool[Math.floor(Math.random() * eventPool.length)];
    if (chosenEvent) run.usedEventIds.push(chosenEvent.id);

    run.pendingHub = {
      earnedFunds,
      rewardChoices,
      rewardPicked: false,
      packChoices: null,
      shopRelics,
      eventId: chosenEvent ? chosenEvent.id : null,
      eventResolved: false,
      eventOutcome: ''
    };
    saveRun(run);
    return { finishedCampaign: false, earnedFunds, run };
  }

  function pickRewardCard(run, idx) {
    if (!run || !run.pendingHub || run.pendingHub.rewardPicked) return null;
    const tpl = run.pendingHub.rewardChoices[idx];
    if (!tpl) return null;
    const inst = makeDeckInstance(tpl, run);
    run.deck.push(inst);
    run.pendingHub.rewardPicked = true;
    saveRun(run);
    return inst;
  }

  function skipRewardForFunds(run) {
    if (!run || !run.pendingHub || run.pendingHub.rewardPicked) return false;
    run.funds += 45;
    run.pendingHub.rewardPicked = true;
    saveRun(run);
    return true;
  }

  function buyRandomCardPack(run) {
    if (!run || !run.pendingHub) return { ok: false, message: '目前不在整備商店' };
    const cost = run.packCost || PACK_COST;
    if (run.funds < cost) return { ok: false, message: `需要 ${cost} 參選金` };
    if (run.pendingHub.packChoices && run.pendingHub.packChoices.length > 0) {
      return { ok: false, message: '請先從目前打開的卡包挑選 1 張！' };
    }
    run.funds -= cost;
    const pool = getCardPoolForSide(run.playerSide).slice().sort(() => Math.random() - 0.5);
    run.pendingHub.packChoices = pool.slice(0, 3).map((tpl) => Object.assign({}, tpl));
    saveRun(run);
    return { ok: true, choices: run.pendingHub.packChoices };
  }

  function pickPackCard(run, idx) {
    if (!run || !run.pendingHub || !Array.isArray(run.pendingHub.packChoices)) return null;
    const tpl = run.pendingHub.packChoices[idx];
    if (!tpl) return null;
    const inst = makeDeckInstance(tpl, run);
    run.deck.push(inst);
    run.pendingHub.packChoices = null;
    saveRun(run);
    return inst;
  }

  function coatDeckCard(run, uid, coatingId) {
    if (!run) return { ok: false, message: '無進行中的戰役' };
    const coat = (CardsData.CARD_COATINGS || {})[coatingId];
    if (!coat) return { ok: false, message: '無效的鍍層種類' };
    const cost = run.coatCost || COAT_COST;
    if (run.funds < cost) return { ok: false, message: `需要 ${cost} 參選金` };
    const idx = run.deck.findIndex((c) => c.uid === uid);
    if (idx === -1) return { ok: false, message: '找不到此卡牌' };
    run.funds -= cost;
    const updated = Object.assign({}, run.deck[idx], { coating: coatingId });
    if (coatingId === 'glass') updated.exhaust = true;
    run.deck[idx] = updated;
    saveRun(run);
    return { ok: true, card: updated, coating: coat };
  }

  function buyRelic(run, relicId) {
    if (!run || run.relicIds.includes(relicId)) return { ok: false, message: '已招募此幕僚' };
    if (run.relicIds.length >= (run.maxRelics || MAX_RELICS)) {
      return { ok: false, message: `幕僚小丑槽已滿（上限 ${run.maxRelics || MAX_RELICS} 位）！` };
    }
    const relic = CAMPAIGN_RELICS.find((r) => r.id === relicId);
    if (!relic) return { ok: false, message: '找不到幕僚資料' };
    if (run.funds < relic.cost) return { ok: false, message: '政治獻金不足' };
    run.funds -= relic.cost;
    run.relicIds.push(relic.id);
    if (run.pendingHub && Array.isArray(run.pendingHub.shopRelics)) {
      run.pendingHub.shopRelics = run.pendingHub.shopRelics.filter((r) => r.id !== relic.id);
    }
    saveRun(run);
    return { ok: true, relic };
  }

  function upgradeDeckCard(run, uid) {
    if (!run) return { ok: false, message: '無進行中的戰役' };
    const cost = run.upgradeCost || 60;
    if (run.funds < cost) return { ok: false, message: '政治獻金不足' };
    const idx = run.deck.findIndex((c) => c.uid === uid);
    if (idx === -1) return { ok: false, message: '找不到此卡牌' };
    if (run.deck[idx].upgraded) return { ok: false, message: '此卡已完成升級' };
    run.funds -= cost;
    run.deck[idx] = upgradeCard(run.deck[idx]);
    saveRun(run);
    return { ok: true, card: run.deck[idx] };
  }

  function removeDeckCard(run, uid) {
    if (!run) return { ok: false, message: '無進行中的戰役' };
    if (run.deck.length <= 6) return { ok: false, message: '牌庫至少須保留 6 張核心卡牌！' };
    const cost = run.removeCost || 50;
    if (run.funds < cost) return { ok: false, message: '政治獻金不足' };
    const idx = run.deck.findIndex((c) => c.uid === uid);
    if (idx === -1) return { ok: false, message: '找不到此卡牌' };
    const removed = run.deck.splice(idx, 1)[0];
    run.funds -= cost;
    saveRun(run);
    return { ok: true, removed };
  }

  function resolveEventChoice(run, choiceIdx) {
    if (!run || !run.pendingHub || run.pendingHub.eventResolved) return { ok: false, message: '事件已處理' };
    const ev = CAMPAIGN_EVENTS.find((e) => e.id === run.pendingHub.eventId);
    if (!ev || !ev.choices[choiceIdx]) return { ok: false, message: '無效選項' };
    const ch = ev.choices[choiceIdx];
    if (ch.requiresFunds && run.funds < ch.requiresFunds) {
      return { ok: false, message: `需要 ${ch.requiresFunds} 政治獻金！` };
    }
    const outcome = ch.apply(run);
    run.pendingHub.eventResolved = true;
    run.pendingHub.eventOutcome = outcome;
    saveRun(run);
    return { ok: true, outcome };
  }

  function advanceToNextStage(run) {
    if (!run || run.stageIndex >= CAMPAIGN_STAGES.length - 1) return false;
    run.stageIndex += 1;
    run.status = 'playing';
    run.pendingHub = null;
    saveRun(run);
    return true;
  }

  function saveRun(run) {
    try {
      if (typeof localStorage !== 'undefined' && run) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(run));
      }
    } catch (_) {}
  }

  function loadRun() {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.deck)) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function clearRun() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_) {}
  }

  const exported = {
    MAX_RELICS,
    PACK_COST,
    COAT_COST,
    CAMPAIGN_STAGES,
    CAMPAIGN_RELICS,
    CAMPAIGN_EVENTS,
    STARTER_IDS,
    upgradeCard,
    createRun,
    buildStageEngineOptions,
    completeStageVictory,
    pickRewardCard,
    skipRewardForFunds,
    buyRandomCardPack,
    pickPackCard,
    coatDeckCard,
    buyRelic,
    upgradeDeckCard,
    removeDeckCard,
    resolveEventChoice,
    advanceToNextStage,
    saveRun,
    loadRun,
    clearRun
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.MindTug = root.MindTug || {};
  root.MindTug.Campaign = exported;
})(typeof window !== 'undefined' ? window : globalThis);
