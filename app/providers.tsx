"use client";

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

// Dynamically import DevTools to avoid issues in production
let ReactQueryDevtools: any = null;
if (process.env.NODE_ENV === 'development') {
  import('@tanstack/react-query-devtools').then((mod) => {
    ReactQueryDevtools = mod.ReactQueryDevtools;
  });
}

/**
 * Query Client Provider for TanStack Query
 * 
 * Wraps the app with QueryClientProvider for global cache management
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Data is considered fresh for 1 minute
            staleTime: 60_000,
            
            // Keep unused data in cache for 5 minutes
            gcTime: 1000 * 60 * 5,
            
            // Don't refetch on window focus (too aggressive)
            refetchOnWindowFocus: false,
            
            // Retry failed requests once
            retry: 1,
          },
          mutations: {
            // Don't retry mutations (user must manually retry)
            retry: 0,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* DevTools only in development */}
      {process.env.NODE_ENV === 'development' && ReactQueryDevtools && (
        <ReactQueryDevtools initialIsOpen={false} position="bottom-right" />
      )}
    </QueryClientProvider>
  );
}