import type { StoryLine } from './cases.ts';

/** 糖果星球手绘 SVG 精灵：圆角、粗描边、糖果配色。 */

const ink = '#3a2f63';

export function RockSprite() {
  return (
    <svg className="sprite sprite-rock" viewBox="0 0 48 48" aria-hidden="true">
      <ellipse cx="24" cy="40" rx="18" ry="4.5" fill="#241f4b55" />
      <path d="M7 35 C5 25 11 15 21 13 C31 11 41 18 42 29 C43 37 36 41 24 41 C15 41 8 39 7 35 Z" fill="#a99fd0" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M13 22 C17 15 29 14 35 20 C29 18 20 19 13 22 Z" fill="#cfc6f2" />
      <circle cx="19" cy="29" r="4.2" fill="#8c80bc" stroke={ink} strokeWidth="1.4" />
      <circle cx="31" cy="33" r="3.1" fill="#8c80bc" stroke={ink} strokeWidth="1.2" />
      <path d="M30 14 L32.4 19 L37.6 19.6 L33.8 23.3 L34.8 28.5 L30 25.9 L25.2 28.5 L26.2 23.3 L22.4 19.6 L27.6 19 Z" fill="#ffe066" stroke="#c79312" strokeWidth="1.1" />
      <circle cx="11" cy="32" r="1.5" fill="#fff" opacity=".8" />
    </svg>
  );
}

export function PuddleSprite() {
  return (
    <svg className="sprite sprite-puddle" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M7 28 C5 19 14 12 25 13 C37 14 43 21 41 30 C39 38 28 41 17 38 C10 36 8 33 7 28 Z" fill="#c39bff" stroke="#7a47c9" strokeWidth="2.4" />
      <path d="M10 26 C12 20 20 17 27 19 C22 20 16 22 13 27 Z" fill="#efe2ff" opacity=".9" />
      <ellipse cx="24" cy="25" rx="10" ry="4.8" fill="none" stroke="#fff" strokeWidth="1.8" opacity=".8" className="puddle-ripple" />
      <circle cx="31" cy="31" r="2" fill="#fff5ff" opacity=".9" />
      <circle cx="16" cy="18" r="1.4" fill="#fff" opacity=".9" />
      <path d="M35 17 L36.6 21 L40.6 21.4 L37.6 24.2 L38.4 28.2 L35 26.2 L31.6 28.2 L32.4 24.2 L29.4 21.4 L33.4 21 Z" fill="#ffd166" opacity=".9" />
    </svg>
  );
}

