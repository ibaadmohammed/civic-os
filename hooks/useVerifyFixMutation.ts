import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/reports/queryKeys";
import { verifyReportFix } from "@/lib/api/client";
import { toast } from "sonner";

type VerifyInput = {
  reportId: string;
  verified: boolean;
};

export function useVerifyFixMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ reportId, verified }: VerifyInput) =>
      verifyReportFix(reportId, verified),

    onMutate: async ({ reportId, verified }) => {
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

          const report = old as Record<string, unknown>;

          return {
            ...report,
            status: verified ? "CONFIRMED_FIXED" : "REOPENED",
            citizenVerified: verified,
            updatedAt: new Date().toISOString(),
          };
        },
      );

      return { previousReport };
    },

    onError: (err, { reportId }, context) => {
      if (context?.previousReport) {
        queryClient.setQueryData(
          queryKeys.reportDetail(reportId),
          context.previousReport,
        );
      }
      toast.error("Verification failed. Please try again.");
    },

    onSuccess: (data, { reportId, verified }) => {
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

      queryClient.invalidateQueries({
        queryKey: queryKeys.mlaStats,
      });

      toast.success(
        verified
          ? "Fix confirmed! Issue marked as resolved."
          : "Issue reopened. Authority will be notified.",
      );
    },
  });
}
