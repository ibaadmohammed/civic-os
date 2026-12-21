import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/reports/queryKeys";
import { updateReportStatus } from "@/lib/api/client";
import { toast } from "sonner";

type StatusUpdateInput = {
  reportId: string;
  status: string;
  note?: string;
  fixPhotoUrl?: string;
  rejectionReason?: string;
  workPhotoUrls?: string[];
};

export function useUpdateStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: StatusUpdateInput) => {
      const { reportId, ...body } = input;
      return updateReportStatus(reportId, body);
    },

    onMutate: async ({ reportId, status }) => {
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
            status,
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
      toast.error("Failed to update status. Please try again.");
    },

    onSuccess: (data, { reportId }) => {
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

      toast.success("Status updated successfully");
    },
  });
}
