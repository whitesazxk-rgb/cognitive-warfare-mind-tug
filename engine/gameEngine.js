(function (root) {
  'use strict';

  const CardsData =
    typeof module !== 'undefined' && module.exports
      ? require('../data/cards.js')
      : root.MindTug.CardsData;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function buildDeck(cardTemplates) {
    const list = [];
    cardTemplates.forEach((tpl) => {
      list.push(Object.assign({}, tpl));
      list.push(Object.assign({}, tpl));
    });
    return shuffle(list);
  }

  function resolveInstitutions(cfg) {
    const ids = ['legislative', 'executive', 'local', 'presidential'];
    const result = {};
    if (cfg === 'none') {
      ids.forEach((id) => { result[id] = 'neutral'; });
      return result;
    }
    if (cfg === 'local_only') {
      ids.forEach((id) => { result[id] = 'neutral'; });
      result.local = Math.random() < 0.5 ? 'defender' : 'manipulator';
      return result;
    }
    if (cfg === 'leg_exe') {
      ids.forEach((id) => { result[id] = 'neutral'; });
      const flip = Math.random() < 0.5;
      result.legislative = flip ? 'defender' : 'manipulator';
      result.executive = flip ? 'manipulator' : 'defender';
      return result;
    }
    if (!cfg || cfg === 'random' || cfg.mode === 'random') {
      const order = shuffle(ids);
      result[order[0]] = 'manipulator';
      result[order[1]] = 'manipulator';
      result[order[2]] = 'defender';
      result[order[3]] = 'defender';
      return result;
    }
    ids.forEach((id) => {
      const v = cfg[id];
      result[id] = v === 'manipulator' || v === 'defender' || v === 'neutral' ? v : 'neutral';
    });
    return result;
  }

  function resolvePoliticalRoles(cfg) {
    if (
      cfg &&
      typeof cfg === 'object' &&
      (cfg.manipulator === 'incumbent' || cfg.manipulator === 'opposition') &&
      (cfg.defender === 'incumbent' || cfg.defender === 'opposition') &&
      cfg.manipulator !== cfg.defender
    ) {
      return { manipulator: cfg.manipulator, defender: cfg.defender };
    }
    return Math.random() < 0.5
      ? { manipulator: 'incumbent', defender: 'opposition' }
      : { manipulator: 'opposition', defender: 'incumbent' };
  }

  class GameEngine {
    constructor(options) {
      const opts = options || {};
      this.maxTurns = opts.maxTurns || 8;
      this.selectedCityId = opts.cityId || 'random';
      this.selectedInstitutions = opts.institutions || 'random';
      this.selectedRoles = opts.roles || 'random';
      this.selectedProfiles = opts.profiles || null;
      this.customPlayerNames = opts.playerNames || null;
      this.officeTier = opts.officeTier || (opts.campaign && opts.campaign.officeTier) || 'mayor';
      this.campaign = opts.campaign || null;
      this.reset(this.selectedCityId, this.selectedInstitutions, this.campaign, this.selectedRoles, this.selectedProfiles, this.customPlayerNames);
    }

    hasPower(side, powerId) {
      return !!(
        this.activePowers &&
        Array.isArray(this.activePowers[side]) &&
        this.activePowers[side].some((p) => p.id === powerId)
      );
    }

    addHype(side, delta) {
      if (!this.hypeMult || this.hypeMult[side] === undefined || !delta) return;
      this.hypeMult[side] = Number(clamp((this.hypeMult[side] || 1.0) + delta, 1.0, 3.0).toFixed(2));
    }

    injectCurse(targetSide, curseId) {
      const tpl = (CardsData.CURSE_CARDS || {})[curseId];
      const player = this.players && this.players[targetSide];
      if (!tpl || !player) return null;
      const inst = Object.assign({}, tpl, { side: targetSide, uid: `crs-${this.nextTrackUid++}` });
      const insertAt = Math.max(0, player.deck.length - 1);
      player.deck.splice(insertAt, 0, inst);
      return inst;
    }

    hasRelic(side, relicId) {
      return !!(
        this.campaign &&
        this.campaign.playerSide === side &&
        Array.isArray(this.campaign.relicIds) &&
        this.campaign.relicIds.includes(relicId)
      );
    }

    pickCity(cityId) {
      const list = CardsData.TAIWAN_CITIES;
      if (cityId && cityId !== 'random') {
        const found = list.find((c) => c.id === cityId);
        if (found) return Object.assign({}, found);
      }
      const idx = Math.floor(Math.random() * list.length);
      return Object.assign({}, list[idx]);
    }

    formatEventText(tpl) {
      if (!tpl) return null;
      return {
        id: tpl.id || null,
        title: tpl.title
          .replace(/\{city\}/g, this.city.name)
          .replace(/\{office\}/g, this.city.officeTitle),
        desc: tpl.desc
          .replace(/\{city\}/g, this.city.name)
          .replace(/\{office\}/g, this.city.officeTitle)
      };
    }

    getTurnEvent(turn) {
      if (this.activeTurnEvent && this.turn === turn) {
        return this.activeTurnEvent;
      }
      const tpl = CardsData.TURN_EVENTS[turn];
      return this.formatEventText(tpl);
    }

    _freshTurnState() {
      return {
        comboCount: 0,
        redrawsLeft: 1,
        playedTags: [],
        nextTrackInstantStage2: false,
        nextDefCostDiscount: 0,
        coercionComboUsed: false,
        reconcileComboUsed: false,
        relicSpinUsed: false,
        relicRallyUsed: false
      };
    }

    _freshRoundState() {
      return {
        activeNewsId: null,
        firstRallyUsed: { manipulator: false, defender: false }
      };
    }

    reset(cityId, institutionsCfg, campaignCfg, rolesCfg, profilesCfg, playerNamesCfg) {
      if (cityId !== undefined) {
        this.selectedCityId = cityId;
      }
      if (institutionsCfg !== undefined) {
        this.selectedInstitutions = institutionsCfg;
      }
      if (campaignCfg !== undefined) {
        this.campaign = campaignCfg;
      }
      if (rolesCfg !== undefined) {
        this.selectedRoles = rolesCfg;
      }
      if (profilesCfg !== undefined) {
        this.selectedProfiles = profilesCfg;
      }
      if (playerNamesCfg !== undefined) {
        this.customPlayerNames = playerNamesCfg;
      }
      this.city = this.pickCity(this.selectedCityId);
      this.institutions = resolveInstitutions(this.selectedInstitutions);
      const effectiveRolesCfg =
        this.campaign && (this.campaign.playerSide === 'manipulator' || this.campaign.playerSide === 'defender')
          ? {
              [this.campaign.playerSide]: 'opposition',
              [this.campaign.playerSide === 'defender' ? 'manipulator' : 'defender']: 'incumbent'
            }
          : this.selectedRoles;
      this.roles = resolvePoliticalRoles(effectiveRolesCfg);
      this.profiles =
        typeof CardsData.rollMatchProfiles === 'function'
          ? CardsData.rollMatchProfiles(this.selectedProfiles)
          : {
              manipulator: { party: 'blue', family: 'ordinary', education: 'practical', network: 'solo' },
              defender: { party: 'green', family: 'ordinary', education: 'practical', network: 'solo' }
            };
      this.turn = 1;
      this.activeSide = 'manipulator';
      this.gameOver = false;
      this.winner = null;
      const ordinaryTrustBonus = this.profiles.defender.family === 'ordinary' ? 8 : 0;
      this.trust = clamp(
        (this.campaign && typeof this.campaign.startTrust === 'number' ? this.campaign.startTrust : 55) + ordinaryTrustBonus,
        0,
        100
      );
      this.polarization = 25;
      this.dirt = {
        manipulator: clamp(
          (this.campaign && this.campaign.startDirt && this.campaign.startDirt.manipulator) || 0,
          0,
          100
        ),
        defender: clamp(
          (this.campaign && this.campaign.startDirt && this.campaign.startDirt.defender) || 0,
          0,
          100
        )
      };
      this.hypeMult = { manipulator: 1.0, defender: 1.0 };
      this.activePowers = { manipulator: [], defender: [] };
      this.earnedGoldFunds = { manipulator: 0, defender: 0 };
      this.nextTrackUid = 1;
      this.logs = [];
      this.track = [];
      this.usedNewsIds = [];
      this.activeTurnEvent = null;
      this.pendingBonusAp = { manipulator: 0, defender: 0 };
      this.turnState = this._freshTurnState();
      this.roundState = this._freshRoundState();
      this.lastEvents = [];

      const regionalVotes =
        typeof CardsData.generateRegionalVotes === 'function'
          ? CardsData.generateRegionalVotes(this.city)
          : null;

      this.voters = CardsData.VOTER_BLOCS.map((v) => ({
        id: v.id,
        name: v.name,
        baseVotes: (regionalVotes && regionalVotes[v.id]) || v.baseVotes,
        stance: v.initialStance,
        trait: v.trait,
        shield: false,
        fog: 0,
        apathy: 0,
        coerced: false
      }));

      const manipDeck =
        this.campaign && this.campaign.playerSide === 'manipulator' && Array.isArray(this.campaign.customDeck)
          ? shuffle(this.campaign.customDeck.map((c) => Object.assign({}, c)))
          : buildDeck(CardsData.MANIPULATOR_CARDS);
      const defDeck =
        this.campaign && this.campaign.playerSide === 'defender' && Array.isArray(this.campaign.customDeck)
          ? shuffle(this.campaign.customDeck.map((c) => Object.assign({}, c)))
          : buildDeck(CardsData.DEFENDER_CARDS);

      if (!this.campaign || this.campaign.playerSide !== 'manipulator') {
        (CardsData.POWER_CARDS || [])
          .filter((p) => p.side === 'manipulator' || p.side === 'both')
          .forEach((p) => manipDeck.push(Object.assign({}, p, { side: 'manipulator' })));
      }
      if (!this.campaign || this.campaign.playerSide !== 'defender') {
        (CardsData.POWER_CARDS || [])
          .filter((p) => p.side === 'defender' || p.side === 'both')
          .forEach((p) => defDeck.push(Object.assign({}, p, { side: 'defender' })));
      }

      const priorityManip = [];
      const priorityDef = [];
      const manipInstNames = [];
      const defInstNames = [];

      (CardsData.INSTITUTIONS || []).forEach((inst) => {
        const owner = this.institutions[inst.id];
        if (owner === 'manipulator') {
          manipInstNames.push(inst.name);
          const tpl = CardsData.INSTITUTION_CARDS[inst.manipulatorCardId];
          if (tpl) {
            manipDeck.unshift(Object.assign({}, tpl));
            priorityManip.push(Object.assign({}, tpl));
          }
        } else if (owner === 'defender') {
          defInstNames.push(inst.name);
          const tpl = CardsData.INSTITUTION_CARDS[inst.defenderCardId];
          if (tpl) {
            defDeck.unshift(Object.assign({}, tpl));
            priorityDef.push(Object.assign({}, tpl));
          }
        }
      });

      const roleCardsMap = CardsData.ROLE_CARDS || {};
      const manipRoleIds =
        this.roles.manipulator === 'incumbent' ? ['RM_INC_1', 'RM_INC_2'] : ['RM_OPP_1', 'RM_OPP_2'];
      const defRoleIds =
        this.roles.defender === 'incumbent' ? ['RD_INC_1', 'RD_INC_2'] : ['RD_OPP_1', 'RD_OPP_2'];
      const manipRoleCards = manipRoleIds.map((id) => roleCardsMap[id]).filter(Boolean).map((tpl) => Object.assign({}, tpl));
      const defRoleCards = defRoleIds.map((id) => roleCardsMap[id]).filter(Boolean).map((tpl) => Object.assign({}, tpl));
      manipRoleCards.forEach((c) => manipDeck.push(c));
      defRoleCards.forEach((c) => defDeck.push(c));

      const mDyn =
        typeof CardsData.buildDynamicProfileCards === 'function'
          ? CardsData.buildDynamicProfileCards('manipulator', this.profiles.manipulator, this.profiles.defender, this.roles.manipulator === 'incumbent', this.officeTier)
          : { cards: [], notes: [] };
      const dDyn =
        typeof CardsData.buildDynamicProfileCards === 'function'
          ? CardsData.buildDynamicProfileCards('defender', this.profiles.defender, this.profiles.manipulator, this.roles.defender === 'incumbent', this.officeTier)
          : { cards: [], notes: [] };
      this.dynamicCardSummary = { manipulator: mDyn.notes, defender: dDyn.notes };
      mDyn.cards.forEach((c) => manipDeck.push(c));
      dDyn.cards.forEach((c) => defDeck.push(c));

      const tailManip = priorityManip.slice(0, 1).concat(manipRoleCards.slice(0, 1)).concat(mDyn.cards.slice(0, 1));
      const tailDef = priorityDef.slice(0, 1).concat(defRoleCards.slice(0, 1)).concat(dDyn.cards.slice(0, 1));
      const finalManipDeck = shuffle(manipDeck).concat(tailManip);
      const finalDefDeck = shuffle(defDeck).concat(tailDef);

      const sanitizePlayerName = (raw, fallback) => {
        const cleaned = String(raw == null ? '' : raw).replace(/[\r\n\t]/g, ' ').trim().slice(0, 14);
        return cleaned || fallback;
      };

      this.players = {
        manipulator: {
          side: 'manipulator',
          name: sanitizePlayerName(this.customPlayerNames && this.customPlayerNames.manipulator, '鼠寶（造謠操盤）'),
          ap: 4,
          maxAp: 4,
          deck: finalManipDeck,
          hand: [],
          discard: []
        },
        defender: {
          side: 'defender',
          name: sanitizePlayerName(this.customPlayerNames && this.customPlayerNames.defender, '宅洋（陽光政見）'),
          ap: 4,
          maxAp: 4,
          deck: finalDefDeck,
          hand: [],
          discard: []
        }
      };

      this.drawToHand('manipulator', 5);
      this.drawToHand('defender', 5);

      const top2 = this.voters.slice().sort((a, b) => b.baseVotes - a.baseVotes).slice(0, 2);
      const coreDesc = top2.map((v) => `${v.name} ${v.baseVotes} 票`).join('、');
      const officeLabel =
        this.campaign && this.campaign.officeLabel
          ? this.campaign.officeLabel
          : `${this.city.name}${this.city.officeTitle}`;
      const incOwner = this.roles.manipulator === 'incumbent' ? this.players.manipulator.name : this.players.defender.name;
      const oppOwner = this.roles.manipulator === 'opposition' ? this.players.manipulator.name : this.players.defender.name;
      this.addLog(
        `第 1 回合開始：202X ${this.city.name}${this.city.officeTitle}選戰揭幕！👑 現任${officeLabel}：${incOwner}｜🔥 在野黨挑戰者：${oppOwner}｜核心票倉：${coreDesc}｜控機關：造謠【${manipInstNames.join('、') || '無'}】／陽光【${defInstNames.join('、') || '無'}】。`
      );
      if (ordinaryTrustBonus > 0) {
        this.addLog('【🌱 普通素人紅利】陽光方以清白草根姿態參選，開局信任額外 +8！');
      }

      if (this.campaign && this.campaign.playerSide) {
        const cSide = this.campaign.playerSide;
        if (this.campaign.startBonusAp) {
          this.players[cSide].ap += this.campaign.startBonusAp;
          this.addLog(`【戰役紅利】首回合獲得額外 +${this.campaign.startBonusAp} AP！`);
        }
        if (this.hasRelic(cSide, 'fact_alliance')) {
          top2.forEach((v) => { v.shield = true; });
          this.addLog(`【🛡️ 事實查核聯盟背書】開局替 ${top2.map((v) => v.name).join('、')} 掛上【清醒護盾】！`);
        }
        if (this.hasRelic(cSide, 'grassroots_boss') && top2[0]) {
          this.shiftStance(top2[0], cSide === 'defender' ? 1 : -1, { canBeShielded: false });
          this.addLog(`【🤝 地方派系大樁腳】最大票倉 ${top2[0].name} 開局偏向我方 +1 立場！`);
        }
        if (cSide === 'defender' && this.hasRelic(cSide, 'cyber_chief')) {
          this.drawCards('defender', 1);
          this.addLog('【📱 數位操盤總管】開局額外抽 1 張手牌！');
        }
        if (this.campaign.bossMod) {
          this.addLog(`【👑 最終決戰 Boss 體制：${this.campaign.bossMod.name}】${this.campaign.bossMod.desc}`);
        }
      }
    }

    adjustDirt(side, delta, opts) {
      if (!delta || !this.dirt || this.dirt[side] === undefined) return;
      let actualDelta = delta;
      if (actualDelta > 6 && this.profiles && this.profiles[side] && this.profiles[side].family === 'ordinary') {
        actualDelta = Math.max(2, actualDelta - 4);
      }
      const before = this.dirt[side];
      this.dirt[side] = clamp(before + actualDelta, 0, 100);
      if (actualDelta < 0 && before > 0 && !(opts && opts.fromRelicPassive) && this.hasRelic(side, 'clean_cpa')) {
        this.trust = clamp(this.trust + 3, 0, 100);
        this.addLog('【🧾 透明會計師】清查帳目降低髒汙，額外回復 +3 社會信任！');
      }
    }

    handleBrokenFakeBribe(item) {
      if (!item || !item.card || !item.card.isFakeBribe) return;
      const v = this.getVoter(item.targetVoterId);
      if (v) this.shiftStance(v, 2);
      this.adjustDirt('manipulator', 10);
      this.trust = clamp(this.trust + 8, 0, 100);
      this.adjustPolarization(-6, 'defender');
      this.addLog(`【💸 支票跳票大反噬！】「${item.card.name}」毫無財源遭拆穿！${v ? v.name : ''}憤怒倒戈 +2 立場、抹黑方髒汙 +10、信任 +8！`);
      this.pushFxEvent({
        kind: 'combo',
        title: '💸 支票跳票大反噬！',
        detail: `拆穿「兩萬假紅包」空頭支票！${v ? v.name : '選民'} 反彈 +2 立場、抹黑方髒汙 +10！`,
        side: 'defender',
        targetVoterId: v ? v.id : null,
        comboLevel: Math.max(2, this.turnState.comboCount)
      });
    }

    addLog(msg) {
      this.logs.unshift(`[R${this.turn}] ${msg}`);
      if (this.logs.length > 70) {
        this.logs.pop();
      }
    }

    pushFxEvent(ev) {
      this.lastEvents.push(Object.assign({ ts: Date.now() }, ev));
    }

    getVoter(voterId) {
      return this.voters.find((v) => v.id === voterId) || null;
    }

    drawCards(side, count) {
      const p = this.players[side];
      let drawn = 0;
      for (let i = 0; i < count; i++) {
        if (p.hand.length >= 7) break;
        if (p.deck.length === 0) {
          if (p.discard.length === 0) break;
          p.deck = shuffle(p.discard);
          p.discard = [];
        }
        const card = p.deck.pop();
        if (card) {
          p.hand.push(card);
          drawn++;
        }
      }
      return drawn;
    }

    drawToHand(side, targetSize) {
      const p = this.players[side];
      const need = Math.max(0, targetSize - p.hand.length);
      return this.drawCards(side, need);
    }

    redrawCards(side, handIndices) {
      if (this.gameOver) return { ok: false, message: '對局已結束' };
      if (this.activeSide !== side) return { ok: false, message: '目前不是你的回合' };
      if (!this.turnState || (this.turnState.redrawsLeft || 0) <= 0) {
        return { ok: false, message: '本回合免費換牌次數已用完' };
      }
      const player = this.players[side];
      if (!player || !Array.isArray(handIndices)) {
        return { ok: false, message: '請選擇要更換的手牌' };
      }
      const uniq = Array.from(new Set(handIndices.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < player.hand.length)));
      if (uniq.length === 0 || uniq.length > 2) {
        return { ok: false, message: '每次免費換牌請選 1 至 2 張手牌' };
      }
      for (let k = 0; k < uniq.length; k++) {
        if (player.hand[uniq[k]] && player.hand[uniq[k]].isCurse) {
          return { ok: false, message: '負面詛咒卡無法透過免費換牌丟棄，請花 1 AP 澄清移除！' };
        }
      }

      uniq.sort((a, b) => b - a).forEach((idx) => {
        const discarded = player.hand.splice(idx, 1)[0];
        if (discarded) player.discard.push(discarded);
      });
      this.turnState.redrawsLeft -= 1;
      const drawnCount = this.drawCards(side, uniq.length);
      this.addLog(`【🔄 戰術換牌】${player.name} 棄置 ${uniq.length} 張手牌並重抽 ${drawnCount} 張新牌！`);
      return { ok: true, discardedCount: uniq.length, drawnCount };
    }

    _isRumorEffectCard(card) {
      if (!card) return false;
      if (card.isDisinfo || card.goesToTrack || card.isHypnosis) return true;
      const tags = card.tags || [];
      return (
        tags.includes('disinfo') ||
        tags.includes('fog') ||
        tags.includes('smear') ||
        tags.includes('hypnosis')
      );
    }

    shiftStance(voter, delta, options) {
      const opts = options || {};
      if (!voter || delta === 0) return { blocked: false, actualDelta: 0 };

      if (delta < 0 && opts.canBeShielded && voter.shield) {
        voter.shield = false;
        this.trust = clamp(this.trust + 4, 0, 100);
        this.addLog(`【清醒護盾觸發】${voter.name} 識破了「${opts.sourceName || '假訊息'}」，護盾抵擋偏移且防禦方信任 +4！`);
        this.pushFxEvent({
          kind: 'shield_counter',
          title: '🛡️ 清醒護盾反殺！',
          detail: `${voter.name} 識破滲透，護盾擋下衝擊並回復信任 +4！`,
          side: 'defender',
          targetVoterId: voter.id
        });
        return { blocked: true, actualDelta: 0 };
      }

      // 高髒汙候選人使用謠言效果卡難以動搖立場堅定的選民
      const ctx = this._activeCardContext;
      if (ctx && ctx.side && ctx.card && !opts.skipDirtResist && this._isRumorEffectCard(ctx.card)) {
        const actorDirt = (this.dirt && this.dirt[ctx.side]) || 0;
        const isSteadfastEnemy = (delta < 0 && voter.stance >= 2) || (delta > 0 && voter.stance <= -2);
        if (isSteadfastEnemy && actorDirt >= 70) {
          const reduced = Math.abs(delta) <= 2 ? 0 : delta < 0 ? delta + 2 : delta - 2;
          const actorName = this.players[ctx.side] ? this.players[ctx.side].name : ctx.side;
          this.addLog(
            `【💩 信用破產・謠言失效】${actorName} 髒汙達 ${actorDirt}，立場堅定的 ${voter.name} 根本不信「${ctx.card.name}」${reduced === 0 ? '（完全抵抗！）' : '（威力大減！）'}`
          );
          if (reduced === 0) return { blocked: true, actualDelta: 0, resisted: true };
          delta = reduced;
        } else if (isSteadfastEnemy && actorDirt >= 45) {
          let reduced = delta;
          if (Math.abs(delta) === 1 && Math.abs(voter.stance) >= 3) {
            reduced = 0;
          } else if (Math.abs(delta) >= 2) {
            reduced = delta < 0 ? delta + 1 : delta - 1;
          }
          if (reduced !== delta) {
            const actorName = this.players[ctx.side] ? this.players[ctx.side].name : ctx.side;
            this.addLog(
              `【💩 高髒汙抗性】${actorName} 髒汙過高（${actorDirt}），謠言難以動搖立場堅定的 ${voter.name}${reduced === 0 ? '（完全抵擋！）' : '（效果減弱 1 格）'}！`
            );
            if (reduced === 0) return { blocked: true, actualDelta: 0, resisted: true };
            delta = reduced;
          }
        }
      }

      const prev = voter.stance;
      voter.stance = clamp(voter.stance + delta, -5, 5);
      return { blocked: false, actualDelta: voter.stance - prev };
    }

    addFog(voter, amount) {
      if (!voter || amount <= 0) return;
      voter.fog = clamp(voter.fog + amount, 0, 3);
    }

    addApathy(voter, amount) {
      if (!voter || amount <= 0) return;
      voter.apathy = clamp(voter.apathy + amount, 0, 3);
    }

    adjustPolarization(delta, actorSide) {
      if (!delta) return;
      const prev = this.polarization;
      this.polarization = clamp(this.polarization + delta, 0, 100);

      if (prev < 75 && this.polarization >= 75) {
        const rat = this.getVoter('rational');
        this.addApathy(rat, 1);
        this.drawCards('manipulator', 1);
        this.addLog('【🔥 社會大撕裂！】撕裂度突破 75！中間理性派 +1 冷感棄權，操弄方趁亂抽 1 牌！');
        this.pushFxEvent({
          kind: 'polarization',
          title: '🔥 社會大撕裂突破 75！',
          detail: '街頭對立失控！理性派 +1 冷感棄權，操弄方抽 1 張牌！',
          side: 'manipulator',
          targetVoterId: 'rational'
        });
      } else if (prev > 25 && this.polarization <= 25) {
        this.trust = clamp(this.trust + 8, 0, 100);
        this.voters.forEach((v) => {
          v.fog = Math.max(0, v.fog - 1);
        });
        this.addLog('【🌈 公民大和解！】撕裂度降至 25 以下！防禦方信任 +8，全場各清 1 層懷疑霧氣！');
        this.pushFxEvent({
          kind: 'awaken',
          title: '🌈 公民大和解達成！',
          detail: '城市對立平息！防禦方信任 +8、全場清除 1 層懷疑霧氣！',
          side: 'defender',
          targetVoterId: null
        });
      } else if (delta >= 12) {
        this.pushFxEvent({
          kind: 'polarization',
          title: '💢 街頭對立劇烈升溫！',
          detail: `社會撕裂度飆升至 ${this.polarization}/100，城市市民開始當街爭執！`,
          side: actorSide || 'manipulator',
          targetVoterId: null
        });
      }
    }

    calculateVotes() {
      let totalDef = 0;
      let totalAtk = 0;
      let totalAbstain = 0;

      const breakdown = this.voters.map((v) => {
        const effective = Math.round(v.baseVotes * (1 - v.apathy * 0.25));
        const abstain = v.baseVotes - effective;
        const defRatio = clamp(0.5 + v.stance * 0.1, 0, 1);
        const defVotes = Math.round(effective * defRatio);
        const atkVotes = effective - defVotes;

        totalDef += defVotes;
        totalAtk += atkVotes;
        totalAbstain += abstain;

        return {
          id: v.id,
          name: v.name,
          baseVotes: v.baseVotes,
          effectiveVotes: effective,
          abstainVotes: abstain,
          defVotes,
          atkVotes
        };
      });

      return {
        defVotes: totalDef,
        atkVotes: totalAtk,
        abstainVotes: totalAbstain,
        totalVotes: totalDef + totalAtk + totalAbstain,
        breakdown
      };
    }

    resolveTrackCardExplosion(item) {
      const voter = this.getVoter(item.targetVoterId);
      const card = item.card;
      if (!voter || !card) return;

      const prevCtx = this._activeCardContext;
      this._activeCardContext = { side: 'manipulator', card };
      try {
        this.addLog(`【輿論引爆】「${card.name}」在 ${voter.name} 全面發酵！`);
        this.pushFxEvent({
          kind: 'explosion',
          title: `💥 頭版引爆：${card.name}`,
          detail: `${voter.name} 遭逢輿論衝擊！`,
          side: 'manipulator',
          targetVoterId: voter.id
        });

        switch (card.id) {
          case 'M01': {
            const res = this.shiftStance(voter, -3, { canBeShielded: true, sourceName: card.name });
            if (!res.blocked) this.trust = clamp(this.trust - 8, 0, 100);
            break;
          }
          case 'M02': {
            const penalty = voter.id === 'elder' ? -3 : -2;
            this.shiftStance(voter, penalty, { canBeShielded: true, sourceName: card.name });
            break;
          }
          case 'M04': {
            const res = this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
            if (!res.blocked && voter.id === 'youth') this.addApathy(voter, 1);
            break;
          }
          case 'M05': {
            const res = this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
            if (!res.blocked) this.trust = clamp(this.trust - 6, 0, 100);
            break;
          }
          case 'M06': {
            const res = this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
            if (!res.blocked) this.addFog(voter, 1);
            break;
          }
          case 'M09': {
            const res = this.shiftStance(voter, -3, { canBeShielded: true, sourceName: card.name });
            if (!res.blocked) {
              this.trust = clamp(this.trust - 10, 0, 100);
              this.adjustPolarization(12, 'manipulator');
            }
            break;
          }
          case 'M11': {
            this.shiftStance(voter, -1, { canBeShielded: false, sourceName: card.name });
            this.addLog(`正常市民抱怨自然發酵，${voter.name} 立場微幅 -1。`);
            break;
          }
          case 'M20': {
            const res = this.shiftStance(voter, -3, { canBeShielded: true, sourceName: card.name });
            if (!res.blocked) {
              this.trust = clamp(this.trust - 10, 0, 100);
              this.adjustPolarization(15, 'manipulator');
            }
            break;
          }
          case 'M23': {
            const res = this.shiftStance(voter, -1, { canBeShielded: true, sourceName: card.name });
            if (!res.blocked) {
              this.trust = clamp(this.trust - 5, 0, 100);
            }
            break;
          }
          case 'M26': {
            const res = this.shiftStance(voter, -3, { canBeShielded: true, sourceName: card.name });
            if (!res.blocked) {
              this.trust = clamp(this.trust - 10, 0, 100);
              this.adjustPolarization(18, 'manipulator');
              this.adjustDirt('defender', card.oppDirtGain || 22);
            }
            break;
          }
          default:
            break;
        }
      } finally {
        this._activeCardContext = prevCtx || null;
      }
    }

    advanceTrackAtTurnStart() {
      const remaining = [];
      const exploding = [];

      this.track.forEach((item) => {
        item.stage += 1;
        if (item.stage >= 3) {
          exploding.push(item);
        } else {
          remaining.push(item);
        }
      });

      this.track = remaining;
      exploding.forEach((item) => this.resolveTrackCardExplosion(item));
    }

    pickRandomNewsEvent() {
      const pool = CardsData.RANDOM_NEWS_EVENTS || [];
      const available = pool.filter((ev) => !this.usedNewsIds.includes(ev.id));
      const source = available.length > 0 ? available : pool;
      if (source.length === 0) return null;
      const chosen = source[Math.floor(Math.random() * source.length)];
      this.usedNewsIds.push(chosen.id);
      return chosen;
    }

    applyTurnStartEffects() {
      this.activeTurnEvent = null;
      this.roundState = this._freshRoundState();

      this.advanceTrackAtTurnStart();

      let coercedBonusAp = 0;
      this.voters.forEach((v) => {
        if (v.coerced) {
          coercedBonusAp += 1;
          this.shiftStance(v, -1, { canBeShielded: false });
          this.addLog(`【受脅迫節點發作】${v.name} 受把柄牽制，立場 -1，操弄方行動點 +1。`);
        }
      });

      if (this.turn === 4) {
        this.voters.forEach((v) => {
          if (v.fog > 0) {
            if (v.shield) {
              v.shield = false;
              v.fog = 0;
              this.addLog(`【跳電危機】${v.name} 憑清醒護盾與備援冷靜度過停電，清除懷疑霧氣！`);
            } else {
              const dmg = -v.fog;
              this.shiftStance(v, dmg, { canBeShielded: false });
              this.addLog(`【跳電認知突變】${v.name} 因累積 ${v.fog} 層霧氣陷入恐慌，立場 ${dmg}！`);
              v.fog = 0;
            }
          }
        });
      }

      const baseAp = this.turn >= 6 ? 5 : 4;
      const manipBonus = this.pendingBonusAp.manipulator || 0;
      const defBonus = this.pendingBonusAp.defender || 0;
      this.pendingBonusAp = { manipulator: 0, defender: 0 };

      this.players.manipulator.maxAp = Math.max(2, baseAp + coercedBonusAp + manipBonus);
      this.players.defender.maxAp = Math.max(2, baseAp + defBonus);

      // 雙方髒汙值選風反噬結算
      ['manipulator', 'defender'].forEach((dSide) => {
        const dVal = this.dirt[dSide] || 0;
        const pName = this.players[dSide].name;
        if (dVal >= 50) {
          this.trust = clamp(this.trust - 6, 0, 100);
          this.adjustPolarization(6, dSide);
          this.addLog(`【💩 髒汙選風警示】${pName} 髒汙值達 ${dVal}/100，拖累社會信任 -6、撕裂 +6！`);
        }
        if (dVal >= 75) {
          const swingTarget =
            dSide === 'manipulator'
              ? this.voters.slice().sort((a, b) => a.stance - b.stance)[0]
              : this.voters.slice().sort((a, b) => b.stance - a.stance)[0];
          if (swingTarget) {
            this.shiftStance(swingTarget, dSide === 'manipulator' ? 1 : -1, { canBeShielded: false });
            this.trust = clamp(this.trust - 8, 0, 100);
            this.adjustDirt(dSide, -20);
            this.addLog(`【🤢 髒汙公憤反噬！】${pName} 髒汙破 ${dVal}！${swingTarget.name} 反感倒戈 1 格、信任 -8（公憤宣洩後髒汙 -20）！`);
            this.pushFxEvent({
              kind: 'dirt_backlash',
              title: `🤢 ${pName} 髒汙破表反噬！`,
              detail: `惡意抹黑惹怒選民！${swingTarget.name} 倒戈 1 格、信任 -8（髒汙 -20）！`,
              side: dSide === 'manipulator' ? 'defender' : 'manipulator',
              targetVoterId: swingTarget.id
            });
          }
        }
      });

      if (CardsData.TURN_EVENTS[this.turn]) {
        const fixedEv = this.formatEventText(CardsData.TURN_EVENTS[this.turn]);
        this.activeTurnEvent = fixedEv;
        if (fixedEv) {
          this.addLog(`【環境事件】${fixedEv.title}`);
          this.pushFxEvent({
            kind: 'news',
            title: fixedEv.title,
            detail: fixedEv.desc,
            side: 'neutral',
            targetVoterId: null
          });
        }
      } else if ([2, 3, 5, 7].includes(this.turn)) {
        const rawNews = this.pickRandomNewsEvent();
        if (rawNews) {
          const news = this.formatEventText(rawNews);
          this.activeTurnEvent = news;
          this.roundState.activeNewsId = news.id;
          this.addLog(`【${news.title}】${news.desc}`);
          this.pushFxEvent({
            kind: 'news',
            title: news.title,
            detail: news.desc,
            side: 'neutral',
            targetVoterId: null
          });

          if (news.id === 'viral_meme') {
            this.adjustPolarization(12, 'neutral');
            this.drawCards('manipulator', 1);
            this.drawCards('defender', 1);
          } else if (news.id === 'kol_backfire') {
            const hiddenItem = this.track.find((t) => !t.revealed);
            if (hiddenItem) {
              hiddenItem.revealed = true;
              this.addLog(`【網紅翻車線索】發酵軸上「${hiddenItem.card.name}」真實來源曝光！`);
            }
          } else if (news.id === 'anon_flood') {
            const picked = shuffle(this.voters).slice(0, 2);
            picked.forEach((v) => this.addFog(v, 1));
            this.players.manipulator.maxAp += 1;
          } else if (news.id === 'intl_factcheck') {
            this.trust = clamp(this.trust + 8, 0, 100);
            this.adjustPolarization(-10, 'defender');
            const candidate = this.voters
              .filter((v) => !v.shield)
              .sort((a, b) => a.stance - b.stance)[0];
            if (candidate) candidate.shield = true;
          }
        }
      }

      this.players.manipulator.ap = this.players.manipulator.maxAp;
      this.players.defender.ap = this.players.defender.maxAp;
      this.hypeMult = { manipulator: 1.0, defender: 1.0 };

      // 永久能力卡 Power 每回合開始自動觸發
      if (this.hasPower('defender', 'PWR_FACT_LAB')) {
        const hidden = this.track.find((t) => !t.revealed);
        if (hidden) hidden.revealed = true;
        this.trust = clamp(this.trust + 3, 0, 100);
        this.addLog(`【⚡ 24H 事實查核戰情室】每回信託/信任 +3${hidden ? `，並揭露「${hidden.card.name}」` : ''}！`);
      }
      if (this.hasPower('defender', 'PWR_CLEAN_FUND')) {
        this.adjustDirt('defender', -5, { fromRelicPassive: true });
        this.earnedGoldFunds.defender = (this.earnedGoldFunds.defender || 0) + 12;
        this.addLog('【⚡ 小額透明公開帳本】每回自動淨化髒汙 -5 並募集 +12 參選金！');
      }
      if (this.hasPower('manipulator', 'PWR_MEME_BOT')) {
        const picked = shuffle(this.voters)[0];
        if (picked) this.addFog(picked, 1);
        this.addHype('manipulator', 0.25);
        this.addLog(`【⚡ 自動迷因演算法工廠】${picked ? picked.name : '選民'} +1 懷疑霧氣、聲量倍率起手 +0.25！`);
      }

      // 選戰之路：競選幕僚每回合被動 & 第 4 關 Boss 被動技能
      if (this.campaign && this.campaign.playerSide) {
        const cSide = this.campaign.playerSide;
        const oppSide = cSide === 'defender' ? 'manipulator' : 'defender';
        if (this.hasRelic(cSide, 'clean_cpa') && (this.dirt[cSide] || 0) > 0) {
          this.adjustDirt(cSide, -6, { fromRelicPassive: true });
          this.addLog('【🧾 透明會計師】回合初自動清理我方髒汙 -6！');
        }
        if (this.hasRelic(cSide, 'paparazzi') && (this.dirt[oppSide] || 0) >= 40) {
          this.players[cSide].ap += 1;
          this.addLog(`【🕵️ 資深狗仔爆料王】對手髒汙達 ${this.dirt[oppSide]}，我方本回合 +1 AP！`);
        }
        if (this.campaign.bossMod && [2, 4, 6].includes(this.turn)) {
          if (this.campaign.bossMod.id === 'boss_media_machine') {
            const picked = shuffle(this.voters).slice(0, 2);
            picked.forEach((v) => this.addFog(v, 1));
            this.adjustPolarization(8, 'neutral');
            this.addLog(`【👑 Boss 被動：全國媒體一條龍】${picked.map((v) => v.name).join('、')} +1 霧氣、撕裂 +8！`);
            this.pushFxEvent({
              kind: 'news',
              title: '👑 Boss 被動：全國媒體一條龍！',
              detail: `${picked.map((v) => v.name).join('、')} 遭媒體洗腦 +1 霧氣！`,
              side: 'neutral',
              targetVoterId: null
            });
          } else if (this.campaign.bossMod.id === 'boss_special_prosecutor' && (this.dirt[cSide] || 0) >= 35) {
            this.players[cSide].ap = Math.max(1, this.players[cSide].ap - 1);
            this.trust = clamp(this.trust - 5, 0, 100);
            this.addLog('【👑 Boss 被動：司法檢調特偵組】我方髒汙 >= 35 遭立案調查，本回合 -1 AP、信任 -5！');
            this.pushFxEvent({
              kind: 'news',
              title: '👑 Boss 被動：特偵組約談！',
              detail: '我方髒汙過高遭調查，本回合行動點 -1、信任 -5！',
              side: 'neutral',
              targetVoterId: null
            });
          }
        }
      }

      this.drawToHand('manipulator', 5);
      this.drawToHand('defender', 5);
    }

    getEffectiveCardCost(side, card) {
      if (!card) return 0;
      if (side === 'defender' && this.turnState.nextDefCostDiscount > 0) {
        return Math.max(0, card.cost - this.turnState.nextDefCostDiscount);
      }
      return card.cost;
    }

    canPlayCard(side, handIndex, targetId) {
      if (this.gameOver) return { ok: false, reason: '對局已結束' };
      if (this.activeSide !== side) return { ok: false, reason: '目前不是你的回合' };

      const player = this.players[side];
      const card = player.hand[handIndex];
      if (!card) return { ok: false, reason: '找不到該張手牌' };
      const effectiveCost = this.getEffectiveCardCost(side, card);
      if (player.ap < effectiveCost) return { ok: false, reason: '行動點數不足' };

      if (card.targetType === 'voter') {
        if (!this.getVoter(targetId)) return { ok: false, reason: '請選擇一個目標選民群體' };
      } else if (card.targetType === 'track') {
        const trackItem = this.track.find((t) => t.uid === targetId);
        if (!trackItem) return { ok: false, reason: '請選擇輿論發酵軸上的一張貼文' };
      }

      return { ok: true, effectiveCost };
    }

    playCard(side, handIndex, targetId) {
      const check = this.canPlayCard(side, handIndex, targetId);
      if (!check.ok) return { ok: false, message: check.reason };

      this.lastEvents = [];
      const player = this.players[side];
      const card = player.hand.splice(handIndex, 1)[0];
      player.ap -= check.effectiveCost;
      if (side === 'defender' && this.turnState.nextDefCostDiscount > 0) {
        this.turnState.nextDefCostDiscount = 0;
      }

      const shouldExhaust = !!(card.exhaust || card.coating === 'glass' || card.isPower || card.isCurse);
      if (!shouldExhaust) {
        player.discard.push(card);
      }

      this.turnState.comboCount += 1;

      const preHype = this.hypeMult[side] || 1.0;
      this.addHype(side, 0.15 + (card.coating === 'hot' ? 0.5 : 0));
      if (this.turnState.comboCount >= 2 && this.hasPower(side, 'PWR_HOT_TOPIC')) {
        this.addHype(side, 0.5);
      }

      const preHadFogOnTarget =
        card.targetType === 'voter' && targetId ? (this.getVoter(targetId) || {}).fog > 0 : false;

      let outcomeMsg = '';
      this._activeCardContext = { side, card };
      try {
        if (card.isCurse || card.isPower || card.isBgCard || card.id.startsWith('INC_')) {
          outcomeMsg = this.executeSpecialCard(side, card, targetId);
        } else if (side === 'manipulator') {
          outcomeMsg = this.executeManipulatorCard(card, targetId);
        } else {
          outcomeMsg = this.executeDefenderCard(card, targetId, preHadFogOnTarget);
        }

        // 強化鍍層「玻璃大砲」與「聲量倍率 >= 2.0」爆發額外立場推進
        if (!card.isCurse && !card.isPower) {
          const dir = side === 'defender' ? 1 : -1;
          if (card.coating === 'glass') {
            const gTarget = card.targetType === 'voter' && targetId ? this.getVoter(targetId) : shuffle(this.voters)[0];
            if (gTarget) {
              this.shiftStance(gTarget, dir, { canBeShielded: false });
              this.addLog(`【⚡ 玻璃大砲鍍層】「${card.name}」額外強烈推進 ${gTarget.name} ${dir > 0 ? '+1' : '-1'} 立場並本場消耗！`);
            }
          }
          if (preHype >= 2.0 && !card.goesToTrack) {
            const hTarget = card.targetType === 'voter' && targetId ? this.getVoter(targetId) : shuffle(this.voters)[0];
            if (hTarget) {
              this.shiftStance(hTarget, dir, { canBeShielded: false });
              this.addLog(`【🔥 聲量倍率 x${preHype} 爆發】話題延燒使 ${hTarget.name} 額外 ${dir > 0 ? '+1' : '-1'} 立場！`);
            }
          }
        }

        this.resolvePostPlayEffectsAndCombos(side, card, targetId, outcomeMsg, preHadFogOnTarget);

        // 選戰之路：幕僚出牌觸發與 ★+ 升級強化結算
        const oppSide = side === 'defender' ? 'manipulator' : 'defender';
        if (this.hasRelic(side, 'rally_host') && card.isRally && !this.turnState.relicRallyUsed) {
          this.turnState.relicRallyUsed = true;
          this.players[side].ap += 1;
          this.drawCards(side, 1);
          this.addLog('【🎙️ 金牌造勢主持人】首張造勢卡觸發全場沸騰：抽 1 牌並返還 +1 AP！');
        }
        if (
          this.hasRelic(side, 'spin_doctor') &&
          (card.dirtGain || card.oppDirtGain || (card.selfDirtDelta && card.selfDirtDelta < 0)) &&
          !this.turnState.relicSpinUsed
        ) {
          this.turnState.relicSpinUsed = true;
          this.adjustDirt(side, -4, { fromRelicPassive: true });
          this.adjustDirt(oppSide, 4);
          this.addLog('【🎭 危機公關操盤手】順勢轉移焦點：自身髒汙 -4、對手髒汙 +4！');
        }
        if (card.upgradedBonus) {
          if (side === 'defender') {
            if (card.targetType === 'voter' && targetId) {
              const v = this.getVoter(targetId);
              if (v) this.shiftStance(v, 1);
            } else {
              this.trust = clamp(this.trust + 3, 0, 100);
            }
            this.addLog(`【★+ 升級強化】「${card.name}」發揮進階效益！`);
          } else {
            if (card.targetType === 'voter' && targetId) {
              const v = this.getVoter(targetId);
              if (v) this.shiftStance(v, -1, { canBeShielded: true, sourceName: card.name });
            } else {
              this.adjustDirt('defender', 6);
            }
            this.addLog(`【★+ 升級強化】「${card.name}」發揮進階威力！`);
          }
        }
      } finally {
        this._activeCardContext = null;
      }

      this.turnState.playedTags = this.turnState.playedTags.concat(card.tags || []);

      return {
        ok: true,
        message: outcomeMsg,
        card,
        fxEvents: this.lastEvents.slice()
      };
    }

    resolvePostPlayEffectsAndCombos(side, card, targetId, outcomeMsg, preHadFogOnTarget) {
      const isSecretTrack = side === 'manipulator' && !!card.goesToTrack;

      // 造勢舞台事件 + 新聞連鎖加成
      if (card.isRally) {
        let bonusMsg = '';
        if (this.roundState.activeNewsId === 'debate_cross' && !this.roundState.firstRallyUsed[side]) {
          this.roundState.firstRallyUsed[side] = true;
          const vTarget = targetId
            ? this.getVoter(targetId)
            : this.voters.slice().sort((a, b) => (side === 'manipulator' ? b.stance - a.stance : a.stance - b.stance))[0];
          if (vTarget) {
            this.shiftStance(vTarget, side === 'manipulator' ? -1 : 1, { canBeShielded: false });
            bonusMsg += `（辯論黃金交叉：${vTarget.name} 額外 ${side === 'manipulator' ? '-1' : '+1'} 立場！）`;
          }
        }
        if (this.roundState.activeNewsId === 'plaza_fever') {
          this.players[side].ap += 1;
          this.adjustPolarization(side === 'manipulator' ? 10 : -10, side);
          bonusMsg += '（廣場嘉年華：返還 +1 AP！）';
        }

        this.pushFxEvent({
          kind: 'rally',
          title: side === 'defender' ? '🎤 陽光公民大造勢！' : '🔥 激情街頭大造勢！',
          detail: `${card.name} 號召群眾湧向${this.city.name}市政廣場！${bonusMsg}`,
          side,
          targetVoterId: targetId,
          comboLevel: this.turnState.comboCount
        });
      }

      // 催眠混亂視覺事件
      if (card.isHypnosis) {
        this.pushFxEvent({
          kind: 'hypnosis',
          title: '🌀 認知催眠波擴散！',
          detail: isSecretTrack ? '社群演算法推送可疑消息，市民陷入混亂！' : `${card.name} 讓選民產生動搖與迷惘！`,
          side: 'manipulator',
          targetVoterId: targetId,
          isSecretTrack
        });
      }

      // 12 大雙邊卡牌連鎖（COMBO CHAIN）
      const tags = this.turnState.playedTags;
      const comboLv = this.turnState.comboCount;

      if (side === 'manipulator') {
        // 連鎖 1：催眠洗腦連擊
        if (comboLv >= 2 && card.isHypnosis && (tags.includes('fog') || tags.includes('hypnosis'))) {
          const v = targetId
            ? this.getVoter(targetId)
            : this.voters.slice().sort((a, b) => b.fog - a.fog)[0];
          if (v) this.addFog(v, 1);
          this.adjustPolarization(6, 'manipulator');
          this.addLog(`【⚡ 連鎖：催眠洗腦連擊 x${comboLv}】演算法疊加回音室，${v ? v.name : '全場'} 額外 +1 霧氣、撕裂 +6！`);
          this.pushFxEvent({
            kind: 'combo',
            title: `⚡ CHAIN x${comboLv}｜催眠洗腦連擊！`,
            detail: `${v ? v.name : '全場'} +1 懷疑霧氣、社會撕裂 +6！`,
            side: 'manipulator',
            targetVoterId: v ? v.id : null,
            comboLevel: comboLv,
            isSecretTrack
          });
        }

        // 連鎖 3：高撕裂共振收割
        if (comboLv >= 2 && this.polarization >= 55 && card.tags && card.tags.includes('polarize')) {
          this.trust = clamp(this.trust - 4, 0, 100);
          this.addLog(`【🔥 連鎖：撕裂共振收割 x${comboLv}】高對立氛圍加速信任崩跌 -4！`);
          this.pushFxEvent({
            kind: 'combo',
            title: `🔥 CHAIN x${comboLv}｜撕裂共振收割！`,
            detail: '高對立環境引發連鎖不信任，防禦方信任 -4！',
            side: 'manipulator',
            targetVoterId: targetId,
            comboLevel: comboLv
          });
        }

        // 連鎖 6：把柄情報網
        if (
          !this.turnState.coercionComboUsed &&
          this.voters.some((v) => v.coerced) &&
          card.tags &&
          (card.tags.includes('coercion') || card.tags.includes('fog')) &&
          comboLv >= 2
        ) {
          this.turnState.coercionComboUsed = true;
          const coercedVoter = this.voters.find((v) => v.coerced);
          if (coercedVoter) {
            this.shiftStance(coercedVoter, -1, { canBeShielded: false });
            this.addLog(`【🕸️ 連鎖：把柄情報網 x${comboLv}】受脅迫節點 ${coercedVoter.name} 遭連環施壓，立場再 -1！`);
            this.pushFxEvent({
              kind: 'combo',
              title: `🕸️ CHAIN x${comboLv}｜把柄情報網！`,
              detail: `${coercedVoter.name} 遭連環牽制，立場額外 -1！`,
              side: 'manipulator',
              targetVoterId: coercedVoter.id,
              comboLevel: comboLv
            });
          }
        }
      } else {
        // 防禦方連鎖 8：護盾疫苗反殺
        if (card.tags && card.tags.includes('shield') && (preHadFogOnTarget || tags.includes('factcheck'))) {
          this.trust = clamp(this.trust + 4, 0, 100);
          this.addLog(`【🛡️ 連鎖：疫苗免疫共振 x${comboLv}】先查後防雙重免疫，防禦方信任額外 +4！`);
          this.pushFxEvent({
            kind: 'combo',
            title: `🛡️ CHAIN x${comboLv}｜疫苗免疫共振！`,
            detail: '識破套路後築起防線，信任額外 +4！',
            side: 'defender',
            targetVoterId: targetId,
            comboLevel: comboLv
          });
        }

        // 防禦方連鎖 9：公民和解共振
        if (
          !this.turnState.reconcileComboUsed &&
          comboLv >= 2 &&
          card.tags &&
          (card.tags.includes('repair') || card.tags.includes('policy')) &&
          (tags.includes('factcheck') || tags.includes('shield'))
        ) {
          this.turnState.reconcileComboUsed = true;
          this.adjustPolarization(-8, 'defender');
          let extraMsg = '撕裂度額外 -8';
          if (this.trust >= 65) {
            this.drawCards('defender', 1);
            extraMsg += '、高信任抽 1 牌！';
          }
          this.addLog(`【🌈 連鎖：公民和解共振 x${comboLv}】查核與修補併行，${extraMsg}`);
          this.pushFxEvent({
            kind: 'combo',
            title: `🌈 CHAIN x${comboLv}｜公民和解共振！`,
            detail: extraMsg,
            side: 'defender',
            targetVoterId: targetId,
            comboLevel: comboLv
          });
        }

        // 防禦方連鎖 11：陽光造勢狂潮
        if (card.isRally && (this.trust >= 70 || tags.includes('factcheck') || tags.includes('repair'))) {
          this.adjustPolarization(-6, 'defender');
          const drawn = this.drawCards('defender', 1);
          this.addLog(`【☀️ 連鎖：陽光造勢狂潮 x${comboLv}】現場民心匯聚，撕裂 -6${drawn ? ' 並抽 1 牌' : ''}！`);
          this.pushFxEvent({
            kind: 'combo',
            title: `☀️ CHAIN x${comboLv}｜陽光造勢狂潮！`,
            detail: `群眾凝聚力大爆發：撕裂 -6${drawn ? '、抽 1 牌' : ''}！`,
            side: 'defender',
            targetVoterId: targetId,
            comboLevel: comboLv
          });
        }
      }
    }

    executeManipulatorCard(card, targetId) {
      if (card.goesToTrack) {
        const voter = this.getVoter(targetId);
        if (card.id === 'M01') {
          this.addFog(voter, 1);
        } else if (card.id === 'M05') {
          this.shiftStance(voter, -1, { canBeShielded: true, sourceName: card.name });
        } else if (card.id === 'M23') {
          this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
          this.adjustDirt('manipulator', card.dirtGain || 12);
          this.pushFxEvent({
            kind: 'bribe',
            title: '💸 空頭支票：普發兩萬大紅包！',
            detail: `${voter.name} 動搖 -2 立場，選戰髒汙 +${card.dirtGain || 12}！`,
            side: 'manipulator',
            targetVoterId: voter.id,
            isSecretTrack: true
          });
        } else if (card.id === 'M26') {
          this.adjustDirt('manipulator', card.dirtGain || 12);
          this.pushFxEvent({
            kind: 'mud_attack',
            title: '💩 合成醜照抹黑戰！',
            detail: `惡毒人身攻擊圖卡擴散中，選戰髒汙 +${card.dirtGain || 12}！`,
            side: 'manipulator',
            targetVoterId: voter.id,
            isSecretTrack: true
          });
        }
        const baseStage = card.startStage || 1;
        const boostedByHypno = this.turnState.nextTrackInstantStage2 && baseStage === 1;
        const boostedByRelic = this.hasRelic('manipulator', 'cyber_chief') && baseStage === 1;
        if (boostedByHypno) this.turnState.nextTrackInstantStage2 = false;
        const entryStage = this.turn >= 6 || boostedByHypno || boostedByRelic ? 2 : baseStage;
        const accelerated = entryStage === 2 && baseStage === 1;
        this.track.push({
          uid: `trk-${this.nextTrackUid++}`,
          card,
          targetVoterId: voter.id,
          stage: entryStage,
          revealed: false
        });
        const msg = `操弄方對 ${voter.name} 投放暗牌至發酵軸第 ${entryStage} 格${accelerated ? '（加速推播）' : ''}（${card.clueText.slice(0, 16)}…）`;
        this.addLog(msg);
        return msg;
      }

      switch (card.id) {
        case 'M03': {
          const voter = this.getVoter(targetId);
          this.addFog(voter, 1);
          this.drawCards('manipulator', 1);
          const msg = `操弄方打出「${card.name}」，${voter.name} +1 懷疑霧氣並抽 1 張牌。`;
          this.addLog(msg);
          return msg;
        }
        case 'M07': {
          const voter = this.getVoter(targetId);
          this.addApathy(voter, 1);
          if (voter.stance <= 1) {
            this.shiftStance(voter, -1, { canBeShielded: true, sourceName: card.name });
          }
          const msg = `操弄方打出「${card.name}」，${voter.name} +1 冷感棄權！`;
          this.addLog(msg);
          return msg;
        }
        case 'M08': {
          const office = this.getVoter('office');
          const youth = this.getVoter('youth');
          const elder = this.getVoter('elder');
          this.shiftStance(office, -1, { canBeShielded: true, sourceName: card.name });
          this.addApathy(youth, 1);
          this.shiftStance(elder, -1, { canBeShielded: true, sourceName: card.name });
          this.addFog(elder, 1);
          this.adjustPolarization(10, 'manipulator');
          const msg = '操弄方發動「分眾矛盾投放」：上班族 -1、新世代 +1 冷感、長輩 -1 立場且 +1 霧氣，撕裂 +10。';
          this.addLog(msg);
          return msg;
        }
        case 'M10': {
          const voter = this.getVoter(targetId);
          if (voter.shield) {
            voter.shield = false;
            this.trust = clamp(this.trust + 4, 0, 100);
            const msg = `操弄方試圖以「境外辦證債務把柄」脅迫 ${voter.name}，但被【清醒護盾】完全擋下！`;
            this.addLog(msg);
            this.pushFxEvent({
              kind: 'shield_counter',
              title: '🛡️ 清醒護盾反殺把柄！',
              detail: `${voter.name} 識破辦證債務陷阱，信任 +4！`,
              side: 'defender',
              targetVoterId: voter.id
            });
            return msg;
          }
          voter.coerced = true;
          this.shiftStance(voter, -1, { canBeShielded: false });
          const msg = `操弄方打出「${card.name}」，${voter.name} 陷入【受脅迫節點】且立場 -1！`;
          this.addLog(msg);
          return msg;
        }
        case 'M12': {
          let totalTriggered = 0;
          this.voters.forEach((v) => {
            if (v.fog > 0) {
              if (v.shield) {
                v.shield = false;
                v.fog = 0;
                this.addLog(`${v.name} 的清醒護盾抵擋了認知突變衝擊！`);
              } else {
                const dmg = -v.fog;
                totalTriggered += v.fog;
                this.shiftStance(v, dmg, { canBeShielded: false });
                v.fog = 0;
              }
            }
          });
          if (totalTriggered > 0) {
            this.trust = clamp(this.trust - 2 * Math.min(totalTriggered, 4), 0, 100);
          }
          if (totalTriggered >= 3) {
            this.trust = clamp(this.trust - 6, 0, 100);
            this.adjustPolarization(14, 'manipulator');
            this.drawCards('manipulator', 1);
            this.pushFxEvent({
              kind: 'combo',
              title: '💥 CHAIN｜認知突變大爆破！',
              detail: `一次引爆 ${totalTriggered} 層霧氣！信任再 -6、撕裂 +14、操弄方抽 1 牌！`,
              side: 'manipulator',
              targetVoterId: null,
              comboLevel: Math.max(2, this.turnState.comboCount)
            });
          }
          const msg = `操弄方啟動「突發危機認知突變」，全場共引爆 ${totalTriggered} 層懷疑霧氣！`;
          this.addLog(msg);
          return msg;
        }
        case 'M13': {
          this.shiftStance(this.getVoter('office'), -1, { canBeShielded: true, sourceName: card.name });
          this.shiftStance(this.getVoter('elder'), -1, { canBeShielded: true, sourceName: card.name });
          this.addApathy(this.getVoter('youth'), 1);
          this.adjustPolarization(12, 'manipulator');
          const msg = '操弄方發動「全國化意識形態對決」：上班族與長輩各 -1 立場，新世代 +1 冷感，撕裂 +12。';
          this.addLog(msg);
          return msg;
        }
        case 'M14': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
          this.drawCards('manipulator', 1);
          const msg = `操弄方對 ${voter.name} 發動「跨陣營合縱與棄保操作」，嘗試 -2 立場並抽 1 張牌。`;
          this.addLog(msg);
          return msg;
        }
        case 'M15': {
          const voter = this.getVoter(targetId);
          const penalty = voter.id === 'grassroots' ? -2 : -1;
          const res = this.shiftStance(voter, penalty, { canBeShielded: true, sourceName: card.name });
          if (!res.blocked) this.addFog(voter, 1);
          const msg = `操弄方發動「地方派系鬆動與拔樁」，切入 ${voter.name}（立場 ${penalty} 並嘗試 +1 霧氣）。`;
          this.addLog(msg);
          return msg;
        }
        case 'M16': {
          this.addApathy(this.getVoter('rational'), 1);
          this.addApathy(this.getVoter('youth'), 1);
          this.trust = clamp(this.trust - 5, 0, 100);
          this.adjustPolarization(16, 'manipulator');
          const msg = '操弄方發動「兩極化動員排擠空間」：理性派與新世代各 +1 冷感棄權，信任 -5、撕裂 +16。';
          this.addLog(msg);
          return msg;
        }
        case 'M17': {
          const voter = this.getVoter(targetId);
          const hadFog = voter.fog > 0;
          this.addFog(voter, 1);
          this.turnState.nextTrackInstantStage2 = true;
          if (hadFog) {
            this.shiftStance(voter, -1, { canBeShielded: true, sourceName: card.name });
          }
          const msg = `操弄方發動「演算法同溫層催眠」：${voter.name} +1 霧氣${hadFog ? '且已有霧氣追加 -1 立場' : ''}，本回合下張發酵貼文直入第 2 格！`;
          this.addLog(msg);
          return msg;
        }
        case 'M18': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, -1, { canBeShielded: true, sourceName: card.name });
          this.trust = clamp(this.trust - 6, 0, 100);
          this.adjustPolarization(22, 'manipulator');
          const msg = `操弄方啟動「網軍反串互咬出征」：${voter.name} -1 立場、信任 -6、社會撕裂度飆升 +22！`;
          this.addLog(msg);
          return msg;
        }
        case 'M19': {
          const voter = this.getVoter(targetId);
          const wasHighPolar = this.polarization >= 50;
          this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
          this.adjustPolarization(15, 'manipulator');
          if (wasHighPolar) {
            this.players.manipulator.ap += 1;
          }
          const msg = `操弄方舉辦「暗黑激憤造勢晚會」：${voter.name} -2 立場、撕裂 +15${wasHighPolar ? '，高撕裂激怒再返還 +1 AP' : ''}！`;
          this.addLog(msg);
          return msg;
        }
        case 'M21': {
          let moved = 0;
          const hadStage2 = this.track.some((t) => t.stage >= 2);
          this.track.forEach((t) => {
            if (t.stage === 1) {
              t.stage = 2;
              moved++;
            }
          });
          if (hadStage2) this.adjustPolarization(8, 'manipulator');
          this.drawCards('manipulator', 1);
          const msg = `操弄方發動「假帳號洗版搶熱搜」：將 ${moved} 則貼文瞬間推至第 2 格${hadStage2 ? '並撕裂 +8' : ''}，再抽 1 牌！`;
          this.addLog(msg);
          return msg;
        }
        case 'M22': {
          const voter = this.getVoter(targetId);
          const votes = this.calculateVotes();
          const isBehind = votes.atkVotes < votes.defVotes;
          this.shiftStance(voter, -1, { canBeShielded: true, sourceName: card.name });
          this.addFog(voter, 1);
          if (isBehind) {
            this.shiftStance(voter, -1, { canBeShielded: false, sourceName: card.name });
            this.drawCards('manipulator', 1);
          }
          const msg = `操弄方發動「地下賭盤盤口帶風向」：${voter.name} -1 立場且 +1 霧氣${isBehind ? '（落後逆襲追擊：再 -1 立場並抽 1 牌！）' : ''}。`;
          this.addLog(msg);
          return msg;
        }
        case 'M24': {
          const voter = this.getVoter(targetId);
          const penalty = voter.id === 'elder' || voter.id === 'grassroots' ? -2 : -1;
          this.shiftStance(voter, penalty, { canBeShielded: true, sourceName: card.name });
          this.adjustDirt('manipulator', card.dirtGain || 10);
          this.pushFxEvent({ kind: 'bribe', title: '🪙 走路工與幽靈餐會綁樁！', detail: `${voter.name} 立場 ${penalty}，髒汙 +10！`, side: 'manipulator', targetVoterId: voter.id });
          const msg = `抹黑候選人打出「${card.name}」，${voter.name} 立場 ${penalty}，自身髒汙 +10！`;
          this.addLog(msg);
          return msg;
        }
        case 'M25': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
          this.adjustPolarization(16, 'manipulator');
          this.adjustDirt('manipulator', card.dirtGain || 10);
          this.adjustDirt('defender', card.oppDirtGain || 16);
          this.pushFxEvent({ kind: 'mud_attack', title: '💩 惡意人身攻擊抹黑！', detail: `${voter.name} 立場 -2、對方髒汙 +16、撕裂 +16！`, side: 'manipulator', targetVoterId: voter.id });
          const msg = `抹黑候選人發動「${card.name}」：${voter.name} -2 立場、陽光方髒汙 +16、撕裂 +16、自身髒汙 +10！`;
          this.addLog(msg);
          return msg;
        }
        case 'M27': {
          const voter = this.getVoter(targetId);
          const oppDirty = (this.dirt.defender || 0) >= 25;
          const shift = oppDirty ? -2 : -1;
          this.shiftStance(voter, shift, { canBeShielded: true, sourceName: card.name });
          this.adjustDirt('defender', card.oppDirtGain || 22);
          this.adjustDirt('manipulator', card.dirtGain || 4);
          this.pushFxEvent({ kind: 'mud_attack', title: '🕳️ 匿名黑函潑髒水！', detail: `陽光方髒汙 +22！${voter.name} 立場 ${shift}！`, side: 'manipulator', targetVoterId: voter.id });
          const msg = `抹黑候選人發出「${card.name}」：陽光方髒汙 +22、${voter.name} ${shift} 立場${oppDirty ? '（對方高髒汙追加重創）' : ''}、自身髒汙 +4！`;
          this.addLog(msg);
          return msg;
        }
        case 'M28': {
          const picked = shuffle(this.voters)[0];
          if (picked) this.shiftStance(picked, -1, { canBeShielded: true, sourceName: card.name });
          this.adjustDirt('defender', card.oppDirtGain || 26);
          this.trust = clamp(this.trust - 6, 0, 100);
          this.adjustPolarization(12, 'manipulator');
          this.adjustDirt('manipulator', card.dirtGain || 5);
          this.pushFxEvent({ kind: 'mud_attack', title: '📸 移花接木潑髒水！', detail: `影射密會建商！陽光方髒汙 +26、${picked ? picked.name : '選民'} -1 立場！`, side: 'manipulator', targetVoterId: picked ? picked.id : null });
          const msg = `抹黑候選人發動「${card.name}」：陽光方髒汙 +26、${picked ? picked.name : '選民'} -1 立場、信任 -6、撕裂 +12、自身髒汙 +5！`;
          this.addLog(msg);
          return msg;
        }
        case 'M29': {
          const voter = this.getVoter(targetId);
          const oppDirt = this.dirt.defender || 0;
          const shift = oppDirt >= 45 ? -3 : oppDirt >= 20 ? -2 : -1;
          this.shiftStance(voter, shift, { canBeShielded: true, sourceName: card.name });
          if (oppDirt >= 20) this.adjustPolarization(10, 'manipulator');
          if (oppDirt >= 45) {
            this.trust = clamp(this.trust - 8, 0, 100);
            this.addApathy(voter, 1);
          }
          this.adjustDirt('manipulator', card.dirtGain || 5);
          this.pushFxEvent({
            kind: oppDirt >= 45 ? 'combo' : 'mud_attack',
            title: oppDirt >= 45 ? '📺 醜聞滾雪球 3 倍大引爆！' : '📺 政論名嘴聯播追打！',
            detail: `防守方髒汙 ${oppDirt}！${voter.name} 立場 ${shift}${oppDirt >= 45 ? '＋信任 -8＋冷感 +1' : ''}！`,
            side: 'manipulator',
            targetVoterId: voter.id,
            comboLevel: oppDirt >= 45 ? Math.max(3, this.turnState.comboCount) : 2
          });
          const msg = `抹黑候選人打出「${card.name}」（敵汙 ${oppDirt}）：${voter.name} 立場 ${shift}${oppDirt >= 20 ? '、撕裂 +10' : ''}${oppDirt >= 45 ? '、信任 -8 且 +1 冷感' : ''}、自身髒汙 +5！`;
          this.addLog(msg);
          return msg;
        }
        case 'M30': {
          const oppDirt = this.dirt.defender || 0;
          const count = oppDirt >= 55 ? 5 : oppDirt >= 30 ? 3 : 2;
          const targets = count >= 5 ? this.voters.slice() : shuffle(this.voters).slice(0, count);
          targets.forEach((v) => this.shiftStance(v, -1, { canBeShielded: true, sourceName: card.name }));
          if (oppDirt >= 30) this.trust = clamp(this.trust - 6, 0, 100);
          if (oppDirt >= 55) {
            this.adjustPolarization(16, 'manipulator');
            this.players.manipulator.ap += 1;
          }
          this.adjustDirt('manipulator', card.dirtGain || 6);
          this.pushFxEvent({
            kind: oppDirt >= 55 ? 'combo' : 'mud_attack',
            title: oppDirt >= 55 ? '⚖️ 全民公審全場 5 群潰堤！' : '⚖️ 全民公審帶風向！',
            detail: `防守方髒汙 ${oppDirt}！衝擊 ${targets.length} 群選民${oppDirt >= 55 ? '、返還 +1 AP' : ''}！`,
            side: 'manipulator',
            targetVoterId: null,
            comboLevel: oppDirt >= 55 ? Math.max(3, this.turnState.comboCount) : 2
          });
          const msg = `抹黑候選人發動「${card.name}」（敵汙 ${oppDirt}）：${targets.map((v) => v.name).join('、')} -1 立場${oppDirt >= 30 ? '、信任 -6' : ''}${oppDirt >= 55 ? '、撕裂 +16 並返還 +1 AP' : ''}、自身髒汙 +6！`;
          this.addLog(msg);
          return msg;
        }
        case 'IM_LEG': {
          const picked = shuffle(this.voters).slice(0, 2);
          picked.forEach((v) => this.shiftStance(v, -1, { canBeShielded: true, sourceName: card.name }));
          this.trust = clamp(this.trust - 8, 0, 100);
          this.adjustPolarization(18, 'manipulator');
          this.adjustDirt('manipulator', card.dirtGain || 12);
          this.pushFxEvent({ kind: 'gavel', title: '🏛️ 立法院強推爭議法案！', detail: `${picked.map((v) => v.name).join('、')} 受衝擊，信任 -8、撕裂 +18！`, side: 'manipulator', targetVoterId: null });
          const msg = `【🏛️立院特權】抹黑候選人強推爭議法案：${picked.map((v) => v.name).join('、')} -1 立場、信任 -8、撕裂 +18、髒汙 +12！`;
          this.addLog(msg);
          return msg;
        }
        case 'IM_EXE': {
          const voter = this.getVoter(targetId);
          const res = this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
          if (!res.blocked) this.addApathy(voter, 1);
          this.adjustDirt('manipulator', card.dirtGain || 10);
          this.pendingBonusAp.defender -= 1;
          this.pushFxEvent({ kind: 'gavel', title: '🏢 行政院選擇性查水表！', detail: `${voter.name} 遭稽查施壓 -2 立場，陽光候選人下回 -1 AP！`, side: 'manipulator', targetVoterId: voter.id });
          const msg = `【🏢政院特權】「${card.name}」施壓 ${voter.name}，陽光候選人下回合 -1 AP、自身髒汙 +10！`;
          this.addLog(msg);
          return msg;
        }
        case 'IM_LOC': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
          this.adjustPolarization(10, 'manipulator');
          this.adjustDirt('manipulator', card.dirtGain || 8);
          const msg = `【🏙️市府特權】「${card.name}」封鎖對手場地並衝擊 ${voter.name} -2 立場、撕裂 +10、髒汙 +8！`;
          this.addLog(msg);
          return msg;
        }
        case 'IM_PRE': {
          const picked = shuffle(this.voters).slice(0, 3);
          picked.forEach((v) => this.addFog(v, 1));
          this.trust = clamp(this.trust - 8, 0, 100);
          this.adjustDirt('manipulator', card.dirtGain || 10);
          this.pushFxEvent({ kind: 'gavel', title: '🇹🇼 元首級單邊政治定調！', detail: '全國轉播製造懸疑：3 群 +1 霧氣並催眠、信任 -8！', side: 'manipulator', targetVoterId: null });
          const msg = `【🇹🇼總統府特權】「${card.name}」全國轉播定調：${picked.map((v) => v.name).join('、')} 各 +1 霧氣、信任 -8、髒汙 +10！`;
          this.addLog(msg);
          return msg;
        }
        case 'RM_INC_1': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, -2, { canBeShielded: true, sourceName: card.name });
          this.adjustDirt('defender', card.oppDirtGain || 10);
          this.adjustDirt('manipulator', card.dirtGain || 8);
          this.pushFxEvent({ kind: 'bribe', title: '👑 現任市長剪綵綁標工程！', detail: `${voter.name} 立場 -2、在野對手髒汙 +10！`, side: 'manipulator', targetVoterId: voter.id });
          const msg = `【👑現任專屬】「${card.name}」動員樁腳：${voter.name} -2 立場、在野對手髒汙 +10、自身髒汙 +8！`;
          this.addLog(msg);
          return msg;
        }
        case 'RM_INC_2': {
          this.adjustDirt('manipulator', card.selfDirtDelta || -10, { fromRelicPassive: false });
          this.adjustDirt('defender', card.oppDirtGain || 14);
          const picked = shuffle(this.voters).slice(0, 2);
          picked.forEach((v) => this.addFog(v, 1));
          this.pushFxEvent({ kind: 'mud_attack', title: '👑 現任行政資源壓新聞！', detail: `自身髒汙 -10、在野對手髒汙 +14、${picked.map((v) => v.name).join('、')} +1 霧氣！`, side: 'manipulator', targetVoterId: null });
          const msg = `【👑現任專屬】「${card.name}」壓下醜聞並反抹黑：自身髒汙 -10、在野對手髒汙 +14、${picked.map((v) => v.name).join('、')} +1 霧氣！`;
          this.addLog(msg);
          return msg;
        }
        case 'RM_OPP_1': {
          const picked = shuffle(this.voters).slice(0, 2);
          picked.forEach((v) => this.shiftStance(v, -1, { canBeShielded: true, sourceName: card.name }));
          this.adjustDirt('defender', card.oppDirtGain || 18);
          this.adjustDirt('manipulator', card.dirtGain || 6);
          this.trust = clamp(this.trust - 8, 0, 100);
          this.adjustPolarization(14, 'manipulator');
          this.pushFxEvent({ kind: 'mud_attack', title: '🔥 在野黨「下架市府」怒火動員！', detail: `現任對手髒汙 +18、信任 -8、撕裂 +14！`, side: 'manipulator', targetVoterId: null });
          const msg = `【🔥在野專屬】「${card.name}」全城動員：現任對手髒汙 +18、${picked.map((v) => v.name).join('、')} -1 立場、信任 -8、撕裂 +14、自身髒汙 +6！`;
          this.addLog(msg);
          return msg;
        }
        case 'RM_OPP_2': {
          const voter = this.getVoter(targetId);
          const oppDirty = (this.dirt.defender || 0) >= 25;
          const shift = oppDirty ? -2 : -1;
          this.shiftStance(voter, shift, { canBeShielded: true, sourceName: card.name });
          this.adjustDirt('defender', card.oppDirtGain || 16);
          this.adjustDirt('manipulator', card.dirtGain || 5);
          if (oppDirty) this.drawCards('manipulator', 1);
          this.pushFxEvent({ kind: oppDirty ? 'combo' : 'mud_attack', title: '🔥 議會咆哮質詢爆黑料！', detail: `現任對手髒汙 +16、${voter.name} ${shift} 立場${oppDirty ? '並追抽 1 牌' : ''}！`, side: 'manipulator', targetVoterId: voter.id, comboLevel: oppDirty ? 3 : 2 });
          const msg = `【🔥在野專屬】「${card.name}」痛批現任：現任髒汙 +16、${voter.name} ${shift} 立場${oppDirty ? '（高汙追擊抽 1 牌！）' : ''}、自身髒汙 +5！`;
          this.addLog(msg);
          return msg;
        }
        case 'M31': {
          const p = this.players.manipulator;
          const keep = [];
          let tossed = 0;
          p.hand.forEach((h) => {
            if (h.isCurse) keep.push(h);
            else {
              p.discard.push(h);
              tossed += 1;
            }
          });
          p.hand = keep;
          const drawn = this.drawCards('manipulator', Math.min(5, tossed + 1));
          this.addHype('manipulator', 0.3);
          const msg = `【🔄 棄牌換手】${p.name} 發動「${card.name}」棄置 ${tossed} 張手牌、重抽 ${drawn} 張新牌並 +0.3 聲量倍率！`;
          this.addLog(msg);
          return msg;
        }
        default:
          return '';
      }
    }

    removeTrackItem(uid) {
      const idx = this.track.findIndex((t) => t.uid === uid);
      if (idx === -1) return null;
      return this.track.splice(idx, 1)[0];
    }

    executeDefenderCard(card, targetId) {
      const kolTrustBonus = this.roundState.activeNewsId === 'kol_backfire' ? 3 : 0;

      switch (card.id) {
        case 'D01': {
          const voter = this.getVoter(targetId);
          voter.shield = true;
          voter.fog = Math.max(0, voter.fog - 1);
          const stabilized = voter.stance < 0;
          if (stabilized) {
            this.shiftStance(voter, 1);
          }
          const msg = `防禦方對 ${voter.name} 施放「事前預防接種」，獲得清醒護盾並清除 1 層霧氣${stabilized ? '（且立場 +1 止血）' : ''}。`;
          this.addLog(msg);
          this.pushFxEvent({ kind: 'awaken', title: '🛡️ 清醒護盾部署', detail: `${voter.name} 獲得認知防毒保護！`, side: 'defender', targetVoterId: voter.id });
          return msg;
        }
        case 'D02': {
          const item = this.removeTrackItem(targetId);
          const voter = this.getVoter(item.targetVoterId);
          if (item.card.isLure) {
            this.shiftStance(voter, 1);
            this.trust = clamp(this.trust + 6 + kolTrustBonus, 0, 100);
            this.adjustPolarization(-6, 'defender');
            const msg = `【SIFT 精準辨識】發現「${item.card.name}」實為正常市民抱怨！妥善回應使 ${voter.name} 立場 +1、信任 +${6 + kolTrustBonus}。`;
            this.addLog(msg);
            this.pushFxEvent({ kind: 'awaken', title: '🔍 SIFT 識別市民真聲', detail: `${voter.name} 感受到政府善意回應！`, side: 'defender', targetVoterId: voter.id });
            return msg;
          }
          this.trust = clamp(this.trust + 4 + kolTrustBonus, 0, 100);
          let critMsg = '';
          if (item.card.isFakeBribe) {
            this.handleBrokenFakeBribe(item);
            critMsg = '（空頭支票跳票反噬！）';
          } else if (item.stage === 2) {
            this.trust = clamp(this.trust + 3, 0, 100);
            this.adjustPolarization(-8, 'defender');
            critMsg = '（第 2 格神拆彈 CRIT：信任再 +3、撕裂 -8！）';
            this.pushFxEvent({
              kind: 'combo',
              title: '💣 CRIT｜第 2 格神級拆彈！',
              detail: `在「${item.card.name}」引爆前夕精準拆除！信任額外 +3、撕裂 -8！`,
              side: 'defender',
              targetVoterId: voter ? voter.id : null,
              comboLevel: Math.max(2, this.turnState.comboCount)
            });
          }
          const msg = `【SIFT 溯源拆除】成功揭穿「${item.card.name}」，信任 +${4 + kolTrustBonus}！${critMsg}`;
          this.addLog(msg);
          return msg;
        }
        case 'D03': {
          const item = this.track.find((t) => t.uid === targetId);
          if (item.card.isLure) {
            item.revealed = true;
            this.trust = clamp(this.trust - 3, 0, 100);
            const msg = `【查核提醒】對真實市民抱怨貼出「假訊息圖卡」無效！信任 -3（請用 SIFT 或讓其自然回應）。`;
            this.addLog(msg);
            return msg;
          }
          this.removeTrackItem(targetId);
          const gainTrust = (this.trust < 30 ? 1 : 3) + kolTrustBonus;
          this.trust = clamp(this.trust + gainTrust, 0, 100);
          let critMsg = '';
          if (item.card.isFakeBribe) {
            this.handleBrokenFakeBribe(item);
            critMsg = '（空頭支票跳票反噬！）';
          } else if (item.stage === 2) {
            this.trust = clamp(this.trust + 3, 0, 100);
            this.adjustPolarization(-8, 'defender');
            critMsg = '（第 2 格神拆彈 CRIT：信任再 +3、撕裂 -8！）';
            this.pushFxEvent({
              kind: 'combo',
              title: '💣 CRIT｜第 2 格極限拆彈！',
              detail: `搶在「${item.card.name}」頭版引爆前一秒闢謠成功！`,
              side: 'defender',
              targetVoterId: item.targetVoterId,
              comboLevel: Math.max(2, this.turnState.comboCount)
            });
          }
          const msg = `防禦方用「快速查核圖卡」成功攔截「${item.card.name}」，信任 +${gainTrust}。${critMsg}`;
          this.addLog(msg);
          return msg;
        }
        case 'D04': {
          const disinfoTargets = this.track
            .filter((t) => t.card.isDisinfo && !t.card.isLure)
            .sort((a, b) => b.stage - a.stage);
          let removedName = null;
          if (disinfoTargets.length > 0) {
            const targetItem = this.removeTrackItem(disinfoTargets[0].uid);
            removedName = targetItem ? targetItem.card.name : null;
          } else {
            this.track.forEach((t) => {
              if (t.card.isLure) t.revealed = true;
            });
          }
          this.drawCards('defender', 1);
          this.voters.forEach((v) => {
            v.fog = Math.max(0, v.fog - 1);
          });
          this.trust = clamp(this.trust + 6 + kolTrustBonus, 0, 100);
          this.turnState.nextDefCostDiscount = 1;
          const msg = removedName
            ? `【CIB 金流揭露】自動斬斷「${removedName}」協同網！抽 1 牌、全場清霧、信任 +${6 + kolTrustBonus} 且下張防禦卡 -1 費！`
            : `【CIB 金流預防巡查】全場清霧 1 層、抽 1 牌、信任 +${6 + kolTrustBonus}（揭露市民貼文）且下張防禦卡 -1 費！`;
          this.addLog(msg);
          this.pushFxEvent({
            kind: 'combo',
            title: '🔍 CHAIN｜CIB 順藤摸瓜追擊！',
            detail: '下張防禦卡費用 -1，全面清霧覺醒！',
            side: 'defender',
            targetVoterId: null,
            comboLevel: Math.max(2, this.turnState.comboCount)
          });
          return msg;
        }
        case 'D05': {
          const voter = this.getVoter(targetId);
          const extra = voter.stance < 0 ? 1 : 0;
          const trustBonus = this.trust >= 75 ? 1 : 0;
          voter.fog = 0;
          const totalGain = 1 + extra + trustBonus;
          this.shiftStance(voter, totalGain);
          const msg = `防禦方對 ${voter.name} 進行「科學與統計闢謠」，清空霧氣且立場 +${totalGain}${trustBonus ? '（高信任加成）' : ''}。`;
          this.addLog(msg);
          this.pushFxEvent({ kind: 'awaken', title: '📊 科學實證破除霧氣！', detail: `${voter.name} 清空所有迷霧！`, side: 'defender', targetVoterId: voter.id });
          return msg;
        }
        case 'D06': {
          const maxTargets = this.trust < 30 ? 1 : 2;
          this.trust = clamp(this.trust + 8, 0, 100);
          this.adjustPolarization(-6, 'defender');
          const targets = this.voters
            .filter((v) => v.stance <= 0)
            .sort((a, b) => a.stance - b.stance)
            .slice(0, maxTargets);
          targets.forEach((v) => this.shiftStance(v, 1));
          const msg = `防禦方發布「透明財政與完整簡報」，信任 +8、撕裂 -6，${targets.length} 個選民群體 +1 立場${maxTargets === 1 ? '（低信任折減）' : ''}！`;
          this.addLog(msg);
          return msg;
        }
        case 'D07': {
          const voter = this.getVoter(targetId);
          voter.apathy = Math.max(0, voter.apathy - 1);
          voter.fog = Math.max(0, voter.fog - 1);
          this.adjustPolarization(-6, 'defender');
          const gain = voter.id === 'elder' ? 2 : 1;
          this.shiftStance(voter, gain);
          const msg = `防禦方對 ${voter.name} 進行「溫和跨世代對話」，減少冷感與霧氣、撕裂 -6，立場 +${gain}。`;
          this.addLog(msg);
          this.pushFxEvent({ kind: 'awaken', title: '☕ 跨世代理性溝通', detail: `${voter.name} 放下戒心！`, side: 'defender', targetVoterId: voter.id });
          return msg;
        }
        case 'D08': {
          this.trust = clamp(this.trust + 10, 0, 100);
          this.adjustPolarization(-8, 'defender');
          this.shiftStance(this.getVoter('rational'), 1);
          const mostApathetic = this.voters.slice().sort((a, b) => b.apathy - a.apathy)[0];
          if (mostApathetic && mostApathetic.apathy > 0) {
            mostApathetic.apathy -= 1;
          }
          const msg = '防禦方簽署「二不二要自律更正」，信任 +10、撕裂 -8、中間理性派 +1 並降低冷感。';
          this.addLog(msg);
          return msg;
        }
        case 'D09': {
          const voter = this.getVoter(targetId);
          if (voter.coerced) {
            voter.coerced = false;
            voter.shield = true;
            this.trust = clamp(this.trust + 6, 0, 100);
            this.adjustPolarization(-10, 'defender');
            this.drawCards('defender', 1);
            const msg = `【吹哨保護大破案！】幫助 ${voter.name} 擺脫把柄威脅，解除節點、貼盾、信任 +6、撕裂 -10 並抽 1 牌！`;
            this.addLog(msg);
            this.pushFxEvent({
              kind: 'combo',
              title: '⚖️ CHAIN｜吹哨正義大破案！',
              detail: `${voter.name} 重獲自由！貼盾、撕裂 -10 並抽 1 張牌！`,
              side: 'defender',
              targetVoterId: voter.id,
              comboLevel: Math.max(2, this.turnState.comboCount)
            });
            return msg;
          }
          voter.shield = true;
          this.shiftStance(voter, 1);
          const msg = `防禦方預先部署「跨境防詐預警」，${voter.name} 獲得清醒護盾並 +1 立場。`;
          this.addLog(msg);
          return msg;
        }
        case 'D10': {
          const voter = this.getVoter(targetId);
          const bonus = this.trust >= 75 ? 1 : 0;
          this.shiftStance(voter, 1 + bonus);
          const msg = `防禦方與 ${voter.name} 進行「有感政見對話」，立場 +${1 + bonus}${bonus ? '（高信任加成）' : ''}。`;
          this.addLog(msg);
          return msg;
        }
        case 'D11': {
          let shielded = 0;
          const candidates = this.voters
            .filter((v) => !v.shield)
            .sort((a, b) => a.stance - b.stance);
          if (candidates[0]) {
            candidates[0].shield = true;
            shielded = 1;
          }
          this.voters
            .filter((v) => v.fog > 0)
            .sort((a, b) => b.fog - a.fog)
            .slice(0, 2)
            .forEach((v) => {
              v.fog = Math.max(0, v.fog - 1);
            });
          const msg = `防禦方啟動「基礎設施備援演練」，替 ${shielded} 個群體部署護盾並清理部分霧氣。`;
          this.addLog(msg);
          return msg;
        }
        case 'D12': {
          const item = this.removeTrackItem(targetId);
          this.trust = clamp(this.trust - 8, 0, 100);
          this.adjustPolarization(6, 'defender');
          if (item.card.isLure) {
            this.shiftStance(this.getVoter('rational'), -2);
            this.shiftStance(this.getVoter('youth'), -2);
            this.trust = clamp(this.trust - 15, 0, 100);
            this.adjustPolarization(14, 'manipulator');
            this.pendingBonusAp.manipulator += 1;
            this.drawCards('manipulator', 1);
            const msg = `【獵巫反彈 JACKPOT！】誤刪正常市民「${item.card.name}」！理性派與新世代各 -2、信任 -15、撕裂 +14，操弄方抽 1 牌且下回合 +1 AP！`;
            this.addLog(msg);
            this.pushFxEvent({
              kind: 'trap_jackpot',
              title: '🎣 TRAP JACKPOT｜獵巫大反彈！',
              detail: '強制刪文誤中真實市民陷阱！對家暴怒抽牌且下回合 +1 AP！',
              side: 'manipulator',
              targetVoterId: 'rational'
            });
            return msg;
          }
          const msg = `防禦方強硬執行「緊急強制下架令」移除「${item.card.name}」，付出信任 -8 與撕裂 +6 代價。`;
          this.addLog(msg);
          return msg;
        }
        case 'D13': {
          this.shiftStance(this.getVoter('office'), 1);
          this.shiftStance(this.getVoter('youth'), 1);
          this.trust = clamp(this.trust + 6, 0, 100);
          this.adjustPolarization(-10, 'defender');
          const msg = '防禦方推動「跨區正面願景洋流串聯」：上班族與新世代各 +1 立場、信任 +6、撕裂 -10。';
          this.addLog(msg);
          return msg;
        }
        case 'D14': {
          const grassroots = this.getVoter('grassroots');
          const elder = this.getVoter('elder');
          this.shiftStance(grassroots, 1);
          this.shiftStance(elder, 1);
          grassroots.fog = Math.max(0, grassroots.fog - 1);
          elder.fog = Math.max(0, elder.fog - 1);
          this.adjustPolarization(-8, 'defender');
          const msg = '防禦方深入「宮廟與鄰里密集陸戰深耕」：基層與長輩各 +1 立場、清 1 層霧氣、撕裂 -8。';
          this.addLog(msg);
          return msg;
        }
        case 'D15': {
          this.drawCards('defender', 2);
          this.trust = clamp(this.trust + 4, 0, 100);
          this.turnState.nextDefCostDiscount = 1;
          const msg = '防禦方啟動「精準集中提名與聯防協調」，抽 2 牌、信任 +4，且下張防禦卡費用 -1！';
          this.addLog(msg);
          return msg;
        }
        case 'D16': {
          const voter = this.getVoter(targetId);
          voter.apathy = Math.max(0, voter.apathy - 1);
          const gain = voter.id === 'rational' || voter.id === 'office' ? 2 : 1;
          this.shiftStance(voter, gain);
          this.trust = clamp(this.trust + 4, 0, 100);
          const msg = `防禦方主打「庶民防腐劑：交通與兒少政見」，${voter.name} 降低冷感、立場 +${gain}、信任 +4。`;
          this.addLog(msg);
          return msg;
        }
        case 'D17': {
          const sorted = this.voters.slice().sort((a, b) => a.stance - b.stance);
          const count = this.trust >= 70 ? 3 : 2;
          sorted.slice(0, count).forEach((v) => this.shiftStance(v, 1));
          this.adjustPolarization(-15, 'defender');
          if (this.trust >= 70) {
            this.players.defender.ap += 1;
          }
          const msg = `防禦方號召「萬人陽光廣場大造勢」：立場最低 ${count} 個群體各 +1 立場、撕裂 -15${this.trust >= 70 ? '，高信任迴響再返還 +1 AP' : ''}！`;
          this.addLog(msg);
          return msg;
        }
        case 'D18': {
          const voter = this.getVoter(targetId);
          voter.shield = true;
          this.adjustPolarization(-12, 'defender');
          this.drawCards('defender', 1);
          const msg = `防禦方開播「媒體識讀全民直播秀」：${voter.name} 獲得【清醒護盾】、撕裂 -12 並抽 1 張牌！`;
          this.addLog(msg);
          this.pushFxEvent({ kind: 'awaken', title: '📺 全民直播破解催眠！', detail: `${voter.name} 獲護盾並帶動全場冷靜！`, side: 'defender', targetVoterId: voter.id });
          return msg;
        }
        case 'D19': {
          const item = this.track.find((t) => t.uid === targetId);
          if (!item) return '';
          if (item.card.isLure) {
            item.revealed = true;
            this.adjustPolarization(-8, 'defender');
            const msg = `【即時辨識市民心聲】確認「${item.card.name}」為市民反映而不拆除，妥善安撫使撕裂 -8！`;
            this.addLog(msg);
            return msg;
          }
          const wasStage2 = item.stage === 2;
          this.removeTrackItem(targetId);
          const v = this.getVoter(item.targetVoterId);
          this.trust = clamp(this.trust + 3 + kolTrustBonus, 0, 100);
          if (item.card.isFakeBribe) {
            this.handleBrokenFakeBribe(item);
          } else if (wasStage2 && v) {
            this.shiftStance(v, 1);
            this.trust = clamp(this.trust + 5, 0, 100);
            this.adjustPolarization(-8, 'defender');
            this.pushFxEvent({
              kind: 'combo',
              title: '💣 CRIT｜即時神拆彈反擊！',
              detail: `第 2 格極限拆除「${item.card.name}」！${v.name} 覺醒 +1 立場、信任 +${8 + kolTrustBonus}！`,
              side: 'defender',
              targetVoterId: v.id,
              comboLevel: Math.max(2, this.turnState.comboCount)
            });
          }
          const msg = `防禦方施展「即時神拆彈反擊」拆除「${item.card.name}」${wasStage2 && v ? `（第 2 格拆彈 CRIT！${v.name} 立場 +1、信任 +${8 + kolTrustBonus}）` : `（信任 +${3 + kolTrustBonus}）`}！`;
          this.addLog(msg);
          return msg;
        }
        case 'D20': {
          this.adjustPolarization(-28, 'defender');
          this.voters.forEach((v) => {
            v.fog = Math.max(0, v.fog - 1);
            v.apathy = Math.max(0, v.apathy - 1);
          });
          this.trust = clamp(this.trust + 6, 0, 100);
          const msg = '防禦方召開「跨派系公民圓桌論壇」：社會撕裂度大降 -28！全場各清 1 層霧氣與冷感，信任 +6。';
          this.addLog(msg);
          this.pushFxEvent({ kind: 'awaken', title: '🤝 圓桌論壇化解對立！', detail: '街頭火氣全面退散，市民恢復溝通！', side: 'defender', targetVoterId: null });
          return msg;
        }
        case 'D21': {
          let revealedCount = 0;
          this.track.forEach((t) => {
            if (!t.revealed) {
              t.revealed = true;
              revealedCount++;
            }
          });
          const danger = this.track
            .filter((t) => t.card.isDisinfo && !t.card.isLure)
            .sort((a, b) => b.stage - a.stage)[0];
          let removedName = null;
          if (danger) {
            this.removeTrackItem(danger.uid);
            removedName = danger.card.name;
            if (danger.card.isFakeBribe) this.handleBrokenFakeBribe(danger);
          }
          this.players.defender.ap += 1;
          this.trust = clamp(this.trust + 4 + kolTrustBonus, 0, 100);
          const msg = `防禦方啟動「AI 深偽鑑定實驗室」：掃描揭露 ${revealedCount} 則貼文${removedName ? `並自動拆除「${removedName}」` : ''}，信任 +${4 + kolTrustBonus} 並返還 +1 AP！`;
          this.addLog(msg);
          this.pushFxEvent({
            kind: 'combo',
            title: '🔬 CHAIN｜深偽鑑識全場掃描！',
            detail: `所有暗牌現出原形並返還 +1 AP！`,
            side: 'defender',
            targetVoterId: null,
            comboLevel: Math.max(2, this.turnState.comboCount)
          });
          return msg;
        }
        case 'D22': {
          const voter = this.getVoter(targetId);
          voter.apathy = Math.max(0, voter.apathy - 1);
          const hasComboTag =
            this.turnState.playedTags.includes('factcheck') ||
            this.turnState.playedTags.includes('repair');
          this.shiftStance(voter, hasComboTag ? 2 : 1);
          if (hasComboTag) {
            this.drawCards('defender', 1);
            this.pushFxEvent({
              kind: 'combo',
              title: `🚐 CHAIN x${this.turnState.comboCount}｜空陸聯動狂飆！`,
              detail: `${voter.name} 立場 +2 並抽 1 張牌！`,
              side: 'defender',
              targetVoterId: voter.id,
              comboLevel: this.turnState.comboCount
            });
          }
          const msg = `防禦方出動「空陸合擊掃街直播車」：${voter.name} 減 1 層冷感並 +${hasComboTag ? 2 : 1} 立場${hasComboTag ? '（空陸連鎖再抽 1 牌！）' : ''}。`;
          this.addLog(msg);
          return msg;
        }
        case 'D23': {
          const voter = this.getVoter(targetId);
          voter.fog = Math.max(0, voter.fog - 1);
          const highDirtyOpp = (this.dirt.manipulator || 0) >= 40;
          const gain = highDirtyOpp ? 2 : 1;
          this.shiftStance(voter, gain);
          if (highDirtyOpp) this.trust = clamp(this.trust + 5, 0, 100);
          const msg = `陽光候選人打出「${card.name}」：清 1 霧氣、${voter.name} +${gain} 立場${highDirtyOpp ? '（拆穿高髒汙假紅包：信任 +5！）' : ''}。`;
          this.addLog(msg);
          this.pushFxEvent({ kind: 'awaken', title: '📊 預算試算拆穿假紅包！', detail: `${voter.name} 看穿空頭支票，立場 +${gain}！`, side: 'defender', targetVoterId: voter.id });
          return msg;
        }
        case 'D24': {
          if ((this.dirt.manipulator || 0) >= 35) {
            this.pendingBonusAp.manipulator -= 1;
            this.trust = clamp(this.trust + 8, 0, 100);
            this.adjustPolarization(-10, 'defender');
            this.pushFxEvent({ kind: 'arrest', title: '🚨 檢舉賄選建功！', detail: '查獲對方買票與空頭支票！抹黑方下回合 -1 AP、信任 +8！', side: 'defender', targetVoterId: null });
            const msg = '【🚨反賄選建功】檢舉專線查獲高髒汙買票！抹黑候選人下回合 -1 AP、信任 +8、撕裂 -10！';
            this.addLog(msg);
            return msg;
          }
          this.voters.forEach((v) => { v.fog = Math.max(0, v.fog - 1); });
          this.drawCards('defender', 1);
          const msg = '陽光候選人啟動「反賄選檢舉獎金專線」：全場預防巡查清 1 霧氣並抽 1 張牌。';
          this.addLog(msg);
          return msg;
        }
        case 'D25': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, 2);
          this.adjustDirt('manipulator', 10);
          this.adjustDirt('defender', card.dirtGain || 20);
          this.adjustPolarization(12, 'defender');
          this.pushFxEvent({ kind: 'mud_attack', title: '💩 以暴制暴互相揭短！', detail: `${voter.name} +2 立場，但自身髒汙 +20、撕裂 +12！`, side: 'defender', targetVoterId: voter.id });
          const msg = `陽光候選人忍不住使出「${card.name}」：${voter.name} +2 立場、對手髒汙 +10，但我方自身髒汙 +20、撕裂 +12！`;
          this.addLog(msg);
          return msg;
        }
        case 'D26': {
          this.adjustDirt('defender', -18);
          this.trust = clamp(this.trust + 5, 0, 100);
          this.adjustPolarization(-10, 'defender');
          this.pushFxEvent({ kind: 'awaken', title: '✨ 乾淨選風清白宣言！', detail: '我方髒汙大降 -18、信任 +5、撕裂 -10！', side: 'defender', targetVoterId: null });
          const msg = '陽光候選人發表「乾淨選風清白宣言」：自身髒汙 -18、社會信任 +5、撕裂 -10！';
          this.addLog(msg);
          return msg;
        }
        case 'D27': {
          const hadHighDirt = (this.dirt.defender || 0) >= 25;
          this.adjustDirt('defender', -15);
          this.adjustDirt('manipulator', card.oppDirtGain || 12);
          this.trust = clamp(this.trust + 3, 0, 100);
          if (hadHighDirt) this.drawCards('defender', 1);
          this.pushFxEvent({ kind: 'awaken', title: '⚖️ 公開金流提告反殺！', detail: `我方髒汙 -15、對手髒汙 +12！${hadHighDirt ? '（額外抽 1 牌）' : ''}`, side: 'defender', targetVoterId: null });
          const msg = `陽光候選人發動「${card.name}」：自身髒汙 -15、抹黑方髒汙 +12、信任 +3${hadHighDirt ? '（高汙洗白抽 1 牌！）' : ''}！`;
          this.addLog(msg);
          return msg;
        }
        case 'D28': {
          const voter = this.getVoter(targetId);
          this.adjustDirt('defender', -20);
          this.adjustDirt('manipulator', card.oppDirtGain || 14);
          voter.fog = Math.max(0, voter.fog - 1);
          this.shiftStance(voter, 1);
          this.adjustPolarization(-8, 'defender');
          this.pushFxEvent({ kind: 'awaken', title: '🎥 直播直球起底金主！', detail: `自身髒汙 -20、對手髒汙 +14、${voter.name} +1 立場！`, side: 'defender', targetVoterId: voter.id });
          const msg = `陽光候選人展開「${card.name}」：自身髒汙 -20、抹黑方髒汙 +14、${voter.name} 清 1 霧氣並 +1 立場、撕裂 -8！`;
          this.addLog(msg);
          return msg;
        }
        case 'D29': {
          const voter = this.getVoter(targetId);
          const oppDirt = this.dirt.manipulator || 0;
          const gain = oppDirt >= 60 ? 3 : oppDirt >= 35 ? 2 : 1;
          this.shiftStance(voter, gain);
          if (oppDirt >= 35) voter.apathy = Math.max(0, voter.apathy - 1);
          if (oppDirt >= 60) {
            this.trust = clamp(this.trust + 8, 0, 100);
            this.players.defender.ap += 1;
          }
          this.pushFxEvent({
            kind: oppDirt >= 60 ? 'combo' : 'awaken',
            title: oppDirt >= 60 ? '🧼 黑料懶人包 3 倍反攻！' : '🧼 乾淨選風對照反攻！',
            detail: `對手髒汙 ${oppDirt}！${voter.name} +${gain} 立場${oppDirt >= 60 ? '、信任 +8 並返還 +1 AP' : ''}！`,
            side: 'defender',
            targetVoterId: voter.id,
            comboLevel: oppDirt >= 60 ? Math.max(3, this.turnState.comboCount) : 2
          });
          const msg = `陽光候選人打出「${card.name}」（敵汙 ${oppDirt}）：${voter.name} +${gain} 立場${oppDirt >= 35 ? '並減 1 冷感' : ''}${oppDirt >= 60 ? '、信任 +8 並返還 +1 AP' : ''}！`;
          this.addLog(msg);
          return msg;
        }
        case 'D30': {
          const oppDirt = this.dirt.manipulator || 0;
          const count = oppDirt >= 70 ? 5 : oppDirt >= 45 ? 3 : 2;
          const sorted = this.voters.slice().sort((a, b) => a.stance - b.stance);
          const targets = count >= 5 ? sorted : sorted.slice(0, count);
          targets.forEach((v) => this.shiftStance(v, 1));
          if (oppDirt >= 45) this.adjustDirt('defender', -8);
          if (oppDirt >= 70) {
            this.trust = clamp(this.trust + 8, 0, 100);
            this.adjustPolarization(-12, 'defender');
          }
          this.pushFxEvent({
            kind: oppDirt >= 70 ? 'combo' : 'awaken',
            title: oppDirt >= 70 ? '🗳️ 選民棄保覺醒・全場翻轉！' : '🗳️ 拒投黑金候選人！',
            detail: `對手髒汙 ${oppDirt}！${targets.length} 群選民覺醒 +1 立場${oppDirt >= 70 ? '、信任 +8' : ''}！`,
            side: 'defender',
            targetVoterId: null,
            comboLevel: oppDirt >= 70 ? Math.max(3, this.turnState.comboCount) : 2
          });
          const msg = `陽光候選人發動「${card.name}」（敵汙 ${oppDirt}）：${targets.map((v) => v.name).join('、')} +1 立場${oppDirt >= 45 ? '、我方髒汙 -8' : ''}${oppDirt >= 70 ? '、信任 +8、撕裂 -12' : ''}！`;
          this.addLog(msg);
          return msg;
        }
        case 'ID_LEG': {
          const targets = this.voters.slice().sort((a, b) => a.stance - b.stance).slice(0, 2);
          targets.forEach((v) => { v.shield = true; });
          this.adjustPolarization(-14, 'defender');
          this.trust = clamp(this.trust + 10, 0, 100);
          this.pushFxEvent({ kind: 'gavel', title: '🏛️ 立院三讀社會保護法案！', detail: `${targets.map((v) => v.name).join('、')} 獲護盾、撕裂 -14、信任 +10！`, side: 'defender', targetVoterId: null });
          const msg = `【🏛️立院保護】「${card.name}」三讀通過！${targets.map((v) => v.name).join('、')} 獲【清醒護盾】、撕裂 -14、信任 +10！`;
          this.addLog(msg);
          return msg;
        }
        case 'ID_EXE': {
          const disinfo = this.track
            .filter((t) => t.card.isDisinfo && !t.card.isLure)
            .sort((a, b) => b.stage - a.stage)
            .slice(0, 2);
          const removedNames = [];
          disinfo.forEach((item) => {
            this.removeTrackItem(item.uid);
            removedNames.push(item.card.name);
            if (item.card.isFakeBribe) this.handleBrokenFakeBribe(item);
          });
          this.voters.forEach((v) => { v.coerced = false; });
          this.adjustDirt('manipulator', 12);
          this.drawCards('defender', 1);
          this.pushFxEvent({ kind: 'arrest', title: '🚓 行政院檢調收網逮人！', detail: `拆除 ${removedNames.length} 則造謠、全場解把柄、對手髒汙 +12 並抽 1 牌！`, side: 'defender', targetVoterId: null });
          const msg = `【🏢政院執法】檢調出擊「${card.name}」：拆除 ${removedNames.length ? removedNames.join('、') : '地下網軍鏈'}、全場解除脅迫把柄、對手髒汙 +12、抽 1 牌！`;
          this.addLog(msg);
          return msg;
        }
        case 'ID_LOC': {
          const voter = this.getVoter(targetId);
          voter.apathy = Math.max(0, voter.apathy - 1);
          this.shiftStance(voter, 2);
          this.adjustDirt('defender', -6);
          this.trust = clamp(this.trust + 4, 0, 100);
          const msg = `【🏙️市政巡迴】「${card.name}」現場展示政績：${voter.name} +2 立場且減冷感、我方髒汙 -6、信任 +4！`;
          this.addLog(msg);
          return msg;
        }
        case 'ID_PRE': {
          this.adjustPolarization(-20, 'defender');
          this.trust = clamp(this.trust + 12, 0, 100);
          const low2 = this.voters.slice().sort((a, b) => a.stance - b.stance).slice(0, 2);
          low2.forEach((v) => this.shiftStance(v, 1));
          this.voters.forEach((v) => { v.fog = Math.max(0, v.fog - 1); });
          this.pushFxEvent({ kind: 'gavel', title: '🇹🇼 總統府團結團結演說！', detail: '全國降溫撕裂 -20、信任 +12、全場清霧並拉回 2 群！', side: 'defender', targetVoterId: null });
          const msg = `【🇹🇼總統府團結】「${card.name}」團結定調：撕裂 -20、信任 +12、全場清霧且 ${low2.map((v) => v.name).join('、')} +1 立場！`;
          this.addLog(msg);
          return msg;
        }
        case 'RD_INC_1': {
          const low2 = this.voters.slice().sort((a, b) => a.stance - b.stance).slice(0, 2);
          low2.forEach((v) => this.shiftStance(v, 1));
          this.adjustDirt('defender', card.selfDirtDelta || -12);
          this.trust = clamp(this.trust + 8, 0, 100);
          this.voters.forEach((v) => { v.fog = Math.max(0, v.fog - 1); });
          this.pushFxEvent({ kind: 'awaken', title: '👑 現任市長公開執政儀表板！', detail: `${low2.map((v) => v.name).join('、')} +1 立場、髒汙 -12、信任 +8！`, side: 'defender', targetVoterId: null });
          const msg = `【👑現任專屬】「${card.name}」展現透明政績：${low2.map((v) => v.name).join('、')} +1 立場、自身髒汙 -12、信任 +8、全場清 1 霧氣！`;
          this.addLog(msg);
          return msg;
        }
        case 'RD_INC_2': {
          const voter = this.getVoter(targetId);
          voter.shield = true;
          voter.apathy = Math.max(0, voter.apathy - 1);
          this.shiftStance(voter, 1);
          const hidden = this.track.find((t) => !t.revealed);
          if (hidden) hidden.revealed = true;
          this.pushFxEvent({ kind: 'awaken', title: '👑 市政透明應變中心啟動！', detail: `${voter.name} 獲清醒護盾且 +1 立場${hidden ? '、揭露 1 則暗牌' : ''}！`, side: 'defender', targetVoterId: voter.id });
          const msg = `【👑現任專屬】「${card.name}」即時澄清：${voter.name} 獲【清醒護盾】、+1 立場且減 1 冷感${hidden ? `（並揭露「${hidden.card.name}」）` : ''}！`;
          this.addLog(msg);
          return msg;
        }
        case 'RD_OPP_1': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, 1);
          this.adjustDirt('manipulator', card.oppDirtGain || 16);
          this.adjustDirt('defender', card.selfDirtDelta || -10);
          this.trust = clamp(this.trust + 5, 0, 100);
          this.pushFxEvent({ kind: 'awaken', title: '🔥 在野黨監督揭弊直擊！', detail: `${voter.name} +1 立場、現任對手髒汙 +16、我方髒汙 -10！`, side: 'defender', targetVoterId: voter.id });
          const msg = `【🔥在野專屬】「${card.name}」監督有成：${voter.name} +1 立場、現任對手髒汙 +16、我方髒汙 -10、信任 +5！`;
          this.addLog(msg);
          return msg;
        }
        case 'RD_OPP_2': {
          const oppDirty = (this.dirt.manipulator || 0) >= 30;
          const count = oppDirty ? 3 : 2;
          const targets = this.voters.slice().sort((a, b) => a.stance - b.stance).slice(0, count);
          targets.forEach((v) => {
            v.apathy = Math.max(0, v.apathy - 1);
            this.shiftStance(v, 1);
          });
          if (oppDirty) {
            this.adjustPolarization(-12, 'defender');
            this.drawCards('defender', 1);
          }
          this.pushFxEvent({ kind: oppDirty ? 'combo' : 'awaken', title: '🔥 在野革新藍圖大造勢！', detail: `${targets.map((v) => v.name).join('、')} +1 立場${oppDirty ? '、撕裂 -12 並抽 1 牌' : ''}！`, side: 'defender', targetVoterId: null, comboLevel: oppDirty ? 3 : 2 });
          const msg = `【🔥在野專屬】「${card.name}」號召革新：${targets.map((v) => v.name).join('、')} +1 立場並減冷感${oppDirty ? '（抓準現任高汙：撕裂 -12 並抽 1 牌！）' : ''}！`;
          this.addLog(msg);
          return msg;
        }
        case 'D31': {
          const p = this.players.defender;
          const keep = [];
          let tossed = 0;
          p.hand.forEach((h) => {
            if (h.isCurse) keep.push(h);
            else {
              p.discard.push(h);
              tossed += 1;
            }
          });
          p.hand = keep;
          const drawn = this.drawCards('defender', Math.min(5, tossed + 1));
          this.trust = clamp(this.trust + 3, 0, 100);
          this.adjustDirt('defender', -5);
          const msg = `【🔄 棄牌換手】${p.name} 發動「${card.name}」棄置 ${tossed} 張手牌、重抽 ${drawn} 張新牌、信任 +3、髒汙 -5！`;
          this.addLog(msg);
          return msg;
        }
        default:
          return '';
      }
    }

    executeSpecialCard(side, card, targetId) {
      const dir = side === 'defender' ? 1 : -1;
      const oppSide = side === 'defender' ? 'manipulator' : 'defender';
      const canShield = side === 'manipulator';
      const actorLabel = this.players[side].name;

      if (card.isCurse) {
        const msg = `【🧼 澄清銷毀】${actorLabel} 花費 1 AP 公開澄清「${card.name}」，該詛咒卡已永久移除！`;
        this.addLog(msg);
        return msg;
      }

      if (card.isPower) {
        if (!this.hasPower(side, card.id)) {
          this.activePowers[side].push({ id: card.id, name: card.name, desc: card.description });
        }
        if (card.id === 'PWR_HOT_TOPIC') this.addHype(side, 0.5);
        this.pushFxEvent({
          kind: 'combo',
          title: `⚡ 啟動永久能力｜${card.name}！`,
          detail: card.description,
          side,
          targetVoterId: null,
          comboLevel: 3
        });
        const msg = `【⚡永久能力啟用】${actorLabel} 部署「${card.name}」，本場對局永久生效！`;
        this.addLog(msg);
        return msg;
      }

      switch (card.id) {
        case 'BG_POL_1':
        case 'BG_RICH_1': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, dir * 2, { canBeShielded: canShield, sourceName: card.name });
          this.adjustDirt(side, card.dirtGain || 8);
          const msg = `${actorLabel}打出「${card.name}」：${voter.name} ${dir > 0 ? '+2' : '-2'} 立場、自身髒汙 +${card.dirtGain || 8}！`;
          this.addLog(msg);
          this.pushFxEvent({ kind: 'rally', title: `🏛️ ${card.name}`, detail: msg, side, targetVoterId: voter.id });
          return msg;
        }
        case 'BG_POL_2': {
          const targets = shuffle(this.voters).slice(0, 2);
          targets.forEach((v) => this.shiftStance(v, dir, { canBeShielded: canShield, sourceName: card.name }));
          this.adjustDirt(side, card.dirtGain || 4);
          const msg = `${actorLabel}動員「${card.name}」：${targets.map((v) => v.name).join('、')} 各 ${dir > 0 ? '+1' : '-1'} 立場！`;
          this.addLog(msg);
          return msg;
        }
        case 'BG_RICH_2': {
          const targets = shuffle(this.voters).slice(0, 3);
          targets.forEach((v) => this.shiftStance(v, dir, { canBeShielded: canShield, sourceName: card.name }));
          this.adjustDirt(side, card.dirtGain || 14);
          this.pushFxEvent({ kind: 'bribe', title: '💰 富豪流水席大撒幣！', detail: `${targets.map((v) => v.name).join('、')} 動搖！`, side, targetVoterId: null });
          const msg = `${actorLabel}舉辦「${card.name}」：${targets.map((v) => v.name).join('、')} 各 ${dir > 0 ? '+1' : '-1'} 立場、自身髒汙 +14！`;
          this.addLog(msg);
          return msg;
        }
        case 'BG_GANG_1': {
          const voter = this.getVoter(targetId);
          this.addApathy(voter, 1);
          this.shiftStance(voter, dir, { canBeShielded: canShield, sourceName: card.name });
          this.adjustDirt(side, card.dirtGain || 12);
          this.adjustDirt(oppSide, card.oppDirtGain || 6);
          const msg = `【🕶️在地角頭】${actorLabel}打出「${card.name}」：${voter.name} +1 冷感且 ${dir > 0 ? '+1' : '-1'} 立場、自身髒汙 +12！`;
          this.addLog(msg);
          return msg;
        }
        case 'BG_GANG_2': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, dir * 2, { canBeShielded: canShield, sourceName: card.name });
          this.pendingBonusAp[oppSide] -= 1;
          this.adjustPolarization(12, side);
          this.adjustDirt(side, card.dirtGain || 16);
          this.pushFxEvent({ kind: 'mud_attack', title: '🕶️ 角頭圍場封口！', detail: `${voter.name} 被施壓，對手下回合 -1 AP！`, side, targetVoterId: voter.id });
          const msg = `【🕶️在地角頭】${actorLabel}打出「${card.name}」：${voter.name} ${dir > 0 ? '+2' : '-2'} 立場、對手下回 -1 AP、撕裂 +12！`;
          this.addLog(msg);
          return msg;
        }
        case 'BG_ORD_1': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, dir, { canBeShielded: canShield, sourceName: card.name });
          this.trust = clamp(this.trust + 5, 0, 100);
          this.adjustDirt(side, card.selfDirtDelta || -10);
          const msg = `【🌱普通素人】${actorLabel}徒步拜票「${card.name}」：${voter.name} ${dir > 0 ? '+1' : '-1'} 立場、信任 +5、髒汙 -10！`;
          this.addLog(msg);
          return msg;
        }
        case 'CNT_POL':
        case 'CNT_RICH':
        case 'CNT_GANG': {
          const voter = targetId ? this.getVoter(targetId) : null;
          if (voter) {
            if (card.id === 'CNT_GANG') voter.shield = true;
            this.shiftStance(voter, dir, { canBeShielded: canShield, sourceName: card.name });
          }
          if (card.id === 'CNT_RICH') this.players[side].ap += 1;
          this.adjustDirt(oppSide, card.oppDirtGain || 16);
          const curseId = card.id === 'CNT_GANG' ? 'CURSE_GANG' : 'CURSE_MONEY';
          this.injectCurse(oppSide, curseId);
          this.pushFxEvent({ kind: 'combo', title: `🎯 針對出身反殺｜${card.name}！`, detail: `對手髒汙 +${card.oppDirtGain} 並被塞入詛咒卡！`, side, targetVoterId: voter ? voter.id : null, comboLevel: 2 });
          const msg = `【🎯針對家族背景】${actorLabel}打出「${card.name}」：對手髒汙 +${card.oppDirtGain} 並塞入詛咒卡！`;
          this.addLog(msg);
          return msg;
        }
        case 'ATK_EDU_1':
        case 'ATK_EDU_2': {
          const voter = card.targetType === 'voter' ? this.getVoter(targetId) : shuffle(this.voters)[0];
          if (voter) this.shiftStance(voter, dir, { canBeShielded: canShield, sourceName: card.name });
          this.adjustDirt(oppSide, card.oppDirtGain || 16);
          this.injectCurse(oppSide, 'CURSE_THESIS');
          this.pushFxEvent({ kind: 'mud_attack', title: '🎓 論文學倫核爆！', detail: `對手髒汙 +${card.oppDirtGain} 並吃下「論文疑雲」詛咒！`, side, targetVoterId: voter ? voter.id : null });
          const msg = `【🎓學歷攻擊】${actorLabel}打出「${card.name}」：對手髒汙 +${card.oppDirtGain}、塞入「論文疑雲」詛咒！`;
          this.addLog(msg);
          return msg;
        }
        case 'ATK_NET_1':
        case 'ATK_NET_2':
        case 'ATK_NET_3': {
          const voter = card.targetType === 'voter' ? this.getVoter(targetId) : null;
          if (voter) this.shiftStance(voter, dir, { canBeShielded: canShield, sourceName: card.name });
          this.adjustDirt(oppSide, card.oppDirtGain || 16);
          const curseMap = { ATK_NET_1: 'CURSE_MONEY', ATK_NET_2: 'CURSE_GAFFE', ATK_NET_3: 'CURSE_GANG' };
          this.injectCurse(oppSide, curseMap[card.id]);
          this.pushFxEvent({ kind: 'mud_attack', title: `🕸️ 人脈弱點偷拍曝光！`, detail: `對手髒汙 +${card.oppDirtGain} 並吃下詛咒卡！`, side, targetVoterId: voter ? voter.id : null });
          const msg = `【🕸️人脈攻擊】${actorLabel}打出「${card.name}」：對手髒汙 +${card.oppDirtGain} 並塞入詛咒卡！`;
          this.addLog(msg);
          return msg;
        }
        case 'CNT_CLEAN': {
          const p = this.players[side];
          const removedHand = p.hand.filter((c) => c.isCurse).length;
          const removedDeck = p.deck.filter((c) => c.isCurse).length;
          p.hand = p.hand.filter((c) => !c.isCurse);
          p.deck = p.deck.filter((c) => !c.isCurse);
          p.discard = p.discard.filter((c) => !c.isCurse);
          this.adjustDirt(side, card.selfDirtDelta || -14);
          this.trust = clamp(this.trust + 6, 0, 100);
          const total = removedHand + removedDeck;
          const msg = `【🧼緊急總澄清】${actorLabel}銷毀了 ${total} 張詛咒卡、自身髒汙 -14、信任 +6！`;
          this.addLog(msg);
          this.pushFxEvent({ kind: 'awaken', title: '🧼 原始資料全數公開！', detail: `一舉清除 ${total} 張詛咒並洗白髒汙 -14！`, side, targetVoterId: null });
          return msg;
        }
        case 'CLASH_FAM': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, dir * 2, { canBeShielded: false });
          this.adjustDirt(oppSide, 24);
          this.adjustDirt(side, 8);
          this.drawCards(side, 1);
          this.pushFxEvent({ kind: 'combo', title: '⚔️ 雙世家世紀大亂鬥！', detail: `${voter.name} 動搖 2 格、對手髒汙 +24 並抽 1 牌！`, side, targetVoterId: voter.id, comboLevel: 3 });
          const msg = `【⚔️同身分互咬】「${card.name}」：${voter.name} ${dir > 0 ? '+2' : '-2'}、對手髒汙 +24、自身髒汙 +8、抽 1 牌！`;
          this.addLog(msg);
          return msg;
        }
        case 'CLASH_EDU': {
          this.adjustDirt(oppSide, 20);
          this.injectCurse(oppSide, 'CURSE_THESIS');
          this.addHype(side, 0.5);
          this.pushFxEvent({ kind: 'combo', title: '⚔️ 雙學霸論文交叉公審！', detail: '對手髒汙 +20、吃「論文疑雲」且我方聲量 +0.5！', side, targetVoterId: null, comboLevel: 3 });
          const msg = `【⚔️同學歷互咬】「${card.name}」：對手髒汙 +20、塞入論文疑雲、本回合聲量倍率 +0.5！`;
          this.addLog(msg);
          return msg;
        }
        case 'CLASH_NET': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, dir * 2, { canBeShielded: false });
          this.adjustDirt(oppSide, 18);
          this.players[side].ap += 1;
          this.pushFxEvent({ kind: 'combo', title: '⚔️ 同人脈圈搶樁倒戈！', detail: `${voter.name} 推進 2 格、對手髒汙 +18、返還 +1 AP！`, side, targetVoterId: voter.id, comboLevel: 3 });
          const msg = `【⚔️同人脈互咬】「${card.name}」：${voter.name} ${dir > 0 ? '+2' : '-2'}、對手髒汙 +18、返還 +1 AP！`;
          this.addLog(msg);
          return msg;
        }
        case 'CLASH_PARTY': {
          const targets = shuffle(this.voters).slice(0, 3);
          targets.forEach((v) => this.shiftStance(v, dir, { canBeShielded: false }));
          this.addHype(side, 0.5);
          this.pushFxEvent({ kind: 'rally', title: '💙💚 藍綠基本盤總動員！', detail: `${targets.map((v) => v.name).join('、')} 推進、聲量倍率 +0.5！`, side, targetVoterId: null, comboLevel: 3 });
          const msg = `【⚔️藍綠對決王牌】「${card.name}」：${targets.map((v) => v.name).join('、')} 推進立場，聲量倍率 +0.5！`;
          this.addLog(msg);
          return msg;
        }
        case 'INC_VILLAGE': {
          const voter = this.getVoter(targetId);
          voter.apathy = Math.max(0, voter.apathy - 1);
          this.shiftStance(voter, dir * 2, { canBeShielded: canShield, sourceName: card.name });
          this.pushFxEvent({ kind: 'rally', title: '👑 現任里長巷口廣播！', detail: `${voter.name} 減冷感並推進 2 立場！`, side, targetVoterId: voter.id });
          const msg = `【👑現任里長特權】「${card.name}」：${voter.name} ${dir > 0 ? '+2' : '-2'} 立場並減 1 冷感！`;
          this.addLog(msg);
          return msg;
        }
        case 'INC_COUNCIL': {
          const voter = this.getVoter(targetId);
          this.shiftStance(voter, dir * 2, { canBeShielded: canShield, sourceName: card.name });
          this.adjustDirt(oppSide, 12);
          this.drawCards(side, 1);
          const msg = `【👑現任議員特權】「${card.name}」：${voter.name} ${dir > 0 ? '+2' : '-2'} 立場、對手髒汙 +12、抽 1 牌！`;
          this.addLog(msg);
          return msg;
        }
        case 'INC_LEG': {
          const targets = shuffle(this.voters).slice(0, 2);
          targets.forEach((v) => this.shiftStance(v, dir, { canBeShielded: canShield, sourceName: card.name }));
          this.adjustDirt(oppSide, 14);
          this.pendingBonusAp[oppSide] -= 1;
          this.pushFxEvent({ kind: 'gavel', title: '👑 現任立委國會霸台！', detail: '對手髒汙 +14 且下回合 -1 AP！', side, targetVoterId: null });
          const msg = `【👑現任立委特權】「${card.name}」：${targets.map((v) => v.name).join('、')} 推進 1 立場、對手髒汙 +14、對手下回合 -1 AP！`;
          this.addLog(msg);
          return msg;
        }
        default:
          return '';
      }
    }

    endSideTurn() {
      if (this.gameOver) return { gameOver: true };
      const endingSide = this.activeSide;
      const endingPlayer = this.players[endingSide];
      if (endingPlayer && Array.isArray(endingPlayer.hand)) {
        const curses = endingPlayer.hand.filter((c) => c.isCurse);
        if (curses.length > 0) {
          this.trust = clamp(this.trust - 3 * curses.length, 0, 100);
          this.adjustDirt(endingSide, 5 * curses.length);
          this.addLog(`【💀 詛咒卡發作】${endingPlayer.name} 手牌殘留 ${curses.length} 張詛咒，信任 -${3 * curses.length}、髒汙 +${5 * curses.length}！`);
        }
        const golds = endingPlayer.hand.filter((c) => c.coating === 'gold');
        if (golds.length > 0) {
          const bonus = 15 * golds.length;
          this.earnedGoldFunds[endingSide] = (this.earnedGoldFunds[endingSide] || 0) + bonus;
          this.addLog(`【💎 黃金看板收益】${endingPlayer.name} 手牌保留 ${golds.length} 張黃金鍍層卡，獲得 +${bonus} 參選金！`);
        }
      }
      this.hypeMult[endingSide] = 1.0;

      this.lastEvents = [];
      this.turnState = this._freshTurnState();

      if (this.activeSide === 'manipulator') {
        this.activeSide = 'defender';
        this.addLog(`換透明防禦方行動（信任存摺：${this.trust}｜撕裂度：${this.polarization}）。`);
        return { gameOver: false, turnChanged: false, activeSide: 'defender' };
      }

      if (this.turn >= this.maxTurns) {
        if (this.track.length > 0) {
          this.addLog('【選前之夜最後引爆】封箱開票前，留在發酵軸第 2 格的未拆貼文全面發酵！');
          this.advanceTrackAtTurnStart();
        }
        this.gameOver = true;
        const result = this.calculateVotes();
        if (result.defVotes >= result.atkVotes) {
          this.winner = 'defender';
        } else {
          this.winner = 'manipulator';
        }
        this.addLog(`【最終開票】透明防禦方 ${result.defVotes} 票 vs 認知操弄方 ${result.atkVotes} 票（棄權 ${result.abstainVotes} 票）！`);
        return { gameOver: true, result, winner: this.winner };
      }

      this.turn += 1;
      this.activeSide = 'manipulator';
      this.addLog(`--- 第 ${this.turn} 回合開始 ---`);
      this.applyTurnStartEffects();
      return { gameOver: false, turnChanged: true, activeSide: 'manipulator', fxEvents: this.lastEvents.slice() };
    }

    getPublicState(viewerSide) {
      const votes = this.calculateVotes();
      const filteredEvents = this.lastEvents.map((ev) => {
        if (viewerSide === 'defender' && ev.isSecretTrack) {
          return {
            kind: ev.kind,
            title: ev.title,
            detail: '社群出現異常貼文推動，選民立場出現動搖跡象！',
            side: ev.side,
            targetVoterId: ev.targetVoterId,
            comboLevel: ev.comboLevel || 0
          };
        }
        return Object.assign({}, ev);
      });

      return {
        turn: this.turn,
        maxTurns: this.maxTurns,
        activeSide: this.activeSide,
        gameOver: this.gameOver,
        winner: this.winner,
        trust: this.trust,
        polarization: this.polarization,
        dirt: {
          manipulator: this.dirt.manipulator || 0,
          defender: this.dirt.defender || 0
        },
        institutions: Object.assign({}, this.institutions),
        roles: Object.assign({}, this.roles),
        profiles: this.profiles,
        dynamicCardSummary: this.dynamicCardSummary,
        officeTier: this.officeTier,
        hypeMult: Object.assign({}, this.hypeMult),
        activePowers: {
          manipulator: (this.activePowers.manipulator || []).slice(),
          defender: (this.activePowers.defender || []).slice()
        },
        earnedGoldFunds: Object.assign({}, this.earnedGoldFunds),
        comboCount: this.turnState.comboCount,
        redrawsLeft: this.activeSide === viewerSide ? (this.turnState.redrawsLeft || 0) : 0,
        playedTags: this.turnState.playedTags.slice(),
        nextDefCostDiscount: viewerSide === 'defender' ? this.turnState.nextDefCostDiscount : 0,
        nextTrackInstantStage2: viewerSide === 'manipulator' ? this.turnState.nextTrackInstantStage2 : false,
        votes,
        voters: this.voters.map((v) => Object.assign({}, v)),
        track: this.track.map((t) => {
          const targetVoter = this.getVoter(t.targetVoterId);
          const canSeeIdentity = viewerSide === 'manipulator' || t.revealed;
          return {
            uid: t.uid,
            stage: t.stage,
            targetVoterId: t.targetVoterId,
            targetVoterName: targetVoter ? targetVoter.name : '',
            clueText: t.card.clueText,
            revealed: t.revealed,
            cardName: canSeeIdentity ? t.card.name : '未檢驗輿論貼文',
            cardCode: canSeeIdentity ? t.card.code : '待查核',
            isLure: canSeeIdentity ? t.card.isLure : null
          };
        }),
        players: {
          manipulator: {
            name: this.players.manipulator.name,
            ap: this.players.manipulator.ap,
            maxAp: this.players.manipulator.maxAp,
            handCount: this.players.manipulator.hand.length,
            deckCount: this.players.manipulator.deck.length,
            hand: viewerSide === 'manipulator' ? this.players.manipulator.hand.slice() : []
          },
          defender: {
            name: this.players.defender.name,
            ap: this.players.defender.ap,
            maxAp: this.players.defender.maxAp,
            handCount: this.players.defender.hand.length,
            deckCount: this.players.defender.deck.length,
            hand: viewerSide === 'defender' ? this.players.defender.hand.slice() : []
          }
        },
        logs: this.logs.slice(),
        city: Object.assign({}, this.city),
        turnEvent: this.getTurnEvent(this.turn),
        lastEvents: filteredEvents,
        campaign: this.campaign
          ? {
              stageIndex: this.campaign.stageIndex,
              stageTitle: this.campaign.stageTitle,
              officeLabel: this.campaign.officeLabel,
              relicIds: (this.campaign.relicIds || []).slice(),
              bossName: this.campaign.bossMod ? this.campaign.bossMod.name : null,
              bossDesc: this.campaign.bossMod ? this.campaign.bossMod.desc : null
            }
          : null
      };
    }
  }

  const exported = { GameEngine };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.MindTug = root.MindTug || {};
  root.MindTug.GameEngine = GameEngine;
})(typeof window !== 'undefined' ? window : globalThis);
