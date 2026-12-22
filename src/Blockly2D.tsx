import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as Blockly from 'blockly/core';
import * as Chinese from 'blockly/msg/zh-hans';
import type { Block, SensorCondition, TurnDir } from './engine2d.ts';
import type { BlockUnlock } from './cases.ts';
import { clearWorkspaceDraft, islandBlockTypes as T, readWorkspaceDraft, writeWorkspaceDraft } from './workspaceDraft.ts';

const maxBlocks = 50;

const sensorOptions: Array<[string, SensorCondition]> = [
  ['前方有陨石', 'front-blocked'],
  ['前方有果冻池', 'front-puddle'],
  ['脚下是蓝莓能量板', 'on-blue'],
  ['脚下是蜜桃能量板', 'on-orange'],
  ['脚下有星光灯', 'on-lamp'],
  ['脚下有糖果星', 'on-star'],
  ['手里有彩虹钥匙', 'has-key'],
];

const turnOptions: Array<[string, TurnDir]> = [
  ['向左转 ↺', 'left'],
  ['向右转 ↻', 'right'],
];

const messages = Object.entries(Chinese).filter((e): e is [string, string] => typeof e[1] === 'string');
Blockly.setLocale(Object.fromEntries(messages));

Blockly.common.defineBlocksWithJsonArray([
  { type: T.start, message0: '当冒险开始', nextStatement: null, style: 'start_blocks' },
  {
    type: T.move,
    message0: '前进 %1 格',
    args0: [{ type: 'field_number', name: 'DISTANCE', value: 1, min: 1, max: 6, precision: 1 }],
    previousStatement: null, nextStatement: null, style: 'move_blocks',
  },
  {
    type: T.jump,
    message0: '跳过果冻池 (跨 2 格)',
    previousStatement: null, nextStatement: null, style: 'move_blocks',
  },
  {
    type: T.turn,
    message0: '%1',
    args0: [{ type: 'field_dropdown', name: 'DIR', options: turnOptions }],
    previousStatement: null, nextStatement: null, style: 'turn_blocks',
  },
  {
    type: T.light,
    message0: '点亮星光灯',
    previousStatement: null, nextStatement: null, style: 'action_blocks',
  },
  {
    type: T.collect,
    message0: '收集糖果星 / 彩虹钥匙',
    previousStatement: null, nextStatement: null, style: 'action_blocks',
  },
  {
    type: T.repeat,
    message0: '重复 %1 次',
    message1: '%1',
    args0: [{ type: 'field_number', name: 'COUNT', value: 3, min: 1, max: 8, precision: 1 }],
    args1: [{ type: 'input_statement', name: 'DO' }],
    previousStatement: null, nextStatement: null, style: 'repeat_blocks',
  },
  {
    type: T.if,
    message0: '如果 %1',
    message1: '%1',
    args0: [{ type: 'field_dropdown', name: 'COND', options: sensorOptions }],
    args1: [{ type: 'input_statement', name: 'DO' }],
    previousStatement: null, nextStatement: null, style: 'condition_blocks',
  },
  {
    type: T.ifElse,
    message0: '如果 %1',
    message1: '%1',
    message2: '否则',
    message3: '%1',
    args0: [{ type: 'field_dropdown', name: 'COND', options: sensorOptions }],
    args1: [{ type: 'input_statement', name: 'DO' }],
    args3: [{ type: 'input_statement', name: 'ELSE' }],
    previousStatement: null, nextStatement: null, style: 'condition_blocks',
  },
]);