export function LampSprite({ lit }: { lit: boolean }) {
  return (
    <svg className={'sprite sprite-lamp' + (lit ? ' is-lit' : '')} viewBox="0 0 48 48" aria-hidden="true">
      {lit && <circle cx="24" cy="20" r="18" fill="#ffe06666" className="lamp-halo" />}
      <rect x="21" y="30" width="6" height="10" rx="3" fill="#8b7bc4" stroke={ink} strokeWidth="1.6" />
      <ellipse cx="24" cy="41" rx="9" ry="3" fill="#5a4f8f" stroke={ink} strokeWidth="1.4" />
      <path d="M24 6 L28.1 14 L37 15.4 L30.6 21.6 L32.2 30.4 L24 26.2 L15.8 30.4 L17.4 21.6 L11 15.4 L19.9 14 Z" fill={lit ? '#ffd85f' : '#cfc8e8'} stroke={lit ? '#d68a12' : '#8177ad'} strokeWidth="2.2" strokeLinejoin="round" />
      {lit ? (
        <>
          <circle cx="24" cy="20" r="5" fill="#fffbe0" />
          <circle cx="10" cy="13" r="1.8" fill="#ffe066" className="firefly" />
          <circle cx="38" cy="20" r="1.6" fill="#ffe066" className="firefly" />
          <circle cx="33" cy="9" r="1.3" fill="#fff6c7" className="firefly" />
        </>
      ) : (
        <path d="M21 18 Q24 15 27 18" stroke="#958cbe" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function StarSprite() {
  return (
    <svg className="sprite sprite-star" viewBox="0 0 48 48" aria-hidden="true">
      <ellipse cx="24" cy="41" rx="12" ry="3.2" fill="#5b3fa033" />
      <path d="M24 5 L29.6 16.4 L42 18.2 L33 27 L35.2 39.4 L24 33.5 L12.8 39.4 L15 27 L6 18.2 L18.4 16.4 Z" fill="#ffe066" stroke="#d19112" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M24 10 L26.6 16.8 L19.8 18.4 Z" fill="#fffbe0" opacity=".95" />
      <circle cx="20" cy="25" r="1.7" fill={ink} />
      <circle cx="28" cy="25" r="1.7" fill={ink} />
      <path d="M21 29 Q24 32 27 29" stroke={ink} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="39" cy="10" r="2.2" fill="#ff9ec4" />
      <circle cx="8" cy="30" r="1.4" fill="#7ef2d0" />
    </svg>
  );
}

export function KeySprite() {
  return (
    <svg className="sprite sprite-key" viewBox="0 0 48 48" aria-hidden="true">
      <ellipse cx="24" cy="41" rx="12" ry="3.2" fill="#5b3fa033" />
      <g transform="rotate(-28 24 24)">
        <path d="M15 13 C9 13 6 19 9 24 C6 29 9 35 15 35 C20 35 23 31 23 27 L23 21 C23 17 20 13 15 13 Z" fill="#ff9ec4" stroke={ink} strokeWidth="2.3" strokeLinejoin="round" />
        <circle cx="15" cy="24" r="3.4" fill="#fff7dc" stroke={ink} strokeWidth="1.5" />
        <rect x="22" y="21.5" width="18" height="5" rx="2.5" fill="#ffd166" stroke={ink} strokeWidth="2" />
        <rect x="30" y="26.5" width="3.6" height="5.6" rx="1.2" fill="#ffd166" stroke={ink} strokeWidth="1.5" />
        <rect x="35.5" y="26.5" width="3.6" height="4" rx="1.2" fill="#ffd166" stroke={ink} strokeWidth="1.5" />
        <circle cx="37" cy="18" r="2.4" fill="#7ef2d0" stroke={ink} strokeWidth="1.2" />
      </g>
    </svg>
  );
}

export function GateSprite({ open }: { open: boolean }) {
  return (
    <svg className="sprite sprite-gate" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="4" y="8" width="9" height="32" rx="4" fill="#ff9ec4" stroke={ink} strokeWidth="2.2" />
      <rect x="35" y="8" width="9" height="32" rx="4" fill="#ff9ec4" stroke={ink} strokeWidth="2.2" />
      <circle cx="8.5" cy="16" r="2.4" fill="#fff7dc" />
      <circle cx="39.5" cy="16" r="2.4" fill="#fff7dc" />
      <circle cx="8.5" cy="32" r="2.4" fill="#fff7dc" />
      <circle cx="39.5" cy="32" r="2.4" fill="#fff7dc" />
      {open ? (
        <>
          <path d="M13 14 Q24 7 35 14" fill="none" stroke="#7ef2d0" strokeWidth="2.6" strokeDasharray="4 4" />
          <circle cx="24" cy="25" r="6" fill="#7ef2d033" stroke="#25b389" strokeWidth="2" strokeDasharray="3 3" />
        </>
      ) : (
        <>
          <path d="M13 12 L35 12 L35 38 L13 38 Z" fill="#8b5cf655" stroke="#8b5cf6" strokeWidth="2" />
          <path d="M15 15 L33 35 M33 15 L15 35" stroke="#d8b4ff" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="19" y="20" width="10" height="9" rx="3" fill="#ffd166" stroke={ink} strokeWidth="1.8" />
          <circle cx="24" cy="24.4" r="1.7" fill={ink} />
        </>
      )}
    </svg>
  );
}

export function PortalSprite({ label }: { label: 'A' | 'B' }) {
  const isB = label === 'B';
  const main = isB ? '#7ef2d0' : '#ffc2f0';
  const deep = isB ? '#18b58a' : '#c44fd8';
  const soft = isB ? '#48d7f022' : '#ff9ee455';
  return (
    <span className="portal-vortex">
      <svg className="sprite sprite-portal" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="19" fill={soft} />
        <circle cx="24" cy="24" r="14" fill="none" stroke={deep} strokeWidth="3" strokeDasharray="9 5" className="portal-ring-outer" />
        <circle cx="24" cy="24" r="9" fill={main} stroke="#fff" strokeWidth="2.2" className="portal-ring-inner" />
        <circle cx="24" cy="24" r="3.6" fill="#fff" />
        <circle cx="14" cy="13" r="1.7" fill="#fff" />
        <circle cx="35" cy="34" r="1.4" fill="#fff" />
      </svg>
      <b className={'portal-badge' + (isB ? ' portal-b' : '')}>{label}</b>
    </span>
  );
}

export function RoverSprite({ mood }: { mood: 'idle' | 'working' | 'happy' | 'oops' | 'portal' }) {
  return (
    <svg className={'rover-svg mood-' + mood} viewBox="0 0 56 56" aria-hidden="true">
      <ellipse cx="28" cy="50" rx="16" ry="4.4" fill="#241f4b55" />
      {/* 悬浮底座 */}
      <rect x="12" y="42" width="32" height="7" rx="3.5" fill="#6d5bc4" stroke={ink} strokeWidth="1.8" />
      <circle cx="18" cy="45.5" r="1.8" fill="#bfe9ff" />
      <circle cx="28" cy="45.5" r="1.8" fill="#bfe9ff" />
      <circle cx="38" cy="45.5" r="1.8" fill="#bfe9ff" />
      {/* 圆糖身体 */}
      <rect x="8" y="15" width="40" height="29" rx="13" fill="#ffaf8c" stroke={ink} strokeWidth="2.5" />
      <rect x="12" y="35" width="32" height="5" rx="2.5" fill="#ff8fb0" opacity=".75" />
      <circle cx="14" cy="23" r="3.2" fill="#ffd8c7" opacity=".9" />
      {/* 天线星星 */}
      <line x1="28" y1="15" x2="28" y2="8" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M28 2.6 L30.2 7 L35 7.7 L31.5 11 L32.3 15.8 L28 13.6 L23.7 15.8 L24.5 11 L21 7.7 L25.8 7 Z" fill="#ffd166" stroke="#c79312" strokeWidth="1.3" />
      {/* 面罩 */}
      <rect x="14" y="21" width="28" height="15" rx="7" fill="#332d63" stroke={ink} strokeWidth="1.8" />
      {mood === 'happy' ? (
        <>
          <path d="M19 30 Q22 25.5 25 30" stroke="#8affd8" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <path d="M31 30 Q34 25.5 37 30" stroke="#8affd8" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </>
      ) : mood === 'oops' ? (
        <>
          <path d="M20 26 L24 30 M24 26 L20 30" stroke="#ff9f8f" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M32 26 L36 30 M36 26 L32 30" stroke="#ff9f8f" strokeWidth="2.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <rect x="19" y="26" width="5" height="7" rx="2.5" fill="#8affd8" className="rover-eye" />
          <rect x="32" y="26" width="5" height="7" rx="2.5" fill="#8affd8" className="rover-eye" />
          <circle cx="21.5" cy="30" r="1" fill="#fff" opacity=".9" />
          <circle cx="34.5" cy="30" r="1" fill="#fff" opacity=".9" />
        </>
      )}
      {/* 侧边小耳朵 */}
      <circle cx="8" cy="30" r="3.4" fill="#ffd166" stroke={ink} strokeWidth="1.6" />
      <circle cx="48" cy="30" r="3.4" fill="#7ef2d0" stroke={ink} strokeWidth="1.6" />
    </svg>
  );
}

export function AvatarPortrait({ speaker }: { speaker: StoryLine['speaker'] }) {
  if (speaker === 'owl') {
    return (
      <span className="portrait portrait-owl" aria-hidden="true">
        <svg viewBox="0 0 44 44" width="38" height="38">
          <circle cx="22" cy="23" r="14" fill="#ffd166" stroke={ink} strokeWidth="2" />
          <path d="M22 5 L25.4 12.4 L33.5 13.4 L27.5 19 L29.1 27 L22 23 L14.9 27 L16.5 19 L10.5 13.4 L18.6 12.4 Z" fill="#ffe9a8" stroke="#c79312" strokeWidth="1.4" />
          <circle cx="17.5" cy="22" r="2.4" fill={ink} />
          <circle cx="26.5" cy="22" r="2.4" fill={ink} />
          <circle cx="18.2" cy="21.3" r=".8" fill="#fff" />
          <circle cx="27.2" cy="21.3" r=".8" fill="#fff" />
          <path d="M19 28 Q22 31 25 28" stroke={ink} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle cx="36" cy="9" r="2.2" fill="#ff9ec4" />
        </svg>
      </span>
    );
  }
  if (speaker === 'rover') {
    return (
      <span className="portrait portrait-rover" aria-hidden="true">
        <RoverSprite mood="happy" />
      </span>
    );
  }
  return (
    <span className="portrait portrait-villager" aria-hidden="true">
      <svg viewBox="0 0 44 44" width="38" height="38">
        <circle cx="22" cy="25" r="13" fill="#9dffdc" stroke={ink} strokeWidth="1.8" />
        <path d="M22 12 L22 6" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="22" cy="4.6" r="2.4" fill="#ff9ec4" stroke={ink} strokeWidth="1.2" />
        <circle cx="17" cy="24" r="3" fill="#fff" stroke={ink} strokeWidth="1.2" />
        <circle cx="27" cy="24" r="3" fill="#fff" stroke={ink} strokeWidth="1.2" />
        <circle cx="17" cy="24" r="1.4" fill={ink} />
        <circle cx="27" cy="24" r="1.4" fill={ink} />
        <path d="M18 31 Q22 34.5 26 31" stroke={ink} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <circle cx="11" cy="21" r="2" fill="#ffb0d0" opacity=".8" />
        <circle cx="33" cy="21" r="2" fill="#ffb0d0" opacity=".8" />
      </svg>
    </span>
  );
}
