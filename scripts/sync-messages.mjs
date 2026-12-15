// Builds the app's message files: the namespaces it shares with the site
// (copied from skyhook-fantasy-web/messages, the one source of that copy) plus
// the app's own (messages/<locale>.json). Run after the site's copy
// changes: npm run messages
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const web = resolve(root, process.env.WEB_DIR ?? '../skyhook-fantasy-web', 'messages');
// A namespace, or one part of it ('Team.buyPlayerDialog').
const SHARED = ['Login', 'Auth', 'Onboarding', 'Profile', 'TeamLineup', 'Team.buyPlayerDialog', 'Team.coachPickerDialog', 'Transfers', 'Notifications', 'Shop.items', 'Challenges', 'RoundPrompt', 'AppNav', 'Duels', 'League', 'Team.overview', 'Team.leagueRow', 'Team.joinLeagueDialog.formatShort', 'Team.mainLeagues', 'Team.noMainLeagues', 'MiniLeagues', 'Cup'];

for (const locale of ['en', 'sr']) {
  const site = JSON.parse(readFileSync(resolve(web, `${locale}.json`), 'utf8'));
  const own = JSON.parse(readFileSync(resolve(root, 'messages', `${locale}.json`), 'utf8'));
  const out = {};
  for (const name of SHARED) {
    const path = name.split('.');
    const value = path.reduce((node, key) => node?.[key], site);
    if (value === undefined) throw new Error(`${locale}: the site has no "${name}" messages`);
    let node = out;
    for (const key of path.slice(0, -1)) node = node[key] ??= {};
    node[path.at(-1)] = value;
  }
  Object.assign(out, own);
  writeFileSync(resolve(root, 'src/i18n/messages', `${locale}.json`), `${JSON.stringify(out, null, 2)}\n`);
}
console.log('Messages written.');
