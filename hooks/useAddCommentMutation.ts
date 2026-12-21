import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/reports/queryKeys";
import { addReportComment } from "@/lib/api/client";
import { toast } from "sonner";

type CommentInput = {
  reportId: string;
  content: string;
};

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

export function useAddCommentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ reportId, content }: CommentInput) =>
      addReportComment<Comment>(reportId, content),

    onMutate: async ({ reportId, content }) => {
      await queryClient.cancelQueries({
        queryKey: queryKeys.reportComments(reportId),
      });

      const previousComments = queryClient.getQueryData<Comment[]>(
        queryKeys.reportComments(reportId),
      );

      const tempComment: Comment = {
        id: `temp-${Date.now()}`,
        content,
        isOfficial: false,
        createdAt: new Date().toISOString(),
        user: {
          id: "temp",
          name: "You",
          role: "CITIZEN",
        },
      };

      queryClient.setQueryData<Comment[]>(
        queryKeys.reportComments(reportId),
        (old = []) => [...old, tempComment],
      );

      return { previousComments, tempComment };
    },

    onError: (err, { reportId }, context) => {
      if (context?.previousComments) {
        queryClient.setQueryData(
          queryKeys.reportComments(reportId),
          context.previousComments,
        );
      }
      toast.error("Failed to add comment. Please try again.");
    },

    onSuccess: (data, { reportId }) => {
      const newComment = data.comment;

      queryClient.setQueryData<Comment[]>(
        queryKeys.reportComments(reportId),
        (old = []) => {
          const filtered = old.filter((c) => !c.id.startsWith("temp-"));
          return [...filtered, newComment];
        },
      );

      queryClient.invalidateQueries({
        queryKey: queryKeys.reportDetail(reportId),
      });

      toast.success("Comment added");
    },
  });
}
