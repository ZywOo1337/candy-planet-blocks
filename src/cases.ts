import type { Block, GridGoal, GridScene, SensorCondition } from './engine2d.ts';

export type ChapterId = 'sequence' | 'loop' | 'sensor' | 'mastery';
export type BlockUnlock = 'basic' | 'jump' | 'sensor' | 'full';

export interface StoryLine {
  speaker: 'owl' | 'rover' | 'villager';
  name: string;
  text: string;
}

export interface IslandCase {
  id: string;
  chapter: ChapterId;
  chapterLabel: string;
  title: string;
  landmark: string;
  badge: string;
  unlock: BlockUnlock;
  parBlocks: number;
  pin: { x: number; y: number };
  goalText: string;
  observation?: string;
  hintIdea: string;
  intro: StoryLine[];
  epilogue: StoryLine[];
  sceneName: string;
  scene: GridScene;
  goal: GridGoal;
  alternate?: { name: string; scene: GridScene; goal: GridGoal };
  starter: Block[];
  solution: Block[];
  custom?: boolean;
  verificationNotes?: string[];
}

const mv = (id: string, distance = 1): Block => ({ id, kind: 'move', distance });
const jmp = (id: string): Block => ({ id, kind: 'jump' });
const tl = (id: string): Block => ({ id, kind: 'turn', direction: 'left' });
const tr = (id: string): Block => ({ id, kind: 'turn', direction: 'right' });
const lt = (id: string): Block => ({ id, kind: 'light' });
const col = (id: string): Block => ({ id, kind: 'collect' });
const rep = (id: string, count: number, body: Block[]): Block => ({ id, kind: 'repeat', count, body });
const iff = (id: string, condition: SensorCondition, yes: Block[], no: Block[] | null = null): Block => ({
  id, kind: 'if', condition, yes, no,
});

