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
      clueText: '長文前半引用真實市庫數據，結尾卻把「有條件推動」改成「無條件發放」。',
      description: '投入發酵軸第1格並立即使目標 +1 懷疑霧氣。引爆時：目標 -3 立場，信任 -8。'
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
      clueText: '',
      description: '即時生效：目標 +1 懷疑霧氣，並抽 1 張牌（替突變鋪路）。'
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
      clueText: '爆紅的影劇風格 AI 二創短片，留言區大量引導「選誰都一樣無力」。',
      description: '演算法快速推播至第2格！引爆時：目標 -2 立場（若為新世代再 +1 冷感棄權）。'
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
      clueText: '',
      description: '即時全場：上班族 -1 立場、新世代 +1 冷感棄權、長輩群組 -1 立場且 +1 懷疑霧氣。'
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
      clueText: '只比較帳面數字宣稱「幾小時內徹底失守，備戰只是白白浪費預算」。',
      description: '投入發酵軸第1格。引爆時：目標 -3 立場，防禦方信任 -10。'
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
      clueText: '實名市民附上路口施工延誤照片，抱怨市府進度與聯繫窗口太慢。',
      description: '偽裝成發酵貼文。引爆僅 -1 立場；若對手誤用【強制下架令】將觸發嚴重獵巫反彈！'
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
      clueText: '',
      description: '即時引爆全場所有選民累積的懷疑霧氣：每層霧氣 -1 立場（護盾可擋）、信任 -2 並清空霧氣。'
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
      clueText: '',
      description: '即時全場：把地方市政拉高為中央全面對立，上班族與長輩各 -1 立場，但新世代 +1 冷感棄權。'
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
      clueText: '',
      description: '即時生效：整合非對手票源與棄保造勢，目標 -2 立場（護盾可擋），且操弄方抽 1 張牌。'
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
      clueText: '',
      description: '即時生效：切入宗親與鄰里人脈，目標 -1 立場並 +1 懷疑霧氣（若為在地基層網絡再額外 -1 立場）。'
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
      clueText: '',
      description: '即時全場：激化基本盤對撞擠壓中間空間，理性派與新世代各 +1 冷感棄權、防禦方信任 -5。'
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
      description: '賦予目標【清醒護盾】（抵擋下次造謠或把柄脅迫）、清除 1 層霧氣（若目標為負立場再 +1 止血）。'
    },
    {
      id: 'D02',
      code: 'DEF-03',
      side: 'defender',
      name: 'SIFT 溯源與時間軸查核',
      cost: 1,
      targetType: 'track',
      description: '檢驗並移除軸上卡片。造謠卡則信任 +4；若驗出為正常市民誘餌則轉為安撫：目標 +1 立場、信任 +6！'
    },
    {
      id: 'D03',
      code: 'DEF-01',
      side: 'defender',
      name: '快速事實查核圖卡',
      cost: 1,
      targetType: 'track',
      description: '拆除軸上的造謠卡並使信任 +3；若誤點正常市民誘餌則無效且信任 -3。'
    },
    {
      id: 'D04',
      code: 'DEF-04',
      side: 'defender',
      name: 'CIB 協同與金流揭露',
      cost: 2,
      targetType: 'none',
      description: '即時全場：自動拆除最危險的造謠貼文（無造謠亦可使用並揭露誘餌）、抽 1 牌、全場清 1 層霧氣並信任 +6。'
    },
    {
      id: 'D05',
      code: 'DEF-06',
      side: 'defender',
      name: '科學常識與統計闢謠',
      cost: 2,
      targetType: 'voter',
      description: '清空目標所有懷疑霧氣並 +1 立場（負立場時額外 +1；信任存摺 >= 75 再額外 +1）。'
    },
    {
      id: 'D06',
      code: 'DEF-08',
      side: 'defender',
      name: '透明財政與完整簡報',
      cost: 2,
      targetType: 'none',
      description: '防禦信任 +8，最多 2 個立場 <= 0 的選民群體 +1 立場（信任 < 30 時僅能拉動 1 個群體）。'
    },
    {
      id: 'D07',
      code: 'DEF-07',
      side: 'defender',
      name: '溫和跨世代親友對話',
      cost: 1,
      targetType: 'voter',
      description: '移除目標 1 層冷感棄權與 1 層霧氣，並 +1 立場（對長輩群組再額外 +1 立場）。'
    },
    {
      id: 'D08',
      code: 'DEF-10 自律',
      side: 'defender',
      name: '二不二要自律更正',
      cost: 1,
      targetType: 'none',
      description: '信任 +10、中間理性派 +1 立場，並替目前棄權最嚴重之群體減少 1 層冷感棄權。'
    },
    {
      id: 'D09',
      code: 'DEF-13',
      side: 'defender',
      name: '跨境防詐與吹哨保護',
      cost: 2,
      targetType: 'voter',
      description: '解除目標【受脅迫節點】並賦予【清醒護盾】且信任 +6；若無受脅迫則貼盾並 +1 立場。'
    },
    {
      id: 'D10',
      code: '正面治理',
      side: 'defender',
      name: '有感政見與公民對話',
      cost: 2,
      targetType: 'voter',
      description: '目標 +1 立場；若我方信任存摺 >= 75，再額外 +1 立場。'
    },
    {
      id: 'D11',
      code: 'DEF-09',
      side: 'defender',
      name: '基礎設施備援與演練',
      cost: 2,
      targetType: 'none',
      description: '替立場最低的無護盾群體貼上【清醒護盾】，並清除全場最多 2 個群體各 1 層霧氣。'
    },
    {
      id: 'D12',
      code: 'DEF-10 管制',
      side: 'defender',
      name: '緊急強制下架令',
      cost: 1,
      targetType: 'track',
      description: '無條件拆除任一軸上卡片，但信任 -8；【警告】若誤拆正常市民誘餌，將觸發獵巫反彈！'
    },
    {
      id: 'D13',
      code: '選戰-正面洋流',
      side: 'defender',
      name: '跨區正面願景「洋流」串聯',
      cost: 2,
      targetType: 'none',
      description: '淡化對立口水戰、主打城市治理共鳴：上班族與新世代各 +1 立場，防禦方信任 +6。'
    },
    {
      id: 'D14',
      code: '選戰-基層陸戰',
      side: 'defender',
      name: '宮廟與鄰里密集陸戰深耕',
      cost: 2,
      targetType: 'none',
      description: '主帥深入鄉鎮修補基層心結：在地基層網絡與長輩群組各 +1 立場，並各清 1 層懷疑霧氣。'
    },
    {
      id: 'D15',
      code: '選戰-精準協調',
      side: 'defender',
      name: '精準集中提名與聯防協調',
      cost: 1,
      targetType: 'none',
      description: '事前協調不互打、集中戰力避免分票：立刻抽 2 張牌並使防禦方信任 +4。'
    },
    {
      id: 'D16',
      code: '選戰-庶民監督',
      side: 'defender',
      name: '庶民防腐劑：交通與兒少政見',
      cost: 1,
      targetType: 'voter',
      description: '聚焦具體民生監督：移除目標 1 層冷感棄權、+1 立場、信任 +4（對理性派或上班族再 +1 立場）。'
    }
  ];

  const AI_PROFILES = [
    {
      id: 'collaborator',
      name: '在地協力滲透流',
      desc: '擅長使用境外辦證把柄（ATK-17）、派系拔樁、養號鋪霧氣與誘餌陷阱。',
      preferredIds: ['M10', 'M15', 'M03', 'M11', 'M12', 'M01', 'M08']
    },
    {
      id: 'farm',
      name: '商業內容農場流',
      desc: '高頻率投放幽靈民調、七分真三分假與合縱棄保造勢搶占風向。',
      preferredIds: ['M05', 'M14', 'M01', 'M02', 'M06', 'M09']
    },
    {
      id: 'pink',
      name: '短影音與兩極棄權流',
      desc: '主攻新世代軟滲透、兩極排擠與虛無棄權誘導，試圖壓低防禦方投票率。',
      preferredIds: ['M04', 'M16', 'M07', 'M08', 'M11', 'M03']
    },
    {
      id: 'propaganda',
      name: '全國化對抗外宣流',
      desc: '主打全國意識形態對決、失敗主義恐嚇與認知突變全面收割。',
      preferredIds: ['M13', 'M09', 'M06', 'M12', 'M02', 'M07']
    }
  ];

  const TAIWAN_CITIES = [
    { id: 'taipei', name: '臺北市', officeTitle: '市長', regionTag: '都會樞紐' },
    { id: 'new_taipei', name: '新北市', officeTitle: '市長', regionTag: '多元衛星城' },
    { id: 'taoyuan', name: '桃園市', officeTitle: '市長', regionTag: '國門與青壯重鎮' },
    { id: 'taichung', name: '臺中市', officeTitle: '市長', regionTag: '中台灣核心' },
    { id: 'tainan', name: '臺南市', officeTitle: '市長', regionTag: '古都科技城' },
    { id: 'kaohsiung', name: '高雄市', officeTitle: '市長', regionTag: '海港工業大城' },
    { id: 'keelung', name: '基隆市', officeTitle: '市長', regionTag: '北台灣港灣' },
    { id: 'hsinchu_city', name: '新竹市', officeTitle: '市長', regionTag: '半導體聚落' },
    { id: 'chiayi_city', name: '嘉義市', officeTitle: '市長', regionTag: '雲嘉人文中心' },
    { id: 'hsinchu_county', name: '新竹縣', officeTitle: '縣長', regionTag: '科技與客庄交會' },
    { id: 'miaoli', name: '苗栗縣', officeTitle: '縣長', regionTag: '山海慢城' },
    { id: 'changhua', name: '彰化縣', officeTitle: '縣長', regionTag: '百萬大縣農工重鎮' },
    { id: 'nantou', name: '南投縣', officeTitle: '縣長', regionTag: '內陸觀光山城' },
    { id: 'yunlin', name: '雲林縣', officeTitle: '縣長', regionTag: '農業大縣' },
    { id: 'chiayi_county', name: '嘉義縣', officeTitle: '縣長', regionTag: '農工轉型基地' },
    { id: 'pingtung', name: '屏東縣', officeTitle: '縣長', regionTag: '國境之南' },
    { id: 'yilan', name: '宜蘭縣', officeTitle: '縣長', regionTag: '蘭陽平原門戶' },
    { id: 'hualien', name: '花蓮縣', officeTitle: '縣長', regionTag: '東岸縱谷門戶' },
    { id: 'taitung', name: '臺東縣', officeTitle: '縣長', regionTag: '南迴太平洋岸' },
    { id: 'penghu', name: '澎湖縣', officeTitle: '縣長', regionTag: '海峽離島前線' },
    { id: 'kinmen', name: '金門縣', officeTitle: '縣長', regionTag: '離島戰略前線' },
    { id: 'lienchiang', name: '連江縣', officeTitle: '縣長', regionTag: '馬祖群島前哨' }
  ];

  const TURN_EVENTS = {
    4: {
      title: '第 4 回合突發事件：{city}分區跳電 40 分鐘',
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

  const exported = {
    TAIWAN_CITIES,
    VOTER_BLOCS,
    MANIPULATOR_CARDS,
    DEFENDER_CARDS,
    AI_PROFILES,
    TURN_EVENTS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.MindTug = root.MindTug || {};
  root.MindTug.CardsData = exported;
})(typeof window !== 'undefined' ? window : globalThis);
