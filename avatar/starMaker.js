(function (root) {
  'use strict';

  const STAR_PRESETS = [
    {
      id: 'star-ming',
      name: '暖男市長阿明',
      side: 'defender',
      tag: '陽光政見・高人氣親民派',
      skin: '#ffd6b8',
      hair: '#1f2937',
      hairStyle: 'parted',
      suit: '#0f766e',
      tie: '#fde047',
      sash: '凍蒜・透明守護',
      glasses: true,
      shades: false
    },
    {
      id: 'star-yating',
      name: '鐵腕查核姐雅婷',
      side: 'defender',
      tag: '陽光政見・SIFT 戰神',
      skin: '#ffe0c8',
      hair: '#3b2417',
      hairStyle: 'bob',
      suit: '#0e7490',
      tie: '#f43f5e',
      sash: '事實查核・絕不妥協',
      glasses: true,
      shades: false
    },
    {
      id: 'star-xiang',
      name: '熱血青年阿翔',
      side: 'defender',
      tag: '陽光政見・掃街衝鋒手',
      skin: '#f6c8a8',
      hair: '#292524',
      hairStyle: 'spiky',
      suit: '#047857',
      tie: '#38bdf8',
      sash: '青年革新・乾淨選風',
      glasses: false,
      shades: false
    },
    {
      id: 'star-hao',
      name: '黑金議長阿豪',
      side: 'manipulator',
      tag: '抹黑選戰・空頭支票王',
      skin: '#f2c19c',
      hair: '#18181b',
      hairStyle: 'slick',
      suit: '#581c87',
      tie: '#facc15',
      sash: '當選發兩萬・不問財源',
      glasses: false,
      shades: true
    },
    {
      id: 'star-jie',
      name: '暴衝名嘴阿傑',
      side: 'manipulator',
      tag: '抹黑選戰・抹黑大砲手',
      skin: '#ecc1a0',
      hair: '#27272a',
      hairStyle: 'spiky',
      suit: '#881337',
      tie: '#fb7185',
      sash: '全網洗版・開戰就對了',
      glasses: false,
      shades: false
    },
    {
      id: 'star-chili',
      name: '暗黑網紅小辣椒',
      side: 'manipulator',
      tag: '抹黑選戰・深偽梗圖女王',
      skin: '#ffe0cc',
      hair: '#be185d',
      hairStyle: 'twintails',
      suit: '#1f1629',
      tie: '#ff477e',
      sash: '同溫層催眠・帶風向',
      glasses: false,
      shades: false
    }
  ];

  const spriteCache = new Map();
  const decodedFaces = new Map();

  function getPreset(starId) {
    return STAR_PRESETS.find((s) => s.id === starId) || STAR_PRESETS[0];
  }

  function getDefaultPresetForSide(side) {
    return STAR_PRESETS.find((s) => s.side === side) || STAR_PRESETS[0];
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawChibiBodyAndProps(ctx, w, h, side, mood, suitColor, tieColor, sashText) {
    const isDef = side === 'defender';
    const cx = w / 2;
    const shoulderY = 232;

    // 外圍霓虹光暈（《酒鬼女神》+《明星三缺一》Q版立體邊光）
    ctx.save();
    ctx.shadowColor = isDef ? 'rgba(40, 229, 180, 0.7)' : 'rgba(255, 71, 126, 0.75)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = suitColor;
    drawRoundedRect(ctx, cx - 72, shoulderY, 144, 134, 34);
    ctx.fill();
    ctx.restore();

    // 西裝／競選背心輪廓
    ctx.fillStyle = suitColor;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 6;
    drawRoundedRect(ctx, cx - 72, shoulderY, 144, 134, 34);
    ctx.fill();
    ctx.stroke();

    // 白襯衫領口與領帶
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 28, shoulderY);
    ctx.lineTo(cx, shoulderY + 62);
    ctx.lineTo(cx + 28, shoulderY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = tieColor;
    ctx.beginPath();
    ctx.moveTo(cx - 10, shoulderY + 14);
    ctx.lineTo(cx + 10, shoulderY + 14);
    ctx.lineTo(cx + 14, shoulderY + 78);
    ctx.lineTo(cx, shoulderY + 95);
    ctx.lineTo(cx - 14, shoulderY + 78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 候選人斜背彩帶
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 56, shoulderY + 4);
    ctx.lineTo(cx + 50, shoulderY + 122);
    ctx.lineTo(cx + 70, shoulderY + 102);
    ctx.lineTo(cx - 32, shoulderY - 2);
    ctx.closePath();
    ctx.fillStyle = isDef ? '#fef08a' : '#fda4af';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#111111';
    ctx.stroke();
    ctx.restore();

    // 手臂與動作道具
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#111111';
    if (mood === 'cast') {
      // 右手指向玩家、左手高舉發光麥克風
      ctx.fillStyle = '#fde6c8';
      ctx.beginPath();
      ctx.arc(cx - 86, shoulderY + 28, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 麥克風
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx + 76, shoulderY - 18, 12, 52);
      ctx.strokeRect(cx + 76, shoulderY - 18, 12, 52);
      ctx.fillStyle = isDef ? '#28e5b4' : '#ff477e';
      ctx.beginPath();
      ctx.arc(cx + 82, shoulderY - 24, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (mood === 'taunt') {
      // 勝利比YA／指人得意手勢
      ctx.fillStyle = '#fde6c8';
      ctx.beginPath();
      ctx.arc(cx + 84, shoulderY + 18, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(cx + 73, shoulderY - 16, 9, 26, 4) : ctx.rect(cx + 73, shoulderY - 16, 9, 26);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(cx + 85, shoulderY - 14, 9, 24, 4) : ctx.rect(cx + 85, shoulderY - 14, 9, 24);
      ctx.fill();
      ctx.stroke();
    } else if (mood === 'sulk') {
      // 氣噗噗抱胸手勢
      ctx.fillStyle = suitColor;
      drawRoundedRect(ctx, cx - 64, shoulderY + 54, 128, 34, 16);
      ctx.fill();
      ctx.stroke();
    } else {
      // 待機親切握拳打招呼
      ctx.fillStyle = '#fde6c8';
      ctx.beginPath();
      ctx.arc(cx + 80, shoulderY + 34, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawPresetHead(ctx, w, preset, mood) {
    const cx = w / 2;
    const headY = 142;

    // 後髮（女性長髮/雙馬尾）
    ctx.fillStyle = preset.hair;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 5;
    if (preset.hairStyle === 'twintails') {
      ctx.beginPath();
      ctx.ellipse(cx - 88, headY + 26, 22, 64, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx + 88, headY + 26, 22, 64, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (preset.hairStyle === 'bob') {
      ctx.beginPath();
      ctx.ellipse(cx, headY + 12, 92, 90, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 耳朵
    ctx.fillStyle = preset.skin;
    ctx.beginPath();
    ctx.arc(cx - 80, headY + 8, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 80, headY + 8, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 《明星三缺一》Q版大臉輪廓
    ctx.fillStyle = preset.skin;
    ctx.beginPath();
    ctx.ellipse(cx, headY + 6, 78, 84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 生悶氣額頭陰影
    if (mood === 'sulk') {
      const grad = ctx.createLinearGradient(0, headY - 75, 0, headY - 5);
      grad.addColorStop(0, 'rgba(30, 27, 75, 0.72)');
      grad.addColorStop(1, 'rgba(30, 27, 75, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, headY + 6, 76, 82, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // 腮紅
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx - 46, headY + 28, 16, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 46, headY + 28, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛與眉毛（隨 mood 變換）
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4.5;
    if (mood === 'taunt' && !preset.shades) {
      // 自信彎眼＋單邊挑眉
      ctx.beginPath();
      ctx.arc(cx - 30, headY + 8, 13, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 30, headY + 8, 13, Math.PI, Math.PI * 2);
      ctx.stroke();
    } else if (mood === 'sulk') {
      // 氣噗噗皺眉斜眼
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx - 30, headY + 6, 15, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30, headY + 6, 15, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(cx - 26, headY + 6, 6, 0, Math.PI * 2);
      ctx.arc(cx + 26, headY + 6, 6, 0, Math.PI * 2);
      ctx.fill();
      // 怒眉
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 48, headY - 14);
      ctx.lineTo(cx - 14, headY - 4);
      ctx.moveTo(cx + 48, headY - 14);
      ctx.lineTo(cx + 14, headY - 4);
      ctx.stroke();
    } else {
      // 明亮大眼
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx - 30, headY + 4, 15, 17, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30, headY + 4, 15, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = preset.side === 'manipulator' ? '#881337' : '#0f172a';
      ctx.beginPath();
      ctx.arc(cx - 29, headY + 6, 8.5, 0, Math.PI * 2);
      ctx.arc(cx + 29, headY + 6, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 32, headY + 2, 3.2, 0, Math.PI * 2);
      ctx.arc(cx + 26, headY + 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // 眉毛
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 46, mood === 'cast' ? headY - 14 : headY - 18);
      ctx.lineTo(cx - 14, mood === 'cast' ? headY - 8 : headY - 22);
      ctx.moveTo(cx + 14, mood === 'cast' ? headY - 8 : headY - 22);
      ctx.lineTo(cx + 46, mood === 'cast' ? headY - 14 : headY - 18);
      ctx.stroke();
    }

    // 眼鏡／墨鏡
    if (preset.glasses) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - 50, headY - 12, 40, 28);
      ctx.strokeRect(cx + 10, headY - 12, 40, 28);
      ctx.beginPath();
      ctx.moveTo(cx - 10, headY);
      ctx.lineTo(cx + 10, headY);
      ctx.stroke();
    }
    if (preset.shades || mood === 'taunt') {
      if (preset.shades) {
        ctx.fillStyle = 'rgba(17, 24, 39, 0.9)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3.5;
        drawRoundedRect(ctx, cx - 54, headY - 12, 44, 26, 6);
        ctx.fill();
        ctx.stroke();
        drawRoundedRect(ctx, cx + 10, headY - 12, 44, 26, 6);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 鼻子
    ctx.strokeStyle = '#c27b58';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, headY + 22, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // 嘴巴（隨 mood 變換）
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    if (mood === 'cast') {
      // 大喊口號張嘴
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.ellipse(cx, headY + 48, 22, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 14, headY + 35, 28, 7);
    } else if (mood === 'sulk') {
      // 氣噗噗歪嘴／咬牙
      ctx.beginPath();
      ctx.moveTo(cx - 22, headY + 52);
      ctx.quadraticCurveTo(cx, headY + 40, cx + 22, headY + 54);
      ctx.stroke();
    } else if (mood === 'taunt') {
      // 露齒大笑
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - 26, headY + 42);
      ctx.quadraticCurveTo(cx, headY + 72, cx + 26, headY + 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // 親切大笑
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, headY + 42, 18, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 頂部髮型
    ctx.fillStyle = preset.hair;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (preset.hairStyle === 'spiky') {
      ctx.moveTo(cx - 78, headY - 12);
      ctx.lineTo(cx - 65, headY - 76);
      ctx.lineTo(cx - 28, headY - 62);
      ctx.lineTo(cx, headY - 92);
      ctx.lineTo(cx + 30, headY - 62);
      ctx.lineTo(cx + 68, headY - 78);
      ctx.lineTo(cx + 78, headY - 12);
      ctx.quadraticCurveTo(cx, headY - 42, cx - 78, headY - 12);
    } else if (preset.hairStyle === 'slick') {
      ctx.moveTo(cx - 76, headY - 10);
      ctx.quadraticCurveTo(cx - 70, headY - 86, cx + 10, headY - 86);
      ctx.quadraticCurveTo(cx + 80, headY - 82, cx + 76, headY - 10);
      ctx.quadraticCurveTo(cx, headY - 46, cx - 76, headY - 10);
    } else {
      ctx.moveTo(cx - 80, headY - 6);
      ctx.quadraticCurveTo(cx - 75, headY - 90, cx, headY - 90);
      ctx.quadraticCurveTo(cx + 75, headY - 90, cx + 80, headY - 6);
      ctx.quadraticCurveTo(cx + 22, headY - 48, cx - 10, headY - 30);
      ctx.quadraticCurveTo(cx - 48, headY - 48, cx - 80, headY - 6);
    }
    ctx.fill();
    ctx.stroke();
  }

  function drawMoodOverlays(ctx, w, mood) {
    const cx = w / 2;
    if (mood === 'taunt') {
      // 閃亮星芒
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('✨', cx + 78, 72);
      ctx.fillText('😏', cx - 108, 78);
    } else if (mood === 'sulk') {
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('💢', cx + 72, 68);
      ctx.fillText('💦', cx - 106, 94);
    } else if (mood === 'cast') {
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('⚡', cx + 76, 68);
      ctx.fillText('🔥', cx - 104, 74);
    }
  }

  function renderPresetSprite(preset, mood) {
    const w = 340;
    const h = 380;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    drawChibiBodyAndProps(ctx, w, h, preset.side, mood, preset.suit, preset.tie, preset.sash);
    drawPresetHead(ctx, w, preset, mood);
    drawMoodOverlays(ctx, w, mood);
    return canvas.toDataURL('image/png');
  }

  function renderPhotoCompositeSprite(imgEl, side, mood) {
    const w = 340;
    const h = 380;
    const cx = w / 2;
    const headY = 136;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const isDef = side === 'defender';
    const suit = isDef ? '#0f766e' : '#7f1d1d';
    const tie = isDef ? '#fde047' : '#ff477e';
    drawChibiBodyAndProps(ctx, w, h, side, mood, suit, tie, isDef ? '陽光候選人' : '選戰話題王');

    // 把上傳照片大頭套進明星三缺一 Q 版大頭框
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, headY, 82, 88, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(imgEl, cx - 84, headY - 90, 168, 180);
    if (mood === 'sulk') {
      ctx.fillStyle = 'rgba(30, 27, 75, 0.28)';
      ctx.fillRect(cx - 90, headY - 95, 180, 190);
    }
    ctx.restore();

    // 漫畫感黑色粗框＋霓虹外光
    ctx.save();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(cx, headY, 82, 88, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isDef ? '#28e5b4' : '#ff477e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, headY, 86, 92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 嘲諷墨鏡貼紙（taunt 時額外加上趣味小墨鏡或閃亮）
    if (mood === 'taunt') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, cx - 54, headY - 12, 44, 24, 6);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, cx + 10, headY - 12, 44, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 10, headY - 2);
      ctx.lineTo(cx + 10, headY - 2);
      ctx.stroke();
    }

    drawMoodOverlays(ctx, w, mood);
    return canvas.toDataURL('image/png');
  }

  function getSpriteUrl(avatarObj, side, mood, onReady) {
    const cleanMood = mood === 'taunt' || mood === 'sulk' || mood === 'cast' ? mood : 'idle';
    const av = avatarObj || {};

    if (av.mode === 'photo' && av.faceDataUrl) {
      const key = `photo|${av.faceDataUrl.slice(-36)}|${side}|${cleanMood}`;
      if (spriteCache.has(key)) return spriteCache.get(key);

      const img = decodedFaces.get(av.faceDataUrl);
      if (img && img.complete && img.naturalWidth > 0) {
        const url = renderPhotoCompositeSprite(img, side, cleanMood);
        spriteCache.set(key, url);
        return url;
      }

      if (!img) {
        const loader = new Image();
        loader.onload = () => {
          decodedFaces.set(av.faceDataUrl, loader);
          const url = renderPhotoCompositeSprite(loader, side, cleanMood);
          spriteCache.set(key, url);
          if (typeof onReady === 'function') onReady(url);
        };
        loader.src = av.faceDataUrl;
        decodedFaces.set(av.faceDataUrl, loader);
      }
      // 尚未解碼前先以預設明星兜底
      const fallbackPreset = getDefaultPresetForSide(side);
      return getSpriteUrl({ mode: 'preset', starId: fallbackPreset.id }, side, cleanMood);
    }

    const preset = av.starId ? getPreset(av.starId) : getDefaultPresetForSide(side);
    const key = `preset|${preset.id}|${cleanMood}`;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const url = renderPresetSprite(preset, cleanMood);
    spriteCache.set(key, url);
    return url;
  }

  function getFaceBadgeUrl(avatarObj, side) {
    if (avatarObj && avatarObj.faceDataUrl) {
      return avatarObj.faceDataUrl;
    }
    const preset = avatarObj && avatarObj.starId ? getPreset(avatarObj.starId) : getDefaultPresetForSide(side || 'defender');
    return getSpriteUrl({ mode: 'preset', starId: preset.id }, preset.side, 'idle');
  }

  function processUploadedPhoto(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type || '')) {
        reject(new Error('請選擇圖片檔案（JPG / PNG / WebP）。'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('讀取圖片失敗'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('無法解析此圖片格式'));
        img.onload = () => {
          const size = 160;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');

          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = Math.max(0, (img.height - minSide) * 0.25);

          ctx.clearRect(0, 0, size, size);
          ctx.save();
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
          ctx.clip();
          ctx.filter = 'contrast(1.12) saturate(1.18) brightness(1.04)';
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          ctx.restore();

          // 壓縮確保可安全透過 WebSocket 傳送給對手（<= 65KB）
          let dataUrl = canvas.toDataURL('image/webp', 0.85);
          if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > 62000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          }
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  root.MindTug = root.MindTug || {};
  root.MindTug.StarMaker = {
    STAR_PRESETS,
    getPreset,
    getDefaultPresetForSide,
    getSpriteUrl,
    getFaceBadgeUrl,
    processUploadedPhoto
  };
})(typeof window !== 'undefined' ? window : globalThis);
