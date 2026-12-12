import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { toast } from 'sonner';

/**
 * Input for fix verification
 */
type VerifyInput = {
  reportId: string;
  verified: boolean;
};

/**
 * Verify Fix Mutation Hook (Citizen only)
 * 
 * Features:
 * - Citizen approves or rejects authority's fix
 * - Optimistic status update
 * - Updates MLA stats (affects leaderboard)
 * - Timeline update
 * 
 * @example
 * const verifyFix = useVerifyFixMutation();
 * 
 * // Confirm fix
 * verifyFix.mutate({ reportId: '123', verified: true });
 * 
 * // Reject fix (reopen issue)
 * verifyFix.mutate({ reportId: '123', verified: false });
 */
export function useVerifyFixMutation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ reportId, verified }: VerifyInput) => {
      const res = await fetch(`/api/reports/${reportId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verified }),
      });
      
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Verification failed');
      }
      
      return res.json();
    },
    
    // Optimistic update
    onMutate: async ({ reportId, verified }) => {
      await queryClient.cancelQueries({ 
        queryKey: queryKeys.reportDetail(reportId) 
      });
      
      const previousReport = queryClient.getQueryData(
        queryKeys.reportDetail(reportId)
      );
      
      // Optimistically update status and verification
      queryClient.setQueryData(
        queryKeys.reportDetail(reportId),
        (old: any) => {
          if (!old) return old;
          
          return {
            ...old,
            status: verified ? 'CONFIRMED_FIXED' : 'REOPENED',
            citizenVerified: verified,
            updatedAt: new Date().toISOString(),
          };
        }
      );
      
      return { previousReport };
    },
    
    // Rollback on error
    onError: (err, { reportId }, context) => {
      if (context?.previousReport) {
        queryClient.setQueryData(
          queryKeys.reportDetail(reportId),
          context.previousReport
        );
      }
      toast.error('Verification failed. Please try again.');
    },
    
    // Success
    onSuccess: (data, { reportId, verified }) => {
      // Invalidate report detail
      queryClient.invalidateQueries({ 
        queryKey: queryKeys.reportDetail(reportId) 
      });
      
      // Invalidate feed lists
      queryClient.invalidateQueries({ 
        queryKey: ['reports', 'list'],
        exact: false,
      });
      
      queryClient.invalidateQueries({ 
        queryKey: ['dashboard', 'feed'],
        exact: false,
      });
      
      // Invalidate MLA stats (resolution rate changed)
      queryClient.invalidateQueries({ 
        queryKey: queryKeys.mlaStats 
      });
      
      toast.success(
        verified 
          ? 'Fix confirmed! Issue marked as resolved.' 
          : 'Issue reopened. Authority will be notified.'
      );
    },
  });
}
