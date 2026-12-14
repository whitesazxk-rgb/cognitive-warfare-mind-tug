'use strict';

const crypto = require('crypto');
const { GameEngine } = require('../engine/gameEngine.js');
const CardsData = require('../data/cards.js');

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECONNECT_GRACE_MS = 45000;
const CHAT_COOLDOWN_MS = 400;
const IDLE_ROOM_TTL_MS = 30 * 60 * 1000;

function sanitizeText(input, maxLen) {
  const cleaned = String(input == null ? '' : input)
    .replace(/[\r\n\t\u0000-\u001F\u007F]/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.slice(0, maxLen);
}

function generateRoomCode(roomsMap) {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[idx];
    }
    if (!roomsMap.has(code)) return code;
  }
  return String(Date.now()).slice(-6);
}

function normalizeCityId(cityId) {
  if (!cityId || cityId === 'random') return 'random';
  const exists = CardsData.TAIWAN_CITIES.some((c) => c.id === cityId);
  return exists ? cityId : 'random';
}

function normalizeSidePref(pref) {
  if (pref === 'defender' || pref === 'manipulator') return pref;
  return 'random';
}

function normalizeCharChoice(choice) {
  if (choice === 'sunshine' || choice === 'smear') return choice;
  return 'random';
}

function normalizeRoomKey(raw) {
  return sanitizeText(raw, 24).toUpperCase();
}

function normalizeInstitutions(raw) {
  if (!raw || raw === 'random' || raw.mode === 'random') return 'random';
  const out = {};
  ['legislative', 'executive', 'local', 'presidential'].forEach((id) => {
    const val = raw[id];
    out[id] = val === 'manipulator' || val === 'defender' || val === 'neutral' ? val : 'neutral';
  });
  return out;
}

function sanitizeAvatar(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const mode = raw.mode === 'photo' || raw.mode === 'badge_only' ? raw.mode : 'preset';
  const starId = String(raw.starId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  let faceDataUrl = '';
  if (typeof raw.faceDataUrl === 'string' && raw.faceDataUrl.length <= 72000) {
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/.test(raw.faceDataUrl)) {
      faceDataUrl = raw.faceDataUrl;
    }
  }
  return { mode, starId, faceDataUrl };
}

