import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { toast } from 'sonner';

/**
 * Input for status update
 */
type StatusUpdateInput = {
  reportId: string;
  status: string;
  note?: string;
  fixPhotoUrl?: string;
  rejectionReason?: string;
};

/**
 * Update Status Mutation Hook (Authority only)
 * 
 * Features:
 * - Optimistic status badge update
 * - Handles fix photo upload
 * - Handles rejection reasons
 * - Updates timeline automatically
 * - Cache invalidation across app
 * 
 * @example
 * const updateStatus = useUpdateStatusMutation();
 * updateStatus.mutate({
 *   reportId: '123',
 *   status: 'IN_PROGRESS',
 *   note: 'Starting repairs today'
 * });
 */
export function useUpdateStatusMutation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (input: StatusUpdateInput) => {
      const { reportId, ...body } = input;
      
      const res = await fetch(`/api/reports/${reportId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update status');
      }
      
      return res.json();
    },
    
    // Optimistic update for status badge (but NOT for photos/reasons)
    onMutate: async ({ reportId, status }) => {
      await queryClient.cancelQueries({ 
        queryKey: queryKeys.reportDetail(reportId) 
      });
      
      const previousReport = queryClient.getQueryData(
        queryKeys.reportDetail(reportId)
      );
      
      // Only optimistically update the status field
      queryClient.setQueryData(
        queryKeys.reportDetail(reportId),
        (old: any) => {
          if (!old) return old;
          
          return {
            ...old,
            status,
            updatedAt: new Date().toISOString(),
            // Don't update fixPhotoUrl or rejectionReason - wait for server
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
      toast.error('Failed to update status. Please try again.');
    },
    
    // Refetch to get full timeline update
    onSuccess: (data, { reportId }) => {
      queryClient.invalidateQueries({ 
        queryKey: queryKeys.reportDetail(reportId) 
      });
      
      // Invalidate feed lists (status changed)
      queryClient.invalidateQueries({ 
        queryKey: ['reports', 'list'],
        exact: false,
      });
      
      queryClient.invalidateQueries({ 
        queryKey: ['dashboard', 'feed'],
        exact: false,
      });
      
      toast.success('Status updated successfully');
    },
  });
}
