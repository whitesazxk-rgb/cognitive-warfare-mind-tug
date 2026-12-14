(function (root) {
  'use strict';

  const TOKEN_STORAGE_KEY = 'mindtug_ws_token_v1';
  const CUSTOM_URL_STORAGE_KEY = 'mindtug_custom_server_v1';

  function normalizeWsUrl(rawInput) {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) {
      if (typeof window !== 'undefined' && window.location) {
        const proto = window.location.protocol;
        if (proto === 'http:' || proto === 'https:') {
          return `${proto === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;
        }
      }
      return 'ws://localhost:3000/ws';
    }

    let candidate = trimmed;
    if (!/^[a-zA-Z]+:\/\//.test(candidate)) {
      const isLocalLike = /^(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/i.test(candidate)
        || /:\d+$/.test(candidate);
      candidate = (isLocalLike ? 'ws://' : 'wss://') + candidate;
    }

    try {
      const urlObj = new URL(candidate);
      if (urlObj.protocol === 'http:') urlObj.protocol = 'ws:';
      else if (urlObj.protocol === 'https:') urlObj.protocol = 'wss:';
      if (!urlObj.pathname || urlObj.pathname === '/') {
        urlObj.pathname = '/ws';
      }
      return urlObj.toString();
    } catch (_) {
      return candidate;
    }
  }

  class OnlineClient {
    constructor(handlers) {
      const h = handlers || {};
      this.onStatusChange = typeof h.onStatusChange === 'function' ? h.onStatusChange : () => {};
      this.onMessage = typeof h.onMessage === 'function' ? h.onMessage : () => {};
      this.onError = typeof h.onError === 'function' ? h.onError : () => {};

      this.ws = null;
      this.url = '';
      this.customUrl = this.loadCustomUrl();
      this.token = this.loadToken();
      this.nickname = '';
      this.manualClose = false;
      this.reconnectAttempts = 0;
      this.reconnectTimer = null;
      this.connected = false;
      this.everConnected = false;
    }

    loadToken() {
      try {
        return sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
      } catch (_) {
        return '';
      }
    }

    saveToken(token) {
      this.token = token || '';
      try {
        if (this.token) sessionStorage.setItem(TOKEN_STORAGE_KEY, this.token);
        else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      } catch (_) {}
    }

    loadCustomUrl() {
      try {
        return localStorage.getItem(CUSTOM_URL_STORAGE_KEY) || '';
      } catch (_) {
        return '';
      }
    }

    saveCustomUrl(url) {
      this.customUrl = String(url || '').trim();
      try {
        if (this.customUrl) localStorage.setItem(CUSTOM_URL_STORAGE_KEY, this.customUrl);
        else localStorage.removeItem(CUSTOM_URL_STORAGE_KEY);
      } catch (_) {}
    }

    getEffectiveUrl() {
      return normalizeWsUrl(this.customUrl);
    }

    isFileProtocol() {
      return typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
    }

    connect(customUrlOverride, nickname) {
      if (customUrlOverride !== undefined) {
        this.saveCustomUrl(customUrlOverride);
      }
      if (nickname) {
        this.nickname = nickname;
      }

      this.clearReconnectTimer();
      this.manualClose = false;

      if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.hello(this.nickname);
        }
        return;
      }

      this.url = this.getEffectiveUrl();
      this.onStatusChange('connecting', `正在連線至 ${this.url}…`);

      let socket;
      try {
        socket = new WebSocket(this.url);
      } catch (err) {
        this.onStatusChange('disconnected', '無法建立 WebSocket 連線，請檢查伺服器網址格式。');
        this.onError('伺服器網址格式不正確，請確認是否為 http(s):// 或 ws(s):// 開頭。');
        return;
      }

      this.ws = socket;

      socket.addEventListener('open', () => {
        if (this.ws !== socket) return;
        this.connected = true;
        this.everConnected = true;
        this.reconnectAttempts = 0;
        this.onStatusChange('connected', '已連上對戰伺服器');
        this.hello(this.nickname);
      });

      socket.addEventListener('message', (event) => {
        if (this.ws !== socket) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch (_) {
          return;
        }
        if (msg && msg.type === 'welcome' && msg.token) {
          this.saveToken(msg.token);
        }
        this.onMessage(msg);
      });

      socket.addEventListener('close', () => {
        if (this.ws !== socket) return;
        const wasEverConnected = this.everConnected;
        this.connected = false;
        this.ws = null;

        if (this.manualClose) {
          this.onStatusChange('disconnected', '已中斷與伺服器的連線');
          return;
        }

        if (!wasEverConnected) {
          if (this.isFileProtocol() && !this.customUrl) {
            this.onStatusChange('disconnected', '尚未連上對戰伺服器');
            this.onError('找不到本機伺服器！請先雙擊資料夾內的「啟動連線伺服器.bat」，並開啟 http://localhost:3000 遊玩（或於上方填入公開伺服器網址）。');
            return;
          }

          const wakeDelays = [3000, 6000, 10000];
          if (this.reconnectAttempts < wakeDelays.length) {
            const delay = wakeDelays[this.reconnectAttempts];
            this.reconnectAttempts += 1;
            this.onStatusChange(
              'reconnecting',
              `雲端伺服器喚醒中，${Math.round(delay / 1000)} 秒後自動重試（第 ${this.reconnectAttempts}/3 次）…`
            );
            this.reconnectTimer = setTimeout(() => {
              this.connect();
            }, delay);
            return;
          }

          this.onStatusChange('disconnected', '雲端伺服器暫無回應，請稍候再點「連線／套用」');
          this.onError('雲端伺服器可能仍在喚醒或尚未啟動，請稍候 10 秒後點選「連線／套用」重試。');
          return;
        }

        if (this.reconnectAttempts < 5) {
          const delay = Math.min(10000, 1000 * Math.pow(2, this.reconnectAttempts));
          this.reconnectAttempts += 1;
          this.onStatusChange('reconnecting', `連線中斷，${Math.round(delay / 1000)} 秒後嘗試第 ${this.reconnectAttempts} 次自動重連…`);
          this.reconnectTimer = setTimeout(() => {
            this.connect();
          }, delay);
        } else {
          this.onStatusChange('disconnected', '斷線重連失敗，請按「重新連線」再試一次');
          this.onError('與對戰伺服器失去連線，請確認網路與伺服器狀態後按「重新連線」。');
        }
      });

      socket.addEventListener('error', () => {
        // 錯誤細節交由 close 事件統一處理提示
      });
    }

    clearReconnectTimer() {
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
    }

    disconnect() {
      this.manualClose = true;
      this.clearReconnectTimer();
      this.connected = false;
      if (this.ws) {
        try {
          this.ws.close(1000, 'Client disconnect');
        } catch (_) {}
        this.ws = null;
      }
      this.onStatusChange('disconnected', '已離線');
    }

    send(type, payload) {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return false;
      }
      try {
        this.ws.send(JSON.stringify(Object.assign({ type }, payload || {})));
        return true;
      } catch (_) {
        return false;
      }
    }

    hello(nickname, avatar) {
      if (nickname !== undefined) this.nickname = nickname;
      return this.send('hello', {
        nickname: this.nickname,
        token: this.token,
        avatar: avatar || null
      });
    }

    createRoom(nickname, hostSidePref, cityId, institutions, avatar, opts) {
      if (nickname !== undefined) this.nickname = nickname;
      const o = opts || {};
      return this.send('create_room', {
        nickname: this.nickname,
        roomName: o.roomName || '',
        useLobby: !!o.useLobby,
        charChoice: o.charChoice || 'random',
        hostSidePref: hostSidePref || 'random',
        cityId: cityId || 'random',
        institutions: institutions || 'random',
        avatar: avatar || null
      });
    }

    joinRoom(codeOrName, nickname, avatar, opts) {
      if (nickname !== undefined) this.nickname = nickname;
      const o = opts || {};
      const cleaned = String(codeOrName || '').trim();
      return this.send('join_room', {
        code: cleaned.toUpperCase(),
        roomName: o.roomName != null ? String(o.roomName).trim() : cleaned,
        charChoice: o.charChoice || 'random',
        nickname: this.nickname,
        avatar: avatar || null
      });
    }

    quickMatch(nickname, sidePref, cityId, institutions, avatar, opts) {
      if (nickname !== undefined) this.nickname = nickname;
      const o = opts || {};
      return this.send('quick_match', {
        nickname: this.nickname,
        sidePref: sidePref || 'random',
        cityId: cityId || 'random',
        institutions: institutions || 'random',
        useLobby: !!o.useLobby,
        charChoice: o.charChoice || 'random',
        avatar: avatar || null
      });
    }

    selectChar(charChoice, ready, avatar) {
      const payload = {
        charChoice: charChoice || 'random',
        ready: !!ready
      };
      if (avatar !== undefined) payload.avatar = avatar;
      return this.send('select_char', payload);
    }

    cancelQueue() {
      return this.send('cancel_queue', {});
    }

    playCard(handIndex, targetId) {
      return this.send('play_card', {
        handIndex,
        targetId: targetId != null ? targetId : null
      });
    }

    redrawCards(handIndices) {
      return this.send('redraw_cards', {
        handIndices: Array.isArray(handIndices) ? handIndices : []
      });
    }

    endTurn() {
      return this.send('end_turn', {});
    }

    sendChat(text, isQuick) {
      return this.send('chat_send', {
        text,
        isQuick: !!isQuick
      });
    }

    requestRematch(swapSides) {
      return this.send('request_rematch', {
        swapSides: swapSides !== false
      });
    }

    leaveRoom() {
      return this.send('leave_room', {});
    }
  }

  root.MindTug = root.MindTug || {};
  root.MindTug.OnlineClient = OnlineClient;
  root.MindTug.normalizeWsUrl = normalizeWsUrl;
})(typeof window !== 'undefined' ? window : globalThis);