const isleTheme = Blockly.Theme.defineTheme('candy_space', {
  name: 'candy_space',
  base: Blockly.Themes.Classic,
  fontStyle: { family: '"Yuanti SC", "YouYuan", "PingFang SC", "Microsoft YaHei UI", sans-serif', size: 13, weight: '700' },
  startHats: true,
  blockStyles: {
    start_blocks: { colourPrimary: '#ff9364', colourSecondary: '#f2754a', colourTertiary: '#c9502e' },
    move_blocks: { colourPrimary: '#4c6fff', colourSecondary: '#3a58d6', colourTertiary: '#2a43b0' },
    turn_blocks: { colourPrimary: '#2bb8d6', colourSecondary: '#1f97b2', colourTertiary: '#16758c' },
    action_blocks: { colourPrimary: '#18b58a', colourSecondary: '#109471', colourTertiary: '#0b7257' },
    repeat_blocks: { colourPrimary: '#8b5cf6', colourSecondary: '#7443d8', colourTertiary: '#5b30b0' },
    condition_blocks: { colourPrimary: '#ff6f59', colourSecondary: '#e25540', colourTertiary: '#b83d2c' },
  },
  componentStyles: {
    workspaceBackgroundColour: '#fbf8ff',
    flyoutBackgroundColour: '#f2eaff',
    flyoutForegroundColour: '#3a2f63',
    flyoutOpacity: 1,
    scrollbarColour: '#cdbdf0',
    scrollbarOpacity: 0.55,
    insertionMarkerColour: '#ff7a59',
    insertionMarkerOpacity: 0.5,
  },
});

type BlockState = Blockly.serialization.blocks.State;

function toBlocklyState(blocks: Block[], index = 0): BlockState | undefined {
  const b = blocks[index];
  if (!b) return undefined;
  const next = toBlocklyState(blocks, index + 1);
  const state: BlockState = { id: b.id, type: T[b.kind] };
  if (next) state.next = { block: next };
  if (b.kind === 'move') state.fields = { DISTANCE: b.distance };
  if (b.kind === 'turn') state.fields = { DIR: b.direction };
  if (b.kind === 'repeat') {
    state.fields = { COUNT: b.count };
    const body = toBlocklyState(b.body);
    if (body) state.inputs = { DO: { block: body } };
  }
  if (b.kind === 'if') {
    state.type = b.no === null ? T.if : T.ifElse;
    state.fields = { COND: b.condition };
    const yes = toBlocklyState(b.yes);
    const no = toBlocklyState(b.no ?? []);
    state.inputs = {};
    if (yes) state.inputs.DO = { block: yes };
    if (no) state.inputs.ELSE = { block: no };
  }
  return state;
}

function fromWorkspace(first: Blockly.Block | null): Block[] {
  const out: Block[] = [];
  for (let blk = first; blk; blk = blk.getNextBlock()) {
    const { id, type } = blk;
    if (type === T.move) out.push({ id, kind: 'move', distance: Number(blk.getFieldValue('DISTANCE')) });
    else if (type === T.jump) out.push({ id, kind: 'jump' });
    else if (type === T.turn) out.push({ id, kind: 'turn', direction: blk.getFieldValue('DIR') as TurnDir });
    else if (type === T.light) out.push({ id, kind: 'light' });
    else if (type === T.collect) out.push({ id, kind: 'collect' });
    else if (type === T.repeat) {
      out.push({ id, kind: 'repeat', count: Number(blk.getFieldValue('COUNT')), body: fromWorkspace(blk.getInputTargetBlock('DO')) });
    } else if (type === T.if || type === T.ifElse) {
      out.push({
        id,
        kind: 'if',
        condition: blk.getFieldValue('COND') as SensorCondition,
        yes: fromWorkspace(blk.getInputTargetBlock('DO')),
        no: type === T.ifElse ? fromWorkspace(blk.getInputTargetBlock('ELSE')) : null,
      });
    }
  }
  return out;
}

export interface Blockly2DHandle {
  reset: () => void;
  undo: () => void;
  removeSelected: () => void;
  loadProgram: (blocks: Block[]) => void;
  addBlock: (kind: QuickBlockKind, afterId: string | null) => boolean;
  focusBlock: (id: string) => void;
}

export type QuickBlockKind = Exclude<keyof typeof T, 'start'>;

interface Props {
  initial: Block[];
  unlock: BlockUnlock;
  draftKey: string;
  highlighted: string | null;
  onChange: (program: Block[], disconnected: number) => void;
  onSelectionChange?: (id: string | null) => void;
}

function selectedBlock(ws: Blockly.WorkspaceSvg | null) {
  const sel = Blockly.common.getSelected();
  if (sel instanceof Blockly.BlockSvg && sel.workspace === ws && sel.isDeletable()) return sel;
  return null;
}

