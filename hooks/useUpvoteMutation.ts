import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { toast } from 'sonner';

/**
 * Response from upvote API
 */
type UpvoteResponse = {
  upvoted: boolean;
  upvoteCount: number;
};

/**
 * Upvote Mutation Hook
 * 
 * Features:
 * - Optimistic UI updates (instant feedback)
 * - Automatic rollback on error
 * - Cache invalidation for feed lists
 * - Toast notifications
 * 
 * @param reportId - ID of the report to upvote/unupvote
 */
export function useUpvoteMutation(reportId: string) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (): Promise<UpvoteResponse> => {
      const res = await fetch(`/api/reports/${reportId}/upvote`, {
        method: 'POST',
      });
      
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to upvote');
      }
      
      return res.json();
    },
    
    // Optimistic update - runs immediately before API call
    onMutate: async () => {
      // Cancel any outgoing refetches to avoid overwriting optimistic update
      await queryClient.cancelQueries({ 
        queryKey: queryKeys.reportDetail(reportId) 
      });
      
      // Snapshot previous value for rollback
      const previousReport = queryClient.getQueryData(
        queryKeys.reportDetail(reportId)
      );
      
      // Optimistically update the cache
      queryClient.setQueryData(
        queryKeys.reportDetail(reportId), 
        (old: any) => {
          if (!old) return old;
          
          const isCurrentlyUpvoted = old.userUpvoted;
          
          return {
            ...old,
            userUpvoted: !isCurrentlyUpvoted,
            upvoteCount: old.upvoteCount + (isCurrentlyUpvoted ? -1 : 1),
          };
        }
      );
      
      // Return context for potential rollback
      return { previousReport };
    },
    
    // Rollback on error
    onError: (err, variables, context) => {
      // Restore previous state
      if (context?.previousReport) {
        queryClient.setQueryData(
          queryKeys.reportDetail(reportId),
          context.previousReport
        );
      }
      
      // Show error toast
      toast.error('Failed to upvote. Please try again.');
    },
    
    // Always refetch after success or error to sync with server
    onSettled: () => {
      // Invalidate report detail
      queryClient.invalidateQueries({ 
        queryKey: queryKeys.reportDetail(reportId) 
      });
      
      // Invalidate feed lists (upvote count changed on cards)
      queryClient.invalidateQueries({ 
        queryKey: ['reports', 'list'],
        exact: false,
      });
      
      // Invalidate dashboard feed
      queryClient.invalidateQueries({ 
        queryKey: ['dashboard', 'feed'],
        exact: false,
      });
    },
    
    // Success callback
    onSuccess: (data) => {
      toast.success(data.upvoted ? 'Upvoted!' : 'Upvote removed');
    },
  });
}
