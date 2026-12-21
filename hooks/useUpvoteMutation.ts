import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/reports/queryKeys";
import { upvoteReport, type UpvoteResponse } from "@/lib/api/client";
import { toast } from "sonner";

export function useUpvoteMutation(reportId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (): Promise<UpvoteResponse> => upvoteReport(reportId),

    onMutate: async () => {
      await queryClient.cancelQueries({
        queryKey: queryKeys.reportDetail(reportId),
      });

      const previousReport = queryClient.getQueryData(
        queryKeys.reportDetail(reportId),
      );

      queryClient.setQueryData(
        queryKeys.reportDetail(reportId),
        (old: unknown) => {
          if (!old || typeof old !== "object") return old;

          const report = old as {
            userUpvoted?: boolean;
            upvoteCount?: number;
          } & Record<string, unknown>;

          const isCurrentlyUpvoted = report.userUpvoted === true;
          const currentCount =
            typeof report.upvoteCount === "number" ? report.upvoteCount : 0;

          return {
            ...report,
            userUpvoted: !isCurrentlyUpvoted,
            upvoteCount: currentCount + (isCurrentlyUpvoted ? -1 : 1),
          };
        },
      );

      return { previousReport };
    },

    onError: (err, variables, context) => {
      if (context?.previousReport) {
        queryClient.setQueryData(
          queryKeys.reportDetail(reportId),
          context.previousReport,
        );
      }

      toast.error("Failed to upvote. Please try again.");
    },

    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.reportDetail(reportId),
      });

      queryClient.invalidateQueries({
        queryKey: ["reports", "list"],
        exact: false,
      });

      queryClient.invalidateQueries({
        queryKey: ["dashboard", "feed"],
        exact: false,
      });
    },

    onSuccess: (data) => {
      toast.success(data.upvoted ? "Upvoted!" : "Upvote removed");
    },
  });
}
