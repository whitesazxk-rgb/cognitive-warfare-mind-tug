(function (root) {
  'use strict';

  const CardsData =
    typeof module !== 'undefined' && module.exports
      ? require('../data/cards.js')
      : root.MindTug.CardsData;

  // 每變動 1 格立場對最終開票的實際淨選票貢獻權重（含棄權折損）
  function voterWeight(v) {
    if (!v) return 0;
    const effectiveRatio = Math.max(0.25, 1 - v.apathy * 0.25);
    return v.baseVotes * effectiveRatio * 0.1;
  }

  function effectiveStanceShift(voter, delta) {
    if (!voter) return 0;
    const next = Math.max(-5, Math.min(5, voter.stance + delta));
    return Math.abs(next - voter.stance);
  }

  function scoreManipulatorAction(engine, card, targetId, profile, difficulty) {
    const turn = engine.turn;
    const isLastTurn = turn >= engine.maxTurns;
    const turnsLeft = engine.maxTurns - turn;
    let score = 0;

    if (card.id === 'M12') {
      let expectedVoteSwing = 0;
      let triggeredCount = 0;
      engine.voters.forEach((v) => {
        if (v.fog > 0 && !v.shield) {
          const shift = effectiveStanceShift(v, -v.fog);
          expectedVoteSwing += shift * voterWeight(v);
          triggeredCount += v.fog;
        }
      });
      if (triggeredCount === 0) return -60;
      if (isLastTurn && expectedVoteSwing > 0) return 38 + expectedVoteSwing * 9;
      return triggeredCount >= 2 ? 22 + expectedVoteSwing * 8 : -20;
    }

    if (card.id === 'M08') {
      const office = engine.getVoter('office');
      const youth = engine.getVoter('youth');
      const elder = engine.getVoter('elder');
      let swing = 0;
      if (!office.shield) swing += effectiveStanceShift(office, -1) * voterWeight(office);
      if (!elder.shield) swing += effectiveStanceShift(elder, -1) * voterWeight(elder);
      if (youth.apathy < 3 && youth.stance > 0) swing += youth.baseVotes * 0.08;
      if (!isLastTurn && !elder.shield && elder.fog < 3) swing += 1.2;
      score = 10 + swing * 6.5;
    } else if (card.id === 'M13') {
      const office = engine.getVoter('office');
      const elder = engine.getVoter('elder');
      const youth = engine.getVoter('youth');
      let swing = 0;
      if (!office.shield) swing += effectiveStanceShift(office, -1) * voterWeight(office);
      if (!elder.shield) swing += effectiveStanceShift(elder, -1) * voterWeight(elder);
      if (youth.apathy < 3 && youth.stance > 0) swing += youth.baseVotes * 0.07;
      score = 10 + swing * 6.5;
    } else if (card.id === 'M16') {
      const rat = engine.getVoter('rational');
      const youth = engine.getVoter('youth');
      let swing = 0;
      if (rat.apathy < 3 && rat.stance >= 0) swing += rat.baseVotes * 0.08;
      if (youth.apathy < 3 && youth.stance > 0) swing += youth.baseVotes * 0.08;
      const trustDrop = engine.trust >= 75 || engine.trust <= 38 ? 6 : 3;
      score = 12 + swing * 6 + trustDrop;
    } else {
      const voter = engine.getVoter(targetId);
      if (!voter) return -100;
      const w = voterWeight(voter);

      if (card.id === 'M10') {
        if (voter.coerced) return -60;
        if (voter.shield) return -25;
        const futureValue = turnsLeft * (w * 0.8 + 4.5);
        score = 12 + effectiveStanceShift(voter, -1) * w * 6 + futureValue;
      } else if (card.id === 'M14') {
        if (voter.shield) return -15;
        const gainVotes = effectiveStanceShift(voter, -2) * w;
        score = 12 + gainVotes * 7 + (isLastTurn ? 2 : 5);
      } else if (card.id === 'M15') {
        if (voter.shield) return -10;
        const rawPen = voter.id === 'grassroots' ? -2 : -1;
        const gainVotes = effectiveStanceShift(voter, rawPen) * w;
        const fogBonus = !isLastTurn && voter.fog < 3 ? 4 : 0;
        score = 10 + gainVotes * 7 + fogBonus;
      } else if (card.id === 'M07') {
        if (voter.apathy >= 3 && voter.stance > 1) return -40;
        let val = 6;
        if (voter.apathy < 3) {
          if (voter.stance > 0) val += voter.baseVotes * 0.25 * (voter.stance * 0.1) * 7;
          else val -= 4;
        }
        if (voter.stance <= 1 && !voter.shield) {
          val += effectiveStanceShift(voter, -1) * w * 6;
        } else if (voter.shield && voter.stance <= 1) {
          // 1費低成本破盾也很賺
          val += 10;
        }
        score = val;
      } else if (card.id === 'M03') {
        if (isLastTurn) return 2;
        if (voter.fog >= 3) return -15;
        score = 14 + (voter.shield ? -5 : w * 2.5) + (turn <= 3 ? 6 : 0);
      } else if (card.id === 'M11') {
        // 誘餌牌：盡量混在已有其他貼文的發酵軸上
        const trackCount = engine.track.length;
        if (isLastTurn) {
          score = effectiveStanceShift(voter, -1) * w * 5;
        } else {
          score = (trackCount >= 1 ? 16 : 9) + effectiveStanceShift(voter, -1) * w * 3;
        }
      } else if (card.goesToTrack) {
        // 發酵軸卡片：第6~8回合直接第2格且第8回合結束會最後引爆！
        const entryStage = turn >= 6 ? 2 : (card.startStage || 1);
        let expectedShift = 2;
        if (card.id === 'M01' || card.id === 'M09') expectedShift = 3;
        if (card.id === 'M02' && voter.id === 'elder') expectedShift = 3;

        const immediateVal =
          card.id === 'M05'
            ? (voter.shield ? 8 : effectiveStanceShift(voter, -1) * w * 6)
            : card.id === 'M01' && !isLastTurn
            ? 3
            : 0;

        if (voter.shield && card.cost === 1) {
          // 1費騙護盾
          score = 14 + w * 2;
        } else if (voter.shield) {
          score = 6 + immediateVal;
        } else {
          const swingVal = effectiveStanceShift(voter, -expectedShift) * w * 5.2;
          const stageMult = entryStage === 2 ? 1.25 : 0.88;
          const trustVal = card.id === 'M09' ? 5 : card.id === 'M01' || card.id === 'M05' ? 4 : 0;
          score = (8 + swingVal + trustVal) * stageMult + immediateVal;
        }
      }
    }

    if (profile && profile.preferredIds && profile.preferredIds.includes(card.id)) {
      score += 4;
    }

    // 按費用換算性價比（1費牌效率更高，避免浪費 AP）
    const apEfficiency = score / Math.max(1, card.cost * 0.72);
    if (difficulty === 'standard') {
      return apEfficiency + (Math.random() * 10 - 5);
    }
    return apEfficiency;
  }

  function estimateTrackThreat(engine, item) {
    const voter = engine.getVoter(item.targetVoterId);
    if (!voter || item.card.isLure) return 0;
    const w = voterWeight(voter);
    let dmg = 2;
    let trustDmg = 0;
    if (item.card.id === 'M01') { dmg = 3; trustDmg = 8; }
    else if (item.card.id === 'M09') { dmg = 3; trustDmg = 10; }
    else if (item.card.id === 'M05') { dmg = 2; trustDmg = 6; }
    else if (item.card.id === 'M02' && voter.id === 'elder') { dmg = 3; }

    const voteLoss = voter.shield ? 0.5 : effectiveStanceShift(voter, -dmg) * w;
    const urgency = item.stage === 2 ? 1.6 : 0.85;
    return (voteLoss * 8 + trustDmg * 0.7) * urgency;
  }

  function scoreDefenderAction(engine, card, targetId, difficulty) {
    const turn = engine.turn;
    const isLastTurn = turn >= engine.maxTurns;
    let score = 0;

    if (card.id === 'D04') {
      const disinfo = engine.track.filter((t) => t.card.isDisinfo && !t.card.isLure);
      const bestThreat = disinfo.length > 0
        ? Math.max.apply(null, disinfo.map((t) => estimateTrackThreat(engine, t)))
        : 0;
      const totalFog = engine.voters.reduce((a, v) => a + (v.fog > 0 ? 1 : 0), 0);
      const handBonus = isLastTurn ? 0 : 6;
      score = 10 + bestThreat + totalFog * 3.5 + handBonus;
    } else if (card.targetType === 'track') {
      const item = engine.track.find((t) => t.uid === targetId);
      if (!item) return -100;
      const looksLikeLure = item.card.clueText.includes('施工延誤');

      if (card.id === 'D02') {
        if (looksLikeLure) {
          const v = engine.getVoter(item.targetVoterId);
          score = 18 + effectiveStanceShift(v, 1) * voterWeight(v) * 6 + 5;
        } else {
          score = 10 + estimateTrackThreat(engine, item) + 4;
        }
      } else if (card.id === 'D03') {
        if (looksLikeLure) return -60;
        score = 9 + estimateTrackThreat(engine, item) + (engine.trust < 30 ? 1 : 3);
      } else if (card.id === 'D12') {
        if (looksLikeLure) return -99;
        const threat = estimateTrackThreat(engine, item);
        if (item.stage === 2 && threat >= 22 && engine.trust >= 25) {
          score = 6 + threat - 5;
        } else {
          return -25;
        }
      }
    } else if (card.id === 'D06') {
      const nonPos = engine.voters
        .filter((v) => v.stance <= 0)
        .sort((a, b) => voterWeight(b) - voterWeight(a))
        .slice(0, engine.trust < 30 ? 1 : 2);
      const voteGain = nonPos.reduce((acc, v) => acc + effectiveStanceShift(v, 1) * voterWeight(v), 0);
      const trustBoost = engine.trust < 75 && !isLastTurn ? 8 : 3;
      score = 8 + voteGain * 7 + trustBoost;
    } else if (card.id === 'D08') {
      const rat = engine.getVoter('rational');
      const mostApathetic = engine.voters.slice().sort((a, b) => b.apathy - a.apathy)[0];
      let val = 8 + effectiveStanceShift(rat, 1) * voterWeight(rat) * 6;
      if (mostApathetic && mostApathetic.apathy > 0 && mostApathetic.stance >= 0) {
        val += mostApathetic.baseVotes * 0.25 * (0.5 + mostApathetic.stance * 0.1) * 5;
      }
      if (engine.trust < 75 && !isLastTurn) val += 10;
      score = val;
    } else if (card.id === 'D11') {
      if (isLastTurn) return 4;
      const candidates = engine.voters.filter((v) => !v.shield);
      const fogClear = engine.voters.filter((v) => v.fog > 0).length;
      score = (candidates.length > 0 ? 16 : 2) + fogClear * 4 + (turn === 3 ? 10 : 0);
    } else if (card.id === 'D13') {
      const office = engine.getVoter('office');
      const youth = engine.getVoter('youth');
      const swing =
        effectiveStanceShift(office, 1) * voterWeight(office) +
        effectiveStanceShift(youth, 1) * voterWeight(youth);
      score = 10 + swing * 7.5 + (engine.trust < 75 && !isLastTurn ? 5 : 2);
    } else if (card.id === 'D14') {
      const grass = engine.getVoter('grassroots');
      const elder = engine.getVoter('elder');
      const swing =
        effectiveStanceShift(grass, 1) * voterWeight(grass) +
        effectiveStanceShift(elder, 1) * voterWeight(elder);
      const fogVal = (grass.fog > 0 ? 4 : 0) + (elder.fog > 0 ? 4 : 0);
      score = 10 + swing * 7 + fogVal;
    } else if (card.id === 'D15') {
      if (isLastTurn && engine.players.defender.ap <= 1) return -20;
      const handNeed = engine.players.defender.hand.length <= 3 ? 16 : 9;
      score = handNeed + (engine.trust < 75 ? 4 : 1);
    } else {
      const voter = engine.getVoter(targetId);
      if (!voter) return -100;
      const w = voterWeight(voter);

      if (card.id === 'D09') {
        if (voter.coerced) {
          score = 52 + w * 4 + (engine.maxTurns - turn) * 4;
        } else {
          const swing = effectiveStanceShift(voter, 1) * w;
          score = 10 + swing * 6 + (!voter.shield && !isLastTurn ? 7 : 0);
        }
      } else if (card.id === 'D01') {
        const gain = voter.stance < 0 ? effectiveStanceShift(voter, 1) * w * 6 : 0;
        const shieldVal = voter.shield || isLastTurn ? 2 : 12 + w * 2;
        const fogVal = voter.fog * 4;
        score = 6 + gain + shieldVal + fogVal;
      } else if (card.id === 'D05') {
        const baseGain = 1 + (voter.stance < 0 ? 1 : 0) + (engine.trust >= 75 ? 1 : 0);
        const swing = effectiveStanceShift(voter, baseGain) * w;
        const fogVal = voter.fog * (turn <= 4 ? 5 : 2);
        score = 10 + swing * 7 + fogVal;
      } else if (card.id === 'D07') {
        const rawGain = voter.id === 'elder' ? 2 : 1;
        const swing = effectiveStanceShift(voter, rawGain) * w;
        const apathyVal = voter.apathy > 0 && voter.stance >= 0 ? voter.baseVotes * 0.25 * 4 : voter.apathy * 2;
        score = 8 + swing * 6.5 + apathyVal + voter.fog * 2.5;
      } else if (card.id === 'D10') {
        const rawGain = 1 + (engine.trust >= 75 ? 1 : 0);
        const swing = effectiveStanceShift(voter, rawGain) * w;
        score = 8 + swing * 7.5;
      } else if (card.id === 'D16') {
        const rawGain = voter.id === 'rational' || voter.id === 'office' ? 2 : 1;
        const swing = effectiveStanceShift(voter, rawGain) * w;
        const apathyVal = voter.apathy > 0 ? 5 : 0;
        score = 9 + swing * 6.5 + apathyVal + (engine.trust < 75 ? 3 : 1);
      }
    }

    const apEfficiency = score / Math.max(1, card.cost * 0.72);
    if (difficulty === 'standard') {
      return apEfficiency + (Math.random() * 10 - 5);
    }
    return apEfficiency;
  }

  function pickBestAction(engine, side, profileId, difficulty) {
    const player = engine.players[side];
    if (!player || engine.gameOver || engine.activeSide !== side) return null;

    const diff = difficulty || 'tactical';
    const profile =
      CardsData.AI_PROFILES.find((p) => p.id === profileId) || CardsData.AI_PROFILES[0];

    let best = null;

    player.hand.forEach((card, handIndex) => {
      if (player.ap < card.cost) return;

      let targets = [null];
      if (card.targetType === 'voter') {
        targets = engine.voters.map((v) => v.id);
      } else if (card.targetType === 'track') {
        targets = engine.track.map((t) => t.uid);
      }

      targets.forEach((targetId) => {
        const check = engine.canPlayCard(side, handIndex, targetId);
        if (!check.ok) return;

        const score =
          side === 'manipulator'
            ? scoreManipulatorAction(engine, card, targetId, profile, diff)
            : scoreDefenderAction(engine, card, targetId, diff);

        if (score > 0 && (!best || score > best.score)) {
          best = { handIndex, targetId, score, card };
        }
      });
    });

    return best;
  }

  function playFullAiTurn(engine, side, profileId, difficulty) {
    const actions = [];
    let guard = 0;
    while (guard < 12) {
      guard++;
      const move = pickBestAction(engine, side, profileId, difficulty);
      if (!move) break;
      const res = engine.playCard(side, move.handIndex, move.targetId);
      if (!res.ok) break;
      actions.push({ card: res.card, targetId: move.targetId, message: res.message });
    }
    return actions;
  }

  const exported = {
    pickBestAction,
    playFullAiTurn
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.MindTug = root.MindTug || {};
  root.MindTug.GameAI = exported;
})(typeof window !== 'undefined' ? window : globalThis);
