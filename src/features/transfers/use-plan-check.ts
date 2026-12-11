import { useEffect, useState } from 'react';

import { isComplete, toInput, type DraftMove } from '@/shared/features/transfers/plan-draft';
import type { PlanCheck } from '@/shared/features/transfers/types';
import { useCheckTransferPlanMutation } from './transfersApi';

type Result = { key: string; check: PlanCheck | null; error: string | null };

/**
 * The plan checked as it's edited (the site's usePlanCheck): once every
 * move has a player coming in and the edits pause, the API names each
 * outcome's budget and positions, or why a move can't be made at all.
 */
export function usePlanCheck(teamId: number, moves: DraftMove[]) {
  const [checkPlan] = useCheckTransferPlanMutation();
  const [result, setResult] = useState<Result | null>(null);
  const key = JSON.stringify(toInput(moves));
  const complete = isComplete(moves);

  useEffect(() => {
    if (!complete) return;
    let current = true;
    const timer = setTimeout(async () => {
      const response = await checkPlan({ teamId, moves: JSON.parse(key) });
      if (!current) return;
      setResult(
        'error' in response
          ? { key, check: null, error: apiMessage(response.error) }
          : { key, check: response.data, error: null },
      );
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [checkPlan, complete, key, teamId]);

  const fresh = complete && result?.key === key ? result : null;
  return { check: fresh?.check ?? null, error: fresh?.error ?? null, checking: complete && fresh === null };
}

/** The API's own message for a refused request (a 422), when it sends one. */
export function apiMessage(error: unknown): string | null {
  const data = (error as { data?: { message?: unknown } } | undefined)?.data;
  return typeof data?.message === 'string' ? data.message : null;
}
