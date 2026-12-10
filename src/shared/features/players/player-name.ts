// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(
      /(^|[\s\-'])(\p{L})/gu,
      (_, sep: string, letter: string) => `${sep}${letter.toUpperCase()}`,
    );
}

/**
 * Players are stored the way the EuroLeague feed sends them —
 * "VEZENKOV, SASHA" — so this splits that into a display-ready first and
 * last name ("Sasha" / "Vezenkov"). A name without a comma is treated as
 * a last name only.
 */
export function splitPlayerName(name: string): {
  firstName: string;
  lastName: string;
} {
  const [last, ...rest] = name.split(',');
  return {
    firstName: titleCase(rest.join(',').trim()),
    lastName: titleCase((last ?? '').trim()),
  };
}

/**
 * "VEZENKOV, SASHA" → "Vezenkov Sasha", or "Vezenkov S." when `short`:
 * last name first, since it's the one that matters, for player lists
 * (where a truncated end loses the least important part).
 */
export function listPlayerName(name: string, short = false): string {
  const { firstName, lastName } = splitPlayerName(name);
  if (!firstName) return lastName;
  return short
    ? `${lastName} ${firstName.charAt(0)}.`
    : `${lastName} ${firstName}`;
}

// The clubs' short names, by their EuroLeague code (sponsors and cities
// left out), for tight rows.
const SHORT_CLUB_NAMES: Record<string, string> = {
  ASV: 'ASVEL',
  BAR: 'Barcelona',
  BAY: 'Bayern',
  BJK: 'Besiktas',
  CZV: 'Crvena Zvezda',
  DUB: 'Dubai',
  EFS: 'Anadolu Efes',
  FBT: 'Fenerbahce',
  HTA: 'Hapoel Tel Aviv',
  KBA: 'Baskonia',
  MIL: 'Olimpia Milano',
  MTA: 'Maccabi',
  OLY: 'Olympiacos',
  PAO: 'Panathinaikos',
  PAR: 'Partizan',
  PBB: 'Paris',
  RMB: 'Real Madrid',
  VBC: 'Valencia',
  VIR: 'Virtus Bologna',
  ZAL: 'Zalgiris',
};

/**
 * A club's short name ("PARTIZAN MOZZART BET BELGRADE" → "Partizan"):
 * the known one by its code, else the first word of its name.
 */
export function shortClubName(club: { code: string; name: string }): string {
  return (
    SHORT_CLUB_NAMES[club.code.toUpperCase()] ??
    titleCase(club.name.split(' ')[0] ?? club.name)
  );
}

/** "OLYMPIACOS PIRAEUS" → "Olympiacos Piraeus". */
export function displayClubName(name: string): string {
  return titleCase(name);
}

/**
 * "VEZENKOV, SASHA" → "S. Vezenkov": first initial and last name, for
 * tight spots like the pitch cards. Just the last name when there's no
 * first name.
 */
export function shortPlayerName(name: string): string {
  const { firstName, lastName } = splitPlayerName(name);
  const initial = firstName.charAt(0);
  return initial ? `${initial}. ${lastName}` : lastName;
}

/**
 * "J. Vaught": the first initial and the last name, whether the name
 * comes as the feed's "VAUGHT, JACK" or already as "Jack Vaught".
 */
export function initialAndLastName(name: string): string {
  if (name.includes(',')) return shortPlayerName(name);
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length && first ? `${first.charAt(0)}. ${rest.join(' ')}` : name;
}
