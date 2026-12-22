export type CaseReflection = {
  question: string;
  choices: readonly {
    id: string;
    label: string;
    correct: boolean;
    feedback: string;
  }[];
};

export const caseReflections: Readonly<Partial<Record<string, CaseReflection>>> = {
  'harbor-beacon': {
    question: '如果把「点亮星光灯」放在「前进 3 格」前面，会发生什么？',
    choices: [
      { id: 'early', label: '在起点空点一次，尽头的灯没亮', correct: true, feedback: '积木从上往下按顺序执行，必须先走到灯所在的格子再点灯。' },
      { id: 'both', label: '走到尽头时灯会自动亮起', correct: false, feedback: '「点亮星光灯」只在执行它的那一刻对脚下格子生效哦。' },
      { id: 'stay', label: '布丁留在原地不走了', correct: false, feedback: '点完灯后，下面的「前进 3 格」还是会继续执行的。' },
    ],
  },
  'coral-corner': {
    question: '布丁面朝右，只执行一块「向左转」。它会怎样？',
    choices: [
      { id: 'walk', label: '直接往上走一格', correct: false, feedback: '「向左转」只改变朝向，不会让布丁移动格子。' },
      { id: 'left', label: '原地转向地图左边', correct: false, feedback: '想象自己是面朝右的布丁，你的左手边是地图的上方哦！' },
      { id: 'up', label: '原地转向地图上方', correct: true, feedback: '答对了！转向改变布丁的朝向箭头，再接「前进」才会往上走。' },
    ],
  },
  'puddle-bridge': {
    question: '布丁在 (1,3) 面朝右，前面 (2,3) 是果冻池。执行一次「跳过果冻池」会落在哪？',
    choices: [
      { id: 'in', label: '(2,3) 果冻池里', correct: false, feedback: '「跳过果冻池」会直接越过前方 1 格果冻池。' },
      { id: 'over', label: '(3,3) 果冻池对岸', correct: true, feedback: '没错！「跳过果冻池」一次向前跨越 2 格，稳稳落在对岸。' },
      { id: 'far', label: '(4,3) 再远一格', correct: false, feedback: '跨 2 格是从第 1 列跳到第 3 列，不会跳到第 4 列哦。' },
    ],
  },
  'windmill-lamps': {
    question: '布丁前面每格一盏灯。它先走三格，最后才执行一次「点亮星光灯」。哪盏会亮？',
    choices: [
      { id: 'all', label: '三盏都亮', correct: false, feedback: '布丁经过前两盏灯时，有执行「点亮星光灯」吗？' },
      { id: 'last', label: '只有第三盏', correct: true, feedback: '布丁停在第三盏灯上才执行了一次点亮，想每盏都亮要把点灯放进重复圈里。' },
      { id: 'first', label: '只有第一盏', correct: false, feedback: '执行点灯之前，布丁已经走到了第几盏灯？' },
    ],
  },
  'honey-garden': {
    question: '爬完一级台阶朝上捡到糖果星后，为什么要再接一块「向右转」？',
    choices: [
      { id: 'reset', label: '恢复面朝右，下一轮才能对齐下一级台阶', correct: true, feedback: '每轮结束把朝向恢复一致，循环才能一轮接一轮走对阶梯！' },
      { id: 'move', label: '向右转会自动往右走一格', correct: false, feedback: '转弯积木只改方向，不会自动前进。' },
      { id: 'back', label: '为了退回起点', correct: false, feedback: '向右转后布丁面朝右，正好对准下一级台阶。' },
    ],
  },
  'firefly-courtyard': {
    question: '绕正方形回廊走满一整圈，循环里左转了 4 次，最后布丁面朝哪边？',
    choices: [
      { id: 'same', label: '和出发时一样面朝右', correct: true, feedback: '每次左转 90 度，转满 4 次正好是 360 度，回到原来的朝向！' },
      { id: 'up', label: '面朝上', correct: false, feedback: '左转 1 次朝上，连续左转 4 次呢？' },
      { id: 'down', label: '面朝下', correct: false, feedback: '左转 3 次朝下，第 4 次左转又转回右边啦。' },
    ],
  },
  'misty-greenhouse': {
    question: '脚下是蜜桃能量板，前面是蓝莓能量板。先做「如果踩着蓝莓板就点灯」，再前进 1 格。前面那盏灯会亮吗？',
    choices: [
      { id: 'no', label: '这次不会亮', correct: true, feedback: '检查时脚下还是蜜桃能量板！要先走到新格子，再检查脚下颜色。' },
      { id: 'before', label: '会先点亮脚下', correct: false, feedback: '检查时脚下是蜜桃板，不满足「脚下是蓝莓能量板」。' },
      { id: 'after', label: '走上蓝莓板会自动补亮', correct: false, feedback: '「如果」只在经过它那一下检查一次，不会一直盯着后面。' },
    ],
  },
  'amber-orchard': {
    question: '执行「如果脚下是蓝莓能量板就点灯，否则收集糖果星」时，两边的动作会同时发生吗？',
    choices: [
      { id: 'one', label: '不会，每次只走其中一个分支', correct: true, feedback: '条件成立只做「如果」里的事，不成立只做「否则」里的事，绝不会两边都做。' },
      { id: 'both', label: '既点灯又收集糖果星', correct: false, feedback: '「如果 / 否则」是二选一开关哦。' },
      { id: 'none', label: '遇到蜜桃能量板什么也不做', correct: false, feedback: '遇到蜜桃板时「是蓝莓板」不成立，就会执行「否则」里的收集糖果星！' },
    ],
  },
  'star-observatory': {
    question: '布丁跳到彩虹钥匙格上，前面是锁着的彩虹闸门。直接接「前进 1 格」会怎样？',
    choices: [
      { id: 'pickup', label: '自动捡钥匙并开闸门', correct: false, feedback: '路过钥匙不会自动进背包，要用哪块积木捡起来？' },
      { id: 'stop', label: '钥匙没捡起来，被彩虹闸门挡住', correct: true, feedback: '踩到钥匙格必须执行「收集糖果星 / 钥匙」，彩虹闸门才会解锁！' },
      { id: 'jump', label: '直接跳过彩虹闸门', correct: false, feedback: '上锁的彩虹闸门和高陨石一样不能跳过去哦。' },
    ],
  },
  'twin-clocktower': {
    question: '晨光观测塔的糖果星都在蓝莓板上，暮光观测塔有蓝莓也有蜜桃。哪个条件在两座塔都管用？',
    choices: [
      { id: 'blue', label: '如果脚下是蓝莓板就收集', correct: false, feedback: '那暮光塔蜜桃板上的糖果星就会被漏掉啦。' },
      { id: 'orange', label: '如果脚下是蜜桃板就收集', correct: false, feedback: '那蓝莓板上的糖果星又拿不到了。' },
      { id: 'star', label: '如果脚下有糖果星就收集', correct: true, feedback: '抓住真正的目标特征「脚下有糖果星」，换什么颜色的能量板都能稳稳通关！' },
    ],
  },
  'crystal-cavern': {
    question: '布丁面朝右走进粉色 A 泡，传送到中层 A 泡出口后，再进薄荷 B 泡，全程没用转弯积木，出来朝哪？',
    choices: [
      { id: 'east', label: '依然面朝右', correct: true, feedback: '无论是 A 泡还是 B 泡，星际泡泡只改变坐标位置，布丁的面朝方向保持不变！' },
      { id: 'north', label: '面朝上，因为往高处传了', correct: false, feedback: '往高处传送改变的是行坐标，布丁的身体朝向并没有转哦。' },
      { id: 'west', label: '面朝左', correct: false, feedback: '只有执行转弯积木才会改变朝向。' },
    ],
  },
  'cloud-lighthouse': {
    question: '布丁朝右踩进星际泡泡，出来后没转弯，直接「前进 1 格」会往哪边走？',
    choices: [
      { id: 'right', label: '右边', correct: true, feedback: '星际泡泡把布丁送到新位置后，它依然面朝右。' },
      { id: 'up', label: '上边', correct: false, feedback: '传送后，朝向的小箭头转过了吗？' },
      { id: 'left', label: '左边', correct: false, feedback: '布丁并没有执行过转弯积木哦。' },
    ],
  },
};
