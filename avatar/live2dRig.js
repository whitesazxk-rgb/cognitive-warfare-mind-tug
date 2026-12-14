(function (root) {
  'use strict';

  const CHAR_DEFS = {
    sunshine: {
      id: 'sunshine',
      name: '林明軒',
      title: '陽光政見候選人',
      side: 'defender',
      desc: '主打市政透明、事實查核與正向建設；得意時機智推眼鏡、中招時震撼傻眼。',
      sprites: {
        idle: 'assets/live2d/sunshine/idle.png',
        taunt: 'assets/live2d/sunshine/glasses.png',
        cast: 'assets/live2d/sunshine/glasses.png',
        sulk: 'assets/live2d/sunshine/shock.png'
      }
    },
    smear: {
      id: 'smear',
      name: '蔣致遠',
      title: '造謠操盤候選人',
      side: 'manipulator',
      desc: '擅長帶風向、撒幣綁樁與認知滲透；得意時俏皮眨眼、出招比 OK、劣勢凝重嚴肅。',
      sprites: {
        idle: 'assets/live2d/smear/idle.png',
        taunt: 'assets/live2d/smear/wink.png',
        cast: 'assets/live2d/smear/ok.png',
        sulk: 'assets/live2d/smear/serious.png'
      }
    }
  };

  const cutoutCache = new Map();
  const pendingLoads = new Map();

  function buildCutoutDataUrl(img, tolerance) {
    const tol = typeof tolerance === 'number' ? tolerance : 42;
    const maxW = 540;
    const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // 採樣四角顏色判斷背景基準色（保留人物內部白色襯衫與牙齒細節）
    const samples = [
      [2, 2],
      [Math.max(0, w - 3), 2],
      [2, Math.max(0, h - 3)],
      [Math.max(0, w - 3), Math.max(0, h - 3)]
    ];
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    samples.forEach(([sx, sy]) => {
      const idx = (sy * w + sx) * 4;
      rSum += data[idx];
      gSum += data[idx + 1];
      bSum += data[idx + 2];
    });
    const bgR = rSum / 4;
    const bgG = gSum / 4;
    const bgB = bSum / 4;
    const bgDominant = bgG >= bgB ? 'green' : 'blue';

    const total = w * h;
    const isBg = new Uint8Array(total);
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    function colorDist(idx4) {
      const dr = data[idx4] - bgR;
      const dg = data[idx4 + 1] - bgG;
      const db = data[idx4 + 2] - bgB;
      return Math.sqrt(dr * dr + dg * dg + db * db);
    }

    function tryEnqueue(x, y) {
      const p = y * w + x;
      if (visited[p]) return;
      visited[p] = 1;
      if (colorDist(p * 4) <= tol) {
        isBg[p] = 1;
        queue[tail++] = p;
      }
    }

    for (let x = 0; x < w; x++) {
      tryEnqueue(x, 0);
      tryEnqueue(x, h - 1);
    }
    for (let y = 1; y < h - 1; y++) {
      tryEnqueue(0, y);
      tryEnqueue(w - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0) tryEnqueue(x - 1, y);
      if (x < w - 1) tryEnqueue(x + 1, y);
      if (y > 0) tryEnqueue(x, y - 1);
      if (y < h - 1) tryEnqueue(x, y + 1);
    }

    for (let p = 0; p < total; p++) {
      if (isBg[p]) data[p * 4 + 3] = 0;
    }

    // 1~2px 柔邊抗鋸齒＋去藍／綠背景溢色
    const feather = 28;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (isBg[p]) continue;
        const hasBgNeighbor = isBg[p - 1] || isBg[p + 1] || isBg[p - w] || isBg[p + w];
        if (!hasBgNeighbor) continue;

        const idx4 = p * 4;
        const d = colorDist(idx4);
        if (d < tol + feather) {
          const ratio = Math.max(0, Math.min(1, (d - tol) / feather));
          data[idx4 + 3] = Math.round(data[idx4 + 3] * (0.2 + 0.8 * ratio));
          if (bgDominant === 'blue' && data[idx4 + 2] > data[idx4]) {
            data[idx4 + 2] = Math.round((data[idx4 + 2] + data[idx4 + 1]) * 0.5);
          } else if (bgDominant === 'green' && data[idx4 + 1] > data[idx4]) {
            data[idx4 + 1] = Math.round((data[idx4 + 1] + data[idx4 + 2]) * 0.5);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function getCharDef(charId) {
    return CHAR_DEFS[charId] || CHAR_DEFS.sunshine;
  }

  function getCutoutUrl(charId, mood, onReady) {
    const def = getCharDef(charId);
    const cleanMood = mood === 'taunt' || mood === 'sulk' || mood === 'cast' ? mood : 'idle';
    const rawUrl = def.sprites[cleanMood] || def.sprites.idle;
    const key = `${def.id}|${cleanMood}`;

    if (cutoutCache.has(key)) return cutoutCache.get(key);

    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      return rawUrl;
    }

    if (!pendingLoads.has(key)) {
      const callbacks = [];
      if (typeof onReady === 'function') callbacks.push(onReady);
      pendingLoads.set(key, callbacks);

      const img = new Image();
      img.onload = () => {
        let finalUrl = rawUrl;
        try {
          finalUrl = buildCutoutDataUrl(img, 44);
        } catch (_) {
          finalUrl = rawUrl;
        }
        cutoutCache.set(key, finalUrl);
        const cbs = pendingLoads.get(key) || [];
        pendingLoads.delete(key);
        cbs.forEach((fn) => fn(finalUrl));
      };
      img.onerror = () => {
        const cbs = pendingLoads.get(key) || [];
        pendingLoads.delete(key);
        cbs.forEach((fn) => fn(rawUrl));
      };
      img.src = rawUrl;
    } else if (typeof onReady === 'function') {
      pendingLoads.get(key).push(onReady);
    }

    return rawUrl;
  }

  function preloadAll() {
    if (typeof Promise === 'undefined') return null;
    const jobs = [];
    Object.keys(CHAR_DEFS).forEach((cid) => {
      ['idle', 'taunt', 'cast', 'sulk'].forEach((m) => {
        jobs.push(
          new Promise((resolve) => {
            let done = false;
            const finish = () => {
              if (!done) {
                done = true;
                resolve();
              }
            };
            const url = getCutoutUrl(cid, m, finish);
            const key = `${getCharDef(cid).id}|${m}`;
            if (cutoutCache.has(key) || (url && url.startsWith('data:'))) {
              finish();
            } else if (typeof document === 'undefined') {
              finish();
            }
          })
        );
      });
    });
    return Promise.all(jobs);
  }

  root.MindTug = root.MindTug || {};
  root.MindTug.Live2DRig = {
    CHAR_DEFS,
    getCharDef,
    getCutoutUrl,
    preloadAll
  };
})(typeof window !== 'undefined' ? window : globalThis);
