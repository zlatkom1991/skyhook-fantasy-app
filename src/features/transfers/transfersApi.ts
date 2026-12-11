import type {
  LeagueTransfers,
  PlanCheck,
  PlanMoveInput,
  TransferMarket,
  TransferOverview,
  TransferPlan,
} from '@/shared/features/transfers/types';
import { api, type Envelope } from '@/lib/store/api';

// Draft Classic transfers (TransferPlanController on the API), as the
// site's transfersApi: a team's own plans and the market it plans with.
export const transfersApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getTransferPlans: builder.query<TransferOverview, { teamId: number; roundId?: number }>({
      query: ({ teamId, roundId }) => ({
        url: `/teams/${teamId}/transfer-plans`,
        params: roundId ? { round_id: roundId } : undefined,
      }),
      transformResponse: (response: Envelope<TransferOverview>) => response.data,
      providesTags: (_result, _error, { teamId }) => [{ type: 'TransferPlans', id: teamId }],
    }),
    checkTransferPlan: builder.mutation<PlanCheck, { teamId: number; moves: PlanMoveInput[] }>({
      query: ({ teamId, moves }) => ({ url: `/teams/${teamId}/transfer-plans/check`, method: 'POST', body: { moves } }),
      transformResponse: (response: Envelope<PlanCheck>) => response.data,
    }),
    createTransferPlan: builder.mutation<TransferPlan, { teamId: number; moves: PlanMoveInput[] }>({
      query: ({ teamId, moves }) => ({ url: `/teams/${teamId}/transfer-plans`, method: 'POST', body: { moves } }),
      transformResponse: (response: Envelope<TransferPlan>) => response.data,
      invalidatesTags: (_result, _error, { teamId }) => [{ type: 'TransferPlans', id: teamId }],
    }),
    updateTransferPlan: builder.mutation<TransferPlan, { teamId: number; planId: number; moves: PlanMoveInput[] }>({
      query: ({ teamId, planId, moves }) => ({
        url: `/teams/${teamId}/transfer-plans/${planId}`,
        method: 'PUT',
        body: { moves },
      }),
      transformResponse: (response: Envelope<TransferPlan>) => response.data,
      invalidatesTags: (_result, _error, { teamId }) => [{ type: 'TransferPlans', id: teamId }],
    }),
    deleteTransferPlan: builder.mutation<void, { teamId: number; planId: number }>({
      query: ({ teamId, planId }) => ({ url: `/teams/${teamId}/transfer-plans/${planId}`, method: 'DELETE' }),
      invalidatesTags: (_result, _error, { teamId }) => [{ type: 'TransferPlans', id: teamId }],
    }),
    // The round's plans in a new priority order, the first tried first.
    orderTransferPlans: builder.mutation<TransferOverview, { teamId: number; planIds: number[] }>({
      query: ({ teamId, planIds }) => ({
        url: `/teams/${teamId}/transfer-plans/order`,
        method: 'PUT',
        body: { plan_ids: planIds },
      }),
      transformResponse: (response: Envelope<TransferOverview>) => response.data,
      invalidatesTags: (_result, _error, { teamId }) => [{ type: 'TransferPlans', id: teamId }],
    }),
    getTransferMarket: builder.query<TransferMarket, { teamId: number; position?: string; search?: string }>({
      query: ({ teamId, position, search }) => ({
        url: `/teams/${teamId}/transfer-market`,
        params: { ...(position ? { position } : {}), ...(search ? { search } : {}) },
      }),
      transformResponse: (response: Envelope<TransferMarket>) => response.data,
      providesTags: (_result, _error, { teamId }) => [{ type: 'TransferPlans', id: `market-${teamId}` }],
    }),
    // A draft league's transfers in a processed round (the latest, without one).
    getLeagueTransfers: builder.query<LeagueTransfers, { leagueId: number; roundId?: number }>({
      query: ({ leagueId, roundId }) => ({
        url: `/leagues/${leagueId}/transfers`,
        params: roundId ? { round_id: roundId } : undefined,
      }),
      transformResponse: (response: Envelope<LeagueTransfers>) => response.data,
      providesTags: (_result, _error, { leagueId }) => [{ type: 'TransferPlans', id: `league-${leagueId}` }],
    }),
  }),
});

export const {
  useGetTransferPlansQuery,
  useCheckTransferPlanMutation,
  useCreateTransferPlanMutation,
  useUpdateTransferPlanMutation,
  useDeleteTransferPlanMutation,
  useOrderTransferPlansMutation,
  useGetTransferMarketQuery,
  useGetLeagueTransfersQuery,
} = transfersApi;
