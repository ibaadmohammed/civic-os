import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { toast } from 'sonner';

type VerifyInput = {
  reportId: string;
  verified: boolean;
};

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
    
    onMutate: async ({ reportId, verified }) => {
      await queryClient.cancelQueries({ 
        queryKey: queryKeys.reportDetail(reportId) 
      });
      
      const previousReport = queryClient.getQueryData(
        queryKeys.reportDetail(reportId)
      );
      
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
    
    onError: (err, { reportId }, context) => {
      if (context?.previousReport) {
        queryClient.setQueryData(
          queryKeys.reportDetail(reportId),
          context.previousReport
        );
      }
      toast.error('Verification failed. Please try again.');
    },
    
    onSuccess: (data, { reportId, verified }) => {
      queryClient.invalidateQueries({ 
        queryKey: queryKeys.reportDetail(reportId) 
      });
      
      queryClient.invalidateQueries({ 
        queryKey: ['reports', 'list'],
        exact: false,
      });
      
      queryClient.invalidateQueries({ 
        queryKey: ['dashboard', 'feed'],
        exact: false,
      });
      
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
