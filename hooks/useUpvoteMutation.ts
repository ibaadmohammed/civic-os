import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { toast } from 'sonner';

type UpvoteResponse = {
  upvoted: boolean;
  upvoteCount: number;
};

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
    
    onMutate: async () => {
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
          
          const isCurrentlyUpvoted = old.userUpvoted;
          
          return {
            ...old,
            userUpvoted: !isCurrentlyUpvoted,
            upvoteCount: old.upvoteCount + (isCurrentlyUpvoted ? -1 : 1),
          };
        }
      );
      
      return { previousReport };
    },
    
    onError: (err, variables, context) => {
      if (context?.previousReport) {
        queryClient.setQueryData(
          queryKeys.reportDetail(reportId),
          context.previousReport
        );
      }
      
      toast.error('Failed to upvote. Please try again.');
    },
    
    onSettled: () => {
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
    },
    
    onSuccess: (data) => {
      toast.success(data.upvoted ? 'Upvoted!' : 'Upvote removed');
    },
  });
}
