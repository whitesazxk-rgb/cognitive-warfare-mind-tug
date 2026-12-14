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

  class GameEngine {
    constructor(options) {
      const opts = options || {};
      this.maxTurns = opts.maxTurns || 8;
      this.selectedCityId = opts.cityId || 'random';
      this.reset(this.selectedCityId);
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

    getTurnEvent(turn) {
      const tpl = CardsData.TURN_EVENTS[turn];
      if (!tpl) return null;
      return {
        title: tpl.title
          .replace(/\{city\}/g, this.city.name)
          .replace(/\{office\}/g, this.city.officeTitle),
        desc: tpl.desc
          .replace(/\{city\}/g, this.city.name)
          .replace(/\{office\}/g, this.city.officeTitle)
      };
    }

    reset(cityId) {
      if (cityId !== undefined) {
        this.selectedCityId = cityId;
      }
      this.city = this.pickCity(this.selectedCityId);
      this.turn = 1;
      this.activeSide = 'manipulator';
      this.gameOver = false;
      this.winner = null;
      this.trust = 55;
      this.nextTrackUid = 1;
      this.logs = [];
      this.track = [];

      this.voters = CardsData.VOTER_BLOCS.map((v) => ({
        id: v.id,
        name: v.name,
        baseVotes: v.baseVotes,
        stance: v.initialStance,
        trait: v.trait,
        shield: false,
        fog: 0,
        apathy: 0,
        coerced: false
      }));

      this.players = {
        manipulator: {
          side: 'manipulator',
          name: '認知操弄方',
          ap: 4,
          maxAp: 4,
          deck: buildDeck(CardsData.MANIPULATOR_CARDS),
          hand: [],
          discard: []
        },
        defender: {
          side: 'defender',
          name: '透明防禦方',
          ap: 4,
          maxAp: 4,
          deck: buildDeck(CardsData.DEFENDER_CARDS),
          hand: [],
          discard: []
        }
      };

      this.drawToHand('manipulator', 5);
      this.drawToHand('defender', 5);
      this.addLog(`第 1 回合開始：202X ${this.city.name}${this.city.officeTitle}選戰揭幕，由認知操弄方先行布局。`);
    }

    addLog(msg) {
      this.logs.unshift(`[R${this.turn}] ${msg}`);
      if (this.logs.length > 60) {
        this.logs.pop();
      }
    }

    getVoter(voterId) {
      return this.voters.find((v) => v.id === voterId) || null;
    }

    drawCards(side, count) {
      const p = this.players[side];
      for (let i = 0; i < count; i++) {
        if (p.hand.length >= 7) break;
        if (p.deck.length === 0) {
          if (p.discard.length === 0) break;
          p.deck = shuffle(p.discard);
          p.discard = [];
        }
        const card = p.deck.pop();
        if (card) p.hand.push(card);
      }
    }

    drawToHand(side, targetSize) {
      const p = this.players[side];
      const need = Math.max(0, targetSize - p.hand.length);
      this.drawCards(side, need);
    }

    shiftStance(voter, delta, options) {
      const opts = options || {};
      if (!voter || delta === 0) return { blocked: false, actualDelta: 0 };

      if (delta < 0 && opts.canBeShielded && voter.shield) {
        voter.shield = false;
        this.trust = clamp(this.trust + 4, 0, 100);
        this.addLog(`【清醒護盾觸發】${voter.name} 識破了「${opts.sourceName || '假訊息'}」，護盾抵擋偏移且防禦方信任 +4！`);
        return { blocked: true, actualDelta: 0 };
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

      this.addLog(`【輿論引爆】「${card.name}」在 ${voter.name} 全面發酵！`);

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
          if (!res.blocked) this.trust = clamp(this.trust - 10, 0, 100);
          break;
        }
        case 'M11': {
          this.shiftStance(voter, -1, { canBeShielded: false, sourceName: card.name });
          this.addLog(`正常市民抱怨自然發酵，${voter.name} 立場微幅 -1。`);
          break;
        }
        default:
          break;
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

    applyTurnStartEffects() {
      const ev = this.getTurnEvent(this.turn);
      if (ev) {
        this.addLog(`【環境事件】${ev.title}`);
      }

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
      this.players.manipulator.maxAp = baseAp + coercedBonusAp;
      this.players.manipulator.ap = this.players.manipulator.maxAp;
      this.players.defender.maxAp = baseAp;
      this.players.defender.ap = baseAp;

      this.drawToHand('manipulator', 5);
      this.drawToHand('defender', 5);
    }

    canPlayCard(side, handIndex, targetId) {
      if (this.gameOver) return { ok: false, reason: '對局已結束' };
      if (this.activeSide !== side) return { ok: false, reason: '目前不是你的回合' };

      const player = this.players[side];
      const card = player.hand[handIndex];
      if (!card) return { ok: false, reason: '找不到該張手牌' };
      if (player.ap < card.cost) return { ok: false, reason: '行動點數不足' };

      if (card.targetType === 'voter') {
        if (!this.getVoter(targetId)) return { ok: false, reason: '請選擇一個目標選民群體' };
      } else if (card.targetType === 'track') {
        const trackItem = this.track.find((t) => t.uid === targetId);
        if (!trackItem) return { ok: false, reason: '請選擇輿論發酵軸上的一張貼文' };
      }

      return { ok: true };
    }

    playCard(side, handIndex, targetId) {
      const check = this.canPlayCard(side, handIndex, targetId);
      if (!check.ok) return { ok: false, message: check.reason };

      const player = this.players[side];
      const card = player.hand.splice(handIndex, 1)[0];
      player.ap -= card.cost;
      player.discard.push(card);

      let outcomeMsg = '';

      if (side === 'manipulator') {
        outcomeMsg = this.executeManipulatorCard(card, targetId);
      } else {
        outcomeMsg = this.executeDefenderCard(card, targetId);
      }

      return { ok: true, message: outcomeMsg, card };
    }

    executeManipulatorCard(card, targetId) {
      if (card.goesToTrack) {
        const voter = this.getVoter(targetId);
        if (card.id === 'M01') {
          this.addFog(voter, 1);
        } else if (card.id === 'M05') {
          this.shiftStance(voter, -1, { canBeShielded: true, sourceName: card.name });
        }
        const baseStage = card.startStage || 1;
        const entryStage = this.turn >= 6 ? 2 : baseStage;
        const accelerated = this.turn >= 6 && baseStage === 1;
        this.track.push({
          uid: `trk-${this.nextTrackUid++}`,
          card,
          targetVoterId: voter.id,
          stage: entryStage,
          revealed: false
        });
        const msg = `操弄方對 ${voter.name} 投放暗牌至發酵軸第 ${entryStage} 格${accelerated ? '（選前72小時加速）' : ''}（${card.clueText.slice(0, 16)}…）`;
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
          const msg = '操弄方發動「分眾矛盾投放」：上班族 -1、新世代 +1 冷感、長輩 -1 立場且 +1 霧氣。';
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
          const msg = `操弄方啟動「突發危機認知突變」，全場共引爆 ${totalTriggered} 層懷疑霧氣！`;
          this.addLog(msg);
          return msg;
        }
        case 'M13': {
          this.shiftStance(this.getVoter('office'), -1, { canBeShielded: true, sourceName: card.name });
          this.shiftStance(this.getVoter('elder'), -1, { canBeShielded: true, sourceName: card.name });
          this.addApathy(this.getVoter('youth'), 1);
          const msg = '操弄方發動「全國化意識形態對決」：上班族與長輩各 -1 立場，新世代 +1 冷感棄權。';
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
          const msg = '操弄方發動「兩極化動員排擠空間」：理性派與新世代各 +1 冷感棄權，信任 -5。';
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
          return msg;
        }
        case 'D02': {
          const item = this.removeTrackItem(targetId);
          const voter = this.getVoter(item.targetVoterId);
          if (item.card.isLure) {
            this.shiftStance(voter, 1);
            this.trust = clamp(this.trust + 6, 0, 100);
            const msg = `【SIFT 精準辨識】發現「${item.card.name}」實為正常市民抱怨！妥善回應使 ${voter.name} 立場 +1、信任 +6。`;
            this.addLog(msg);
            return msg;
          }
          this.trust = clamp(this.trust + 4, 0, 100);
          const msg = `【SIFT 溯源拆除】成功揭穿「${item.card.name}」，信任 +4！`;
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
          const gainTrust = this.trust < 30 ? 1 : 3;
          this.trust = clamp(this.trust + gainTrust, 0, 100);
          const msg = `防禦方用「快速查核圖卡」成功攔截「${item.card.name}」，信任 +${gainTrust}。`;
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
          this.trust = clamp(this.trust + 6, 0, 100);
          const msg = removedName
            ? `【CIB 金流揭露】自動斬斷「${removedName}」協同網！抽 1 牌、全場清霧並信任 +6。`
            : '【CIB 金流預防巡查】全場清霧 1 層、抽 1 牌並信任 +6（並標記正常市民貼文）。';
          this.addLog(msg);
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
          return msg;
        }
        case 'D06': {
          const maxTargets = this.trust < 30 ? 1 : 2;
          this.trust = clamp(this.trust + 8, 0, 100);
          const targets = this.voters
            .filter((v) => v.stance <= 0)
            .sort((a, b) => a.stance - b.stance)
            .slice(0, maxTargets);
          targets.forEach((v) => this.shiftStance(v, 1));
          const msg = `防禦方發布「透明財政與完整簡報」，信任 +8，${targets.length} 個選民群體 +1 立場${maxTargets === 1 ? '（低信任折減）' : ''}！`;
          this.addLog(msg);
          return msg;
        }
        case 'D07': {
          const voter = this.getVoter(targetId);
          voter.apathy = Math.max(0, voter.apathy - 1);
          voter.fog = Math.max(0, voter.fog - 1);
          const gain = voter.id === 'elder' ? 2 : 1;
          this.shiftStance(voter, gain);
          const msg = `防禦方對 ${voter.name} 進行「溫和跨世代對話」，減少冷感與霧氣，立場 +${gain}。`;
          this.addLog(msg);
          return msg;
        }
        case 'D08': {
          this.trust = clamp(this.trust + 10, 0, 100);
          this.shiftStance(this.getVoter('rational'), 1);
          const mostApathetic = this.voters.slice().sort((a, b) => b.apathy - a.apathy)[0];
          if (mostApathetic && mostApathetic.apathy > 0) {
            mostApathetic.apathy -= 1;
          }
          const msg = '防禦方簽署「二不二要自律更正」，信任 +10、中間理性派 +1 並降低冷感。';
          this.addLog(msg);
          return msg;
        }
        case 'D09': {
          const voter = this.getVoter(targetId);
          if (voter.coerced) {
            voter.coerced = false;
            voter.shield = true;
            this.trust = clamp(this.trust + 6, 0, 100);
            const msg = `【吹哨保護成功】幫助 ${voter.name} 擺脫辦證債務把柄，解除受脅迫節點、貼盾且信任 +6！`;
            this.addLog(msg);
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
          if (item.card.isLure) {
            this.shiftStance(this.getVoter('rational'), -2);
            this.shiftStance(this.getVoter('youth'), -2);
            this.trust = clamp(this.trust - 15, 0, 100);
            const msg = `【獵巫反彈！】誤將正常市民抱怨「${item.card.name}」強制下架！理性派與新世代立場各 -2、信任再 -15！`;
            this.addLog(msg);
            return msg;
          }
          const msg = `防禦方強硬執行「緊急強制下架令」移除「${item.card.name}」，但付出信任 -8 的言論代價。`;
          this.addLog(msg);
          return msg;
        }
        case 'D13': {
          this.shiftStance(this.getVoter('office'), 1);
          this.shiftStance(this.getVoter('youth'), 1);
          this.trust = clamp(this.trust + 6, 0, 100);
          const msg = '防禦方推動「跨區正面願景洋流串聯」：上班族與新世代各 +1 立場、信任 +6。';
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
          const msg = '防禦方深入「宮廟與鄰里密集陸戰深耕」：基層網絡與長輩群組各 +1 立場並清 1 層霧氣。';
          this.addLog(msg);
          return msg;
        }
        case 'D15': {
          this.drawCards('defender', 2);
          this.trust = clamp(this.trust + 4, 0, 100);
          const msg = '防禦方啟動「精準集中提名與聯防協調」，立刻抽 2 張牌並使信任 +4。';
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
        default:
          return '';
      }
    }

    endSideTurn() {
      if (this.gameOver) return { gameOver: true };

      if (this.activeSide === 'manipulator') {
        this.activeSide = 'defender';
        this.addLog(`換透明防禦方行動（信任存摺：${this.trust}）。`);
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
      return { gameOver: false, turnChanged: true, activeSide: 'manipulator' };
    }

    getPublicState(viewerSide) {
      const votes = this.calculateVotes();
      return {
        turn: this.turn,
        maxTurns: this.maxTurns,
        activeSide: this.activeSide,
        gameOver: this.gameOver,
        winner: this.winner,
        trust: this.trust,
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
            ap: this.players.manipulator.ap,
            maxAp: this.players.manipulator.maxAp,
            handCount: this.players.manipulator.hand.length,
            deckCount: this.players.manipulator.deck.length,
            hand: viewerSide === 'manipulator' ? this.players.manipulator.hand.slice() : []
          },
          defender: {
            ap: this.players.defender.ap,
            maxAp: this.players.defender.maxAp,
            handCount: this.players.defender.hand.length,
            deckCount: this.players.defender.deck.length,
            hand: viewerSide === 'defender' ? this.players.defender.hand.slice() : []
          }
        },
        logs: this.logs.slice(),
        city: Object.assign({}, this.city),
        turnEvent: this.getTurnEvent(this.turn)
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
