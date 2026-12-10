import { renderJersey } from '@johnmorrisdotca/senshu-jerseys';
import { memo, useMemo } from 'react';
import { SvgXml } from 'react-native-svg';

import type { Jersey } from '@/features/teams/types';

// The site's jersey (skyhook-fantasy-web components/team/jersey-badge.tsx),
// drawn by the same library: the back, with the club's code over the
// player's number.

// senshu's tank fills only the middle of its 200-wide viewBox: a narrower
// slice of it, stretched to the same box, draws it 20% wider.
const WIDEN = 1.2;
const VIEW_WIDTH = 200 / WIDEN;

function widen(svg: string): string {
  const x = ((200 - VIEW_WIDTH) / 2).toFixed(2);
  return svg.replace(
    'viewBox="0 0 200 232"',
    `viewBox="${x} 0 ${VIEW_WIDTH.toFixed(2)} 232" preserveAspectRatio="none"`,
  );
}

// The lettering on the back, drawn small by senshu: scaled up around its
// center (capped so a long one stays on the jersey), in the team's color.
const NAME_PATH = /<path d="([^"]+)" fill="none" stroke-linejoin="miter" stroke-miterlimit="2\.5"[^>]*\/>/;
const NAME_SCALE = 1.6;
const NAME_MAX_WIDTH = 64;

function enlargeName(svg: string, color: string | null): string {
  const match = NAME_PATH.exec(svg);
  if (!match) return svg;
  const numbers = (match[1].match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const xs = numbers.filter((_, index) => index % 2 === 0);
  const ys = numbers.filter((_, index) => index % 2 === 1);
  if (xs.length === 0 || ys.length === 0) return svg;
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(NAME_SCALE, NAME_MAX_WIDTH / Math.max(maxX - minX, 1));
  const cx = ((minX + maxX) / 2).toFixed(2);
  const cy = ((minY + maxY) / 2).toFixed(2);
  const path = color ? match[0].replace(/stroke="#[0-9a-fA-F]{3,8}"/, `stroke="${color}"`) : match[0];
  return svg.replace(
    match[0],
    `<g transform="translate(${cx} ${cy}) scale(${scale.toFixed(3)}) translate(-${cx} -${cy})">${path}</g>`,
  );
}

function renderOptions(jersey: Jersey) {
  const colors = jersey.secondary_color ? [jersey.primary_color, jersey.secondary_color] : [jersey.primary_color];
  const numberFill = jersey.text_color ?? undefined;
  if (jersey.pattern === 'solid') return { pattern: 'solid' as const, colors, panels: 0 as const, numberFill };
  if (jersey.pattern === 'sleeve_contrast') return { pattern: 'solid' as const, colors, numberFill };
  return { pattern: jersey.pattern, colors, numberFill };
}

/** A player's jersey from the back: club code and shirt number. */
export const JerseyBack = memo(function JerseyBack({
  jersey,
  size,
  code,
  number,
}: {
  jersey: Jersey;
  size: number;
  code?: string;
  number?: string | null;
}) {
  const xml = useMemo(() => {
    const svg = renderJersey({
      cut: 'basketball',
      size,
      collar: 'v',
      view: 'back',
      name: code,
      ...(number ? { number } : {}),
      ...renderOptions(jersey),
    });
    return widen(enlargeName(svg, jersey.text_color));
  }, [jersey, size, code, number]);

  return <SvgXml xml={xml} width={size} height={Math.round((size * 232) / 200)} />;
});