export const storyCases: IslandCase[] = [
  {
    id: 'harbor-beacon',
    chapter: 'sequence',
    chapterLabel: '第一章 · 启航训练',
    title: '第一盏信号灯',
    landmark: '晨曦信号港',
    badge: '信号启航章',
    unlock: 'basic',
    parBlocks: 2,
    pin: { x: 16, y: 72 },
    goalText: '走到信号塔下，点亮星光灯。',
    observation: '数数信号塔在布丁前面第几格？',
    hintIdea: '前进 3 格，点亮星光灯',
    intro: [
      { speaker: 'owl', name: '星宝队长', text: '糖果星球的港口暗下来啦，陪布丁点亮第一盏信号灯吧！' },
    ],
    epilogue: [
      { speaker: 'rover', name: '布丁', text: '灯亮啦！我们可以出发探险咯！' },
    ],
    sceneName: '晨曦糖果港',
    scene: {
      cols: 5,
      rows: 4,
      start: { x: 0, y: 2, dir: 'E' },
      tiles: [
        { x: 1, y: 1, rock: true }, { x: 2, y: 1, rock: true }, { x: 3, y: 1, rock: true },
        { x: 3, y: 2, lamp: true, goal: true },
        { x: 1, y: 3, rock: true }, { x: 2, y: 3, rock: true },
      ],
    },
    goal: { lit: ['3,2'] },
    starter: [],
    solution: [mv('hb-m', 3), lt('hb-l')],
  },
  {
    id: 'coral-corner',
    chapter: 'sequence',
    chapterLabel: '第一章 · 启航训练',
    title: '拐角捡糖果星',
    landmark: '弯弯珊瑚湾',
    badge: '转向导航章',
    unlock: 'basic',
    parBlocks: 4,
    pin: { x: 31, y: 84 },
    goalText: '拐个弯，去捡发光的糖果星。',
    observation: '布丁面朝右，往哪边转才朝上？',
    hintIdea: '前进 2 格，左转，前进 2 格，收集糖果星',
    intro: [
      { speaker: 'villager', name: '泡泡精灵', text: '发光糖果星在珊瑚礁上面，快拐弯去捡吧！' },
    ],
    epilogue: [
      { speaker: 'villager', name: '泡泡精灵', text: '糖果星拿到啦！' },
    ],
    sceneName: '珊瑚泡泡浅滩',
    scene: {
      cols: 5,
      rows: 5,
      start: { x: 1, y: 3, dir: 'E' },
      tiles: [
        { x: 2, y: 2, rock: true },
        { x: 4, y: 3, rock: true },
        { x: 3, y: 1, star: true, goal: true },
        { x: 1, y: 1, rock: true },
      ],
    },
    goal: { collected: ['3,1'] },
    starter: [],
    solution: [mv('cc-m1', 2), tl('cc-tl'), mv('cc-m2', 2), col('cc-col')],
  },
  {
    id: 'puddle-bridge',
    chapter: 'sequence',
    chapterLabel: '第一章 · 启航训练',
    title: '连跨果冻池',
    landmark: '果冻池浮桥',
    badge: '果冻跳跃章',
    unlock: 'jump',
    parBlocks: 4,
    pin: { x: 53, y: 78 },
    goalText: '跳过果冻池，点亮灯再摘糖果星。',
    observation: '「跳过果冻池」一次跨 2 格。',
    hintIdea: '跳过果冻池，点亮星光灯，跳过果冻池，收集糖果星',
    intro: [
      { speaker: 'rover', name: '布丁', text: '桥上有果冻池，试试「跳过果冻池」！' },
    ],
    epilogue: [
      { speaker: 'owl', name: '星宝队长', text: '跳得又稳又准！' },
    ],
    sceneName: '果冻浮桥',
    scene: {
      cols: 6,
      rows: 4,
      start: { x: 0, y: 2, dir: 'E' },
      tiles: [
        { x: 1, y: 2, puddle: true },
        { x: 2, y: 2, lamp: true },
        { x: 3, y: 2, puddle: true },
        { x: 4, y: 2, star: true, goal: true },
        { x: 1, y: 1, rock: true }, { x: 3, y: 1, rock: true },
        { x: 2, y: 3, rock: true }, { x: 4, y: 3, rock: true },
      ],
    },
    goal: { lit: ['2,2'], collected: ['4,2'] },
    starter: [],
    solution: [jmp('pb-j1'), lt('pb-l'), jmp('pb-j2'), col('pb-c')],
  },
  {
    id: 'windmill-lamps',
    chapter: 'loop',
    chapterLabel: '第二章 · 循环轨道',
    title: '糖霜风车亮灯',
    landmark: '糖霜风车街',
    badge: '糖霜点灯章',
    unlock: 'basic',
    parBlocks: 3,
    pin: { x: 23, y: 46 },
    goalText: '把 3 盏星光灯全点亮。',
    observation: '同样的动作做 3 次，试试「重复」。',
    hintIdea: '重复 3 次：前进 1 格，点亮星光灯',
    intro: [
      { speaker: 'villager', name: '齿轮爷爷', text: '大风吹灭了 3 盏灯，帮我全点亮吧！' },
    ],
    epilogue: [
      { speaker: 'villager', name: '齿轮爷爷', text: '星光灯全亮啦，谢谢你！' },
    ],
    sceneName: '糖霜石板路',
    scene: {
      cols: 5,
      rows: 4,
      start: { x: 0, y: 2, dir: 'E' },
      tiles: [
        { x: 1, y: 2, lamp: true },
        { x: 2, y: 2, lamp: true },
        { x: 3, y: 2, lamp: true, goal: true },
        { x: 1, y: 1, rock: true },
        { x: 3, y: 3, rock: true },
      ],
    },
    goal: { lit: ['1,2', '2,2', '3,2'] },
    starter: [],
    solution: [rep('w-rep', 3, [mv('w-m1', 1), lt('w-lt')])],
  },
  {
    id: 'honey-garden',
    chapter: 'loop',
    chapterLabel: '第二章 · 循环轨道',
    title: '彩虹糖阶梯',
    landmark: '彩虹糖阶梯',
    badge: '彩虹阶梯章',
    unlock: 'basic',
    parBlocks: 6,
    pin: { x: 38, y: 61 },
    goalText: '爬上台阶，收齐 3 颗糖果星。',
    observation: '爬完一级台阶，记得转回朝右哦。',
    hintIdea: '重复 3 次：前进 1 格，左转，前进 1 格，收集糖果星，右转',
    intro: [
      { speaker: 'villager', name: '彗星园丁', text: '三颗糖果星排成了小台阶，快去采回来！' },
    ],
    epilogue: [
      { speaker: 'villager', name: '彗星园丁', text: '三颗糖果星全收齐啦！' },
    ],
    sceneName: '彩虹糖花坛',
    scene: {
      cols: 5,
      rows: 5,
      start: { x: 0, y: 4, dir: 'E' },
      tiles: [
        { x: 1, y: 3, star: true },
        { x: 2, y: 2, star: true },
        { x: 3, y: 1, star: true, goal: true },
        { x: 2, y: 4, rock: true },
        { x: 3, y: 3, rock: true },
        { x: 0, y: 2, rock: true },
      ],
    },
    goal: { collected: ['1,3', '2,2', '3,1'] },
    starter: [],
    solution: [rep('h-rep', 3, [mv('h-m1', 1), tl('h-tl'), mv('h-m2', 1), col('h-col'), tr('h-tr')])],
  },
  {
    id: 'firefly-courtyard',
    chapter: 'loop',
    chapterLabel: '第二章 · 循环轨道',
    title: '星环回廊点灯',
    landmark: '星环回廊',
    badge: '星环巡游章',
    unlock: 'basic',
    parBlocks: 4,
    pin: { x: 53, y: 50 },
    goalText: '绕中心陨石一圈，点亮 4 盏星光灯。',
    observation: '四条边一样长：走 2 格、点灯、左转。',
    hintIdea: '重复 4 次：前进 2 格，点亮星光灯，左转',
    intro: [
      { speaker: 'owl', name: '星宝队长', text: '绕着中心陨石走一圈，把四角的灯点亮吧！' },
    ],
    epilogue: [
      { speaker: 'owl', name: '星宝队长', text: '正好绕满一圈！' },
    ],
    sceneName: '星环四方回廊',
    scene: {
      cols: 5,
      rows: 5,
      start: { x: 1, y: 3, dir: 'E' },
      tiles: [
        { x: 2, y: 2, rock: true },
        { x: 3, y: 3, lamp: true },
        { x: 3, y: 1, lamp: true },
        { x: 1, y: 1, lamp: true },
        { x: 1, y: 3, lamp: true, goal: true },
      ],
    },
    goal: { lit: ['3,3', '3,1', '1,1', '1,3'] },
    starter: [],
    solution: [rep('fc-rep', 4, [mv('fc-m', 2), lt('fc-l'), tl('fc-tl')])],
  },
  {
    id: 'misty-greenhouse',
    chapter: 'sensor',
    chapterLabel: '第三章 · 智能感应',
    title: '蓝莓能量灯',
    landmark: '蓝莓能量温室',
    badge: '蓝莓感应章',
    unlock: 'sensor',
    parBlocks: 4,
    pin: { x: 71, y: 66 },
    goalText: '只点亮蓝莓能量板上的 3 盏星光灯。',
    observation: '每走一步，看看脚下是不是蓝莓能量板。',
    hintIdea: '重复 5 次：先前进 1 格，如果脚下是蓝莓能量板就点亮星光灯',
    intro: [
      { speaker: 'villager', name: '泡泡园丁', text: '蓝莓板要亮灯，蜜桃板要睡觉哦！' },
    ],
    epilogue: [
      { speaker: 'villager', name: '泡泡园丁', text: '蓝莓灯全亮啦！' },
    ],
    sceneName: '蓝莓花廊',
    scene: {
      cols: 6,
      rows: 5,
      start: { x: 0, y: 2, dir: 'E' },
      tiles: [
        { x: 1, y: 2, color: 'blue', lamp: true },
        { x: 2, y: 2, color: 'orange' },
        { x: 3, y: 2, color: 'blue', lamp: true },
        { x: 4, y: 2, color: 'orange' },
        { x: 5, y: 2, color: 'blue', lamp: true, goal: true },
        { x: 1, y: 1, rock: true },
        { x: 3, y: 1, rock: true },
        { x: 2, y: 3, rock: true },
        { x: 4, y: 3, rock: true },
      ],
    },
    goal: { pos: '5,2', lit: ['1,2', '3,2', '5,2'] },
    starter: [],
    solution: [rep('g-rep', 5, [mv('g-m1', 1), iff('g-if', 'on-blue', [lt('g-lt')])])],
  },
  {
    id: 'amber-orchard',
    chapter: 'sensor',
    chapterLabel: '第三章 · 智能感应',
    title: '蓝灯蜜桃星分拣',
    landmark: '蜜桃分拣站',
    badge: '蜜桃分拣章',
    unlock: 'sensor',
    parBlocks: 5,
    pin: { x: 81, y: 49 },
    goalText: '蓝莓板点灯，蜜桃板收糖果星。',
    observation: '试试「如果…否则…」积木。',
    hintIdea: '重复 4 次：前进 1 格，如果脚下是蓝莓能量板就点灯，否则收集糖果星',
    intro: [
      { speaker: 'villager', name: '星星松鼠', text: '蓝莓板上有灯，蜜桃板上有星，别弄混啦！' },
    ],
    epilogue: [
      { speaker: 'villager', name: '星星松鼠', text: '一颗也没漏掉！' },
    ],
    sceneName: '蜜桃彩板果道',
    scene: {
      cols: 6,
      rows: 5,
      start: { x: 0, y: 2, dir: 'E' },
      tiles: [
        { x: 1, y: 2, color: 'blue', lamp: true },
        { x: 2, y: 2, color: 'orange', star: true },
        { x: 3, y: 2, color: 'blue', lamp: true },
        { x: 4, y: 2, color: 'orange', star: true, goal: true },
        { x: 1, y: 1, rock: true }, { x: 3, y: 1, rock: true },
        { x: 2, y: 3, rock: true }, { x: 4, y: 3, rock: true },
      ],
    },
    goal: { lit: ['1,2', '3,2'], collected: ['2,2', '4,2'] },
    starter: [],
    solution: [rep('ao-rep', 4, [mv('ao-m', 1), iff('ao-if', 'on-blue', [lt('ao-l')], [col('ao-c')])])],
  },
  {
    id: 'star-observatory',
    chapter: 'sensor',
    chapterLabel: '第三章 · 智能感应',
    title: '彩虹钥匙与闸门',
    landmark: '彩虹钥匙站',
    badge: '彩虹解锁章',
    unlock: 'full',
    parBlocks: 7,
    pin: { x: 38, y: 23 },
    goalText: '拿彩虹钥匙开闸门，点灯再摘糖果星。',
    observation: '跳到钥匙上记得「收集」，闸门才会开。',
    hintIdea: '先跳过果冻池，收集彩虹钥匙，前进 2 格点灯，再左转前进 1 格收糖果星',
    intro: [
      { speaker: 'villager', name: '星际站长', text: '彩虹闸门锁住了，彩虹钥匙就在果冻池那头！' },
    ],
    epilogue: [
      { speaker: 'villager', name: '星际站长', text: '彩虹闸门打开啦！' },
    ],
    sceneName: '观星彩虹石阶',
    scene: {
      cols: 6,
      rows: 5,
      start: { x: 0, y: 3, dir: 'E' },
      tiles: [
        { x: 1, y: 3, puddle: true },
        { x: 2, y: 3, key: true },
        { x: 3, y: 3, gate: true },
        { x: 4, y: 3, lamp: true },
        { x: 4, y: 2, star: true, goal: true },
        { x: 2, y: 2, rock: true },
        { x: 3, y: 2, rock: true },
        { x: 5, y: 3, rock: true },
      ],
    },
    goal: { lit: ['4,3'], collected: ['2,3', '4,2'] },
    starter: [],
    solution: [jmp('s-jmp'), col('s-key'), mv('s-m2', 2), lt('s-lt'), tl('s-tl'), mv('s-m3', 1), col('s-star')],
  },
  {
    id: 'twin-clocktower',
    chapter: 'mastery',
    chapterLabel: '第四章 · 星球大师',
    title: '双子星观测塔',
    landmark: '双子星观测塔',
    badge: '双星通解章',
    unlock: 'full',
    parBlocks: 6,
    pin: { x: 53, y: 22 },
    goalText: '一套积木，同时通过两座观测塔！',
    observation: '先看前面有没有果冻池，落地再看脚下有没有糖果星。',
    hintIdea: '重复 4 次：如果前方有果冻池就跳过，否则前进 1 格，如果脚下有糖果星就收集',
    intro: [
      { speaker: 'owl', name: '星宝队长', text: '点上方按钮切换看看，两座观测塔都要过哦！' },
    ],
    epilogue: [
      { speaker: 'owl', name: '星宝队长', text: '两座观测塔都亮起来啦！' },
    ],
    sceneName: 'A 塔 · 晨光观测台',
    scene: {
      cols: 6,
      rows: 5,
      start: { x: 0, y: 2, dir: 'E' },
      tiles: [
        { x: 1, y: 2, color: 'blue', star: true },
        { x: 2, y: 2, puddle: true },
        { x: 3, y: 2, color: 'blue', star: true },
        { x: 5, y: 2, goal: true },
        { x: 2, y: 1, rock: true },
        { x: 4, y: 3, rock: true },
      ],
    },
    goal: { collected: ['1,2', '3,2'] },
    alternate: {
      name: 'B 塔 · 暮光观测台',
      scene: {
        cols: 6,
        rows: 5,
        start: { x: 0, y: 2, dir: 'E' },
        tiles: [
          { x: 1, y: 2, color: 'blue', star: true },
          { x: 2, y: 2, color: 'orange', star: true },
          { x: 3, y: 2, puddle: true },
          { x: 4, y: 2, color: 'orange', star: true },
          { x: 5, y: 2, goal: true },
          { x: 2, y: 1, rock: true },
          { x: 4, y: 3, rock: true },
        ],
      },
      goal: { collected: ['1,2', '2,2', '4,2'] },
    },
    starter: [],
    solution: [
      rep('t-rep', 4, [
        iff('t-puddle', 'front-puddle', [jmp('t-jmp')], [mv('t-mv', 1)]),
        iff('t-star', 'on-star', [col('t-col')]),
      ]),
    ],
  },
  {
    id: 'crystal-cavern',
    chapter: 'mastery',
    chapterLabel: '第四章 · 星球大师',
    title: '双星际泡泡迷阵',
    landmark: '水晶泡泡矿洞',
    badge: '泡泡穿梭章',
    unlock: 'full',
    parBlocks: 8,
    pin: { x: 68, y: 26 },
    goalText: '连穿两道星际泡泡，摘下水晶糖果星。',
    observation: '走出星际泡泡后，布丁朝向不变。',
    hintIdea: '前进 1 格，收集彩虹钥匙，前进 1 格，前进 2 格，点亮星光灯，前进 1 格，跳过果冻池，收集糖果星',
    intro: [
      { speaker: 'rover', name: '布丁', text: '粉色泡泡去中层，薄荷泡泡去顶层！' },
    ],
    epilogue: [
      { speaker: 'owl', name: '星宝队长', text: '两道星际泡泡全穿过去啦！' },
    ],
    sceneName: '三层水晶矿洞',
    scene: {
      cols: 6,
      rows: 5,
      start: { x: 0, y: 4, dir: 'E' },
      tiles: [
        { x: 1, y: 4, key: true },
        { x: 2, y: 4, portal: 'A' },
        { x: 0, y: 3, rock: true }, { x: 1, y: 3, rock: true }, { x: 2, y: 3, rock: true },
        { x: 3, y: 3, rock: true }, { x: 4, y: 3, rock: true }, { x: 5, y: 3, rock: true },
        { x: 1, y: 2, portal: 'A' },
        { x: 2, y: 2, gate: true },
        { x: 3, y: 2, lamp: true },
        { x: 4, y: 2, portal: 'B' },
        { x: 0, y: 1, rock: true }, { x: 1, y: 1, rock: true }, { x: 2, y: 1, rock: true },
        { x: 3, y: 1, rock: true }, { x: 4, y: 1, rock: true }, { x: 5, y: 1, rock: true },
        { x: 2, y: 0, portal: 'B' },
        { x: 3, y: 0, puddle: true },
        { x: 4, y: 0, star: true, goal: true },
      ],
    },
    goal: { lit: ['3,2'], collected: ['1,4', '4,0'] },
    starter: [],
    solution: [
      mv('ccv-m1', 1),
      col('ccv-key'),
      mv('ccv-m2', 1),
      mv('ccv-m3', 2),
      lt('ccv-lt'),
      mv('ccv-m4', 1),
      jmp('ccv-jmp'),
      col('ccv-star'),
    ],
  },
  {
    id: 'cloud-lighthouse',
    chapter: 'mastery',
    chapterLabel: '第四章 · 星球大师',
    title: '云端糖果灯塔',
    landmark: '云端糖果灯塔',
    badge: '星球守护章',
    unlock: 'full',
    parBlocks: 10,
    pin: { x: 82, y: 18 },
    goalText: '点亮 3 盏星光灯，摘下灯塔里的糖果星！',
    observation: '上云端后往右走 4 格，遇蓝莓板就点灯。',
    hintIdea: '前进 1 格点灯，前进 1 格拿彩虹钥匙，前进 1 格进星际泡泡，再重复 4 次走 1 格遇蓝莓板点灯，最后收糖果星',
    intro: [
      { speaker: 'villager', name: '灯塔守护星', text: '最后一关！去云端点亮灯塔之心吧！' },
    ],
    epilogue: [
      { speaker: 'villager', name: '灯塔守护星', text: '灯塔亮了，整颗糖果星球都在发光！' },
    ],
    sceneName: '云端双层灯塔',
    scene: {
      cols: 6,
      rows: 5,
      start: { x: 0, y: 4, dir: 'E' },
      tiles: [
        { x: 1, y: 4, lamp: true },
        { x: 2, y: 4, key: true },
        { x: 3, y: 4, portal: 'A' },
        { x: 0, y: 2, rock: true },
        { x: 1, y: 2, rock: true },
        { x: 2, y: 2, rock: true },
        { x: 3, y: 2, rock: true },
        { x: 4, y: 2, rock: true },
        { x: 5, y: 2, rock: true },
        { x: 4, y: 4, rock: true },
        { x: 1, y: 1, portal: 'A' },
        { x: 2, y: 1, gate: true },
        { x: 3, y: 1, color: 'blue', lamp: true },
        { x: 4, y: 1, color: 'orange' },
        { x: 5, y: 1, color: 'blue', lamp: true, star: true, goal: true },
      ],
    },
    goal: { lit: ['1,4', '3,1', '5,1'], collected: ['2,4', '5,1'] },
    starter: [],
    solution: [
      mv('c-m1', 1),
      lt('c-lt1'),
      mv('c-m2', 1),
      col('c-key'),
      mv('c-m3', 1),
      rep('c-rep', 4, [mv('c-step', 1), iff('c-if', 'on-blue', [lt('c-lt2')])]),
      col('c-star'),
    ],
  },
];