function createRoomManager() {
  const clients = new Map(); // clientId -> client
  const tokens = new Map(); // token -> { clientId, roomCode, side, nickname }
  const rooms = new Map(); // code -> room
  const roomsByName = new Map(); // normalized roomName -> code
  const matchQueue = []; // [{ clientId, sidePref, cityId, enqueuedAt }]
  let nextClientSeq = 1;
  let nextChatSeq = 1;

  function removeRoomIndex(room) {
    if (!room) return;
    if (room.roomNameKey && roomsByName.get(room.roomNameKey) === room.code) {
      roomsByName.delete(room.roomNameKey);
    }
    rooms.delete(room.code);
  }

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const room of Array.from(rooms.values())) {
      const inactiveTooLong = now - room.updatedAt > IDLE_ROOM_TTL_MS;
      if ((room.status === 'waiting' || room.status === 'selecting') && inactiveTooLong) {
        cleanupRoom(room);
      } else if (room.status === 'finished' && inactiveTooLong) {
        cleanupRoom(room);
      }
    }
  }, 60000);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  function getStats() {
    let activeMatches = 0;
    let waitingRooms = 0;
    for (const r of rooms.values()) {
      if (r.status === 'playing') activeMatches++;
      else if (r.status === 'waiting' || r.status === 'selecting') waitingRooms++;
    }
    return {
      onlineUsers: clients.size,
      queueCount: matchQueue.length,
      waitingRooms,
      activeMatches
    };
  }

  function broadcastLobbyStats() {
    const stats = getStats();
    for (const c of clients.values()) {
      if (!c.roomCode && !c.ws.closed) {
        c.ws.sendJson({ type: 'lobby_stats', stats });
      }
    }
  }

  function removeFromQueue(clientId) {
    let removed = false;
    for (let i = matchQueue.length - 1; i >= 0; i--) {
      if (matchQueue[i].clientId === clientId) {
        matchQueue.splice(i, 1);
        removed = true;
      }
    }
    return removed;
  }

  function clearSeatTimer(seat) {
    if (seat && seat.disconnectTimer) {
      clearTimeout(seat.disconnectTimer);
      seat.disconnectTimer = null;
    }
  }

  function cleanupRoom(room) {
    if (!room) return;
    ['manipulator', 'defender'].forEach((side) => {
      const seat = room.players[side];
      if (seat) {
        clearSeatTimer(seat);
        const tk = tokens.get(seat.token);
        if (tk && tk.roomCode === room.code) {
          tk.roomCode = null;
          tk.side = null;
        }
        const c = clients.get(seat.clientId);
        if (c && c.roomCode === room.code) {
          c.roomCode = null;
          c.side = null;
        }
      }
    });
    if (room.lobby) {
      ['a', 'b'].forEach((k) => {
        const seat = room.lobby[k];
        if (seat) {
          const c = clients.get(seat.clientId);
          if (c && c.roomCode === room.code) {
            c.roomCode = null;
            c.side = null;
          }
        }
      });
    }
    removeRoomIndex(room);
  }

  function sendToSeat(room, side, payload) {
    const seat = room.players[side];
    if (!seat) return;
    const client = clients.get(seat.clientId);
    if (client && !client.ws.closed) {
      client.ws.sendJson(payload);
    }
  }

  function buildMatchStartedPayload(room, side) {
    const oppSide = side === 'defender' ? 'manipulator' : 'defender';
    const selfSeat = room.players[side];
    const oppSeat = room.players[oppSide];
    return {
      type: 'match_started',
      roomCode: room.code,
      roomName: room.roomName || '',
      mySide: side,
      myChar: side === 'defender' ? 'sunshine' : 'smear',
      oppChar: side === 'defender' ? 'smear' : 'sunshine',
      tieBroken: !!room.tieBroken,
      myNickname: selfSeat ? selfSeat.nickname : '',
      oppNickname: oppSeat ? oppSeat.nickname : '線上對手',
      myAvatar: selfSeat ? selfSeat.avatar || null : null,
      oppAvatar: oppSeat ? oppSeat.avatar || null : null,
      oppConnected: oppSeat ? !!oppSeat.connected : false,
      personas: room.personas,
      isPublicMatch: room.isPublicMatch
    };
  }

  function broadcastRoomLobbyState(room) {
    if (!room || !room.lobby) return;
    const seatA = room.lobby.a;
    const seatB = room.lobby.b;
    const pairs = [
      { self: seatA, opp: seatB },
      { self: seatB, opp: seatA }
    ];
    pairs.forEach(({ self, opp }) => {
      if (!self) return;
      const client = clients.get(self.clientId);
      if (!client || client.ws.closed) return;
      client.ws.sendJson({
        type: 'room_lobby_state',
        code: room.code,
        roomName: room.roomName || '',
        isPublicMatch: !!room.isPublicMatch,
        status: room.status,
        self: {
          nickname: self.nickname,
          avatar: self.avatar || null,
          charChoice: self.charChoice,
          ready: !!self.ready
        },
        opp: opp
          ? {
              nickname: opp.nickname,
              avatar: opp.avatar || null,
              charChoice: opp.charChoice,
              ready: !!opp.ready
            }
          : null
      });
    });
  }

  function enterRoomLobby(room, hostClient, guestClient) {
    room.status = 'selecting';
    room.waitingHost = null;
    room.updatedAt = Date.now();
    room.lobby = {
      a: {
        clientId: hostClient.id,
        nickname: hostClient.nickname,
        avatar: hostClient.avatar || null,
        charChoice: normalizeCharChoice(room.hostCharChoice || 'random'),
        ready: false
      },
      b: {
        clientId: guestClient.id,
        nickname: guestClient.nickname,
        avatar: guestClient.avatar || null,
        charChoice: normalizeCharChoice(guestClient._pendingCharChoice || 'random'),
        ready: false
      }
    };
    hostClient.roomCode = room.code;
    guestClient.roomCode = room.code;
    broadcastRoomLobbyState(room);
    broadcastLobbyStats();
  }

  function resolveLobbyChars(choiceA, choiceB) {
    if (choiceA === 'sunshine' && choiceB === 'smear') {
      return { aSide: 'defender', bSide: 'manipulator', tieBroken: false };
    }
    if (choiceA === 'smear' && choiceB === 'sunshine') {
      return { aSide: 'manipulator', bSide: 'defender', tieBroken: false };
    }
    if (choiceA === 'sunshine' && choiceB === 'random') {
      return { aSide: 'defender', bSide: 'manipulator', tieBroken: false };
    }
    if (choiceA === 'smear' && choiceB === 'random') {
      return { aSide: 'manipulator', bSide: 'defender', tieBroken: false };
    }
    if (choiceB === 'sunshine' && choiceA === 'random') {
      return { aSide: 'manipulator', bSide: 'defender', tieBroken: false };
    }
    if (choiceB === 'smear' && choiceA === 'random') {
      return { aSide: 'defender', bSide: 'manipulator', tieBroken: false };
    }
    const tieBroken = choiceA !== 'random' || choiceB !== 'random';
    return crypto.randomInt(0, 2) === 0
      ? { aSide: 'defender', bSide: 'manipulator', tieBroken }
      : { aSide: 'manipulator', bSide: 'defender', tieBroken };
  }

  function startRoomMatch(room, manipClient, defClient, opts) {
    room.status = 'playing';
    room.waitingHost = null;
    room.lobby = null;
    room.tieBroken = !!(opts && opts.tieBroken);
    room.updatedAt = Date.now();
    room.engine = new GameEngine({
      cityId: room.cityId,
      institutions: room.institutionsConfig || 'random',
      playerNames: {
        manipulator: manipClient ? manipClient.nickname : '',
        defender: defClient ? defClient.nickname : ''
      }
    });
    room.personas = {
      manipulator: crypto.randomInt(0, 2),
      defender: crypto.randomInt(0, 2)
    };
    room.players = {
      manipulator: {
        clientId: manipClient.id,
        token: manipClient.token,
        nickname: manipClient.nickname,
        avatar: manipClient.avatar || null,
        connected: true,
        rematchReady: false,
        disconnectTimer: null
      },
      defender: {
        clientId: defClient.id,
        token: defClient.token,
        nickname: defClient.nickname,
        avatar: defClient.avatar || null,
        connected: true,
        rematchReady: false,
        disconnectTimer: null
      }
    };

    manipClient.roomCode = room.code;
    manipClient.side = 'manipulator';
    defClient.roomCode = room.code;
    defClient.side = 'defender';

    const mTk = tokens.get(manipClient.token);
    if (mTk) {
      mTk.roomCode = room.code;
      mTk.side = 'manipulator';
      mTk.nickname = manipClient.nickname;
    }
    const dTk = tokens.get(defClient.token);
    if (dTk) {
      dTk.roomCode = room.code;
      dTk.side = 'defender';
      dTk.nickname = defClient.nickname;
    }

    sendToSeat(room, 'manipulator', buildMatchStartedPayload(room, 'manipulator'));
    sendToSeat(room, 'defender', buildMatchStartedPayload(room, 'defender'));

    sendToSeat(room, 'manipulator', {
      type: 'state_sync',
      state: room.engine.getPublicState('manipulator')
    });
    sendToSeat(room, 'defender', {
      type: 'state_sync',
      state: room.engine.getPublicState('defender')
    });

    broadcastLobbyStats();
  }

  function resolveSides(prefA, prefB) {
    if (prefA === 'manipulator' && prefB !== 'manipulator') {
      return { aSide: 'manipulator', bSide: 'defender' };
    }
    if (prefA === 'defender' && prefB !== 'defender') {
      return { aSide: 'defender', bSide: 'manipulator' };
    }
    if (prefB === 'manipulator' && prefA !== 'manipulator') {
      return { aSide: 'defender', bSide: 'manipulator' };
    }
    if (prefB === 'defender' && prefA !== 'defender') {
      return { aSide: 'manipulator', bSide: 'defender' };
    }
    return crypto.randomInt(0, 2) === 0
      ? { aSide: 'manipulator', bSide: 'defender' }
      : { aSide: 'defender', bSide: 'manipulator' };
  }

  function handleClientLeave(client, notifyOpponent) {
    removeFromQueue(client.id);
    if (!client.roomCode) {
      broadcastLobbyStats();
      return;
    }

    const room = rooms.get(client.roomCode);
    client.roomCode = null;
    client.side = null;

    const tk = tokens.get(client.token);
    if (tk) {
      tk.roomCode = null;
      tk.side = null;
    }

    if (!room) {
      broadcastLobbyStats();
      return;
    }

    if (room.status === 'waiting' && room.waitingHost && room.waitingHost.clientId === client.id) {
      removeRoomIndex(room);
      broadcastLobbyStats();
      return;
    }

    if (room.status === 'selecting' && room.lobby) {
      const otherKey = room.lobby.a && room.lobby.a.clientId === client.id ? 'b' : 'a';
      const otherSeat = room.lobby[otherKey];
      const otherClient = otherSeat ? clients.get(otherSeat.clientId) : null;
      if (notifyOpponent && otherClient && !otherClient.ws.closed) {
        otherClient.ws.sendJson({
          type: 'opponent_left',
          reason: '對手已離開選角準備室，對戰取消。'
        });
      }
      cleanupRoom(room);
      broadcastLobbyStats();
      return;
    }

    if (room.status === 'playing' || room.status === 'finished') {
      const oppSide = room.players.manipulator && room.players.manipulator.clientId === client.id
        ? 'defender'
        : 'manipulator';
      if (notifyOpponent) {
        sendToSeat(room, oppSide, {
          type: 'opponent_left',
          reason: '對手已離開房間，對戰結束。'
        });
      }
      cleanupRoom(room);
    }

    broadcastLobbyStats();
  }

  function handleHello(client, msg) {
    const nick = sanitizeText(msg.nickname, 16);
    if (nick) client.nickname = nick;
    const av = sanitizeAvatar(msg.avatar);
    if (av) client.avatar = av;

    const incomingToken = sanitizeText(msg.token, 64);
    if (incomingToken && tokens.has(incomingToken)) {
      const record = tokens.get(incomingToken);
      const oldRoom = record.roomCode ? rooms.get(record.roomCode) : null;
      const oldSide = record.side;

      if (oldRoom && oldSide && oldRoom.players[oldSide] && oldRoom.status !== 'closed') {
        const seat = oldRoom.players[oldSide];
        if (seat.token === incomingToken) {
          clearSeatTimer(seat);

          // 若舊連線還沒關閉，清理舊 client 狀態
          const oldClient = clients.get(seat.clientId);
          if (oldClient && oldClient.id !== client.id) {
            oldClient.roomCode = null;
            oldClient.side = null;
          }

          seat.clientId = client.id;
          seat.connected = true;
          if (nick) seat.nickname = nick;
          else client.nickname = seat.nickname;

          // 以原 token 沿用識別
          tokens.delete(client.token);
          client.token = incomingToken;
          client.roomCode = oldRoom.code;
          client.side = oldSide;
          record.clientId = client.id;
          record.nickname = client.nickname;

          client.ws.sendJson({
            type: 'welcome',
            clientId: client.id,
            token: client.token,
            reconnected: true,
            stats: getStats()
          });

          client.ws.sendJson(buildMatchStartedPayload(oldRoom, oldSide));
          client.ws.sendJson({
            type: 'state_sync',
            state: oldRoom.engine.getPublicState(oldSide)
          });
          client.ws.sendJson({
            type: 'chat_history',
            messages: oldRoom.chat.slice()
          });

          const oppSide = oldSide === 'defender' ? 'manipulator' : 'defender';
          const oppSeat = oldRoom.players[oppSide];
          if (oldRoom.status === 'finished') {
            client.ws.sendJson({
              type: 'rematch_status',
              selfReady: !!seat.rematchReady,
              oppReady: oppSeat ? !!oppSeat.rematchReady : false
            });
          }

          sendToSeat(oldRoom, oppSide, {
            type: 'opponent_status',
            connected: true
          });

          broadcastLobbyStats();
          return;
        }
      }
    }

    const tk = tokens.get(client.token);
    if (tk) tk.nickname = client.nickname;

    client.ws.sendJson({
      type: 'welcome',
      clientId: client.id,
      token: client.token,
      reconnected: false,
      stats: getStats()
    });
  }

  function handleCreateRoom(client, msg) {
    const nick = sanitizeText(msg.nickname, 16);
    if (nick) client.nickname = nick;
    const av = sanitizeAvatar(msg.avatar);
    if (av) client.avatar = av;

    handleClientLeave(client, true);

    const code = generateRoomCode(rooms);
    const roomName = sanitizeText(msg.roomName, 24);
    const roomNameKey = roomName ? normalizeRoomKey(roomName) : '';
    if (roomNameKey && (roomsByName.has(roomNameKey) || rooms.has(roomNameKey))) {
      client.ws.sendJson({
        type: 'action_error',
        message: `房名「${roomName}」已被使用，請換一個房名或改點「加入指定房間」！`
      });
      return;
    }

    const hostSidePref = normalizeSidePref(msg.hostSidePref);
    const cityId = normalizeCityId(msg.cityId);
    const institutionsConfig = normalizeInstitutions(msg.institutions);
    const useLobby = !!msg.useLobby;
    const hostCharChoice = normalizeCharChoice(msg.charChoice);

    const room = {
      code,
      roomName,
      roomNameKey,
      useLobby,
      hostCharChoice,
      status: 'waiting',
      isPublicMatch: false,
      hostSidePref,
      cityId,
      institutionsConfig,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      waitingHost: {
        clientId: client.id,
        nickname: client.nickname
      },
      lobby: null,
      players: { manipulator: null, defender: null },
      personas: { manipulator: 0, defender: 0 },
      engine: null,
      chat: []
    };

    rooms.set(code, room);
    if (roomNameKey) {
      roomsByName.set(roomNameKey, code);
    }
    client.roomCode = code;

    client.ws.sendJson({
      type: 'room_created',
      code,
      roomName,
      useLobby,
      hostSidePref,
      cityId,
      institutions: institutionsConfig,
      nickname: client.nickname
    });
    broadcastLobbyStats();
  }

  function handleJoinRoom(client, msg) {
    const nick = sanitizeText(msg.nickname, 16);
    if (nick) client.nickname = nick;
    const av = sanitizeAvatar(msg.avatar);
    if (av) client.avatar = av;

    const rawLookup = sanitizeText(msg.roomName != null && msg.roomName !== '' ? msg.roomName : msg.code, 24);
    if (!rawLookup) {
      client.ws.sendJson({ type: 'action_error', message: '請輸入房名或 6 碼房號。' });
      return;
    }

    const lookupKey = normalizeRoomKey(rawLookup);
    const resolvedCode = rooms.has(lookupKey) ? lookupKey : roomsByName.get(lookupKey) || '';
    const room = resolvedCode ? rooms.get(resolvedCode) : null;
    if (!room) {
      client.ws.sendJson({ type: 'action_error', message: `找不到房間「${rawLookup}」，請確認房名或房號是否正確。` });
      return;
    }
    if (room.status !== 'waiting' || !room.waitingHost) {
      client.ws.sendJson({ type: 'action_error', message: `房間「${room.roomName || room.code}」已經開戰或已滿員。` });
      return;
    }
    if (room.waitingHost.clientId === client.id) {
      client.ws.sendJson({ type: 'action_error', message: '不能加入自己建立的房間，請把房名或房號傳給好友加入。' });
      return;
    }

    const hostClient = clients.get(room.waitingHost.clientId);
    if (!hostClient || hostClient.ws.closed) {
      removeRoomIndex(room);
      client.ws.sendJson({ type: 'action_error', message: '房主已離線，房間已自動關閉。' });
      broadcastLobbyStats();
      return;
    }

    // 清理加入者原本可能存在的等待房或配對佇列
    handleClientLeave(client, true);

    if (room.useLobby) {
      client._pendingCharChoice = normalizeCharChoice(msg.charChoice);
      enterRoomLobby(room, hostClient, client);
      return;
    }

    const { aSide } = resolveSides(room.hostSidePref, 'random');
    const manipClient = aSide === 'manipulator' ? hostClient : client;
    const defClient = aSide === 'defender' ? hostClient : client;

    startRoomMatch(room, manipClient, defClient);
  }

  function handleSelectChar(client, msg) {
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room || room.status !== 'selecting' || !room.lobby) {
      client.ws.sendJson({ type: 'action_error', message: '目前不在選角準備室中。' });
      return;
    }
    const key = room.lobby.a && room.lobby.a.clientId === client.id
      ? 'a'
      : room.lobby.b && room.lobby.b.clientId === client.id
      ? 'b'
      : null;
    if (!key) {
      client.ws.sendJson({ type: 'action_error', message: '找不到你的準備室座位。' });
      return;
    }
    const seat = room.lobby[key];
    if (msg.charChoice !== undefined) {
      seat.charChoice = normalizeCharChoice(msg.charChoice);
    }
    if (msg.ready !== undefined) {
      seat.ready = Boolean(msg.ready);
    }
    const av = sanitizeAvatar(msg.avatar);
    if (av) {
      client.avatar = av;
      seat.avatar = av;
    }
    room.updatedAt = Date.now();
    broadcastRoomLobbyState(room);

    const seatA = room.lobby.a;
    const seatB = room.lobby.b;
    if (seatA && seatB && seatA.ready && seatB.ready) {
      const clientA = clients.get(seatA.clientId);
      const clientB = clients.get(seatB.clientId);
      if (!clientA || clientA.ws.closed || !clientB || clientB.ws.closed) {
        sendToSeat(room, key === 'a' ? 'b' : 'a', {
          type: 'opponent_left',
          reason: '對手已離線，無法開戰。'
        });
        cleanupRoom(room);
        broadcastLobbyStats();
        return;
      }
      const { aSide, tieBroken } = resolveLobbyChars(seatA.charChoice, seatB.charChoice);
      const manipClient = aSide === 'manipulator' ? clientA : clientB;
      const defClient = aSide === 'defender' ? clientA : clientB;
      startRoomMatch(room, manipClient, defClient, { tieBroken });
    }
  }

  function handleQuickMatch(client, msg) {
    const nick = sanitizeText(msg.nickname, 16);
    if (nick) client.nickname = nick;
    const av = sanitizeAvatar(msg.avatar);
    if (av) client.avatar = av;

    if (client.roomCode) {
      const existing = rooms.get(client.roomCode);
      if (existing && existing.status === 'playing') {
        client.ws.sendJson({ type: 'action_error', message: '您目前正在對戰中，請先結束本局。' });
        return;
      }
      handleClientLeave(client, true);
    } else {
      removeFromQueue(client.id);
    }

    const mySidePref = normalizeSidePref(msg.sidePref);
    const myCityId = normalizeCityId(msg.cityId);
    const myInstitutions = normalizeInstitutions(msg.institutions);
    const myUseLobby = !!msg.useLobby;
    const myCharChoice = normalizeCharChoice(msg.charChoice);

    // 清除佇列中的斷線失效項
    for (let i = matchQueue.length - 1; i >= 0; i--) {
      const q = matchQueue[i];
      const qc = clients.get(q.clientId);
      if (!qc || qc.ws.closed || q.clientId === client.id) {
        matchQueue.splice(i, 1);
      }
    }

    if (matchQueue.length > 0) {
      // 優先尋找同協議 (useLobby) 且陣營互補的對手
      let matchIdx = matchQueue.findIndex((q) => {
        if (Boolean(q.useLobby) !== myUseLobby) return false;
        if (mySidePref === 'random' || q.sidePref === 'random') return true;
        return q.sidePref !== mySidePref;
      });
      if (matchIdx === -1) {
        matchIdx = matchQueue.findIndex((q) => Boolean(q.useLobby) === myUseLobby);
      }
      if (matchIdx === -1) matchIdx = 0;

      const oppEntry = matchQueue.splice(matchIdx, 1)[0];
      const oppClient = clients.get(oppEntry.clientId);
      if (oppClient && !oppClient.ws.closed) {
        const code = generateRoomCode(rooms);
        const chosenCity = oppEntry.cityId !== 'random' ? oppEntry.cityId : myCityId;

        const room = {
          code,
          roomName: '',
          roomNameKey: '',
          useLobby: !!(oppEntry.useLobby && myUseLobby),
          hostCharChoice: oppEntry.charChoice || 'random',
          status: 'waiting',
          isPublicMatch: true,
          hostSidePref: 'random',
          cityId: chosenCity,
          institutionsConfig: oppEntry.institutions !== 'random' ? oppEntry.institutions : myInstitutions,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          waitingHost: null,
          lobby: null,
          players: { manipulator: null, defender: null },
          personas: { manipulator: 0, defender: 0 },
          engine: null,
          chat: []
        };
        rooms.set(code, room);

        if (room.useLobby) {
          client._pendingCharChoice = myCharChoice;
          enterRoomLobby(room, oppClient, client);
          return;
        }

        const { aSide } = resolveSides(oppEntry.sidePref, mySidePref);
        const manipClient = aSide === 'manipulator' ? oppClient : client;
        const defClient = aSide === 'defender' ? oppClient : client;
        startRoomMatch(room, manipClient, defClient);
        return;
      }
    }

    matchQueue.push({
      clientId: client.id,
      sidePref: mySidePref,
      cityId: myCityId,
      institutions: myInstitutions,
      useLobby: myUseLobby,
      charChoice: myCharChoice,
      enqueuedAt: Date.now()
    });

    client.ws.sendJson({
      type: 'queue_status',
      queued: true,
      position: matchQueue.length,
      stats: getStats()
    });
    broadcastLobbyStats();
  }

  function handleCancelQueue(client) {
    removeFromQueue(client.id);
    client.ws.sendJson({
      type: 'queue_status',
      queued: false,
      stats: getStats()
    });
    broadcastLobbyStats();
  }

  function handlePlayCard(client, msg) {
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room || room.status !== 'playing' || !room.engine) {
      client.ws.sendJson({ type: 'action_error', message: '目前沒有進行中的連線對戰。' });
      return;
    }
    if (!client.side || room.engine.activeSide !== client.side) {
      client.ws.sendJson({ type: 'action_error', message: '尚未輪到你的回合！' });
      return;
    }

    const handIndex = Number(msg.handIndex);
    const targetId = msg.targetId != null ? String(msg.targetId) : null;
    if (!Number.isInteger(handIndex) || handIndex < 0) {
      client.ws.sendJson({ type: 'action_error', message: '無效的手牌索引。' });
      return;
    }

    const res = room.engine.playCard(client.side, handIndex, targetId);
    if (!res.ok) {
      client.ws.sendJson({ type: 'action_error', message: res.message || '出牌失敗' });
      return;
    }

    room.updatedAt = Date.now();
    const card = res.card;
    const isHiddenTrack = !!(card && card.goesToTrack);

    // 防偷看：若操弄方打出暗牌至擴散軌，對防禦方隱藏真實卡名與 isLure 資訊
    const manipPub = room.engine.getPublicState('manipulator');
    const defPub = room.engine.getPublicState('defender');

    ['manipulator', 'defender'].forEach((recipientSide) => {
      const hideIdentity = isHiddenTrack && recipientSide !== client.side;
      const pubForRecipient = recipientSide === 'manipulator' ? manipPub : defPub;
      sendToSeat(room, recipientSide, {
        type: 'card_played',
        side: client.side,
        hiddenTrack: hideIdentity,
        card: hideIdentity
          ? null
          : {
              id: card.id,
              code: card.code,
              name: card.name,
              goesToTrack: !!card.goesToTrack,
              isLure: !!card.isLure,
              isRally: !!card.isRally,
              isHypnosis: !!card.isHypnosis
            },
        targetId,
        message: hideIdentity ? '對家在擴散軌埋入了一張未檢驗貼文。' : res.message,
        fxEvents: pubForRecipient.lastEvents || []
      });
    });

    sendToSeat(room, 'manipulator', {
      type: 'state_sync',
      state: manipPub
    });
    sendToSeat(room, 'defender', {
      type: 'state_sync',
      state: defPub
    });
  }

  function handleRedrawCards(client, msg) {
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room || room.status !== 'playing' || !room.engine) {
      client.ws.sendJson({ type: 'action_error', message: '目前沒有進行中的連線對戰。' });
      return;
    }
    if (!client.side || room.engine.activeSide !== client.side) {
      client.ws.sendJson({ type: 'action_error', message: '尚未輪到你的回合！' });
      return;
    }
    const indices = Array.isArray(msg.handIndices) ? msg.handIndices.map(Number) : [];
    const res = room.engine.redrawCards(client.side, indices);
    if (!res.ok) {
      client.ws.sendJson({ type: 'action_error', message: res.message || '換牌失敗' });
      return;
    }
    room.updatedAt = Date.now();
    sendToSeat(room, 'manipulator', {
      type: 'state_sync',
      state: room.engine.getPublicState('manipulator')
    });
    sendToSeat(room, 'defender', {
      type: 'state_sync',
      state: room.engine.getPublicState('defender')
    });
  }

  function handleEndTurn(client) {
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room || room.status !== 'playing' || !room.engine) {
      client.ws.sendJson({ type: 'action_error', message: '目前沒有進行中的連線對戰。' });
      return;
    }
    if (!client.side || room.engine.activeSide !== client.side) {
      client.ws.sendJson({ type: 'action_error', message: '尚未輪到你的回合，無法結束回合。' });
      return;
    }

    const res = room.engine.endSideTurn();
    room.updatedAt = Date.now();
    if (res.gameOver) {
      room.status = 'finished';
    }

    const manipPub = room.engine.getPublicState('manipulator');
    const defPub = room.engine.getPublicState('defender');

    sendToSeat(room, 'manipulator', {
      type: 'turn_ended',
      bySide: client.side,
      gameOver: !!res.gameOver,
      winner: room.engine.winner || null,
      fxEvents: manipPub.lastEvents || []
    });
    sendToSeat(room, 'defender', {
      type: 'turn_ended',
      bySide: client.side,
      gameOver: !!res.gameOver,
      winner: room.engine.winner || null,
      fxEvents: defPub.lastEvents || []
    });

    sendToSeat(room, 'manipulator', {
      type: 'state_sync',
      state: manipPub
    });
    sendToSeat(room, 'defender', {
      type: 'state_sync',
      state: defPub
    });
  }

  function handleRedrawCards(client, msg) {
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room || room.status !== 'playing' || !room.engine) {
      client.ws.sendJson({ type: 'action_error', message: '目前沒有進行中的連線對戰。' });
      return;
    }
    if (!client.side || room.engine.activeSide !== client.side) {
      client.ws.sendJson({ type: 'action_error', message: '尚未輪到你的回合！' });
      return;
    }
    const indices = Array.isArray(msg.handIndices) ? msg.handIndices.map(Number) : [];
    const res = room.engine.redrawCards(client.side, indices);
    if (!res.ok) {
      client.ws.sendJson({ type: 'action_error', message: res.message || '換牌失敗' });
      return;
    }
    room.updatedAt = Date.now();
    sendToSeat(room, 'manipulator', {
      type: 'state_sync',
      state: room.engine.getPublicState('manipulator')
    });
    sendToSeat(room, 'defender', {
      type: 'state_sync',
      state: room.engine.getPublicState('defender')
    });
  }

  function handleChatSend(client, msg) {
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room || !client.side || room.status === 'waiting') return;

    const now = Date.now();
    if (now - client.lastChatAt < CHAT_COOLDOWN_MS) return;

    const text = sanitizeText(msg.text, 120);
    if (!text) return;

    client.lastChatAt = now;
    room.updatedAt = now;

    const entry = {
      id: `chat-${nextChatSeq++}`,
      fromSide: client.side,
      nickname: client.nickname,
      text,
      ts: now,
      isQuick: !!msg.isQuick
    };
    room.chat.push(entry);
    if (room.chat.length > 40) {
      room.chat.shift();
    }

    const packet = Object.assign({ type: 'chat_message' }, entry);
    sendToSeat(room, 'manipulator', packet);
    sendToSeat(room, 'defender', packet);
  }

  function handleRequestRematch(client, msg) {
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room || room.status !== 'finished' || !client.side) return;

    const seat = room.players[client.side];
    const oppSide = client.side === 'defender' ? 'manipulator' : 'defender';
    const oppSeat = room.players[oppSide];
    if (!seat || !oppSeat) return;

    seat.rematchReady = true;
    room.updatedAt = Date.now();

    sendToSeat(room, client.side, {
      type: 'rematch_status',
      selfReady: true,
      oppReady: !!oppSeat.rematchReady
    });
    sendToSeat(room, oppSide, {
      type: 'rematch_status',
      selfReady: !!oppSeat.rematchReady,
      oppReady: true
    });

    if (seat.rematchReady && oppSeat.rematchReady) {
      const swapSides = msg.swapSides !== false;
      const cManip = clients.get(room.players.manipulator.clientId);
      const cDef = clients.get(room.players.defender.clientId);
      if (!cManip || cManip.ws.closed || !cDef || cDef.ws.closed) {
        sendToSeat(room, client.side, {
          type: 'opponent_left',
          reason: '對手已離線，無法開啟再戰。'
        });
        cleanupRoom(room);
        return;
      }

      if (swapSides) {
        startRoomMatch(room, cDef, cManip);
      } else {
        startRoomMatch(room, cManip, cDef);
      }
      sendToSeat(room, 'manipulator', { type: 'chat_history', messages: room.chat.slice() });
      sendToSeat(room, 'defender', { type: 'chat_history', messages: room.chat.slice() });
    }
  }

  function handleMessage(client, rawText) {
    let msg;
    try {
      msg = JSON.parse(rawText);
    } catch (_) {
      client.ws.sendJson({ type: 'action_error', message: '封包格式錯誤' });
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case 'hello':
        handleHello(client, msg);
        break;
      case 'create_room':
        handleCreateRoom(client, msg);
        break;
      case 'join_room':
        handleJoinRoom(client, msg);
        break;
      case 'select_char':
        handleSelectChar(client, msg);
        break;
      case 'quick_match':
        handleQuickMatch(client, msg);
        break;
      case 'cancel_queue':
        handleCancelQueue(client);
        break;
      case 'play_card':
        handlePlayCard(client, msg);
        break;
      case 'redraw_cards':
        handleRedrawCards(client, msg);
        break;
      case 'end_turn':
        handleEndTurn(client);
        break;
      case 'chat_send':
        handleChatSend(client, msg);
        break;
      case 'request_rematch':
        handleRequestRematch(client, msg);
        break;
      case 'leave_room':
        handleClientLeave(client, true);
        break;
      default:
        break;
    }
  }

  function handleDisconnect(client) {
    removeFromQueue(client.id);
    clients.delete(client.id);

    if (!client.roomCode) {
      broadcastLobbyStats();
      return;
    }

    const room = rooms.get(client.roomCode);
    if (!room) {
      broadcastLobbyStats();
      return;
    }

    if (room.status === 'waiting' && room.waitingHost && room.waitingHost.clientId === client.id) {
      removeRoomIndex(room);
      broadcastLobbyStats();
      return;
    }

    if (room.status === 'selecting' && room.lobby) {
      const otherKey = room.lobby.a && room.lobby.a.clientId === client.id ? 'b' : 'a';
      const otherSeat = room.lobby[otherKey];
      const otherClient = otherSeat ? clients.get(otherSeat.clientId) : null;
      if (otherClient && !otherClient.ws.closed) {
        otherClient.ws.sendJson({
          type: 'opponent_left',
          reason: '對手已斷線離開準備室。'
        });
      }
      cleanupRoom(room);
      broadcastLobbyStats();
      return;
    }

    if (client.side && room.players[client.side]) {
      const seat = room.players[client.side];
      if (seat.clientId === client.id) {
        seat.connected = false;
        const oppSide = client.side === 'defender' ? 'manipulator' : 'defender';
        sendToSeat(room, oppSide, {
          type: 'opponent_status',
          connected: false,
          graceSeconds: Math.round(RECONNECT_GRACE_MS / 1000)
        });

        clearSeatTimer(seat);
        seat.disconnectTimer = setTimeout(() => {
          const currentRoom = rooms.get(room.code);
          if (!currentRoom) return;
          const currentSeat = currentRoom.players[client.side];
          if (currentSeat && !currentSeat.connected) {
            sendToSeat(currentRoom, oppSide, {
              type: 'opponent_left',
              reason: '對手斷線超過 45 秒未重連，對戰已結束。'
            });
            cleanupRoom(currentRoom);
            broadcastLobbyStats();
          }
        }, RECONNECT_GRACE_MS);
        if (typeof seat.disconnectTimer.unref === 'function') {
          seat.disconnectTimer.unref();
        }
      }
    }

    broadcastLobbyStats();
  }

  function handleConnection(ws) {
    const clientId = `cli-${nextClientSeq++}`;
    const token = crypto.randomBytes(16).toString('hex');
    const client = {
      id: clientId,
      token,
      nickname: `市民${String(nextClientSeq).padStart(2, '0')}`,
      avatar: null,
      ws,
      roomCode: null,
      side: null,
      lastChatAt: 0
    };

    clients.set(clientId, client);
    tokens.set(token, {
      clientId,
      roomCode: null,
      side: null,
      nickname: client.nickname
    });

    ws.on('message', (raw) => {
      if (typeof raw === 'string') {
        handleMessage(client, raw);
      }
    });

    ws.on('close', () => {
      handleDisconnect(client);
    });

    broadcastLobbyStats();
  }

  function dispose() {
    clearInterval(cleanupTimer);
    for (const room of Array.from(rooms.values())) {
      cleanupRoom(room);
    }
    clients.clear();
    tokens.clear();
    roomsByName.clear();
    matchQueue.length = 0;
  }

  return {
    handleConnection,
    getStats,
    dispose
  };
}

module.exports = { createRoomManager };
