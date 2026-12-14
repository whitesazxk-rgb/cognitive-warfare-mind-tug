(function (root) {
  'use strict';

  const CardsData =
    typeof module !== 'undefined' && module.exports
      ? require('../data/cards.js')
      : root.MindTug.CardsData;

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

  function scoreSpecialCard(engine, side, card, targetId) {
    if (!card) return null;
    if (card.isCurse) {
      // 詛咒卡若留手會扣信任並加髒汙，AI 高優先度花 1 AP 消耗移除
      return 20;
    }
    if (card.isPower) {
      if (engine.hasPower && engine.hasPower(side, card.id)) return -35;
      return engine.turn <= 4 ? 28 : 17;
    }
    if (card.id === 'M31' || card.id === 'D31') {
      const player = engine.players[side];
      const keepCurses = player.hand.filter((c) => c !== card && !c.isCurse).length;
      if (keepCurses >= 2 && player.ap >= 2) return 15;
      return 4;
    }
    const id = card.id || '';
    const isBgOrInc =
      id.startsWith('BG_') ||
      id.startsWith('CNT_') ||
      id.startsWith('ATK_') ||
      id.startsWith('CLASH_') ||
      id.startsWith('INC_');
    if (!isBgOrInc) return null;

    let base = 18;
    if (id.startsWith('CLASH_')) base = 26;
    else if (id.startsWith('CNT_')) base = 21;
    else if (id.startsWith('INC_')) base = 22;
    else if (id.startsWith('ATK_')) base = 20;

    if (card.targetType === 'voter' && targetId) {
      const voter = engine.getVoter(targetId);
      if (!voter) return -100;
      const w = voterWeight(voter);
      const dir = side === 'manipulator' ? -1 : 1;
      const swing = effectiveStanceShift(voter, dir) * w;
      return base + swing * 4.5 + (!voter.shield ? 3 : 0);
    }
    return base + (engine.polarization >= 50 ? 3 : 0);
  }

  function adjustCoatingScore(engine, card, score) {
    if (!card || !card.coating) return score;
    if (card.coating === 'hot') return score + 8;
    if (card.coating === 'glass') return score + (engine.turn >= engine.maxTurns - 2 ? 12 : 4);
    if (card.coating === 'gold') return score - 12;
    return score;
  }

  function scoreManipulatorAction(engine, card, targetId, profile, difficulty) {
    const turn = engine.turn;
    const isLastTurn = turn >= engine.maxTurns;
    const turnsLeft = engine.maxTurns - turn;
    const tags = engine.turnState ? engine.turnState.playedTags : [];
    const comboLv = engine.turnState ? engine.turnState.comboCount : 0;
    let score = 0;

    const specialScore = scoreSpecialCard(engine, 'manipulator', card, targetId);
    if (specialScore !== null) {
      const adjusted = adjustCoatingScore(engine, card, specialScore);
      const eff = adjusted / Math.max(0.65, Math.max(0.5, card.cost) * 0.72);
      return difficulty === 'standard' ? eff + (Math.random() * 8 - 4) : eff;
    }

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
      const burstBonus = triggeredCount >= 3 ? 16 : 0;
      if (isLastTurn && expectedVoteSwing > 0) return 38 + expectedVoteSwing * 9 + burstBonus;
      return triggeredCount >= 2 ? 22 + expectedVoteSwing * 8 + burstBonus : -20;
    }

    if (card.id === 'M21') {
      const stage1Count = engine.track.filter((t) => t.stage === 1).length;
      const hasStage2 = engine.track.some((t) => t.stage >= 2);
      if (stage1Count === 0 && isLastTurn) return -25;
      score = 9 + stage1Count * 8 + (hasStage2 ? 6 : 0);
    } else if (card.id === 'IM_LEG') {
      score = 17 + (engine.polarization >= 50 ? 5 : 2);
    } else if (card.id === 'IM_PRE') {
      score = isLastTurn ? 6 : 19 + (engine.trust >= 70 ? 6 : 2);
    } else if (card.id === 'M08') {
      const office = engine.getVoter('office');
      const youth = engine.getVoter('youth');
      const elder = engine.getVoter('elder');
      let swing = 0;
      if (!office.shield) swing += effectiveStanceShift(office, -1) * voterWeight(office);
      if (!elder.shield) swing += effectiveStanceShift(elder, -1) * voterWeight(elder);
      if (youth.apathy < 3 && youth.stance > 0) swing += youth.baseVotes * 0.08;
      if (!isLastTurn && !elder.shield && elder.fog < 3) swing += 1.2;
      score = 12 + swing * 6.5;
    } else if (card.id === 'M13') {
      const office = engine.getVoter('office');
      const elder = engine.getVoter('elder');
      const youth = engine.getVoter('youth');
      let swing = 0;
      if (!office.shield) swing += effectiveStanceShift(office, -1) * voterWeight(office);
      if (!elder.shield) swing += effectiveStanceShift(elder, -1) * voterWeight(elder);
      if (youth.apathy < 3 && youth.stance > 0) swing += youth.baseVotes * 0.07;
      score = 12 + swing * 6.5 + (engine.polarization >= 60 ? 5 : 0);
    } else if (card.id === 'M16') {
      const rat = engine.getVoter('rational');
      const youth = engine.getVoter('youth');
      let swing = 0;
      if (rat.apathy < 3 && rat.stance >= 0) swing += rat.baseVotes * 0.08;
      if (youth.apathy < 3 && youth.stance > 0) swing += youth.baseVotes * 0.08;
      const trustDrop = engine.trust >= 75 || engine.trust <= 38 ? 6 : 3;
      score = 14 + swing * 6 + trustDrop;
    } else if (card.id === 'M28') {
      const hasScaleCard = engine.players.manipulator.hand.some((c) => c.dirtScale === 'opp');
      const oppDirty = engine.dirt ? engine.dirt.defender || 0 : 0;
      const nearBacklash = oppDirty < 75 && oppDirty + 26 >= 50 ? 10 : 3;
      score = 18 + (hasScaleCard ? 10 : 0) + nearBacklash + (oppDirty + 26 >= 75 ? 16 : 0);
    } else if (card.id === 'M30') {
      const oppDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
      const count = oppDirt >= 55 ? 5 : oppDirt >= 30 ? 3 : 2;
      const avgWeight = 2.0;
      score = 9 + count * avgWeight * 5.2 + (oppDirt >= 30 ? 6 : 0) + (oppDirt >= 55 ? 18 : 0);
    } else if (card.id === 'RM_INC_2') {
      const myDirt = engine.dirt ? engine.dirt.manipulator || 0 : 0;
      score = 13 + (myDirt >= 30 ? 12 : 4) + (isLastTurn ? 2 : 6);
    } else if (card.id === 'RM_OPP_1') {
      score = 18 + (engine.polarization >= 50 ? 6 : 3);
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
      } else if (card.id === 'M17') {
        const hasFog = voter.fog > 0;
        const shiftGain = hasFog && !voter.shield ? effectiveStanceShift(voter, -1) * w * 6 : 0;
        const handHasTrack = engine.players.manipulator.hand.some((c) => c.goesToTrack && c.startStage === 1);
        score = 11 + shiftGain + (voter.fog < 3 ? 5 : 0) + (handHasTrack && !isLastTurn ? 7 : 0);
      } else if (card.id === 'M18') {
        const gainVotes = voter.shield ? 2 : effectiveStanceShift(voter, -1) * w * 6;
        const nearBigPolar = engine.polarization >= 53 && engine.polarization < 75 ? 14 : 6;
        score = 11 + gainVotes + nearBigPolar;
      } else if (card.id === 'M19') {
        if (voter.shield) return -12;
        const gainVotes = effectiveStanceShift(voter, -2) * w;
        const refundVal = engine.polarization >= 50 ? 11 : 3;
        score = 11 + gainVotes * 7 + refundVal;
      } else if (card.id === 'M22') {
        const votes = engine.calculateVotes();
        const isBehind = votes.atkVotes < votes.defVotes;
        const baseGain = voter.shield ? 3 : effectiveStanceShift(voter, -1) * w * 6;
        const comebackBonus = isBehind ? effectiveStanceShift(voter, -1) * w * 6 + 9 : 0;
        score = 10 + baseGain + comebackBonus + (voter.fog < 3 ? 3 : 0);
      } else if (card.id === 'M24') {
        const rawPen = voter.id === 'elder' || voter.id === 'grassroots' ? -2 : -1;
        score = 8 + (voter.shield ? 6 : effectiveStanceShift(voter, rawPen) * w * 6.5);
      } else if (card.id === 'M25') {
        score = 11 + (voter.shield ? 5 : effectiveStanceShift(voter, -2) * w * 6.5) + (engine.polarization >= 50 ? 4 : 1) + 4;
      } else if (card.id === 'M27') {
        const oppDirty = engine.dirt ? engine.dirt.defender || 0 : 0;
        const shift = oppDirty >= 25 ? -2 : -1;
        const hasScaleCard = engine.players.manipulator.hand.some((c) => c.dirtScale === 'opp');
        score = 11 + (voter.shield ? 5 : effectiveStanceShift(voter, shift) * w * 6.5) + (hasScaleCard ? 6 : 2) + (oppDirty + 20 >= 75 ? 12 : 0);
      } else if (card.id === 'M29') {
        const oppDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
        const shift = oppDirt >= 45 ? -3 : oppDirt >= 20 ? -2 : -1;
        score = 10 + (voter.shield ? 4 : effectiveStanceShift(voter, shift) * w * 6.5) + (oppDirt >= 45 ? 13 : oppDirt >= 20 ? 7 : -2);
      } else if (card.id === 'RM_INC_1') {
        score = 13 + (voter.shield ? 5 : effectiveStanceShift(voter, -2) * w * 6.5) + 4;
      } else if (card.id === 'RM_OPP_2') {
        const oppDirty = engine.dirt ? engine.dirt.defender || 0 : 0;
        const shift = oppDirty >= 25 ? -2 : -1;
        score = 11 + (voter.shield ? 4 : effectiveStanceShift(voter, shift) * w * 6.5) + (oppDirty >= 25 ? 10 : 3);
      } else if (card.id === 'IM_EXE') {
        const shiftVal = voter.shield ? 7 : effectiveStanceShift(voter, -2) * w * 6.5;
        score = 12 + shiftVal + (isLastTurn ? 0 : 9);
      } else if (card.id === 'IM_LOC') {
        score = 11 + (voter.shield ? 6 : effectiveStanceShift(voter, -2) * w * 6.5);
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
          val += 10;
        }
        score = val;
      } else if (card.id === 'M03') {
        if (isLastTurn) return 2;
        if (voter.fog >= 3) return -15;
        score = 14 + (voter.shield ? -5 : w * 2.5) + (turn <= 3 ? 6 : 0);
      } else if (card.id === 'M11') {
        const trackCount = engine.track.length;
        if (isLastTurn) {
          score = effectiveStanceShift(voter, -1) * w * 5;
        } else {
          score = (trackCount >= 1 ? 16 : 9) + effectiveStanceShift(voter, -1) * w * 3;
        }
      } else if (card.goesToTrack) {
        const boostedStage2 = engine.turnState && engine.turnState.nextTrackInstantStage2;
        const entryStage = turn >= 6 || boostedStage2 ? 2 : (card.startStage || 1);
        let expectedShift = 2;
        if (card.id === 'M01' || card.id === 'M09' || card.id === 'M20' || card.id === 'M26') expectedShift = 3;
        if (card.id === 'M23') expectedShift = 1;
        if (card.id === 'M02' && voter.id === 'elder') expectedShift = 3;

        const immediateVal =
          card.id === 'M05'
            ? (voter.shield ? 8 : effectiveStanceShift(voter, -1) * w * 6)
            : card.id === 'M23'
            ? (voter.shield ? 9 : effectiveStanceShift(voter, -2) * w * 6.8)
            : card.id === 'M01' && !isLastTurn
            ? 3
            : 0;

        if (voter.shield && card.cost === 1) {
          score = 14 + w * 2;
        } else if (voter.shield) {
          score = 6 + immediateVal;
        } else if (card.id === 'M28') {
      const hasScaleCard = engine.players.manipulator.hand.some((c) => c.dirtScale === 'opp');
      const oppDirty = engine.dirt ? engine.dirt.defender || 0 : 0;
      const nearBacklash = oppDirty < 75 && oppDirty + 24 >= 50 ? 10 : 3;
      score = 17 + (hasScaleCard ? 10 : 0) + nearBacklash + (oppDirty + 24 >= 75 ? 16 : 0);
    } else if (card.id === 'M30') {
      const oppDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
      const count = oppDirt >= 55 ? 5 : oppDirt >= 30 ? 3 : 2;
      const avgWeight = 2.0;
      score = 9 + count * avgWeight * 5.2 + (oppDirt >= 30 ? 6 : 0) + (oppDirt >= 55 ? 18 : 0);
    } else {
          const swingVal = effectiveStanceShift(voter, -expectedShift) * w * 5.2;
          const stageMult = entryStage === 2 ? 1.28 : 0.88;
          const trustVal = card.id === 'M09' || card.id === 'M20' ? 6 : card.id === 'M01' || card.id === 'M05' ? 4 : 0;
          score = (8 + swingVal + trustVal) * stageMult + immediateVal;
        }
      }
    }

    // 連鎖獎勵估算與自身髒汙風險控制
    if (comboLv >= 1 && card.isHypnosis && (tags.includes('fog') || tags.includes('hypnosis'))) {
      score += 5;
    }
    if (comboLv >= 1 && engine.polarization >= 55 && card.tags && card.tags.includes('polarize')) {
      score += 5;
    }
    if (card.dirtGain && engine.dirt) {
      const curDirt = engine.dirt.manipulator || 0;
      if (curDirt + card.dirtGain >= 75) score -= 11;
      else if (curDirt >= 50) score -= 4;
    }

    if (profile && profile.preferredIds && profile.preferredIds.includes(card.id)) {
      score += 4;
    }

    // 高髒汙時減少對立場堅定選民使用謠言/抹黑卡的預期收益
    if (targetId && engine.dirt && (engine.dirt.manipulator || 0) >= 45) {
      const tv = engine.getVoter(targetId);
      const isRumor = card.isDisinfo || card.goesToTrack || card.isHypnosis || (card.tags && (card.tags.includes('disinfo') || card.tags.includes('fog') || card.tags.includes('smear') || card.tags.includes('hypnosis')));
      if (tv && tv.stance >= 2 && isRumor) {
        score -= (engine.dirt.manipulator >= 70 ? 18 : 10);
      }
    }

    score = adjustCoatingScore(engine, card, score);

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
    else if (item.card.id === 'M20' || item.card.id === 'M26') { dmg = 3; trustDmg = 12; }
    else if (item.card.id === 'M23') { dmg = 2; trustDmg = 8; }
    else if (item.card.id === 'M05') { dmg = 2; trustDmg = 6; }
    else if (item.card.id === 'M02' && voter.id === 'elder') { dmg = 3; }

    const voteLoss = voter.shield ? 0.5 : effectiveStanceShift(voter, -dmg) * w;
    const urgency = item.stage === 2 ? 1.65 : 0.85;
    return (voteLoss * 8 + trustDmg * 0.7) * urgency;
  }

  function scoreDefenderAction(engine, card, targetId, difficulty) {
    const turn = engine.turn;
    const isLastTurn = turn >= engine.maxTurns;
    const tags = engine.turnState ? engine.turnState.playedTags : [];
    const comboLv = engine.turnState ? engine.turnState.comboCount : 0;
    const effectiveCost = engine.getEffectiveCardCost('defender', card);
    let score = 0;

    const specialScore = scoreSpecialCard(engine, 'defender', card, targetId);
    if (specialScore !== null) {
      const adjusted = adjustCoatingScore(engine, card, specialScore);
      const eff = adjusted / Math.max(0.65, effectiveCost * 0.72);
      return difficulty === 'standard' ? eff + (Math.random() * 8 - 4) : eff;
    }

    if (card.id === 'D04') {
      const disinfo = engine.track.filter((t) => t.card.isDisinfo && !t.card.isLure);
      const bestThreat = disinfo.length > 0
        ? Math.max.apply(null, disinfo.map((t) => estimateTrackThreat(engine, t)))
        : 0;
      const totalFog = engine.voters.reduce((a, v) => a + (v.fog > 0 ? 1 : 0), 0);
      const handBonus = isLastTurn ? 0 : 8;
      score = 11 + bestThreat + totalFog * 3.5 + handBonus;
    } else if (card.id === 'D21') {
      const hiddenCount = engine.track.filter((t) => !t.revealed).length;
      const disinfo = engine.track.filter((t) => t.card.isDisinfo && !t.card.isLure);
      const bestThreat = disinfo.length > 0
        ? Math.max.apply(null, disinfo.map((t) => estimateTrackThreat(engine, t)))
        : 0;
      score = 10 + bestThreat + hiddenCount * 4 + 12; // 返還 1 AP 價值高
    } else if (card.targetType === 'track') {
      const item = engine.track.find((t) => t.uid === targetId);
      if (!item) return -100;
      const looksLikeLure = item.card.clueText.includes('施工延誤');

      if (card.id === 'D02') {
        if (looksLikeLure) {
          const v = engine.getVoter(item.targetVoterId);
          score = 19 + effectiveStanceShift(v, 1) * voterWeight(v) * 6 + 6;
        } else if (card.id === 'M28') {
      const hasScaleCard = engine.players.manipulator.hand.some((c) => c.dirtScale === 'opp');
      const oppDirty = engine.dirt ? engine.dirt.defender || 0 : 0;
      const nearBacklash = oppDirty < 75 && oppDirty + 24 >= 50 ? 10 : 3;
      score = 17 + (hasScaleCard ? 10 : 0) + nearBacklash + (oppDirty + 24 >= 75 ? 16 : 0);
    } else if (card.id === 'M30') {
      const oppDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
      const count = oppDirt >= 55 ? 5 : oppDirt >= 30 ? 3 : 2;
      const avgWeight = 2.0;
      score = 9 + count * avgWeight * 5.2 + (oppDirt >= 30 ? 6 : 0) + (oppDirt >= 55 ? 18 : 0);
    } else {
          score = 10 + estimateTrackThreat(engine, item) + (item.stage === 2 ? 7 : 4);
        }
      } else if (card.id === 'D19') {
        if (looksLikeLure) return -10;
        const v = engine.getVoter(item.targetVoterId);
        const stage2Bonus = item.stage === 2 && v ? effectiveStanceShift(v, 1) * voterWeight(v) * 6 + 10 : 3;
        score = 10 + estimateTrackThreat(engine, item) + stage2Bonus;
      } else if (card.id === 'D03') {
        if (looksLikeLure) return -60;
        score = 9 + estimateTrackThreat(engine, item) + (item.stage === 2 ? 6 : 3);
      } else if (card.id === 'D12') {
        if (looksLikeLure) return -99;
        const threat = estimateTrackThreat(engine, item);
        if (item.stage === 2 && threat >= 22 && engine.trust >= 25) {
          score = 6 + threat - 5;
        } else if (card.id === 'M28') {
      const hasScaleCard = engine.players.manipulator.hand.some((c) => c.dirtScale === 'opp');
      const oppDirty = engine.dirt ? engine.dirt.defender || 0 : 0;
      const nearBacklash = oppDirty < 75 && oppDirty + 24 >= 50 ? 10 : 3;
      score = 17 + (hasScaleCard ? 10 : 0) + nearBacklash + (oppDirty + 24 >= 75 ? 16 : 0);
    } else if (card.id === 'M30') {
      const oppDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
      const count = oppDirt >= 55 ? 5 : oppDirt >= 30 ? 3 : 2;
      const avgWeight = 2.0;
      score = 9 + count * avgWeight * 5.2 + (oppDirt >= 30 ? 6 : 0) + (oppDirt >= 55 ? 18 : 0);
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
      score = 9 + voteGain * 7 + trustBoost;
    } else if (card.id === 'D08') {
      const rat = engine.getVoter('rational');
      const mostApathetic = engine.voters.slice().sort((a, b) => b.apathy - a.apathy)[0];
      let val = 9 + effectiveStanceShift(rat, 1) * voterWeight(rat) * 6;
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
      score = 11 + swing * 7.5 + (engine.trust < 75 && !isLastTurn ? 5 : 2);
    } else if (card.id === 'D14') {
      const grass = engine.getVoter('grassroots');
      const elder = engine.getVoter('elder');
      const swing =
        effectiveStanceShift(grass, 1) * voterWeight(grass) +
        effectiveStanceShift(elder, 1) * voterWeight(elder);
      const fogVal = (grass.fog > 0 ? 4 : 0) + (elder.fog > 0 ? 4 : 0);
      score = 11 + swing * 7 + fogVal;
    } else if (card.id === 'D15') {
      if (isLastTurn && engine.players.defender.ap <= 1) return -20;
      const handNeed = engine.players.defender.hand.length <= 3 ? 18 : 11;
      score = handNeed + (engine.trust < 75 ? 4 : 1);
    } else if (card.id === 'D17') {
      const sorted = engine.voters.slice().sort((a, b) => a.stance - b.stance);
      const cnt = engine.trust >= 70 ? 3 : 2;
      const gain = sorted.slice(0, cnt).reduce((acc, v) => acc + effectiveStanceShift(v, 1) * voterWeight(v), 0);
      score = 11 + gain * 7 + (engine.trust >= 70 ? 12 : 4) + (engine.polarization >= 55 ? 5 : 0);
    } else if (card.id === 'D20') {
      const totalFog = engine.voters.reduce((a, v) => a + (v.fog > 0 ? 1 : 0), 0);
      const totalApathy = engine.voters.reduce((a, v) => a + (v.apathy > 0 ? 1 : 0), 0);
      const polarHeal = engine.polarization >= 50 ? 14 : 6;
      score = 8 + totalFog * 4 + totalApathy * 4.5 + polarHeal;
    } else if (card.id === 'D24') {
      const oppDirty = engine.dirt ? engine.dirt.manipulator || 0 : 0;
      if (oppDirty >= 35) {
        score = isLastTurn ? 14 : 28;
      } else if (card.id === 'M28') {
      const hasScaleCard = engine.players.manipulator.hand.some((c) => c.dirtScale === 'opp');
      const oppDirty = engine.dirt ? engine.dirt.defender || 0 : 0;
      const nearBacklash = oppDirty < 75 && oppDirty + 24 >= 50 ? 10 : 3;
      score = 17 + (hasScaleCard ? 10 : 0) + nearBacklash + (oppDirty + 24 >= 75 ? 16 : 0);
    } else if (card.id === 'M30') {
      const oppDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
      const count = oppDirt >= 55 ? 5 : oppDirt >= 30 ? 3 : 2;
      const avgWeight = 2.0;
      score = 9 + count * avgWeight * 5.2 + (oppDirt >= 30 ? 6 : 0) + (oppDirt >= 55 ? 18 : 0);
    } else {
        score = 10 + engine.voters.filter((v) => v.fog > 0).length * 3;
      }
    } else if (card.id === 'D26') {
      const myDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
      score = (myDirt >= 25 ? 20 : 9) + (engine.trust < 75 ? 4 : 1) + (engine.polarization >= 45 ? 4 : 0);
    } else if (card.id === 'D27') {
      const myDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
      const oppDirt = engine.dirt ? engine.dirt.manipulator || 0 : 0;
      score = (myDirt >= 25 ? 19 : 9) + (oppDirt + 12 >= 75 ? 11 : 3) + (engine.trust < 75 ? 2 : 1);
    } else if (card.id === 'D30') {
      const oppDirt = engine.dirt ? engine.dirt.manipulator || 0 : 0;
      const count = oppDirt >= 70 ? 5 : oppDirt >= 45 ? 3 : 2;
      const sorted = engine.voters.slice().sort((a, b) => a.stance - b.stance);
      const gain = sorted.slice(0, count).reduce((acc, v) => acc + effectiveStanceShift(v, 1) * voterWeight(v), 0);
      score = 8 + gain * 6.5 + (oppDirt >= 45 ? 6 : 0) + (oppDirt >= 70 ? 14 : 0);
    } else if (card.id === 'ID_LEG') {
      const unshielded = engine.voters.filter((v) => !v.shield).length;
      score = 14 + Math.min(2, unshielded) * 7 + (engine.trust < 75 ? 6 : 2);
    } else if (card.id === 'ID_EXE') {
      const disinfoCount = engine.track.filter((t) => t.card.isDisinfo && !t.card.isLure).length;
      const coercedCount = engine.voters.filter((v) => v.coerced).length;
      score = 12 + disinfoCount * 14 + coercedCount * 18;
    } else if (card.id === 'ID_PRE') {
      const low2 = engine.voters.slice().sort((a, b) => a.stance - b.stance).slice(0, 2);
      const swing = low2.reduce((acc, v) => acc + effectiveStanceShift(v, 1) * voterWeight(v), 0);
      score = 14 + swing * 7 + (engine.polarization >= 45 ? 10 : 4);
    } else if (card.id === 'RD_INC_1') {
      const low2 = engine.voters.slice().sort((a, b) => a.stance - b.stance).slice(0, 2);
      const swing = low2.reduce((acc, v) => acc + effectiveStanceShift(v, 1) * voterWeight(v), 0);
      const myDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
      score = 13 + swing * 6.5 + (myDirt >= 20 ? 8 : 2) + engine.voters.filter((v) => v.fog > 0).length * 2.5;
    } else if (card.id === 'RD_OPP_2') {
      const oppDirty = engine.dirt && engine.dirt.manipulator >= 30;
      const count = oppDirty ? 3 : 2;
      const low = engine.voters.slice().sort((a, b) => a.stance - b.stance).slice(0, count);
      const swing = low.reduce((acc, v) => acc + effectiveStanceShift(v, 1) * voterWeight(v), 0);
      score = 12 + swing * 6.5 + (oppDirty ? 11 : 3);
    } else {
      const voter = engine.getVoter(targetId);
      if (!voter) return -100;
      const w = voterWeight(voter);

      if (card.id === 'D09') {
        if (voter.coerced) {
          score = 54 + w * 4 + (engine.maxTurns - turn) * 4;
        } else if (card.id === 'M28') {
      const hasScaleCard = engine.players.manipulator.hand.some((c) => c.dirtScale === 'opp');
      const oppDirty = engine.dirt ? engine.dirt.defender || 0 : 0;
      const nearBacklash = oppDirty < 75 && oppDirty + 24 >= 50 ? 10 : 3;
      score = 17 + (hasScaleCard ? 10 : 0) + nearBacklash + (oppDirty + 24 >= 75 ? 16 : 0);
    } else if (card.id === 'M30') {
      const oppDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
      const count = oppDirt >= 55 ? 5 : oppDirt >= 30 ? 3 : 2;
      const avgWeight = 2.0;
      score = 9 + count * avgWeight * 5.2 + (oppDirt >= 30 ? 6 : 0) + (oppDirt >= 55 ? 18 : 0);
    } else {
          const swing = effectiveStanceShift(voter, 1) * w;
          score = 10 + swing * 6 + (!voter.shield && !isLastTurn ? 7 : 0);
        }
      } else if (card.id === 'D01') {
        const gain = voter.stance < 0 ? effectiveStanceShift(voter, 1) * w * 6 : 0;
        const shieldVal = voter.shield || isLastTurn ? 2 : 12 + w * 2;
        const fogVal = voter.fog * 4;
        score = 6 + gain + shieldVal + fogVal;
      } else if (card.id === 'D18') {
        const shieldVal = voter.shield || isLastTurn ? 3 : 12 + w * 2;
        score = 10 + shieldVal + (engine.polarization >= 50 ? 5 : 2);
      } else if (card.id === 'D05') {
        const baseGain = 1 + (voter.stance < 0 ? 1 : 0) + (engine.trust >= 75 ? 1 : 0);
        const swing = effectiveStanceShift(voter, baseGain) * w;
        const fogVal = voter.fog * (turn <= 4 ? 5 : 2);
        score = 10 + swing * 7 + fogVal;
      } else if (card.id === 'D07') {
        const rawGain = voter.id === 'elder' ? 2 : 1;
        const swing = effectiveStanceShift(voter, rawGain) * w;
        const apathyVal = voter.apathy > 0 && voter.stance >= 0 ? voter.baseVotes * 0.25 * 4 : voter.apathy * 2;
        score = 9 + swing * 6.5 + apathyVal + voter.fog * 2.5;
      } else if (card.id === 'D10') {
        const rawGain = 1 + (engine.trust >= 75 ? 1 : 0);
        const swing = effectiveStanceShift(voter, rawGain) * w;
        score = 8 + swing * 7.5;
      } else if (card.id === 'D16') {
        const rawGain = voter.id === 'rational' || voter.id === 'office' ? 2 : 1;
        const swing = effectiveStanceShift(voter, rawGain) * w;
        const apathyVal = voter.apathy > 0 ? 5 : 0;
        score = 9 + swing * 6.5 + apathyVal + (engine.trust < 75 ? 3 : 1);
      } else if (card.id === 'D22') {
        const hasComboTag = tags.includes('factcheck') || tags.includes('repair');
        const rawGain = hasComboTag ? 2 : 1;
        const swing = effectiveStanceShift(voter, rawGain) * w;
        score = 9 + swing * 7 + (voter.apathy > 0 ? 4 : 0) + (hasComboTag ? 8 : 0);
      } else if (card.id === 'D23') {
        const oppDirty = engine.dirt && engine.dirt.manipulator >= 40;
        const gain = oppDirty ? 2 : 1;
        score = 8 + effectiveStanceShift(voter, gain) * w * 6.5 + voter.fog * 3 + (oppDirty ? 5 : 0);
      } else if (card.id === 'D25') {
        const myDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
        if (myDirt + 20 >= 70) score = -12;
        else score = 7 + effectiveStanceShift(voter, 2) * w * 6.2;
      } else if (card.id === 'D28') {
        const myDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
        const oppDirt = engine.dirt ? engine.dirt.manipulator || 0 : 0;
        score = 8 + effectiveStanceShift(voter, 1) * w * 6.2 + (myDirt >= 20 ? 9 : 3) + (oppDirt + 14 >= 75 ? 11 : 4);
      } else if (card.id === 'D29') {
        const oppDirt = engine.dirt ? engine.dirt.manipulator || 0 : 0;
        const gain = oppDirt >= 60 ? 3 : oppDirt >= 35 ? 2 : 1;
        score = 8 + effectiveStanceShift(voter, gain) * w * 6.8 + (oppDirt >= 60 ? 15 : oppDirt >= 35 ? 5 : -3);
      } else if (card.id === 'ID_LOC') {
        score = 13 + effectiveStanceShift(voter, 2) * w * 7 + (voter.apathy > 0 ? 4 : 0);
      } else if (card.id === 'RD_INC_2') {
        const hiddenCount = engine.track.filter((t) => !t.revealed).length;
        score = 11 + effectiveStanceShift(voter, 1) * w * 6.5 + (!voter.shield ? 9 : 1) + (hiddenCount > 0 ? 4 : 0);
      } else if (card.id === 'RD_OPP_1') {
        const myDirt = engine.dirt ? engine.dirt.defender || 0 : 0;
        const oppDirt = engine.dirt ? engine.dirt.manipulator || 0 : 0;
        score = 11 + effectiveStanceShift(voter, 1) * w * 6.5 + (myDirt >= 20 ? 8 : 2) + (oppDirt + 16 >= 75 ? 10 : 4);
      }
    }

    if (comboLv >= 1 && card.tags && (card.tags.includes('repair') || card.tags.includes('policy')) && (tags.includes('factcheck') || tags.includes('shield'))) {
      score += 5;
    }

    score = adjustCoatingScore(engine, card, score);

    const apEfficiency = score / Math.max(0.65, effectiveCost * 0.72);
    if (difficulty === 'standard') {
      return apEfficiency + (Math.random() * 10 - 5);
    }
    return apEfficiency;
  }

  function pickCandidateMove(engine, side, profileId, difficulty, ignoreTurnLock) {
    const player = engine.players[side];
    if (!player || engine.gameOver) return null;
    if (!ignoreTurnLock && engine.activeSide !== side) return null;

    const diff = difficulty || 'tactical';
    const profile =
      CardsData.AI_PROFILES.find((p) => p.id === profileId) || CardsData.AI_PROFILES[0];
    const availableAp = ignoreTurnLock ? Math.max(player.ap, player.maxAp || 4) : player.ap;

    let best = null;

    player.hand.forEach((card, handIndex) => {
      const effectiveCost = engine.getEffectiveCardCost(side, card);
      if (availableAp < effectiveCost) return;

      let targets = [null];
      if (card.targetType === 'voter') {
        targets = engine.voters.map((v) => v.id);
      } else if (card.targetType === 'track') {
        targets = engine.track.map((t) => t.uid);
      }

      targets.forEach((targetId) => {
        if (!ignoreTurnLock) {
          const check = engine.canPlayCard(side, handIndex, targetId);
          if (!check.ok) return;
        }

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

  function pickBestAction(engine, side, profileId, difficulty) {
    return pickCandidateMove(engine, side, profileId, difficulty, false);
  }

  function previewIntent(engine, side, profileId, difficulty) {
    if (!engine || engine.gameOver) {
      return { icon: '🏁', label: '對局已結算', detail: '大局底定' };
    }
    const player = engine.players[side];
    if (!player) return { icon: '🤔', label: '盤算戰略中', detail: '觀察選民風向' };

    const willActThisRound = player.hand.length > 0 && player.ap > 0;
    const move = willActThisRound
      ? pickCandidateMove(engine, side, profileId, difficulty || 'tactical', true)
      : null;

    if (move && move.card) {
      const card = move.card;
      const targetVoter = move.targetId && card.targetType === 'voter' ? engine.getVoter(move.targetId) : null;
      const targetLabel = targetVoter ? targetVoter.name : '關鍵選區';
      const tags = card.tags || [];
      const id = card.id || '';

      if (id === 'M31' || id === 'D31') {
        return {
          icon: '🔄',
          label: '預備重整手牌與節奏',
          detail: '對手計畫棄牌重抽新戰術卡，蓄積後續攻勢'
        };
      }

      if (card.isCurse) {
        return {
          icon: '🩹',
          label: '將排毒清理負面底牌',
          detail: '對手手持負面牌，下動預計先花 1 AP 拆彈止損'
        };
      }
      if (card.isPower) {
        return {
          icon: '⚡',
          label: '預備啟動永久戰情機制',
          detail: '將佈署長期運作的選舉機器，每回合持續發酵'
        };
      }
      if (id.startsWith('CLASH_') || id.startsWith('CNT_') || id.startsWith('ATK_')) {
        return {
          icon: '🎯',
          label: '鎖定身世／人脈精準打擊',
          detail: `準備針對我方身份或${targetLabel}打出高額輿論反制`
        };
      }
      if (card.goesToTrack || tags.includes('fog') || tags.includes('hypnosis')) {
        return {
          icon: '🌫️',
          label: '預備散播霧氣與貼文引流',
          detail: `預計鎖定「${targetLabel}」製造疑慮並滲透發酵軸`
        };
      }
      if (tags.includes('factcheck') || card.targetType === 'track') {
        return {
          icon: '🛡️',
          label: '準備事實查核與清軸拆彈',
          detail: `預計對發酵軸或「${targetLabel}」進行澄清與護盾防護`
        };
      }
      if (tags.includes('smear') || (card.dirtGain && card.dirtGain >= 10)) {
        return {
          icon: '🔥',
          label: '蓄勢發動抹黑／髒汙強攻',
          detail: `準備拉高社會對立與髒汙值，逼迫「${targetLabel}」鬆動`
        };
      }
      if (tags.includes('shield') || tags.includes('repair') || tags.includes('policy')) {
        return {
          icon: '📣',
          label: '預備政見加固與鞏固選盤',
          detail: `預計加強「${targetLabel}」防護並提升整體信任度`
        };
      }
      return {
        icon: '⚔️',
        label: '準備發動下一波選戰攻勢',
        detail: `預計針對「${targetLabel}」進行票倉爭奪`
      };
    }

    // 對手本回合已出完牌，改推估下回合威脅方向
    if (side === 'manipulator') {
      const hasStage2 = engine.track && engine.track.some((t) => t.stage >= 2);
      if (hasStage2) {
        return {
          icon: '💣',
          label: '下回預警：醞釀輿論引爆',
          detail: '發酵軸已有高階假訊息，下回合將抽牌伺機全面引爆'
        };
      }
      return {
        icon: '🌀',
        label: '下回預警：重整認知攻勢',
        detail: '對手已結束本回操作，下回合將補滿手牌展開新攻勢'
      };
    }
    const threatCount = engine.track ? engine.track.filter((t) => t.card.isDisinfo).length : 0;
    if (threatCount >= 2) {
      return {
        icon: '🔍',
        label: '下回預警：準備強力查核掃雷',
        detail: '場上異常貼文增多，對手下回合極可能全力清軸反擊'
      };
    }
    return {
      icon: '🏛️',
      label: '下回預警：準備政策與政見反攻',
      detail: '對手正在蓄積行動點，下回合將補滿 5 張手牌強襲選民'
    };
  }

  function playFullAiTurn(engine, side, profileId, difficulty) {
    const actions = [];
    let guard = 0;
    while (guard < 14) {
      guard++;
      const move = pickBestAction(engine, side, profileId, difficulty);
      if (!move) break;
      const res = engine.playCard(side, move.handIndex, move.targetId);
      if (!res.ok) break;
      actions.push({ card: res.card, targetId: move.targetId, message: res.message, fxEvents: res.fxEvents });
    }
    return actions;
  }

  const exported = {
    pickBestAction,
    playFullAiTurn,
    previewIntent
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.MindTug = root.MindTug || {};
  root.MindTug.GameAI = exported;
})(typeof window !== 'undefined' ? window : globalThis);
