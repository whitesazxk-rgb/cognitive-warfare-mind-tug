(function (root) {
  'use strict';

  const VOTER_BLOCS = [
    {
      id: 'office',
      name: '焦慮上班族',
      baseVotes: 24,
      initialStance: 0,
      trait: '對物價、財政數字與經濟債務把柄最敏感'
    },
    {
      id: 'youth',
      name: '社群新世代',
      baseVotes: 22,
      initialStance: 1,
      trait: '偏好短影音迷因，最反感獵巫貼標籤與口水戰'
    },
    {
      id: 'elder',
      name: '封閉長輩群組',
      baseVotes: 20,
      initialStance: -1,
      trait: '重視熟人轉傳與圖卡，易受機翻選務謠言影響'
    },
    {
      id: 'rational',
      name: '中間理性派',
      baseVotes: 18,
      initialStance: 0,
      trait: '看重民調法定要件與完整時間軸，反感強制刪文'
    },
    {
      id: 'grassroots',
      name: '在地基層網絡',
      baseVotes: 16,
      initialStance: 0,
      trait: '重人情交流與地方承諾，容易遭遇在地協力滲透'
    }
  ];

  const MANIPULATOR_CARDS = [
    {
      id: 'M01',
      code: 'ATK-01',
      side: 'manipulator',
      name: '七分真三分假',
      cost: 2,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 1,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      tags: ['rumor', 'fog', 'hypnosis'],
      clueText: '長文前半引用真實市庫數據，結尾卻把「有條件推動」改成「無條件發放」。',
      description: '投入發酵軸第1格並立即使目標 +1 懷疑霧氣（催眠）。引爆時：目標 -3 立場，信任 -8。'
    },
    {
      id: 'M02',
      code: 'ATK-02',
      side: 'manipulator',
      name: '跨國機翻選務謠言',
      cost: 1,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 1,
      isLure: false,
      isDisinfo: true,
      tags: ['rumor'],
      clueText: '黑底白字警世圖卡寫著「小心投票經理或投票機在選票做記號」。',
      description: '投入發酵軸第1格。引爆時：目標 -2 立場（對長輩群組額外 -1）。'
    },
    {
      id: 'M03',
      code: 'ATK-06',
      side: 'manipulator',
      name: 'AI 合成人設養號',
      cost: 1,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      tags: ['fog', 'combo'],
      clueText: '',
      description: '即時生效：目標 +1 懷疑霧氣，並抽 1 張牌（替催眠與突變鋪路）。'
    },
    {
      id: 'M04',
      code: 'ATK-15',
      side: 'manipulator',
      name: 'AI 迷你短劇軟滲透',
      cost: 2,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 2,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      tags: ['rumor', 'hypnosis'],
      clueText: '爆紅的影劇風格 AI 二創短片，留言區大量引導「選誰都一樣無力」。',
      description: '演算法快速推播至第2格並催眠！引爆時：目標 -2 立場（若為新世代再 +1 冷感棄權）。'
    },
    {
      id: 'M05',
      code: 'ATK-01/民調',
      side: 'manipulator',
      name: '幽靈民調帶風向',
      cost: 2,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 2,
      isLure: false,
      isDisinfo: true,
      tags: ['rumor', 'stance'],
      clueText: '精美民調排名圖卡，卻找不到調查機構、抽樣數與誤差範圍欄位。',
      description: '立即使目標 -1 立場並投入發酵軸第2格！下回合引爆：目標 -2 立場，信任 -6。'
    },
    {
      id: 'M06',
      code: 'ATK-08',
      side: 'manipulator',
      name: '封閉群組長輩圖',
      cost: 1,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 2,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      tags: ['rumor', 'fog', 'hypnosis'],
      clueText: '無署名長輩問候圖，末尾強調「內部緊急消息，看過立刻轉傳十個群組」。',
      description: '封閉群組秒傳至第2格！引爆時：目標 -2 立場並 +1 懷疑霧氣。'
    },
    {
      id: 'M07',
      code: 'ATK-12',
      side: 'manipulator',
      name: '虛無棄權誘導',
      cost: 1,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      tags: ['apathy'],
      clueText: '',
      description: '即時生效：目標 +1 冷感棄權（壓低投票率）；若其立場 <= 1 再 -1 立場。'
    },
    {
      id: 'M08',
      code: 'ATK-03',
      side: 'manipulator',
      name: '分眾矛盾投放',
      cost: 2,
      targetType: 'none',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      tags: ['polarize', 'fog', 'hypnosis'],
      clueText: '',
      description: '全場催眠分裂：上班族 -1 立場、新世代 +1 冷感、長輩 -1 立場且 +1 霧氣，撕裂 +10。'
    },
    {
      id: 'M09',
      code: 'ATK-09',
      side: 'manipulator',
      name: '失敗主義恐嚇宣傳',
      cost: 2,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 1,
      isLure: false,
      isDisinfo: true,
      tags: ['rumor', 'polarize'],
      clueText: '只比較帳面數字宣稱「幾小時內徹底失守，備戰只是白白浪費預算」。',
      description: '投入發酵軸第1格。引爆時：目標 -3 立場，信任 -10，社會撕裂 +12。'
    },
    {
      id: 'M10',
      code: 'ATK-17',
      side: 'manipulator',
      name: '境外辦證債務把柄',
      cost: 2,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      tags: ['coercion'],
      clueText: '',
      description: '即時：以「優惠貸款免還」誘辦他國證件，對目標施加【受脅迫節點】並 -1 立場（護盾可擋）。'
    },
    {
      id: 'M11',
      code: 'ATK-04 誘餌',
      side: 'manipulator',
      name: '正常市民抱怨（誘餌）',
      cost: 1,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 1,
      isLure: true,
      isDisinfo: false,
      tags: ['lure', 'trap'],
      clueText: '實名市民附上路口施工延誤照片，抱怨市府進度與聯繫窗口太慢。',
      description: '偽裝成發酵貼文。若對手誤用【強制下架令】將觸發獵巫反彈，且我方下回合 AP +1 與抽 1 牌！'
    },
    {
      id: 'M12',
      code: 'ATK-05',
      side: 'manipulator',
      name: '突發危機認知突變',
      cost: 2,
      targetType: 'none',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      tags: ['burst', 'hypnosis'],
      clueText: '',
      description: '引爆全場所有選民懷疑霧氣：每層霧氣 -1 立場（護盾可擋）、信任 -2 並清算霧氣（>=3 層觸發大爆破連鎖）。'
    },
    {
      id: 'M13',
      code: '選戰-中央對抗',
      side: 'manipulator',
      name: '全國化意識形態對決',
      cost: 2,
      targetType: 'none',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      tags: ['polarize'],
      clueText: '',
      description: '全場拉高對立：上班族與長輩各 -1 立場，新世代 +1 冷感棄權，社會撕裂 +12。'
    },
    {
      id: 'M14',
      code: '選戰-合縱棄保',
      side: 'manipulator',
      name: '跨陣營合縱與棄保操作',
      cost: 2,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isRally: true,
      tags: ['rally', 'combo'],
      clueText: '',
      description: '廣場造勢整合：目標 -2 立場（護盾可擋），且操弄方立即抽 1 張牌！'
    },
    {
      id: 'M15',
      code: '選戰-派系拔樁',
      side: 'manipulator',
      name: '地方派系鬆動與拔樁',
      cost: 2,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      tags: ['coercion', 'fog'],
      clueText: '',
      description: '切入宗親鄰里人脈：目標 -1 立場並 +1 懷疑霧氣（對在地基層網絡再額外 -1 立場）。'
    },
    {
      id: 'M16',
      code: '選戰-兩極排擠',
      side: 'manipulator',
      name: '兩極化動員排擠空間',
      cost: 2,
      targetType: 'none',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isRally: true,
      tags: ['rally', 'polarize'],
      clueText: '',
      description: '廣場造勢對撞：激化基本盤使理性派與新世代各 +1 冷感，信任 -5，撕裂 +16！'
    },
    {
      id: 'M17',
      code: 'ATK-18 催眠',
      side: 'manipulator',
      name: '演算法同溫層催眠',
      cost: 1,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      tags: ['hypnosis', 'fog', 'combo'],
      clueText: '',
      description: '目標 +1 霧氣並催眠；若目標已有霧氣則再 -1 立場，且本回合下張發酵貼文直入第 2 格！'
    },
    {
      id: 'M18',
      code: 'ATK-19 撕裂',
      side: 'manipulator',
      name: '網軍反串互咬出征',
      cost: 2,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      tags: ['polarize', 'hypnosis'],
      clueText: '',
      description: '激怒雙方留言互罵：社會撕裂度 +22、信任 -6、目標 -1 立場並引爆城市 NPC 街頭吵架！'
    },
    {
      id: 'M19',
      code: '選戰-暗黑造勢',
      side: 'manipulator',
      name: '暗黑激憤造勢晚會',
      cost: 2,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isRally: true,
      tags: ['rally', 'polarize'],
      clueText: '',
      description: '候選人登台開講煽動群眾！目標 -2 立場、撕裂 +15；若撕裂 >= 50 立刻返還 +1 AP！'
    },
    {
      id: 'M20',
      code: 'ATK-20 深偽',
      side: 'manipulator',
      name: '假吹哨者深偽音檔',
      cost: 2,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 2,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      tags: ['rumor', 'hypnosis', 'polarize'],
      clueText: '高層密室錄音剪輯片段在群組瘋傳，音色極像當事人卻找不到原始音軌與時間戳。',
      description: '高危深偽直入第 2 格！下回合引爆：目標 -3 立場、信任 -10、社會撕裂 +15。'
    },
    {
      id: 'M21',
      code: 'ATK-21 洗版',
      side: 'manipulator',
      name: '假帳號洗版搶熱搜',
      cost: 1,
      targetType: 'none',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      tags: ['combo', 'rumor', 'polarize'],
      clueText: '',
      description: '立即將軸上所有第 1 格貼文推升至第 2 格（若軸上已有第 2 格貼文再撕裂 +8），並抽 1 張牌！'
    },
    {
      id: 'M22',
      code: 'ATK-22 賭盤',
      side: 'manipulator',
      name: '地下賭盤盤口帶風向',
      cost: 2,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      tags: ['hypnosis', 'coercion'],
      clueText: '',
      description: '目標 -1 立場並 +1 霧氣；若目前我方總票數落後，再額外 -1 立場並抽 1 張牌！'
    },
    {
      id: 'M23',
      code: '賄選-空頭支票',
      side: 'manipulator',
      name: '空頭支票：普發兩萬大紅包',
      cost: 2,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 2,
      isLure: false,
      isDisinfo: true,
      isFakeBribe: true,
      isHypnosis: true,
      dirtGain: 12,
      tags: ['bribe', 'hypnosis', 'rumor'],
      clueText: '候選人高喊「當選立刻普發兩萬現金」，卻完全拿不出預算財源與法定編列方式。',
      description: '【賄選混淆】立即目標 -2 立場、自身髒汙 +12 並留空頭支票於第2格！下回引爆再 -1 立場；若被查核拆穿將觸發【支票跳票大反噬】！'
    },
    {
      id: 'M24',
      code: '賄選-買票綁樁',
      side: 'manipulator',
      name: '走路工與幽靈餐會綁樁',
      cost: 1,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      dirtGain: 10,
      tags: ['bribe', 'coercion'],
      clueText: '',
      description: '【暗中賄選】免費伴手禮與動員餐會！目標 -1 立場（對長輩或基層再額外 -1），自身髒汙 +10。'
    },
    {
      id: 'M25',
      code: '抹黑-人身攻擊',
      side: 'manipulator',
      name: '惡意人身攻擊與私德抹黑',
      cost: 1,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      dirtGain: 10,
      oppDirtGain: 16,
      tags: ['attack', 'polarize', 'hypnosis'],
      clueText: '',
      description: '【人身攻擊】針對對手外貌與家人低俗開罵！目標 -2 立場、防守方髒汙 +16、撕裂 +16，自身髒汙 +10。'
    },
    {
      id: 'M26',
      code: '抹黑-合成醜照',
      side: 'manipulator',
      name: '合成醜照人格毀滅戰',
      cost: 2,
      targetType: 'voter',
      goesToTrack: true,
      startStage: 2,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      dirtGain: 12,
      oppDirtGain: 22,
      tags: ['attack', 'rumor', 'hypnosis'],
      clueText: '來路不明的 AI 變造醜化照與私生活影射圖卡在社群瘋傳。',
      description: '【人身攻擊】惡毒深偽醜照直入第2格！自身髒汙 +12；引爆時目標 -3 立場、防守方髒汙 +22、信任 -10、撕裂 +18。'
    },
    {
      id: 'M27',
      code: '抹黑-黑函造謠',
      side: 'manipulator',
      name: '匿名黑函與造假貪污爆料',
      cost: 1,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      dirtGain: 4,
      oppDirtGain: 22,
      tags: ['attack', 'smear', 'rumor'],
      clueText: '',
      description: '【潑髒水抹黑】精準將莫須有貪污標籤潑向對手！防守方髒汙 +22、目標 -1 立場（若防守方髒汙 >= 25 再 -1）、自身髒汙 +4。'
    },
    {
      id: 'M28',
      code: '抹黑-移花接木',
      side: 'manipulator',
      name: '斷章取義影射財團勾結',
      cost: 1,
      targetType: 'none',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      dirtGain: 5,
      oppDirtGain: 26,
      tags: ['attack', 'smear', 'polarize'],
      clueText: '',
      description: '【全場潑髒水】將公開剪綵照片移花接木成密會建商！防守方髒汙 +26、隨機 1 群 -1 立場、信任 -6、撕裂 +12、自身髒汙 +5。'
    },
    {
      id: 'M29',
      code: '髒汙增幅-追打',
      side: 'manipulator',
      name: '政論名嘴聯播：醜聞滾雪球',
      cost: 2,
      targetType: 'voter',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      isHypnosis: true,
      dirtGain: 5,
      dirtScale: 'opp',
      dirtThreshold: 20,
      tags: ['attack', 'polarize', 'hypnosis'],
      clueText: '',
      description: '【髒汙增幅追打】目標 -1 立場；若防守方髒汙 >= 20 改為 -2 立場且撕裂 +10；>= 45 爆發為 -3 立場、信任 -8 並 +1 冷感！（自身髒汙 +5）'
    },
    {
      id: 'M30',
      code: '髒汙增幅-公審',
      side: 'manipulator',
      name: '全民公審：髒水潑成定局',
      cost: 2,
      targetType: 'none',
      goesToTrack: false,
      isLure: false,
      isDisinfo: true,
      dirtGain: 6,
      dirtScale: 'opp',
      dirtThreshold: 30,
      tags: ['attack', 'polarize'],
      clueText: '',
      description: '【髒汙增幅公審】隨機 2 群 -1 立場；若防守方髒汙 >= 30 改衝擊 3 群且信任 -6；>= 55 全場 5 群皆 -1 立場、撕裂 +16 並返還 +1 AP！（自身髒汙 +6）'
    },
    {
      id: 'M31',
      code: '換手-劇本',
      side: 'manipulator',
      name: '重寫帶風向劇本',
      cost: 1,
      copies: 2,
      targetType: 'none',
      goesToTrack: false,
      isLure: false,
      isDisinfo: false,
      tags: ['cycle', 'spin'],
      clueText: '',
      description: '【🔄 棄牌換手】緊急更換輿論劇本！棄置手中所有其他非詛咒手牌，重抽等量新牌並額外多抽 1 張，本回合聲量倍率 +0.3。'
    }
  ];

  const DEFENDER_CARDS = [
    {
      id: 'D01',
      code: 'DEF-02',
      side: 'defender',
      name: '事前預防接種',
      cost: 1,
      targetType: 'voter',
      tags: ['shield', 'repair'],
      description: '賦予目標【清醒護盾】（抵擋下次造謠或把柄脅迫）、清 1 層霧氣（若負立場再 +1 止血）。'
    },
    {
      id: 'D02',
      code: 'DEF-03',
      side: 'defender',
      name: 'SIFT 溯源與時間軸查核',
      cost: 1,
      targetType: 'track',
      tags: ['factcheck', 'counter'],
      description: '檢驗並移除軸上卡片。造謠卡則信任 +4；若驗出為正常市民誘餌則轉為安撫：目標 +1 立場、信任 +6！'
    },
    {
      id: 'D03',
      code: 'DEF-01',
      side: 'defender',
      name: '快速事實查核圖卡',
      cost: 1,
      targetType: 'track',
      tags: ['factcheck'],
      description: '拆除軸上的造謠卡並使信任 +3；若誤點正常市民誘餌則無效且信任 -3。'
    },
    {
      id: 'D04',
      code: 'DEF-04',
      side: 'defender',
      name: 'CIB 協同與金流揭露',
      cost: 2,
      targetType: 'none',
      tags: ['factcheck', 'counter', 'repair'],
      description: '自動拆除最危險的造謠貼文（無造謠則揭露誘餌）、抽 1 牌、全場清 1 霧氣、信任 +6（並替下張防禦卡減 1 費）。'
    },
    {
      id: 'D05',
      code: 'DEF-06',
      side: 'defender',
      name: '科學常識與統計闢謠',
      cost: 2,
      targetType: 'voter',
      tags: ['factcheck', 'repair'],
      description: '清空目標所有懷疑霧氣並 +1 立場（負立場額外 +1；信任 >= 75 再額外 +1）。'
    },
    {
      id: 'D06',
      code: 'DEF-08',
      side: 'defender',
      name: '透明財政與完整簡報',
      cost: 2,
      targetType: 'none',
      tags: ['policy', 'repair'],
      description: '信任 +8、撕裂 -6，最多 2 個立場 <= 0 的選民群體 +1 立場（信任 < 30 僅拉動 1 個）。'
    },
    {
      id: 'D07',
      code: 'DEF-07',
      side: 'defender',
      name: '溫和跨世代親友對話',
      cost: 1,
      targetType: 'voter',
      tags: ['repair', 'policy'],
      description: '移除目標 1 層冷感與 1 層霧氣，撕裂 -6，並 +1 立場（對長輩群組額外 +1）。'
    },
    {
      id: 'D08',
      code: 'DEF-10 自律',
      side: 'defender',
      name: '二不二要自律更正',
      cost: 1,
      targetType: 'none',
      tags: ['repair', 'factcheck'],
      description: '信任 +10、撕裂 -8、中間理性派 +1 立場，並替棄權最嚴重之群體減 1 層冷感。'
    },
    {
      id: 'D09',
      code: 'DEF-13',
      side: 'defender',
      name: '跨境防詐與吹哨保護',
      cost: 2,
      targetType: 'voter',
      tags: ['shield', 'counter'],
      description: '解除目標【受脅迫節點】並貼【清醒護盾】且信任 +6（成功解救再抽 1 牌與降撕裂 -10）；無把柄則貼盾 +1 立場。'
    },
    {
      id: 'D10',
      code: '正面治理',
      side: 'defender',
      name: '有感政見與公民對話',
      cost: 2,
      targetType: 'voter',
      tags: ['policy'],
      description: '目標 +1 立場；若我方信任存摺 >= 75，再額外 +1 立場。'
    },
    {
      id: 'D11',
      code: 'DEF-09',
      side: 'defender',
      name: '基礎設施備援與演練',
      cost: 2,
      targetType: 'none',
      tags: ['shield', 'repair'],
      description: '替立場最低的無護盾群體貼【清醒護盾】，並清除全場最多 2 個群體各 1 層霧氣。'
    },
    {
      id: 'D12',
      code: 'DEF-10 管制',
      side: 'defender',
      name: '緊急強制下架令',
      cost: 1,
      targetType: 'track',
      tags: ['ban'],
      description: '無條件拆除任一軸上卡片，但信任 -8、撕裂 +6；【警告】誤拆市民誘餌將觸發獵巫反彈！'
    },
    {
      id: 'D13',
      code: '選戰-正面洋流',
      side: 'defender',
      name: '跨區正面願景「洋流」串聯',
      cost: 2,
      targetType: 'none',
      isRally: true,
      tags: ['rally', 'repair'],
      description: '廣場願景造勢：上班族與新世代各 +1 立場、信任 +6、社會撕裂 -10。'
    },
    {
      id: 'D14',
      code: '選戰-基層陸戰',
      side: 'defender',
      name: '宮廟與鄰里密集陸戰深耕',
      cost: 2,
      targetType: 'none',
      isRally: true,
      tags: ['rally', 'repair'],
      description: '主帥下鄉造勢掃街：基層網絡與長輩群組各 +1 立場、各清 1 層霧氣並降撕裂 -8。'
    },
    {
      id: 'D15',
      code: '選戰-精準協調',
      side: 'defender',
      name: '精準集中提名與聯防協調',
      cost: 1,
      targetType: 'none',
      tags: ['combo', 'policy'],
      description: '避免分票內耗：立刻抽 2 張牌、信任 +4，並使下張防禦卡費用 -1。'
    },
    {
      id: 'D16',
      code: '選戰-庶民監督',
      side: 'defender',
      name: '庶民防腐劑：交通與兒少政見',
      cost: 1,
      targetType: 'voter',
      tags: ['policy', 'repair'],
      description: '目標減 1 層冷感、+1 立場、信任 +4（對理性派或上班族額外 +1 立場）。'
    },
    {
      id: 'D17',
      code: '選戰-陽光造勢',
      side: 'defender',
      name: '萬人陽光廣場大造勢',
      cost: 2,
      targetType: 'none',
      isRally: true,
      tags: ['rally', 'repair', 'policy'],
      description: '廣場大型集結！立場最低 2 群各 +1 立場、撕裂 -15；若信任 >= 70 再拉第 3 低群體並返還 +1 AP！'
    },
    {
      id: 'D18',
      code: 'DEF-14 直播',
      side: 'defender',
      name: '媒體識讀全民直播秀',
      cost: 1,
      targetType: 'voter',
      tags: ['shield', 'repair'],
      description: '賦予目標【清醒護盾】並驅散催眠使撕裂 -12，再抽 1 張牌！'
    },
    {
      id: 'D19',
      code: 'DEF-15 神拆彈',
      side: 'defender',
      name: '即時神拆彈反擊',
      cost: 1,
      targetType: 'track',
      tags: ['factcheck', 'counter'],
      description: '精準拆除造謠貼文；若在【第 2 格】引爆前夕拆彈，目標覺醒 +1 立場、信任 +5（誤點誘餌僅改為安撫降撕裂 -8）。'
    },
    {
      id: 'D20',
      code: 'DEF-16 圓桌',
      side: 'defender',
      name: '跨派系公民圓桌論壇',
      cost: 2,
      targetType: 'none',
      tags: ['repair', 'policy'],
      description: '大幅修補對立：社會撕裂度 -28！全場所有選民各清 1 層霧氣與 1 層冷感，信任 +6。'
    },
    {
      id: 'D21',
      code: 'DEF-17 鑑定',
      side: 'defender',
      name: 'AI 深偽鑑定實驗室',
      cost: 2,
      targetType: 'none',
      tags: ['factcheck', 'counter'],
      description: '掃描軸上「揭露所有暗牌真實身分」，自動拆除最危險的造謠卡並立即返還 +1 AP！'
    },
    {
      id: 'D22',
      code: '選戰-空陸掃街',
      side: 'defender',
      name: '空陸合擊掃街直播車',
      cost: 1,
      targetType: 'voter',
      isRally: true,
      tags: ['rally', 'policy'],
      description: '廣場與街頭雙線造勢：目標 +1 立場並減 1 層冷感（本回合若曾打出查核或修復卡，再 +1 立場並抽 1 牌）。'
    },
    {
      id: 'D23',
      code: '反賄-拆穿支票',
      side: 'defender',
      name: '公開預算試算拆穿假紅包',
      cost: 1,
      targetType: 'voter',
      tags: ['factcheck', 'policy'],
      description: '攤開市庫財政試算拆穿「發兩萬假紅包」！清目標 1 霧氣並 +1 立場（若對手髒汙 >= 40 改為 +2 立場、信任 +5）。'
    },
    {
      id: 'D24',
      code: '反賄-檢舉專線',
      side: 'defender',
      name: '反賄選檢舉獎金專線',
      cost: 1,
      targetType: 'none',
      tags: ['counter', 'repair'],
      description: '啟動檢舉賄選熱線！若對手髒汙 >= 35，直接查獲買票使對手下回合 -1 AP、信任 +8、撕裂 -10；否則全場清 1 霧氣並抽 1 牌。'
    },
    {
      id: 'D25',
      code: '反擊-揭黑歷史',
      side: 'defender',
      name: '怒嗆黑歷史：以暴制暴反擊',
      cost: 1,
      targetType: 'voter',
      dirtGain: 20,
      tags: ['attack', 'counter'],
      description: '【人身反嗆】直接開挖對手醜聞反擊！目標 +2 立場、對手髒汙 +10，但我方自身髒汙 +20、撕裂 +12。'
    },
    {
      id: 'D26',
      code: '陽光-清白宣言',
      side: 'defender',
      name: '乾淨選風清白宣言',
      cost: 1,
      targetType: 'none',
      selfDirtDelta: -18,
      tags: ['repair', 'policy'],
      description: '公開財產申報與競選經費明細！我方自身髒汙 -18、社會信任 +5、社會撕裂度 -10。'
    },
    {
      id: 'D27',
      code: '洗白反擊-提告',
      side: 'defender',
      name: '公開金流提告：反殺烏龍爆料',
      cost: 1,
      targetType: 'none',
      selfDirtDelta: -15,
      oppDirtGain: 12,
      tags: ['counter', 'repair', 'factcheck'],
      description: '【洗白反擊】曬出銀行金流並正式提告抹黑！我方髒汙 -15、對手髒汙 +12、信任 +3（若我方原髒汙 >= 25 再抽 1 張牌）。'
    },
    {
      id: 'D28',
      code: '洗白反擊-直播',
      side: 'defender',
      name: '直播直球對決＋起底網軍金主',
      cost: 2,
      targetType: 'voter',
      selfDirtDelta: -20,
      oppDirtGain: 14,
      tags: ['counter', 'factcheck', 'repair'],
      description: '【洗白反擊】開箱回應質疑並公開抹黑金流！我方髒汙 -20、對手髒汙 +14、目標 +1 立場並清 1 霧氣、撕裂 -8。'
    },
    {
      id: 'D29',
      code: '髒汙增幅-對照',
      side: 'defender',
      name: '乾淨選風大對決：黑料懶人包反攻',
      cost: 2,
      targetType: 'voter',
      dirtScale: 'opp',
      dirtThreshold: 35,
      tags: ['counter', 'policy'],
      description: '【髒汙增幅反攻】目標 +1 立場；若對手髒汙 >= 35 改為 +2 立場且減 1 冷感；>= 60 爆發為 +3 立場、信任 +8 並返還 +1 AP！'
    },
    {
      id: 'D30',
      code: '髒汙增幅-棄保',
      side: 'defender',
      name: '選民棄保覺醒：拒投黑金候選人',
      cost: 2,
      targetType: 'none',
      isRally: true,
      dirtScale: 'opp',
      dirtThreshold: 45,
      tags: ['policy', 'rally', 'counter'],
      description: '【髒汙增幅覺醒】最落後 2 群 +1 立場；若對手髒汙 >= 45 改 3 群 +1 立場且我方髒汙 -8；>= 70 全場 5 群 +1 立場、信任 +8、撕裂 -12！'
    },
    {
      id: 'D31',
      code: '換手-轉議題',
      side: 'defender',
      name: '戰情室急轉議題',
      cost: 1,
      copies: 2,
      targetType: 'none',
      tags: ['cycle', 'repair'],
      description: '【🔄 棄牌換手】快速重整文宣節奏！棄置手中所有其他非詛咒手牌，重抽等量新牌並額外多抽 1 張，信任 +3、自身髒汙 -5。'
    }
  ];

  const INSTITUTIONS = [
    {
      id: 'legislative',
      name: '立法院',
      icon: '🏛️',
      desc: '掌握中央立法權：抹黑方解鎖強推爭議法案；陽光方解鎖立法保護社會。',
      manipulatorCardId: 'IM_LEG',
      defenderCardId: 'ID_LEG'
    },
    {
      id: 'executive',
      name: '行政院',
      icon: '🏢',
      desc: '掌握行政與檢調執法權：抹黑方解鎖選擇性查水表；陽光方解鎖檢調逮捕造謠者。',
      manipulatorCardId: 'IM_EXE',
      defenderCardId: 'ID_EXE'
    },
    {
      id: 'local',
      name: '地方政府',
      icon: '🏙️',
      desc: '掌握地方行政與路權資源：抹黑方解鎖封鎖造勢場地；陽光方解鎖透明市政巡迴。',
      manipulatorCardId: 'IM_LOC',
      defenderCardId: 'ID_LOC'
    },
    {
      id: 'presidential',
      name: '總統府',
      icon: '🇹🇼',
      desc: '掌握最高元首發言高度：抹黑方解鎖單邊政治定調；陽光方解鎖國安團結演說。',
      manipulatorCardId: 'IM_PRE',
      defenderCardId: 'ID_PRE'
    }
  ];

  const INSTITUTION_CARDS = {
    IM_LEG: {
      id: 'IM_LEG',
      code: '立院特權',
      side: 'manipulator',
      name: '強推爭議法案打擊對手',
      cost: 2,
      targetType: 'none',
      goesToTrack: false,
      isDisinfo: true,
      isInstitution: true,
      institutionId: 'legislative',
      dirtGain: 12,
      tags: ['institution', 'polarize', 'coercion'],
      clueText: '',
      description: '【🏛️立法院掌控卡】挾多數強推毀憲賣台或針對對手之爭議法案！全場隨機 2 群各 -1 立場、信任 -8、撕裂 +18、自身髒汙 +12。'
    },
    IM_EXE: {
      id: 'IM_EXE',
      code: '政院特權',
      side: 'manipulator',
      name: '選擇性行政查水表',
      cost: 2,
      targetType: 'voter',
      goesToTrack: false,
      isDisinfo: true,
      isInstitution: true,
      institutionId: 'executive',
      dirtGain: 10,
      tags: ['institution', 'coercion'],
      clueText: '',
      description: '【🏢行政院掌控卡】濫用行政稽查對目標施壓！目標 -2 立場（無護盾再 +1 冷感）、自身髒汙 +10、對家下回合 -1 AP！'
    },
    IM_LOC: {
      id: 'IM_LOC',
      code: '市府特權',
      side: 'manipulator',
      name: '行政不中立封鎖場地',
      cost: 1,
      targetType: 'voter',
      goesToTrack: false,
      isDisinfo: true,
      isInstitution: true,
      institutionId: 'local',
      isRally: true,
      dirtGain: 8,
      tags: ['institution', 'rally', 'polarize'],
      clueText: '',
      description: '【🏙️地方政府掌控卡】藉市政名義封殺對手場地並獨佔廣場造勢！目標 -2 立場、撕裂 +10、自身髒汙 +8。'
    },
    IM_PRE: {
      id: 'IM_PRE',
      code: '總統府特權',
      side: 'manipulator',
      name: '元首級單邊政治定調',
      cost: 2,
      targetType: 'none',
      goesToTrack: false,
      isDisinfo: true,
      isInstitution: true,
      institutionId: 'presidential',
      isHypnosis: true,
      dirtGain: 10,
      tags: ['institution', 'hypnosis', 'polarize'],
      clueText: '',
      description: '【🇹🇼總統府掌控卡】全國轉播高喊「在野全數賣台/亂政」！全場 3 個群體 +1 霧氣並催眠、信任 -8、自身髒汙 +10。'
    },
    ID_LEG: {
      id: 'ID_LEG',
      code: '立院保護',
      side: 'defender',
      name: '立法通過社會保護與透明法案',
      cost: 2,
      targetType: 'none',
      isInstitution: true,
      institutionId: 'legislative',
      tags: ['institution', 'shield', 'repair'],
      description: '【🏛️立法院掌控卡】三讀通過反境外滲透與數位透明法！全場立場最低 2 群獲【清醒護盾】、撕裂 -14、信任 +10！'
    },
    ID_EXE: {
      id: 'ID_EXE',
      code: '政院執法',
      side: 'defender',
      name: '檢調收網：逮捕造謠主嫌',
      cost: 2,
      targetType: 'none',
      isInstitution: true,
      institutionId: 'executive',
      tags: ['institution', 'factcheck', 'counter'],
      description: '【🏢行政院掌控卡】檢警調跨區收網！一次拆除軸上最多 2 則造謠卡、解除全場把柄、對手髒汙 +12 且抽 1 牌！'
    },
    ID_LOC: {
      id: 'ID_LOC',
      code: '市政巡迴',
      side: 'defender',
      name: '透明市政成果廣場巡迴',
      cost: 1,
      targetType: 'voter',
      isInstitution: true,
      institutionId: 'local',
      isRally: true,
      tags: ['institution', 'rally', 'policy'],
      description: '【🏙️地方政府掌控卡】現場展示政績亮點造勢！目標 +2 立場、減 1 層冷感、自身髒汙 -6 並信任 +4。'
    },
    ID_PRE: {
      id: 'ID_PRE',
      code: '元首團結',
      side: 'defender',
      name: '國安簡報與全國團結演說',
      cost: 2,
      targetType: 'none',
      isInstitution: true,
      institutionId: 'presidential',
      tags: ['institution', 'repair', 'policy'],
      description: '【🇹🇼總統府掌控卡】以國家團結格局定調！撕裂 -20、信任 +12、立場最低 2 群各 +1 立場並清全場 1 層霧氣！'
    }
  };

  // 現任執政 vs 在野黨挑戰者 專屬身分卡牌（開局隨機分配位置並各自發放）
  const ROLE_CARDS = {
    RM_INC_1: {
      id: 'RM_INC_1',
      code: '現任特權-剪綵',
      side: 'manipulator',
      isRoleCard: true,
      roleType: 'incumbent',
      name: '政績剪綵大撒幣與綁標工程',
      cost: 2,
      targetType: 'voter',
      goesToTrack: false,
      isDisinfo: true,
      isRally: true,
      dirtGain: 8,
      oppDirtGain: 10,
      tags: ['role', 'rally', 'bribe'],
      clueText: '',
      description: '【👑現任市長專屬】藉開工剪綵動員樁腳綁定利益！目標 -2 立場、在野對手髒汙 +10、自身髒汙 +8。'
    },
    RM_INC_2: {
      id: 'RM_INC_2',
      code: '現任特權-壓新聞',
      side: 'manipulator',
      isRoleCard: true,
      roleType: 'incumbent',
      name: '動用局處資源封口與壓新聞',
      cost: 1,
      targetType: 'none',
      goesToTrack: false,
      isDisinfo: true,
      selfDirtDelta: -10,
      oppDirtGain: 14,
      tags: ['role', 'coercion', 'smear'],
      clueText: '',
      description: '【👑現任市長專屬】利用執政公關與採購壓下醜聞！自身髒汙 -10、在野對手髒汙 +14、隨機 2 群 +1 懷疑霧氣。'
    },
    RM_OPP_1: {
      id: 'RM_OPP_1',
      code: '在野猛攻-下架',
      side: 'manipulator',
      isRoleCard: true,
      roleType: 'opposition',
      name: '「下架無能市府」全城憤怒動員',
      cost: 2,
      targetType: 'none',
      goesToTrack: false,
      isDisinfo: true,
      isRally: true,
      isHypnosis: true,
      dirtGain: 6,
      oppDirtGain: 18,
      tags: ['role', 'rally', 'polarize', 'smear'],
      clueText: '',
      description: '【🔥在野黨挑戰專屬】以「翻轉換人做」製造全城怨氣！現任對手髒汙 +18、信任 -8、隨機 2 群 -1 立場、撕裂 +14、自身髒汙 +6。'
    },
    RM_OPP_2: {
      id: 'RM_OPP_2',
      code: '在野猛攻-質詢',
      side: 'manipulator',
      isRoleCard: true,
      roleType: 'opposition',
      name: '議會咆哮質詢：無影弊案大爆料',
      cost: 1,
      targetType: 'voter',
      goesToTrack: false,
      isDisinfo: true,
      dirtGain: 5,
      oppDirtGain: 16,
      dirtScale: 'opp',
      dirtThreshold: 25,
      tags: ['role', 'attack', 'smear'],
      clueText: '',
      description: '【🔥在野黨挑戰專屬】拿著無關文件質詢搶版面！現任對手髒汙 +16、目標 -1 立場（若現任髒汙 >= 25 改為 -2 立場並抽 1 牌）、自身髒汙 +5。'
    },
    RD_INC_1: {
      id: 'RD_INC_1',
      code: '現任政績-白皮書',
      side: 'defender',
      isRoleCard: true,
      roleType: 'incumbent',
      name: '公開執政四年政績儀表板',
      cost: 2,
      targetType: 'none',
      selfDirtDelta: -12,
      tags: ['role', 'policy', 'repair'],
      description: '【👑現任市長專屬】攤開完整市政數據報告與預算執行率！立場最低 2 群各 +1 立場、自身髒汙 -12、信任 +8、全場清 1 層霧氣。'
    },
    RD_INC_2: {
      id: 'RD_INC_2',
      code: '現任政績-應變',
      side: 'defender',
      isRoleCard: true,
      roleType: 'incumbent',
      name: '市政透明應變中心啟動',
      cost: 1,
      targetType: 'voter',
      tags: ['role', 'shield', 'factcheck'],
      description: '【👑現任市長專屬】即時調閱公文澄清造謠！目標獲【清醒護盾】並 +1 立場、減 1 冷感（若軸上有暗牌再揭露 1 則）。'
    },
    RD_OPP_1: {
      id: 'RD_OPP_1',
      code: '在野監督-查弊',
      side: 'defender',
      isRoleCard: true,
      roleType: 'opposition',
      name: '跨黨派監督揭弊與財政體檢',
      cost: 1,
      targetType: 'voter',
      selfDirtDelta: -10,
      oppDirtGain: 16,
      tags: ['role', 'factcheck', 'counter'],
      description: '【🔥在野黨挑戰專屬】以清廉監督力道檢視現任市府！目標 +1 立場、現任對手髒汙 +16、我方髒汙 -10、信任 +5。'
    },
    RD_OPP_2: {
      id: 'RD_OPP_2',
      code: '在野革新-換新',
      side: 'defender',
      isRoleCard: true,
      roleType: 'opposition',
      name: '市政革新藍圖：換人做看覓大造勢',
      cost: 2,
      targetType: 'none',
      isRally: true,
      dirtScale: 'opp',
      dirtThreshold: 30,
      tags: ['role', 'rally', 'policy'],
      description: '【🔥在野黨挑戰專屬】號召市民迎接清廉新氣象！最落後 2 群 +1 立場並減 1 冷感（若現任髒汙 >= 30 改為 3 群 +1 立場、撕裂 -12 並抽 1 牌）。'
    }
  };

  const PARTIES = {
    green: { id: 'green', name: '綠黨', icon: '💚', tag: '綠營戰線' },
    blue: { id: 'blue', name: '藍黨', icon: '💙', tag: '藍營戰線' }
  };

  const FAMILY_BACKGROUNDS = {
    political: { id: 'political', name: '政治世家', icon: '🏛️', desc: '父執輩政壇深耕，自帶派系動員與組織固票特權卡，但也易遭對手起底世襲。' },
    wealthy: { id: 'wealthy', name: '富豪世家', icon: '💰', desc: '雄厚家族財力，解鎖看板撒幣與私募綁樁卡，但易被查核逃漏稅與金流。' },
    gang: { id: 'gang', name: '在地角頭', icon: '🕶️', desc: '地方勢力雄厚，解鎖黑衣盯哨與圍場威嚇卡，但易被對手掃黑曝光錄影。' },
    ordinary: { id: 'ordinary', name: '普通素人', icon: '🌱', desc: '清白素人體質：免疫權貴／黑金針對攻擊，開局信任 +8，附帶庶民清流反擊牌！' }
  };

  const EDUCATION_BACKGROUNDS = {
    phd: { id: 'phd', name: '頂大博士', icon: '🎓', desc: '學術光環亮眼，若對手也有高學歷則易引爆論文交叉公審。' },
    overseas: { id: 'overseas', name: '海外名校', icon: '✈️', desc: '留洋履歷加持，可能遭對手質疑學歷真實性並塞入「論文疑雲」。' },
    emba: { id: 'emba', name: '在職專班', icon: '📚', desc: '政商進修履歷，最常成為學倫會檢舉與論文比對的攻擊目標。' },
    practical: { id: 'practical', name: '基層實務', icon: '🔧', desc: '實作起家無花俏學位，對方無法針對洗學歷發動攻擊！' }
  };

  const NETWORK_BACKGROUNDS = {
    tycoon: { id: 'tycoon', name: '財團商界密友', icon: '🏢', desc: '商界金脈深厚，易遭偷拍密會建商並被塞入「金流黑箱」詛咒。' },
    media: { id: 'media', name: '媒體名嘴圈', icon: '📺', desc: '政論話題人脈多，但對手可揭密名嘴金流讓你失言翻車。' },
    temple: { id: 'temple', name: '地方宮廟社團', icon: '🏮', desc: '廟口基層人脈綿密，易遭對手舉報派系不法動員。' },
    solo: { id: 'solo', name: '清廉獨行', icon: '🧭', desc: '沒有複雜政商或派系掛勾，免疫人脈針對攻擊！' }
  };

  function pickRandomKey(obj) {
    const keys = Object.keys(obj);
    return keys[Math.floor(Math.random() * keys.length)];
  }

  function rollMatchProfiles(fixedProfiles) {
    const fixed = fixedProfiles || {};
    // 政黨固定綁定：抹黑方＝藍黨、陽光方＝綠黨
    const mParty = 'blue';
    const dParty = 'green';

    const manip = Object.assign({
      party: mParty,
      family: pickRandomKey(FAMILY_BACKGROUNDS),
      education: pickRandomKey(EDUCATION_BACKGROUNDS),
      network: pickRandomKey(NETWORK_BACKGROUNDS)
    }, fixed.manipulator || {});
    manip.party = mParty;

    const def = Object.assign({
      party: dParty,
      family: pickRandomKey(FAMILY_BACKGROUNDS),
      education: pickRandomKey(EDUCATION_BACKGROUNDS),
      network: pickRandomKey(NETWORK_BACKGROUNDS)
    }, fixed.defender || {});
    def.party = dParty;

    return { manipulator: manip, defender: def };
  }

  const CARD_COATINGS = {
    hot: { id: 'hot', icon: '🔥', name: '熱搜鍍層', desc: '打出時本回合聲量倍率額外 +0.5！' },
    gold: { id: 'gold', icon: '💎', name: '黃金看板', desc: '回合結束若留在手牌中，立刻賺取 +15 參選金！' },
    glass: { id: 'glass', icon: '⚡', name: '玻璃大砲', desc: '打出後目標立場影響額外 ±1，但該卡本場消耗（Exhaust）。' }
  };

  const CURSE_CARDS = {
    CURSE_THESIS: {
      id: 'CURSE_THESIS',
      code: '詛咒-學倫',
      isCurse: true,
      exhaust: true,
      name: '論文疑雲風波',
      cost: 1,
      targetType: 'none',
      tags: ['curse'],
      description: '【💀詛咒卡】留在手牌回合結束將信任 -3、自身髒汙 +5！花費 1 AP 召開說明會即可銷毀澄清。'
    },
    CURSE_GAFFE: {
      id: 'CURSE_GAFFE',
      code: '詛咒-失言',
      isCurse: true,
      exhaust: true,
      name: '失言截圖炎上',
      cost: 1,
      targetType: 'none',
      tags: ['curse'],
      description: '【💀詛咒卡】留在手牌回合結束將信任 -3、自身髒汙 +5！花費 1 AP 公開致歉即可銷毀移除。'
    },
    CURSE_MONEY: {
      id: 'CURSE_MONEY',
      code: '詛咒-金流',
      isCurse: true,
      exhaust: true,
      name: '政治獻金黑箱質疑',
      cost: 1,
      targetType: 'none',
      tags: ['curse'],
      description: '【💀詛咒卡】留在手牌回合結束將信任 -3、自身髒汙 +5！花費 1 AP 補件申報即可銷毀移除。'
    },
    CURSE_GANG: {
      id: 'CURSE_GANG',
      code: '詛咒-前科',
      isCurse: true,
      exhaust: true,
      name: '黑道人脈側錄曝光',
      cost: 1,
      targetType: 'none',
      tags: ['curse'],
      description: '【💀詛咒卡】留在手牌回合結束將信任 -3、自身髒汙 +5！花費 1 AP 切割聲明即可銷毀移除。'
    }
  };

  const POWER_CARDS = [
    {
      id: 'PWR_FACT_LAB',
      code: '能力-查核室',
      side: 'defender',
      isPower: true,
      name: '24H 事實查核戰情室',
      cost: 2,
      targetType: 'none',
      tags: ['power', 'factcheck'],
      description: '【⚡能力 Power（本場永久）】往後每回合自動揭露 1 張軸上暗牌，且每回信任 +3！'
    },
    {
      id: 'PWR_CLEAN_FUND',
      code: '能力-小額募款',
      side: 'defender',
      isPower: true,
      name: '小額透明公開帳本',
      cost: 2,
      targetType: 'none',
      tags: ['power', 'repair'],
      description: '【⚡能力 Power（本場永久）】往後每回合自身髒汙自動 -5，並額外賺取 +12 參選金！'
    },
    {
      id: 'PWR_MEME_BOT',
      code: '能力-迷因工廠',
      side: 'manipulator',
      isPower: true,
      name: '自動迷因演算法工廠',
      cost: 2,
      targetType: 'none',
      tags: ['power', 'fog', 'hypnosis'],
      description: '【⚡能力 Power（本場永久）】往後每回合隨機 1 群 +1 懷疑霧氣，且我方開局聲量倍率 +0.25！'
    },
    {
      id: 'PWR_HOT_TOPIC',
      code: '能力-流量引擎',
      side: 'both',
      isPower: true,
      name: '演算法流量狂飆引擎',
      cost: 2,
      targetType: 'none',
      tags: ['power', 'combo'],
      description: '【⚡能力 Power（本場永久）】往後每次觸發 CHAIN 連鎖，本回合聲量倍率額外 +0.5！'
    }
  ];

  const BACKGROUND_CARDS = {
    BG_POL_1: {
      id: 'BG_POL_1',
      code: '世家-站台',
      isBgCard: true,
      bgCategory: 'family',
      name: '父執輩大老全場力挺站台',
      cost: 2,
      targetType: 'voter',
      isRally: true,
      dirtGain: 4,
      tags: ['bg', 'rally', 'policy'],
      description: '【🏛️政治世家專屬】老縣長／立委親自站台力挺！目標向我方推進 2 立場，自身髒汙 +4。'
    },
    BG_POL_2: {
      id: 'BG_POL_2',
      code: '世家-固票',
      isBgCard: true,
      bgCategory: 'family',
      name: '三代世襲組織網鐵票動員',
      cost: 1,
      targetType: 'none',
      dirtGain: 4,
      tags: ['bg', 'policy'],
      description: '【🏛️政治世家專屬】動員家族樁腳與農漁會系統！對我方最有利或最需鞏固的 2 群選民各推進 1 立場。'
    },
    BG_RICH_1: {
      id: 'BG_RICH_1',
      code: '富豪-看板海',
      isBgCard: true,
      bgCategory: 'family',
      name: '百面LED大看板＋競選物資大放送',
      cost: 1,
      targetType: 'voter',
      isRally: true,
      dirtGain: 10,
      tags: ['bg', 'bribe', 'rally'],
      description: '【💰富豪世家賄選】重金包下全城精華區看板與高價伴手禮！目標向我方推進 2 立場，自身髒汙 +10。'
    },
    BG_RICH_2: {
      id: 'BG_RICH_2',
      code: '富豪-奢華宴',
      isBgCard: true,
      bgCategory: 'family',
      name: '私募千人海鮮綁樁流水席',
      cost: 2,
      targetType: 'none',
      dirtGain: 14,
      tags: ['bg', 'bribe', 'hypnosis'],
      description: '【💰富豪世家賄選】高檔摸彩加上包車宴請！隨機 3 群選民向我方推進 1 立場，自身髒汙 +14。'
    },
    BG_GANG_1: {
      id: 'BG_GANG_1',
      code: '角頭-盯哨',
      isBgCard: true,
      bgCategory: 'family',
      name: '黑衣兄弟投開票所外巡場威嚇',
      cost: 1,
      targetType: 'voter',
      dirtGain: 12,
      oppDirtGain: 6,
      tags: ['bg', 'coercion'],
      description: '【🕶️在地角頭威嚇】使目標陷入【冷感棄權 +1】或直接倒向我方 1 立場，對手髒汙 +6、自身髒汙 +12。'
    },
    BG_GANG_2: {
      id: 'BG_GANG_2',
      code: '角頭-圍場',
      isBgCard: true,
      bgCategory: 'family',
      name: '帶隊砸場＋強迫地方樁腳封口',
      cost: 2,
      targetType: 'voter',
      dirtGain: 16,
      tags: ['bg', 'coercion', 'polarize'],
      description: '【🕶️在地角頭威嚇】目標向我方劇烈推進 2 立場、對手下回合 -1 AP、撕裂 +12、自身髒汙 +16。'
    },
    BG_ORD_1: {
      id: 'BG_ORD_1',
      code: '素人-清流',
      isBgCard: true,
      bgCategory: 'family',
      name: '菜市場徒步拜票：草根素人真實感動',
      cost: 1,
      targetType: 'voter',
      selfDirtDelta: -10,
      tags: ['bg', 'repair', 'policy'],
      description: '【🌱普通素人專屬】無權貴包袱感動基層！目標向我方推進 1 立場、信任 +5、自身髒汙 -10。'
    },
    CNT_POL: {
      id: 'CNT_POL',
      code: '反制-世家',
      isBgCard: true,
      bgCategory: 'counter_family',
      name: '世代正義：起底家族特權與世代壟斷',
      cost: 1,
      targetType: 'voter',
      oppDirtGain: 16,
      tags: ['counter', 'factcheck'],
      description: '【🎯針對政治世家】揭露對方家族占用公有地與世襲利益！對手髒汙 +16、目標朝我方移動 1 立場（塞給對手「金流黑箱」詛咒）。'
    },
    CNT_RICH: {
      id: 'CNT_RICH',
      code: '反制-富豪',
      isBgCard: true,
      bgCategory: 'counter_family',
      name: '國稅局檢舉：豪宅違建與逃漏稅查核',
      cost: 1,
      targetType: 'none',
      oppDirtGain: 20,
      tags: ['counter', 'factcheck'],
      description: '【🎯針對富豪世家】追查對方海外帳戶與農舍豪宅！對手髒汙 +20、返還 +1 AP（塞給對手「金流黑箱」詛咒）。'
    },
    CNT_GANG: {
      id: 'CNT_GANG',
      code: '反制-掃黑',
      isBgCard: true,
      bgCategory: 'counter_family',
      name: '全國掃黑連線：公開暴力側錄護選民',
      cost: 1,
      targetType: 'voter',
      oppDirtGain: 18,
      tags: ['counter', 'shield'],
      description: '【🎯針對在地角頭】替目標掛上【清醒護盾】並朝我方移動 1 立場、對手髒汙 +18（塞給對手「黑道側錄」詛咒）。'
    },
    ATK_EDU_1: {
      id: 'ATK_EDU_1',
      code: '學歷-抄襲戰',
      isBgCard: true,
      bgCategory: 'education',
      name: '逐字比對碩博士論文：高達 42% 重複率！',
      cost: 1,
      targetType: 'voter',
      oppDirtGain: 16,
      tags: ['attack', 'smear', 'factcheck'],
      description: '【🎓針對學歷資格】公開論文比對圖表震撼學界與年輕族群！對手髒汙 +16、目標推進 1 立場，並塞入「論文疑雲」詛咒！'
    },
    ATK_EDU_2: {
      id: 'ATK_EDU_2',
      code: '學歷-學倫會',
      isBgCard: true,
      bgCategory: 'education',
      name: '急召校方學倫會審查：撤銷學位危機',
      cost: 2,
      targetType: 'none',
      oppDirtGain: 22,
      tags: ['attack', 'counter'],
      description: '【🎓針對學歷資格】引爆全國學倫風波！對手髒汙 +22、隨機 1 群推進 1 立場，並塞入「論文疑雲」詛咒！'
    },
    ATK_NET_1: {
      id: 'ATK_NET_1',
      code: '人脈-密會照',
      isBgCard: true,
      bgCategory: 'network',
      name: '狗仔直擊：深夜高級招待所密會建商大亨',
      cost: 1,
      targetType: 'voter',
      oppDirtGain: 18,
      tags: ['attack', 'smear'],
      description: '【🏢針對財團人脈】曝光進出豪宅招待所畫面！對手髒汙 +18、目標推進 1 立場，塞入「金流黑箱」詛咒！'
    },
    ATK_NET_2: {
      id: 'ATK_NET_2',
      code: '人脈-名嘴鏈',
      isBgCard: true,
      bgCategory: 'network',
      name: '起底名嘴節目業配＋切出失言音檔',
      cost: 1,
      targetType: 'none',
      oppDirtGain: 16,
      tags: ['attack', 'counter'],
      description: '【📺針對媒體人脈】引爆側翼名嘴互相卸責！對手髒汙 +16、信任與撕裂波動，並塞入「失言炎上」詛咒！'
    },
    ATK_NET_3: {
      id: 'ATK_NET_3',
      code: '人脈-宮廟帳',
      isBgCard: true,
      bgCategory: 'network',
      name: '舉報香油錢與地方派系不法餐會綁樁',
      cost: 1,
      targetType: 'voter',
      oppDirtGain: 16,
      tags: ['attack', 'counter'],
      description: '【🏮針對宮廟社團】破除樁腳封閉動員！對手髒汙 +16、目標推進 1 立場，並塞入「黑道側錄」詛咒！'
    },
    CNT_CLEAN: {
      id: 'CNT_CLEAN',
      code: '清白-總澄清',
      isBgCard: true,
      bgCategory: 'cleanse',
      name: '萬頁原始資料公開：一舉銷毀抹黑疑雲',
      cost: 1,
      targetType: 'none',
      selfDirtDelta: -14,
      tags: ['repair', 'factcheck'],
      description: '【🧼緊急洗白清詛咒】立刻銷毀手牌與牌庫中所有【詛咒卡】、自身髒汙 -14、信任 +6！'
    },
    CLASH_FAM: {
      id: 'CLASH_FAM',
      code: '雙世家互咬',
      isBgCard: true,
      bgCategory: 'clash',
      name: '同背景世紀大亂鬥：你們家祖產更黑！',
      cost: 2,
      targetType: 'voter',
      oppDirtGain: 24,
      dirtGain: 8,
      tags: ['clash', 'attack', 'polarize'],
      description: '【⚔️雙方同家庭身分限定】熟門熟路互揭瘡疤！目標推進 2 立場、對手髒汙 +24、自身髒汙 +8、抽 1 牌！'
    },
    CLASH_EDU: {
      id: 'CLASH_EDU',
      code: '雙學霸公審',
      isBgCard: true,
      bgCategory: 'clash',
      name: '同級學歷論文交叉比對：學術擂台戰',
      cost: 2,
      targetType: 'none',
      oppDirtGain: 20,
      tags: ['clash', 'factcheck', 'attack'],
      description: '【⚔️雙方同學歷限定】互指對方才是抄襲慣犯！對手髒汙 +20、塞 1 張「論文疑雲」給對手，且我方聲量倍率 +0.5！'
    },
    CLASH_NET: {
      id: 'CLASH_NET',
      code: '同圈暗戰',
      isBgCard: true,
      bgCategory: 'clash',
      name: '共同人脈圈搶樁倒戈：大金主臨陣變心',
      cost: 2,
      targetType: 'voter',
      oppDirtGain: 18,
      tags: ['clash', 'rally'],
      description: '【⚔️雙方同人脈限定】從共同人脈圈撬走關鍵票源！目標強烈推進 2 立場、對手髒汙 +18 並返還 +1 AP！'
    },
    CLASH_PARTY: {
      id: 'CLASH_PARTY',
      code: '藍綠對決',
      isBgCard: true,
      bgCategory: 'clash',
      name: '藍綠基本盤總動員：意識形態決戰夜',
      cost: 2,
      targetType: 'none',
      isRally: true,
      tags: ['clash', 'rally', 'polarize'],
      description: '【💙vs💚 藍綠對壘王牌】全場 3 群選民各朝我方推進 1 立場、本回合聲量倍率 +0.5！'
    },
    INC_VILLAGE: {
      id: 'INC_VILLAGE',
      code: '現任里長資源',
      isRoleCard: true,
      roleType: 'incumbent',
      name: '里長巷口廣播＋社區共餐辦桌',
      cost: 1,
      targetType: 'voter',
      isRally: true,
      tags: ['role', 'rally'],
      description: '【👑現任里長專屬】用里長廣播與共餐鞏固長輩及基層！目標推進 2 立場並減 1 冷感。'
    },
    INC_COUNCIL: {
      id: 'INC_COUNCIL',
      code: '現任議員資源',
      isRoleCard: true,
      roleType: 'incumbent',
      name: '議員地方建議款＋議會預算杯葛',
      cost: 2,
      targetType: 'voter',
      oppDirtGain: 12,
      tags: ['role', 'policy'],
      description: '【👑現任議員專屬】握有建設配合款籌碼！目標推進 2 立場、對手髒汙 +12 並抽 1 張牌。'
    },
    INC_LEG: {
      id: 'INC_LEG',
      code: '現任立委資源',
      isRoleCard: true,
      roleType: 'incumbent',
      name: '國會質詢霸台＋中央部會資源調度',
      cost: 2,
      targetType: 'none',
      oppDirtGain: 14,
      tags: ['role', 'rally', 'coercion'],
      description: '【👑現任立委專屬】佔領全國媒體麥克風！2 群選民推進 1 立場、對手髒汙 +14、對手下回合 -1 AP！'
    }
  };

  function buildDynamicProfileCards(side, myProfile, oppProfile, isIncumbent, officeTier) {
    const cards = [];
    const notes = [];
    const my = myProfile || {};
    const opp = oppProfile || {};

    const addTpl = (tpl) => {
      if (!tpl) return;
      cards.push(Object.assign({}, tpl, { side }));
    };

    // 1. 己方出身家庭卡片
    if (my.family === 'political') {
      addTpl(BACKGROUND_CARDS.BG_POL_1);
      addTpl(BACKGROUND_CARDS.BG_POL_2);
      notes.push('🏛️ 政治世家解鎖：站台／世襲固票牌');
    } else if (my.family === 'wealthy') {
      addTpl(BACKGROUND_CARDS.BG_RICH_1);
      addTpl(BACKGROUND_CARDS.BG_RICH_2);
      notes.push('💰 富豪世家解鎖：看板海／流水席賄選牌');
    } else if (my.family === 'gang') {
      addTpl(BACKGROUND_CARDS.BG_GANG_1);
      addTpl(BACKGROUND_CARDS.BG_GANG_2);
      notes.push('🕶️ 在地角頭解鎖：盯哨／圍場威嚇牌');
    } else {
      addTpl(BACKGROUND_CARDS.BG_ORD_1);
      notes.push('🌱 普通素人體質：免疫權貴黑金針對＋信任開局 +8');
    }

    // 2. 針對對手出身／學歷／人脈（混合制：普通／實務／獨行各自免疫對應攻擊）
    if (opp.family === 'political') {
      addTpl(BACKGROUND_CARDS.CNT_POL);
      notes.push('🎯 針對對方政治世家：加入「起底家族特權」');
    } else if (opp.family === 'wealthy') {
      addTpl(BACKGROUND_CARDS.CNT_RICH);
      notes.push('🎯 針對對方富豪世家：加入「豪宅逃漏稅查核」');
    } else if (opp.family === 'gang') {
      addTpl(BACKGROUND_CARDS.CNT_GANG);
      notes.push('🎯 針對對方在地角頭：加入「全國掃黑側錄」');
    }

    if (opp.education && opp.education !== 'practical') {
      addTpl(BACKGROUND_CARDS.ATK_EDU_1);
      addTpl(BACKGROUND_CARDS.ATK_EDU_2);
      notes.push(`🎓 針對對方學歷（${EDUCATION_BACKGROUNDS[opp.education].name}）：解鎖論文抄襲／學倫檢舉`);
    }

    if (opp.network === 'tycoon') {
      addTpl(BACKGROUND_CARDS.ATK_NET_1);
      notes.push('🏢 針對對方財團人脈：解鎖密會建商偷拍');
    } else if (opp.network === 'media') {
      addTpl(BACKGROUND_CARDS.ATK_NET_2);
      notes.push('📺 針對對方媒體人脈：解鎖名嘴金流揭密');
    } else if (opp.network === 'temple') {
      addTpl(BACKGROUND_CARDS.ATK_NET_3);
      notes.push('🏮 針對對方宮廟人脈：解鎖派系餐會舉報');
    }

    // 3. 雙方剛好都有符合同身分時，額外解鎖高爆發正面互咬王牌
    if (my.family && my.family !== 'ordinary' && my.family === opp.family) {
      addTpl(BACKGROUND_CARDS.CLASH_FAM);
      notes.push('⚔️ 雙方同為權貴/角頭世家：解鎖「雙世家互咬」王牌！');
    }
    if (my.education && my.education !== 'practical' && my.education === opp.education) {
      addTpl(BACKGROUND_CARDS.CLASH_EDU);
      notes.push('⚔️ 雙方同具學位履歷：解鎖「雙學霸論文公審」王牌！');
    }
    if (my.network && my.network !== 'solo' && my.network === opp.network) {
      addTpl(BACKGROUND_CARDS.CLASH_NET);
      notes.push('⚔️ 雙方共用同人脈圈：解鎖「搶樁倒戈」王牌！');
    }

    // 4. 藍綠政黨對決王牌與清詛咒澄清卡
    if (my.party && opp.party && my.party !== opp.party) {
      addTpl(BACKGROUND_CARDS.CLASH_PARTY);
    }
    addTpl(BACKGROUND_CARDS.CNT_CLEAN);

    // 5. 現任職務階梯專屬資源牌（里長／議員／立委；市長使用既有現任市長專屬牌）
    if (isIncumbent) {
      if (officeTier === 'village') {
        addTpl(BACKGROUND_CARDS.INC_VILLAGE);
        notes.push('👑 現任里長特權：加入「里長巷口廣播＋社區共餐」');
      } else if (officeTier === 'council') {
        addTpl(BACKGROUND_CARDS.INC_COUNCIL);
        notes.push('👑 現任議員特權：加入「建議款＋預算杯葛」');
      } else if (officeTier === 'legislator') {
        addTpl(BACKGROUND_CARDS.INC_LEG);
        notes.push('👑 現任立委特權：加入「國會質詢霸台＋部會資源」');
      }
    }

    return { cards, notes };
  }

  const AI_PROFILES = [
    {
      id: 'collaborator',
      name: '黑金賄選與把柄流（候選人）',
      desc: '擅長普發兩萬空頭支票、走路工綁樁、辦證把柄與機關查水表。',
      preferredIds: ['M23', 'M24', 'M10', 'M17', 'M15', 'M11', 'IM_EXE', 'IM_LEG', 'M28']
    },
    {
      id: 'farm',
      name: '深偽醜照人身攻擊流（候選人）',
      desc: '猛攻私德抹黑與潑髒水造謠，疊高對手髒汙後用名嘴公審收割。',
      preferredIds: ['M25', 'M26', 'M27', 'M28', 'M29', 'M30', 'M20', 'M05']
    },
    {
      id: 'pink',
      name: '激憤造勢撕裂兩極流（候選人）',
      desc: '反串互咬出征、暗黑造勢晚會與潑髒水公審製造極度街頭衝突。',
      preferredIds: ['M18', 'M19', 'M04', 'M16', 'M07', 'IM_LOC', 'M29', 'M30']
    },
    {
      id: 'propaganda',
      name: '權力定調與意識形態流（候選人）',
      desc: '藉總統府/立法院強推法案、黑函移花接木與恐嚇收割大局。',
      preferredIds: ['IM_PRE', 'IM_LEG', 'M13', 'M09', 'M20', 'M27', 'M22', 'M30']
    }
  ];

  const TAIWAN_CITIES = [
    { id: 'taipei', name: '臺北市', officeTitle: '市長', regionTag: '都會樞紐', voteProfile: { office: 30, youth: 24, elder: 14, rational: 24, grassroots: 8 } },
    { id: 'new_taipei', name: '新北市', officeTitle: '市長', regionTag: '多元衛星城', voteProfile: { office: 28, youth: 23, elder: 17, rational: 18, grassroots: 14 } },
    { id: 'taoyuan', name: '桃園市', officeTitle: '市長', regionTag: '國門與青壯重鎮', voteProfile: { office: 27, youth: 28, elder: 14, rational: 18, grassroots: 13 } },
    { id: 'taichung', name: '臺中市', officeTitle: '市長', regionTag: '中台灣核心', voteProfile: { office: 24, youth: 25, elder: 16, rational: 19, grassroots: 16 } },
    { id: 'tainan', name: '臺南市', officeTitle: '市長', regionTag: '古都科技城', voteProfile: { office: 20, youth: 23, elder: 21, rational: 16, grassroots: 20 } },
    { id: 'kaohsiung', name: '高雄市', officeTitle: '市長', regionTag: '海港工業大城', voteProfile: { office: 22, youth: 22, elder: 20, rational: 15, grassroots: 21 } },
    { id: 'keelung', name: '基隆市', officeTitle: '市長', regionTag: '北台灣港灣', voteProfile: { office: 23, youth: 17, elder: 25, rational: 15, grassroots: 20 } },
    { id: 'hsinchu_city', name: '新竹市', officeTitle: '市長', regionTag: '半導體聚落', voteProfile: { office: 32, youth: 29, elder: 9, rational: 23, grassroots: 7 } },
    { id: 'chiayi_city', name: '嘉義市', officeTitle: '市長', regionTag: '雲嘉人文中心', voteProfile: { office: 19, youth: 20, elder: 24, rational: 19, grassroots: 18 } },
    { id: 'hsinchu_county', name: '新竹縣', officeTitle: '縣長', regionTag: '科技與客庄交會', voteProfile: { office: 28, youth: 24, elder: 14, rational: 16, grassroots: 18 } },
    { id: 'miaoli', name: '苗栗縣', officeTitle: '縣長', regionTag: '山海慢城', voteProfile: { office: 13, youth: 12, elder: 29, rational: 12, grassroots: 34 } },
    { id: 'changhua', name: '彰化縣', officeTitle: '縣長', regionTag: '百萬大縣農工重鎮', voteProfile: { office: 17, youth: 16, elder: 25, rational: 13, grassroots: 29 } },
    { id: 'nantou', name: '南投縣', officeTitle: '縣長', regionTag: '內陸觀光山城', voteProfile: { office: 12, youth: 13, elder: 30, rational: 13, grassroots: 32 } },
    { id: 'yunlin', name: '雲林縣', officeTitle: '縣長', regionTag: '農業大縣', voteProfile: { office: 10, youth: 11, elder: 31, rational: 10, grassroots: 38 } },
    { id: 'chiayi_county', name: '嘉義縣', officeTitle: '縣長', regionTag: '農工轉型基地', voteProfile: { office: 11, youth: 12, elder: 32, rational: 11, grassroots: 34 } },
    { id: 'pingtung', name: '屏東縣', officeTitle: '縣長', regionTag: '國境之南', voteProfile: { office: 13, youth: 15, elder: 27, rational: 13, grassroots: 32 } },
    { id: 'yilan', name: '宜蘭縣', officeTitle: '縣長', regionTag: '蘭陽平原門戶', voteProfile: { office: 16, youth: 18, elder: 24, rational: 16, grassroots: 26 } },
    { id: 'hualien', name: '花蓮縣', officeTitle: '縣長', regionTag: '東岸縱谷門戶', voteProfile: { office: 14, youth: 15, elder: 26, rational: 13, grassroots: 32 } },
    { id: 'taitung', name: '臺東縣', officeTitle: '縣長', regionTag: '南迴太平洋岸', voteProfile: { office: 12, youth: 14, elder: 27, rational: 12, grassroots: 35 } },
    { id: 'penghu', name: '澎湖縣', officeTitle: '縣長', regionTag: '海峽離島前線', voteProfile: { office: 12, youth: 13, elder: 29, rational: 13, grassroots: 33 } },
    { id: 'kinmen', name: '金門縣', officeTitle: '縣長', regionTag: '離島戰略前線', voteProfile: { office: 11, youth: 12, elder: 31, rational: 12, grassroots: 34 } },
    { id: 'lienchiang', name: '連江縣', officeTitle: '縣長', regionTag: '馬祖群島前哨', voteProfile: { office: 12, youth: 11, elder: 30, rational: 12, grassroots: 35 } }
  ];

  function generateRegionalVotes(city) {
    const keys = ['office', 'youth', 'elder', 'rational', 'grassroots'];
    const profile = (city && city.voteProfile) || {
      office: 24,
      youth: 22,
      elder: 20,
      rational: 18,
      grassroots: 16
    };
    const sortedTop2 = keys
      .slice()
      .sort((a, b) => (profile[b] || 20) - (profile[a] || 20))
      .slice(0, 2);
    const boostedKey = sortedTop2[Math.floor(Math.random() * sortedTop2.length)];

    const weights = {};
    let weightSum = 0;
    keys.forEach((k) => {
      const mult = 0.78 + Math.random() * 0.48;
      const w = (profile[k] || 20) * mult + (k === boostedKey ? 4 : 0);
      weights[k] = w;
      weightSum += w;
    });

    // 保留每群至少 6 票後，依剩餘 70 票按地區權重分配，確保總和精準 100 票
    const minFloor = 6;
    const distributable = 100 - minFloor * keys.length;
    const rawExtra = keys.map((k) => {
      const exact = (weights[k] / weightSum) * distributable;
      const base = Math.floor(exact);
      return { key: k, base, frac: exact - base, weight: weights[k] };
    });

    const votes = {};
    let allocated = minFloor * keys.length;
    rawExtra.forEach((item) => {
      votes[item.key] = minFloor + item.base;
      allocated += item.base;
    });

    const remainders = rawExtra.slice().sort((a, b) => b.frac - a.frac);
    let idx = 0;
    while (allocated < 100) {
      votes[remainders[idx % remainders.length].key] += 1;
      allocated += 1;
      idx += 1;
    }

    return votes;
  }

  const TURN_EVENTS = {
    4: {
      title: '第 4 回合固定突發事件：{city}分區跳電 40 分鐘',
      desc: '受設備故障影響局部停電！所有累積了【懷疑霧氣】的選民群體將承受額外動搖（有清醒護盾可抵擋）。'
    },
    6: {
      title: '第 6 回合局勢升溫：選前 72 小時黃金衝刺期',
      desc: '投票倒數逼近！第 6～8 回合雙方行動點上限升為 5 點，且所有投入發酵軸的新貼文都將加速直入第 2 格！'
    },
    8: {
      title: '最終第 8 回合：選前之夜最後攻防',
      desc: '本回合防禦方結束後、開票前，留在發酵軸第 2 格的貼文將進行「選前之夜最後引爆」，決定{city}{office}歸屬！'
    }
  };

  const RANDOM_NEWS_EVENTS = [
    {
      id: 'debate_cross',
      title: '📺 突發頭條：電視政見辯論收視爆表！',
      desc: '全{city}聚焦大螢幕！本回合雙方打出的「首張造勢卡」將在市政廣場引發狂熱效應，額外推動目標 ±1 立場！'
    },
    {
      id: 'viral_meme',
      title: '📱 突發頭條：深夜爆紅政治迷因洗版全網！',
      desc: '梗圖正反激辯火熱！社會撕裂度 +12，雙方立即各自額外抽 1 張戰術卡展開反擊！'
    },
    {
      id: 'kol_backfire',
      title: '🎬 突發頭條：某網紅業配金流現場翻車！',
      desc: '網友追查來源！發酵軸上自動揭露 1 張未檢驗暗牌，且本回合防禦方所有查核卡回復的信任值額外 +3！'
    },
    {
      id: 'anon_flood',
      title: '🌪️ 突發頭條：匿名爆料論壇夜間湧入大量帶風向貼文！',
      desc: '都市傳說擴散：隨機 2 個選民群體 +1 懷疑霧氣，操弄方本回合行動點上限額外 +1！'
    },
    {
      id: 'plaza_fever',
      title: '🎤 突發頭條：{city}市政廣場萬人集結嘉年華！',
      desc: '現場氣氛沸騰！本回合任何一方打出【造勢卡】皆立刻返還 +1 行動點並雙倍影響社會撕裂度！'
    },
    {
      id: 'intl_factcheck',
      title: '🛡️ 突發頭條：公民查核志工團與國際組織進駐{city}！',
      desc: '透明治理聲浪上揚：防禦方信任 +8、社會撕裂度 -10，立場最低的無護盾選民獲得免費【清醒護盾】！'
    }
  ];

  const exported = {
    TAIWAN_CITIES,
    VOTER_BLOCS,
    MANIPULATOR_CARDS,
    DEFENDER_CARDS,
    INSTITUTIONS,
    INSTITUTION_CARDS,
    ROLE_CARDS,
    PARTIES,
    FAMILY_BACKGROUNDS,
    EDUCATION_BACKGROUNDS,
    NETWORK_BACKGROUNDS,
    CARD_COATINGS,
    CURSE_CARDS,
    POWER_CARDS,
    BACKGROUND_CARDS,
    rollMatchProfiles,
    buildDynamicProfileCards,
    AI_PROFILES,
    TURN_EVENTS,
    RANDOM_NEWS_EVENTS,
    generateRegionalVotes
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.MindTug = root.MindTug || {};
  root.MindTug.CardsData = exported;
})(typeof window !== 'undefined' ? window : globalThis);
