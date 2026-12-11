// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

// GET /challenges/current — the round's three challenges on now.
export type ChallengeDifficulty = 'easy' | 'medium' | 'hard';

// A round of challenges a manager played: how many of how many done.
export type ChallengeRecentRound = {
  round: number;
  completed: number;
  challenges: number;
};

export type RoundChallenge = {
  id: number;
  type: string;
  difficulty: ChallengeDifficulty;
  // The bar (1 for a yes or no; a top-X% share for top_percent).
  threshold: number;
  reward: number;
  // Its progress can be followed while the round is played.
  live: boolean;
  // Share of managers who did it, once it's final (else null).
  completion: number | null;
};

export type RoundChallenges = {
  round: number;
  status: 'upcoming' | 'locked' | 'finalized';
  locks_at: string;
  // Every this many rounds in a row (at least one done) brings the bonus.
  streak_every: number;
  streak_bonus: number;
  // All three done in the same round.
  sweep_bonus: number;
  // Easy, medium, hard.
  challenges: RoundChallenge[];
  // The viewer's part (null for a guest).
  me: {
    has_team: boolean;
    team_id: number | null;
    streak: number;
    // What the round brought, once it's final.
    earned: number | null;
    challenges: {
      id: number;
      progress: number | null;
      completed: boolean | null;
      earned: number | null;
    }[];
    recent: ChallengeRecentRound[];
  } | null;
};

// One of the round's challenges with the viewer's part in it: what a
// challenge's box shows.
export type CurrentChallenge = Omit<RoundChallenges, 'challenges' | 'me'> &
  RoundChallenge & {
    me: {
      has_team: boolean;
      team_id: number | null;
      progress: number | null;
      completed: boolean | null;
      earned: number | null;
      streak: number;
      recent: ChallengeRecentRound[];
    } | null;
  };

// A manager's record on their profile.
export type ChallengeRecord = {
  played: number;
  // Challenges done (up to three a round).
  completed: number;
  // Rounds with all three.
  sweeps: number;
  swish: number;
  streak: number;
  best_streak: number;
  recent: ChallengeRecentRound[];
};
