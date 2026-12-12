import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { toast } from 'sonner';

/**
 * Input for adding a comment
 */
type CommentInput = {
  reportId: string;
  content: string;
};

/**
 * Comment data structure
 */
export type Comment = {
  id: string;
  content: string;
  isOfficial: boolean;
  createdAt: string;
  user: { 
    id: string; 
    name: string; 
    role: string; 
  };
};

/**
 * Add Comment Mutation Hook
 * 
 * Features:
 * - Optimistic UI updates (shows pending comment immediately)
 * - Automatic rollback on error
 * - Replaces temp comment with real server response
 * - Updates comment count in report detail
 * 
 * @example
 * const addComment = useAddCommentMutation();
 * addComment.mutate({ reportId: '123', content: 'Great work!' });
 */
export function useAddCommentMutation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ reportId, content }: CommentInput): Promise<{ comment: Comment }> => {
      const res = await fetch(`/api/reports/${reportId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to add comment');
      }
      
      return res.json();
    },
    
    // Optimistic update - show comment immediately
    onMutate: async ({ reportId, content }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ 
        queryKey: queryKeys.reportComments(reportId) 
      });
      
      // Snapshot previous comments
      const previousComments = queryClient.getQueryData<Comment[]>(
        queryKeys.reportComments(reportId)
      );
      
      // Create temporary comment with temp ID
      const tempComment: Comment = {
        id: `temp-${Date.now()}`,
        content,
        isOfficial: false,
        createdAt: new Date().toISOString(),
        user: { 
          id: 'temp', 
          name: 'You', 
          role: 'CITIZEN' 
        },
      };
      
      // Optimistically add comment to cache
      queryClient.setQueryData<Comment[]>(
        queryKeys.reportComments(reportId),
        (old = []) => [...old, tempComment]
      );
      
      // Return context for rollback
      return { previousComments, tempComment };
    },
    
    // Rollback on error
    onError: (err, { reportId }, context) => {
      if (context?.previousComments) {
        queryClient.setQueryData(
          queryKeys.reportComments(reportId),
          context.previousComments
        );
      }
      toast.error('Failed to add comment. Please try again.');
    },
    
    // Replace temp comment with real one on success
    onSuccess: (data, { reportId }) => {
      const newComment = data.comment;
      
      // Replace temp comment with real comment
      queryClient.setQueryData<Comment[]>(
        queryKeys.reportComments(reportId),
        (old = []) => {
          // Remove all temp comments
          const filtered = old.filter(c => !c.id.startsWith('temp-'));
          // Add real comment
          return [...filtered, newComment];
        }
      );
      
      // Invalidate report detail (comment count changed)
      queryClient.invalidateQueries({ 
        queryKey: queryKeys.reportDetail(reportId) 
      });
      
      toast.success('Comment added');
    },
  });
}
