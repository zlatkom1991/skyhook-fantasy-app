// Copies the site's pure game logic (no React, no DOM) into the app, so
// both play by the same lineup rules, and the court artwork the phone
// shows. The site is the one source: edit there, then run
// npm run shared
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const web = resolve(root, process.env.WEB_DIR ?? '../skyhook-fantasy-web');

const FILES = [
  'features/lineup/types.ts',
  'features/lineup/draft.ts',
  'features/lineup/bench-split.ts',
  'features/lineup/formation-change.ts',
  'features/lineup/slot-index.ts',
  'features/lineup/roster-map.ts',
  'features/lineup/budget.ts',
  'features/lineup/coach-tactics.ts',
  'features/lineup/trait-cards.ts',
  'features/lineup/trait-card-images.ts',
  'features/lineup/trait-assignment.ts',
  'features/lineup/trait-swap.ts',
  'features/lineup/pitch-trait-catalog.ts',
  'features/lineup/booster-catalog.ts',
  'features/lineup/editor-rules.ts',
  'features/lineup/roster-composition.ts',
  'features/lineup/position-composition.ts',
  'features/lineup/transfers.ts',
  'features/lineup/round-countdown.ts',
  'features/lineup/trait-rates.ts',
  'features/teams/types.ts',
  'features/round-history/types.ts',
  'features/round-history/points-split.ts',
  'features/round-history/live-breakdown.ts',
  'features/players/buy-state.ts',
  'features/players/types.ts',
  'features/players/positions.ts',
  'features/players/credits.ts',
  'features/players/player-name.ts',
  'features/roster/types.ts',
  'features/euroleague-teams/types.ts',
  'features/draft/types.ts',
  'features/transfers/types.ts',
  'features/transfers/plan-draft.ts',
  'features/transfers/court-after.ts',
  'features/transfers/market-filter.ts',
  'features/notifications/types.ts',
  'features/notifications/match.ts',
  'features/notifications/view.ts',
  'features/notifications/round-parts.ts',
  'features/challenges/types.ts',
  'features/challenges/views.ts',
  'features/round-prompt/types.ts',
  'features/profile/types.ts',
  'features/duels/types.ts',
  'features/duels/divisions.ts',
  'features/leagues/types.ts',
  'features/leagues/draft-settings.ts',
  'features/cup/types.ts',
  'features/mini-leagues/types.ts',
];

const HEADER =
  '// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit\n' +
  '// here: change the site, then run npm run shared.\n\n';

for (const file of FILES) {
  const source = readFileSync(resolve(web, 'src', file), 'utf8');
  const target = resolve(root, 'src/shared', file);
  mkdirSync(dirname(target), { recursive: true });
  // The site's '@/features/...' imports point at the copies here.
  writeFileSync(target, HEADER + source.replaceAll("'@/features/", "'@/shared/features/"));
}

// The courts: the phone's half-court artwork, and a map from each court
// key to its image and its average color (the floor shown while it loads).
const catalog = readFileSync(resolve(web, 'src/features/lineup/court-catalog.ts'), 'utf8');
const courts = [...catalog.matchAll(/\{\s*key: '([^']+)',([\s\S]*?)\n\s{2}\}/g)].map(([, key, body]) => ({
  key,
  image: (body.match(/mobileImage: '([^']+)'/) ?? body.match(/image: '([^']+)'/))[1],
  color: body.match(/color: '([^']+)'/)[1],
}));
if (courts.length === 0) throw new Error('No courts found in court-catalog.ts');

const courtDir = resolve(root, 'assets/courts');
rmSync(courtDir, { recursive: true, force: true });
mkdirSync(courtDir, { recursive: true });
const entries = courts.map(({ key, image, color }) => {
  const name = image.split('/').pop();
  copyFileSync(resolve(web, 'public', image.replace(/^\//, '')), resolve(courtDir, name));
  return `  ${key}: { image: require('@/assets/courts/${name}'), color: '${color}' },`;
});
writeFileSync(
  resolve(root, 'src/shared/courts.ts'),
  HEADER +
    '// image: a bundled asset (require).\n' +
    'export const COURTS: Record<string, { image: number; color: string }> = {\n' +
    entries.join('\n') +
    '\n};\n\nexport const DEFAULT_COURT = \'classic_maple\';\n',
);

// The trait and booster art the shared catalogs name by the site's path
// ('/traits/sniper.png'): copied here, with a map from that path to the
// bundled image.
const artPaths = [
  ...new Set(
    FILES.flatMap((file) => [
      ...readFileSync(resolve(web, 'src', file), 'utf8').matchAll(/'(\/(?:traits|boosters)\/[^']+\.(?:png|svg))'/g),
    ]).map(([, path]) => path),
  ),
].sort();
const artDir = resolve(root, 'assets/art');
rmSync(artDir, { recursive: true, force: true });
const art = artPaths.map((path) => {
  const target = resolve(artDir, path.replace(/^\//, ''));
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(resolve(web, 'public', path.replace(/^\//, '')), target);
  return `  '${path}': require('@/assets/art${path}'),`;
});
writeFileSync(
  resolve(root, 'src/shared/art.ts'),
  HEADER +
    "// The site's path of a trait's or booster's art => the bundled image.\n" +
    'export const ART: Record<string, number> = {\n' +
    art.join('\n') +
    '\n};\n',
);

console.log(
  `Shared: ${FILES.length} files, ${courts.length} courts (${readdirSync(courtDir).length} images), ${art.length} trait and booster images.`,
);
