/**
 * 炸金花游戏
 * 单机版：玩家 vs 2个AI对手
 */

// ========== 牌型常量 ==========
const HAND_RANKS = {
  SANPAI: 0,    // 散牌
  DUIZI: 1,     // 对子
  SHUNZI: 2,    // 顺子
  TONGHUA: 3,   // 同花
  TONGHUASHUN: 4, // 同花顺
  BAOZI: 5      // 豹子
};

const HAND_NAMES = ['散牌', '对子', '顺子', '同花', '同花顺', '豹子'];

// 花色符号
const SUIT_SYMBOLS = ['♠', '♥', '♣', '♦'];
const SUIT_COLORS = ['#333', '#e60039', '#333', '#e60039'];
const RANK_NAMES = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

Page({
  data: {
    // 游戏状态: waiting, playing, showdown, gameOver
    gameState: 'waiting',
    // 玩家数据
    players: [],
    // 当前回合
    currentPlayer: -1,
    // 底池
    pot: 0,
    // 当前下注额
    currentBet: 0,
    // 最小下注
    minBet: 10,
    // 玩家手牌是否可见
    playerCards: [],
    // 已看牌
    hasLooked: false,
    // 操作日志
    logs: [],
    // 比牌目标选择
    showCompareSelect: false,
    // 筹码动画
    chipAnimation: '',
    // 当前玩家索引
    myIndex: 0,
    // 倒计时
    countdown: 0
  },

  timer: null,
  countdownTimer: null,

  onLoad() {
    this.initGame();
  },

  onUnload() {
    this.clearTimers();
  },

  /** 初始化游戏 */
  initGame() {
    const players = [
      { id: 0, name: '你', chips: 1000, cards: [], folded: false, looked: false, isAI: false, bet: 0, totalBet: 0 },
      { id: 1, name: '电脑A', chips: 1000, cards: [], folded: false, looked: false, isAI: true, bet: 0, totalBet: 0 },
      { id: 2, name: '电脑B', chips: 1000, cards: [], folded: false, looked: false, isAI: true, bet: 0, totalBet: 0 }
    ];
    this.setData({
      players,
      gameState: 'waiting',
      pot: 0,
      currentBet: 0,
      logs: [],
      playerCards: [],
      hasLooked: false,
      showCompareSelect: false
    });
  },

  /** 开始新一轮 */
  startRound() {
    const { players, minBet } = this.data;
    // 检查存活玩家
    const alive = players.filter(p => p.chips > 0);
    if (alive.length < 2) {
      this.setData({ gameState: 'gameOver' });
      this.addLog('游戏结束！');
      return;
    }

    // 重置玩家状态
    const newPlayers = players.map(p => ({
      ...p,
      cards: [],
      folded: p.chips <= 0,
      looked: false,
      bet: 0,
      totalBet: 0
    }));

    // 创建并洗牌
    const deck = this.createDeck();
    this.shuffleDeck(deck);

    // 发牌
    newPlayers.forEach(p => {
      if (!p.folded) {
        p.cards = [deck.pop(), deck.pop(), deck.pop()];
      }
    });

    // 扣底注
    let pot = 0;
    newPlayers.forEach(p => {
      if (!p.folded) {
        const ante = Math.min(minBet, p.chips);
        p.chips -= ante;
        p.bet = ante;
        p.totalBet = ante;
        pot += ante;
      }
    });

    // 找第一个未弃牌的玩家
    const firstPlayer = newPlayers.findIndex(p => !p.folded);

    this.setData({
      players: newPlayers,
      pot,
      currentBet: minBet,
      currentPlayer: firstPlayer,
      gameState: 'playing',
      playerCards: [
        { rank: '', suit: '', show: false },
        { rank: '', suit: '', show: false },
        { rank: '', suit: '', show: false }
      ],
      hasLooked: false,
      logs: [],
      showCompareSelect: false
    });

    this.addLog('新一局开始，每人底注 ' + minBet);
    this.startTurn();
  },

  /** 创建一副牌 */
  createDeck() {
    const deck = [];
    for (let suit = 0; suit < 4; suit++) {
      for (let rank = 2; rank <= 14; rank++) {
        deck.push({ rank, suit });
      }
    }
    return deck;
  },

  /** 洗牌 */
  shuffleDeck(deck) {
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  },

  /** 回合开始 */
  startTurn() {
    const { currentPlayer, players, gameState } = this.data;
    if (gameState !== 'playing') return;

    const player = players[currentPlayer];
    if (!player || player.folded) {
      this.nextTurn();
      return;
    }

    // 检查是否只剩一人
    const alive = players.filter(p => !p.folded);
    if (alive.length === 1) {
      this.winRound(alive[0]);
      return;
    }

    if (player.isAI) {
      // AI 思考延迟
      this.setData({ countdown: 5 });
      this.countdownTimer = setInterval(() => {
        let { countdown } = this.data;
        countdown--;
        if (countdown <= 0) {
          clearInterval(this.countdownTimer);
          this.aiAction();
        } else {
          this.setData({ countdown });
        }
      }, 1000);
    } else {
      // 玩家回合，重置倒计时
      this.setData({ countdown: 15 });
      this.countdownTimer = setInterval(() => {
        let { countdown } = this.data;
        countdown--;
        if (countdown <= 0) {
          clearInterval(this.countdownTimer);
          // 超时自动弃牌
          this.playerFold();
        } else {
          this.setData({ countdown });
        }
      }, 1000);
    }
  },

  /** AI行动 */
  aiAction() {
    const { currentPlayer, players, currentBet, pot } = this.data;
    const player = players[currentPlayer];
    if (!player || player.folded) {
      this.nextTurn();
      return;
    }

    // AI决策逻辑
    const handResult = this.evaluateHand(player.cards);
    const handRank = handResult.rank;
    const diff = currentBet - player.bet;
    const canAfford = player.chips >= diff;

    let action = '';

    if (!player.looked) {
      // 闷牌状态
      const rand = Math.random();
      if (rand < 0.15) {
        // 15% 概率看牌
        action = 'look';
      } else if (rand < 0.85 && canAfford) {
        // 70% 概率跟注（闷牌是双倍）
        action = 'call_men';
      } else if (rand < 0.95 && canAfford && player.chips >= diff * 2) {
        // 10% 概率加注
        action = 'raise_men';
      } else {
        action = 'fold';
      }
    } else {
      // 已看牌
      const rand = Math.random();
      if (handRank >= HAND_RANKS.TONGHUA) {
        // 好牌：积极加注
        if (rand < 0.6 && canAfford) action = 'raise';
        else if (canAfford) action = 'call';
        else action = 'fold';
      } else if (handRank >= HAND_RANKS.DUIZI) {
        // 中等牌：跟注为主
        if (rand < 0.1 && canAfford) action = 'raise';
        else if (rand < 0.7 && canAfford) action = 'call';
        else if (rand < 0.85) action = 'compare';
        else action = 'fold';
      } else {
        // 弱牌
        if (rand < 0.3 && canAfford) action = 'call';
        else if (rand < 0.5) action = 'compare';
        else action = 'fold';
      }
    }

    switch (action) {
      case 'look':
        this.aiLook();
        break;
      case 'call':
        this.aiCall();
        break;
      case 'call_men':
        this.aiCallMen();
        break;
      case 'raise':
        this.aiRaise();
        break;
      case 'raise_men':
        this.aiRaiseMen();
        break;
      case 'compare':
        this.aiCompare();
        break;
      case 'fold':
      default:
        this.playerFold();
        break;
    }
  },

  aiLook() {
    const { currentPlayer, players } = this.data;
    const newPlayers = [...players];
    newPlayers[currentPlayer].looked = true;
    this.setData({ players: newPlayers });
    this.addLog(newPlayers[currentPlayer].name + ' 看了牌');
    // 看完牌后继续行动
    setTimeout(() => this.aiAction(), 800);
  },

  aiCall() {
    const { currentPlayer, players, currentBet, pot } = this.data;
    const player = players[currentPlayer];
    const diff = currentBet - player.bet;
    const amount = Math.min(diff, player.chips);

    const newPlayers = [...players];
    newPlayers[currentPlayer].chips -= amount;
    newPlayers[currentPlayer].bet += amount;
    newPlayers[currentPlayer].totalBet += amount;

    this.setData({
      players: newPlayers,
      pot: pot + amount
    });
    this.addLog(player.name + ' 跟注 ' + amount);
    this.nextTurn();
  },

  aiCallMen() {
    const { currentPlayer, players, currentBet, pot, minBet } = this.data;
    const player = players[currentPlayer];
    // 闷牌跟注是当前下注额的2倍
    const amount = Math.min(currentBet * 2 - player.bet, player.chips);

    const newPlayers = [...players];
    newPlayers[currentPlayer].chips -= amount;
    newPlayers[currentPlayer].bet += amount;
    newPlayers[currentPlayer].totalBet += amount;

    this.setData({
      players: newPlayers,
      pot: pot + amount
    });
    this.addLog(player.name + ' 闷跟 ' + amount);
    this.nextTurn();
  },

  aiRaise() {
    const { currentPlayer, players, currentBet, pot, minBet } = this.data;
    const player = players[currentPlayer];
    const newBet = currentBet + minBet;
    const diff = newBet - player.bet;
    const amount = Math.min(diff, player.chips);

    const newPlayers = [...players];
    newPlayers[currentPlayer].chips -= amount;
    newPlayers[currentPlayer].bet += amount;
    newPlayers[currentPlayer].totalBet += amount;

    this.setData({
      players: newPlayers,
      pot: pot + amount,
      currentBet: newBet
    });
    this.addLog(player.name + ' 加注到 ' + newBet);
    this.nextTurn();
  },

  aiRaiseMen() {
    const { currentPlayer, players, currentBet, pot, minBet } = this.data;
    const player = players[currentPlayer];
    const newBet = currentBet + minBet * 2;
    const amount = Math.min(newBet * 2 - player.bet, player.chips);

    const newPlayers = [...players];
    newPlayers[currentPlayer].chips -= amount;
    newPlayers[currentPlayer].bet += amount;
    newPlayers[currentPlayer].totalBet += amount;

    this.setData({
      players: newPlayers,
      pot: pot + amount,
      currentBet: newBet * 2
    });
    this.addLog(player.name + ' 闷加到 ' + newBet * 2);
    this.nextTurn();
  },

  aiCompare() {
    const { currentPlayer, players } = this.data;
    const player = players[currentPlayer];
    // 随机选一个未弃牌的对手比牌
    const targets = players.filter(p => !p.folded && p.id !== player.id);
    if (targets.length === 0) {
      this.nextTurn();
      return;
    }
    const target = targets[Math.floor(Math.random() * targets.length)];
    this.doCompare(player.id, target.id);
  },

  /** 下一回合 */
  nextTurn() {
    const { players, currentPlayer } = this.data;
    clearInterval(this.countdownTimer);

    // 检查是否只剩一人
    const alive = players.filter(p => !p.folded);
    if (alive.length <= 1) {
      if (alive.length === 1) this.winRound(alive[0]);
      return;
    }

    // 找下一个未弃牌的玩家
    let next = currentPlayer;
    let attempts = 0;
    do {
      next = (next + 1) % players.length;
      attempts++;
    } while (players[next].folded && attempts < players.length);

    // 检查是否所有人都跟注到同一金额（一轮下注结束）
    const allMatched = alive.every(p => p.bet === alive[0].bet);
    if (allMatched) {
      // 新一轮下注，重置bet
      const newPlayers = [...players];
      newPlayers.forEach(p => { p.bet = 0; });
      this.setData({ players: newPlayers });
    }

    this.setData({ currentPlayer: next });
    setTimeout(() => this.startTurn(), 300);
  },

  /** 玩家看牌 */
  playerLook() {
    const { players, myIndex, gameState, currentPlayer } = this.data;
    if (gameState !== 'playing' || currentPlayer !== myIndex || players[myIndex].folded) return;

    const newPlayers = [...players];
    newPlayers[myIndex].looked = true;

    const cards = newPlayers[myIndex].cards;
    const playerCards = cards.map(c => ({
      rank: RANK_NAMES[c.rank],
      suit: SUIT_SYMBOLS[c.suit],
      color: SUIT_COLORS[c.suit],
      show: true
    }));

    this.setData({
      players: newPlayers,
      playerCards,
      hasLooked: true
    });
    this.addLog('你看了牌');
  },

  /** 玩家跟注 */
  playerCall() {
    const { players, myIndex, currentBet, pot, hasLooked, currentPlayer } = this.data;
    if (currentPlayer !== myIndex) return;
    const player = players[myIndex];
    if (player.folded) return;

    const diff = currentBet - player.bet;
    const amount = Math.min(hasLooked ? diff : diff * 2, player.chips);

    const newPlayers = [...players];
    newPlayers[myIndex].chips -= amount;
    newPlayers[myIndex].bet += amount;
    newPlayers[myIndex].totalBet += amount;

    this.setData({
      players: newPlayers,
      pot: pot + amount
    });
    this.addLog('你' + (hasLooked ? '跟注' : '闷跟') + ' ' + amount);
    this.nextTurn();
  },

  /** 玩家加注 */
  playerRaise() {
    const { players, myIndex, currentBet, pot, minBet, hasLooked, currentPlayer } = this.data;
    if (currentPlayer !== myIndex) return;
    const player = players[myIndex];
    if (player.folded) return;

    const raiseAmount = hasLooked ? minBet : minBet * 2;
    const newBet = currentBet + raiseAmount;
    const diff = newBet - player.bet;
    const amount = Math.min(diff, player.chips);

    const newPlayers = [...players];
    newPlayers[myIndex].chips -= amount;
    newPlayers[myIndex].bet += amount;
    newPlayers[myIndex].totalBet += amount;

    this.setData({
      players: newPlayers,
      pot: pot + amount,
      currentBet: newBet
    });
    this.addLog('你' + (hasLooked ? '加注到' : '闷加到') + ' ' + newBet);
    this.nextTurn();
  },

  /** 弃牌（玩家或AI） */
  playerFold() {
    const { players, gameState, currentPlayer } = this.data;
    if (gameState !== 'playing') return;

    const newPlayers = [...players];
    newPlayers[currentPlayer].folded = true;

    this.setData({ players: newPlayers });
    this.addLog(newPlayers[currentPlayer].name + ' 弃牌');

    // 检查是否只剩一人
    const alive = newPlayers.filter(p => !p.folded);
    if (alive.length === 1) {
      this.winRound(alive[0]);
    } else {
      this.nextTurn();
    }
  },

  /** 显示比牌选择 */
  showCompare() {
    const { players, myIndex, currentPlayer } = this.data;
    if (currentPlayer !== myIndex) return;
    this.setData({ showCompareSelect: true });
  },

  /** 玩家选择比牌目标 */
  onCompareSelect(e) {
    const targetId = e.currentTarget.dataset.id;
    const { myIndex } = this.data;
    this.setData({ showCompareSelect: false });
    this.doCompare(myIndex, targetId);
  },

  /** 执行比牌 */
  doCompare(id1, id2) {
    const { players, currentBet, pot, minBet } = this.data;
    const p1 = players[id1];
    const p2 = players[id2];

    if (p1.folded || p2.folded) return;

    // 比牌需要下注
    const diff = currentBet - p1.bet;
    const amount = Math.min(diff, p1.chips);

    const newPlayers = [...players];
    newPlayers[id1].chips -= amount;
    newPlayers[id1].bet += amount;
    newPlayers[id1].totalBet += amount;

    const hand1 = this.evaluateHand(p1.cards);
    const hand2 = this.evaluateHand(p2.cards);
    const result = this.compareHands(hand1, hand2, p1.cards, p2.cards);

    let loserId;
    if (result > 0) {
      loserId = id2;
    } else {
      loserId = id1;
    }

    newPlayers[loserId].folded = true;

    this.setData({
      players: newPlayers,
      pot: pot + amount
    });

    const winnerName = loserId === id1 ? p2.name : p1.name;
    const loserName = newPlayers[loserId].name;
    this.addLog(p1.name + ' 与 ' + p2.name + ' 比牌，' + loserName + ' 输了');

    // 检查是否只剩一人
    const alive = newPlayers.filter(p => !p.folded);
    if (alive.length === 1) {
      this.winRound(alive[0]);
    } else {
      this.nextTurn();
    }
  },

  /** 取消比牌 */
  cancelCompare() {
    this.setData({ showCompareSelect: false });
  },

  /** 赢得本轮 */
  winRound(winner) {
    const { players, pot } = this.data;
    const newPlayers = [...players];
    const winnerIdx = newPlayers.findIndex(p => p.id === winner.id);
    newPlayers[winnerIdx].chips += pot;

    // 为AI格式化手牌用于显示
    newPlayers.forEach(p => {
      if (p.isAI && p.cards.length > 0) {
        p.displayCards = p.cards.map(c => ({
          rank: c.rank === 14 ? 'A' : c.rank === 13 ? 'K' : c.rank === 12 ? 'Q' : c.rank === 11 ? 'J' : '' + c.rank,
          suit: SUIT_SYMBOLS[c.suit],
          color: SUIT_COLORS[c.suit]
        }));
      }
    });

    // 显示玩家的牌
    const myCards = newPlayers[0].cards;
    const playerCards = myCards.length > 0 ? myCards.map(c => ({
      rank: RANK_NAMES[c.rank],
      suit: SUIT_SYMBOLS[c.suit],
      color: SUIT_COLORS[c.suit],
      show: true
    })) : [
      { rank: '', suit: '', show: false },
      { rank: '', suit: '', show: false },
      { rank: '', suit: '', show: false }
    ];

    this.setData({
      players: newPlayers,
      gameState: 'showdown',
      playerCards,
      pot: 0
    });

    const hand = this.evaluateHand(winner.cards);
    this.addLog(winner.name + ' 赢得 ' + pot + ' 筹码！牌型：' + HAND_NAMES[hand.rank]);

    clearInterval(this.countdownTimer);
  },

  /** 评估手牌 */
  evaluateHand(cards) {
    if (!cards || cards.length !== 3) return { rank: -1, value: 0 };

    const ranks = cards.map(c => c.rank).sort((a, b) => a - b);
    const suits = cards.map(c => c.suit);

    const isFlush = suits[0] === suits[1] && suits[1] === suits[2];
    const isStraight = this.isStraight(ranks);
    const isPair = ranks[0] === ranks[1] || ranks[1] === ranks[2];
    const isBaozi = ranks[0] === ranks[1] && ranks[1] === ranks[2];

    // 特殊规则：235同花吃豹子
    const is235Flush = isFlush && ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 5;

    let rank, value;

    if (isBaozi) {
      rank = HAND_RANKS.BAOZI;
      value = ranks[0] * 100;
    } else if (isFlush && isStraight) {
      rank = HAND_RANKS.TONGHUASHUN;
      value = ranks[2] * 100 + ranks[1];
    } else if (isFlush) {
      rank = HAND_RANKS.TONGHUA;
      value = ranks[2] * 10000 + ranks[1] * 100 + ranks[0];
    } else if (isStraight) {
      rank = HAND_RANKS.SHUNZI;
      value = ranks[2] * 100 + ranks[1];
    } else if (isPair) {
      rank = HAND_RANKS.DUIZI;
      // 对子的值：对子的rank * 100 + 单牌
      if (ranks[0] === ranks[1]) {
        value = ranks[0] * 100 + ranks[2];
      } else {
        value = ranks[1] * 100 + ranks[0];
      }
    } else {
      rank = HAND_RANKS.SANPAI;
      value = ranks[2] * 10000 + ranks[1] * 100 + ranks[0];
    }

    return { rank, value, is235Flush };
  },

  /** 判断是否顺子 */
  isStraight(sortedRanks) {
    // 普通顺子
    if (sortedRanks[2] - sortedRanks[1] === 1 && sortedRanks[1] - sortedRanks[0] === 1) {
      return true;
    }
    // A23 顺子
    if (sortedRanks[0] === 2 && sortedRanks[1] === 3 && sortedRanks[2] === 14) {
      return true;
    }
    return false;
  },

  /** 比较两手牌 */
  compareHands(hand1, hand2, cards1, cards2) {
    // 特殊规则：235同花吃豹子
    if (hand1.is235Flush && hand2.rank === HAND_RANKS.BAOZI) return 1;
    if (hand2.is235Flush && hand1.rank === HAND_RANKS.BAOZI) return -1;

    if (hand1.rank !== hand2.rank) return hand1.rank - hand2.rank;
    return hand1.value - hand2.value;
  },

  /** 获取牌面显示 */
  getCardDisplay(card) {
    return {
      rank: RANK_NAMES[card.rank],
      suit: SUIT_SYMBOLS[card.suit],
      color: SUIT_COLORS[card.suit]
    };
  },

  /** 添加日志 */
  addLog(msg) {
    const { logs } = this.data;
    const newLogs = [...logs, msg].slice(-8);
    this.setData({ logs: newLogs });
  },

  /** 下一局 */
  nextRound() {
    this.startRound();
  },

  /** 重新开始 */
  restart() {
    this.clearTimers();
    this.initGame();
  },

  clearTimers() {
    if (this.timer) clearInterval(this.timer);
    if (this.countdownTimer) clearInterval(this.countdownTimer);
  }
});