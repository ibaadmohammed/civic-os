import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

/**
 * Response from report creation API
 */
type CreateReportResponse = {
  report: {
    id: string;
    title: string;
    [key: string]: any;
  };
  whatsapp?: {
    sent: number;
  };
};

/**
 * Create Report Mutation Hook
 * 
 * Features:
 * - Handles FormData upload
 * - Shows loading state during creation
 * - Automatic redirect to report detail on success
 * - WhatsApp notification feedback
 * - Cache invalidation for feed lists
 * 
 * @example
 * const createReport = useCreateReportMutation();
 * createReport.mutate(formData, {
 *   onSuccess: () => console.log('Report created!')
 * });
 */
export function useCreateReportMutation() {
  const router = useRouter();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (formData: FormData): Promise<CreateReportResponse> => {
      const res = await fetch('/api/reports', {
        method: 'POST',
        body: formData,
      });
      
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || 'Failed to create report');
      }
      
      return res.json();
    },
    
    onSuccess: (data) => {
      // Show WhatsApp notification feedback if sent
      if (data.whatsapp?.sent && data.whatsapp.sent > 0) {
        toast.success(
          `Report created! WhatsApp alert sent to ${data.whatsapp.sent} resident(s).`
        );
      } else {
        toast.success('Report created successfully!');
      }
      
      // Invalidate feed lists (new report added)
      queryClient.invalidateQueries({ 
        queryKey: ['reports', 'list'],
        exact: false,
      });
      
      queryClient.invalidateQueries({ 
        queryKey: ['dashboard', 'feed'],
        exact: false,
      });
      
      // Navigate to report detail page
      router.push(`/reports/${data.report.id}`);
    },
    
    onError: (error: Error) => {
      toast.error(error.message || 'Something went wrong. Please try again.');
    },
  });
}
