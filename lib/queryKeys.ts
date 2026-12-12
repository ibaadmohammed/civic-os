/**
 * Query Key Factory for TanStack Query
 * 
 * Centralized query keys for consistent cache management
 */

export type ReportFilters = {
  category?: string;
  status?: string;
  sort?: 'latest' | 'upvoted' | 'oldest-unresolved';
};

export type FeedFilters = {
  page?: number;
  category?: string;
  status?: string;
  sort?: string;
};

export const queryKeys = {
  // Reports
  reports: ['reports'] as const,
  reportList: (filters?: ReportFilters) => ['reports', 'list', filters] as const,
  reportDetail: (id: string) => ['reports', 'detail', id] as const,
  
  // Comments
  reportComments: (reportId: string) => ['reports', reportId, 'comments'] as const,
  
  // User upvotes
  userUpvotes: (userId: string) => ['upvotes', 'user', userId] as const,
  reportUpvoteStatus: (reportId: string, userId: string) => 
    ['reports', reportId, 'upvote', userId] as const,
  
  // MLAs
  mlaStats: ['mlas', 'stats'] as const,
  mlaDetail: (name: string) => ['mlas', 'detail', name] as const,
  
  // Dashboard
  dashboardStats: ['dashboard', 'stats'] as const,
  dashboardFeed: (filters?: FeedFilters) => ['dashboard', 'feed', filters] as const,
} as const;
