import { memo } from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import type { CoachSuit, Jersey } from '@/features/teams/types';

/**
 * The head coach's suit jacket over a white shirt, as on the site
 * (skyhook-fantasy-web components/team/coach-jacket.tsx): in the team's
 * chosen suit colors, each one, when not chosen, following the jersey.
 * The jersey's box (200×232), so the coach's card lines up with the
 * players' cards.
 */
export const CoachJacket = memo(function CoachJacket({
  jersey,
  suit,
  size,
}: {
  jersey: Jersey;
  suit?: CoachSuit | null;
  size: number;
}) {
  const jacket = suit?.suit_color ?? jersey.primary_color;
  const tie = suit?.tie_color ?? jersey.secondary_color ?? '#1f2937';
  const pocketSquare = suit?.pocket_color ?? jersey.text_color ?? jersey.secondary_color ?? '#ffffff';
  const shade = 'rgba(0, 0, 0, 0.22)';
  const edge = 'rgba(0, 0, 0, 0.35)';
  const leftSleeve = 'M38 46 L20 72 L22 202 L42 206 L42 92 Z';
  const rightSleeve = 'M162 46 L180 72 L178 202 L158 206 L158 92 Z';
  const leftLapel = 'M84 18 L66 32 L76 58 L70 66 L100 130 L93 108 Z';
  const rightLapel = 'M116 18 L134 32 L124 58 L130 66 L100 130 L107 108 Z';

  return (
    <Svg viewBox="0 0 200 232" width={size} height={(size * 232) / 200}>
      <Path d={leftSleeve} fill={jacket} />
      <Path d={rightSleeve} fill={jacket} />
      <Path d={leftSleeve} fill={shade} />
      <Path d={rightSleeve} fill={shade} />
      <Path
        d="M52 30 Q70 21 84 18 L100 34 L116 18 Q130 21 148 30 L162 46 L160 220 L40 220 L38 46 Z"
        fill={jacket}
        stroke={edge}
        strokeWidth={2}
      />
      <Path d="M84 18 L100 34 L116 18 L108 112 L100 122 L92 112 Z" fill="#ffffff" />
      <Path d="M95 34 L105 34 L103 44 L97 44 Z" fill={tie} />
      <Path d="M97 44 L103 44 L108 100 L100 110 L92 100 Z" fill={tie} />
      <Path d={leftLapel} fill={jacket} />
      <Path d={rightLapel} fill={jacket} />
      <Path d={leftLapel} fill={shade} stroke={edge} strokeWidth={1.5} />
      <Path d={rightLapel} fill={shade} stroke={edge} strokeWidth={1.5} />
      <Path d="M126 84 L130 75 L134 81 L138 73 L142 84 Z" fill={pocketSquare} />
      <Rect x={124} y={84} width={20} height={3} rx={1} fill={edge} />
      <Line x1={100} y1={130} x2={100} y2={220} stroke={edge} strokeWidth={2} />
      <Circle cx={100} cy={152} r={4} fill={edge} />
      <Circle cx={100} cy={178} r={4} fill={edge} />
    </Svg>
  );
});
