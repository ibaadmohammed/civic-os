import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createReport } from "@/lib/api/client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export function useCreateReportMutation() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (formData: FormData) => createReport(formData),

    onSuccess: (data) => {
      if (data.whatsapp?.sent && data.whatsapp.sent > 0) {
        toast.success(
          `Report created! WhatsApp alert sent to ${data.whatsapp.sent} resident(s).`,
        );
      } else {
        toast.success("Report created successfully!");
      }

      queryClient.invalidateQueries({
        queryKey: ["reports", "list"],
        exact: false,
      });

      queryClient.invalidateQueries({
        queryKey: ["dashboard", "feed"],
        exact: false,
      });

      router.push(`/reports/${data.report.id}`);
    },

    onError: (error: Error) => {
      toast.error(error.message || "Something went wrong. Please try again.");
    },
  });
}