export const Blockly2D = forwardRef<Blockly2DHandle, Props>(function Blockly2D(
  { initial, unlock, draftKey, highlighted, onChange, onSelectionChange },
  ref,
) {
  const mount = useRef<HTMLDivElement>(null);
  const wsRef = useRef<Blockly.WorkspaceSvg | null>(null);
  const cmdRef = useRef<Pick<Blockly2DHandle, 'reset' | 'loadProgram' | 'addBlock'> | null>(null);
  const onChangeRef = useRef(onChange);
  const onSelRef = useRef(onSelectionChange);
  onChangeRef.current = onChange;
  onSelRef.current = onSelectionChange;

  useImperativeHandle(ref, () => ({
    reset: () => cmdRef.current?.reset(),
    undo: () => wsRef.current?.undo(false),
    removeSelected: () => selectedBlock(wsRef.current)?.dispose(true),
    loadProgram: blocks => cmdRef.current?.loadProgram(blocks),
    addBlock: (kind, afterId) => cmdRef.current?.addBlock(kind, afterId) ?? false,
    focusBlock: id => {
      const ws = wsRef.current;
      const block = ws?.getBlockById(id);
      if (ws && block) ws.centerOnBlock(block.id);
    },
  }), []);

  useEffect(() => {
    const canvas = mount.current;
    if (!canvas) return;

    const palette: string[] = [T.move, T.turn, T.light, T.collect, T.repeat];
    if (unlock === 'jump' || unlock === 'full') palette.splice(1, 0, T.jump);
    if (unlock === 'sensor' || unlock === 'full') palette.push(T.if, T.ifElse);

    const ws = Blockly.inject(canvas, {
      toolbox: { kind: 'flyoutToolbox', contents: palette.map(type => ({ kind: 'block', type })) },
      theme: isleTheme,
      renderer: 'zelos',
      media: new URL(import.meta.env.BASE_URL, document.baseURI).href,
      grid: { spacing: 20, length: 2, colour: '#e7ddc9', snap: false },
      move: { scrollbars: true, drag: true, wheel: true },
      zoom: {
        controls: true,
        wheel: false,
        startScale: window.matchMedia('(max-width: 720px)').matches ? 0.72 : 0.84,
        minScale: 0.5,
        maxScale: 1.25,
        scaleSpeed: 1.15,
      },
      maxBlocks,
      trashcan: true,
      sounds: false,
    });
    wsRef.current = ws;

    const starterHash = JSON.stringify(initial);
    const startBlock = () => ws.getBlockById('run-start');
    let lastSnap = '';
    let pendingCenter = false;

    function report() {
      const root = startBlock();
      const prog = fromWorkspace(root?.getNextBlock() ?? null);
      const orphans = ws.getTopBlocks(false).filter(b => b !== root).length;
      onChangeRef.current(prog, orphans);
    }

    function remember() {
      lastSnap = JSON.stringify(Blockly.serialization.workspaces.save(ws));
    }

    function center() {
      pendingCenter = !canvas || canvas.clientWidth === 0 || canvas.clientHeight === 0;
      if (!pendingCenter) ws.scrollCenter();
    }

    function saveDraft() {
      if (ws.isDragging()) return;
      const snap = Blockly.serialization.workspaces.save(ws);
      const fp = JSON.stringify(snap);
      if (fp === lastSnap) return;
      writeWorkspaceDraft(`isle2d:${draftKey}`, starterHash, snap);
      lastSnap = fp;
    }

    function restoreDraft() {
      const snap = readWorkspaceDraft(`isle2d:${draftKey}`, starterHash);
      if (!snap) return false;
      const group = Blockly.Events.getGroup();
      const rec = Blockly.Events.getRecordUndo();
      let failed = false;
      Blockly.Events.disable();
      try {
        Blockly.serialization.workspaces.load(snap, ws);
        const root = startBlock();
        if (root?.type !== T.start || root.getParent() || ws.getBlocksByType(T.start, false).length !== 1) return false;
        root.setDeletable(false);
        ws.clearUndo();
        return true;
      } catch {
        failed = true;
        return false;
      } finally {
        if (failed) {
          Blockly.utils.dom.stopTextWidthCache();
          ws.setResizesEnabled(true);
        }
        Blockly.Events.setGroup(group);
        Blockly.Events.setRecordUndo(rec);
        Blockly.Events.enable();
      }
    }

    function loadIntoRoot(blocks: Block[], recordUndo: boolean) {
      const root = startBlock();
      if (!root) return;
      const group = Blockly.Events.getGroup();
      if (recordUndo) Blockly.Events.setGroup(true);
      else Blockly.Events.disable();
      try {
        // Dispose any orphan blocks when AI loads a fresh co-created plan
        for (const top of ws.getTopBlocks(false)) {
          if (top !== root) top.dispose(false);
        }
        root.getNextBlock()?.dispose(false);
        const state = toBlocklyState(blocks);
        if (state) {
          const first = Blockly.serialization.blocks.append(state, ws, { recordUndo });
          if (root.nextConnection && first.previousConnection) root.nextConnection.connect(first.previousConnection);
        }
      } finally {
        if (recordUndo) Blockly.Events.setGroup(group);
        else Blockly.Events.enable();
      }
      center();
      report();
      saveDraft();
    }

    function reset() {
      Blockly.Events.disable();
      try {
        ws.clear();
        const next = toBlocklyState(initial);
        const root = Blockly.serialization.blocks.append({
          type: T.start, id: 'run-start', x: 28, y: 26, next: next ? { block: next } : undefined,
        }, ws);
        root.setDeletable(false);
        ws.clearUndo();
      } finally {
        Blockly.Events.enable();
      }
      clearWorkspaceDraft(`isle2d:${draftKey}`);
      remember();
      center();
      report();
      onSelRef.current?.(null);
    }

    function addBlock(kind: QuickBlockKind, afterId: string | null) {
      const root = startBlock();
      if (!root || !palette.includes(T[kind]) || ws.remainingCapacity() < 1) return false;
      const anchor = afterId ? ws.getBlockById(afterId) : null;
      if (afterId && !anchor) return false;
      let connection: Blockly.Connection | null = anchor?.getInput('DO')?.connection ?? anchor?.nextConnection ?? root.nextConnection;
      if (!anchor || anchor.getInput('DO')) {
        while (connection?.targetBlock()) connection = connection.targetBlock()!.nextConnection;
      }
      if (!connection) return false;

      const group = Blockly.Events.getGroup();
      Blockly.Events.setGroup(true);
      try {
        const block = Blockly.serialization.blocks.append({ type: T[kind] }, ws, { recordUndo: true });
        const following = connection.targetConnection;
        if (following) connection.disconnect();
        connection.connect(block.previousConnection!);
        if (following) block.nextConnection!.connect(following);
        (block as Blockly.BlockSvg).select();
        ws.centerOnBlock(block.id);
      } finally {
        Blockly.Events.setGroup(group);
      }
      report();
      saveDraft();
      return true;
    }

    cmdRef.current = {
      reset,
      loadProgram: blocks => loadIntoRoot(blocks, true),
      addBlock,
    };

    if (restoreDraft()) {
      remember();
      center();
      report();
    } else {
      reset();
    }

    const listener = (event: Blockly.Events.Abstract) => {
      if (!event.isUiEvent || (event instanceof Blockly.Events.BlockDrag && !event.isStart)) {
        report();
        saveDraft();
      }
      onSelRef.current?.(selectedBlock(ws)?.id ?? null);
    };
    ws.addChangeListener(listener);
    window.addEventListener('pagehide', saveDraft);

    const resize = new ResizeObserver(() => {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      Blockly.svgResize(ws);
      if (pendingCenter) center();
    });
    resize.observe(canvas);

    return () => {
      resize.disconnect();
      ws.removeChangeListener(listener);
      window.removeEventListener('pagehide', saveDraft);
      saveDraft();
      ws.dispose();
      wsRef.current = null;
      cmdRef.current = null;
    };
  }, [initial, unlock, draftKey]);

  useEffect(() => {
    if (wsRef.current) wsRef.current.highlightBlock(highlighted);
  }, [highlighted]);

  return <div className="blockly-mount" ref={mount} aria-label="2D 积木编程画布" />;
});
