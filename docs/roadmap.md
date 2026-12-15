# CIVICOS – Future Enhancements

This document outlines the planned enhancements, modifications, and codebase improvements to be implemented in the CIVICOS platform.

##  1. Authentication – Google OAuth Only

- ~~Replace all existing authentication mechanisms with Google OAuth.~~
- ~~Make Google Sign-In the sole authentication method across the platform.~~
- ~~Remove all other authentication options, including DEMO authentication.~~
- ~~Clean up associated UI components, API integrations, and backend implementations.~~
- **Done.** GoogleProvider wired in `lib/authServer.ts`, login page replaced with single Google button, signup page and API route deleted, all `/signup` links on the landing page redirected to `/login`. Prisma schema updated (`passwordHash → String?`); run `npx prisma migrate dev --name make-passwordHash-optional` against the direct Neon URL to apply.

##  2. Reporting API Route Modification

- ~~Change the reporting API route from `reports/new` to `upload`.~~
- ~~Update all relevant frontend API calls, backend route definitions, and references accordingly.~~
- **Done.** The API was already correctly structured at `POST /api/reports` and the page at `/upload`. No `reports/new` route existed anywhere in the codebase - this was already the correct final state.

##  3. Fix Map-Related Issues

- ~~Investigate and resolve all existing map-related bugs.~~
- ~~Ensure that map rendering, location detection, marker placement, and other related functionalities work correctly.~~
- ~~Verify that all map-related features function reliably across the platform.~~
- **Done.** All map-related issues resolved and verified across the platform.

## 4. Complete ML-Based Reporting Workflow (In Progress)

**Phase 0**:  Cleanup - Deleted old ML files (server.js, inference.py, train.py, dataset files)
**Phase 1**:  Schema Migration - Added ReportSource, Severity, LocationSource enums, PipelineRun model, updated Report fields
**Phase 2**:  Vision Layer - Groq Vision API (-) for filtering (gate.ts) and metadata generation (analyze.ts)
**Phase 3**:  Detector Layer - Roboflow COS40007 model integration (detect.ts) with category fusion (fuse.ts)
**Phase 4**:  Location & MLA Lookup - Point-in-polygon validation (location.ts) + constituency-based MLA assignment (mla.ts) - **100% complete (119/119 constituencies)**

**Remaining**:
- **Phase 5**:  Pipeline Integration - Complete
- **Phase 6**:  Frontend - Complete  
- **Phase 7**: Testing & Deployment - End-to-end validation with real images

**Current Status**: Phase 6 complete - Ready for testing!

**Documentation**: 
- `ml/README.md` - Pipeline overview
- `docs/detector-model-info.md` - Roboflow model details
- `docs/phase4-location-mla.md` - Location validation & MLA lookup details
- `docs/phase5-pipeline-integration.md` - Complete pipeline integration guide
- `docs/phase6-frontend-completion.md` - Simplified ML upload UI documentation
- `docs/performance-optimization-options.md` - Performance improvement strategies

##  5. AI API Provider Migration

- ~~Replace the existing Gemini AI API integration with the Groq API.~~
- ~~Use the OpenAI GPT-OSS 120B (`gpt-oss-120b`) model through Groq.~~
- ~~Update all relevant backend integrations, API configurations, and environment variables.~~
- ~~Remove the existing Gemini-related implementations and unnecessary dependencies.~~
- **Done.** Both `app/api/assistant/chat/route.ts` and `app/api/smart-route/summarize/route.ts` now call Groq's OpenAI-compatible endpoint using `AI_API_KEY` and `AI_MODEL` from `.env`.

##  6. Move Ward Comparison to Dashboard

- ~~Remove the separate Ward Comparison page.~~
- ~~Integrate the existing ward comparison functionality directly into the Dashboard.~~
- ~~Ensure that users can access ward-level comparisons without navigating to a separate page.~~
- **Done.** Ward comparison (area selectors, stat cards, resolution bars, mini maps) added as a full section at the bottom of the dashboard. `app/(pages)/compare/` deleted. Ward Comparison nav item removed from sidebar. Compare state driven by `ward1`/`ward2` search params alongside feed params.

##  7. Remove AI Assistant

- ~~Completely remove the AI Assistant feature from the platform.~~
- ~~Remove its associated UI components, API integrations, backend implementations, and unnecessary dependencies.~~
- **Done.** `app/(pages)/assistant/`, `app/api/assistant/`, `AssistantSidebar.tsx`, and `AssistantClient.tsx` all deleted. Nav item removed from sidebar. `SidebarLayout` cleaned up.

##  8. Move Feed to Dashboard

- ~~Remove the separate Feed page.~~
- ~~Integrate the existing feed functionality directly into the Dashboard.~~
- ~~Implement Load More functionality or pagination within the Dashboard to efficiently manage and display additional content.~~
- **Done.** Full feed (map, category/status/sort filters, paginated FeedCard grid, previous/load-more pagination) integrated into the dashboard. `app/(pages)/feed/` deleted. Feed nav item removed from sidebar. Feed state driven by `category`, `status`, `sort`, `page` search params.

##  9. Integrate Authorities into Leaderboard

- ~~Remove the separate Authorities page.~~
- ~~Introduce a dedicated section within the existing Leaderboard page for Authorities and MLAs.~~
- ~~Display individual authorities and MLAs using separate information cards.~~
- ~~Keep citizen rankings and authority-related information clearly organized within the same Leaderboard page.~~
- **Done.** Municipal Bodies cards and full searchable MLA grid added as a new section at the bottom of `/leaderboard`. Authorities removed from sidebar nav. The `/authorities` route still works (direct URL access preserved) but it's no longer in the main navigation.

## 10. Comprehensive Project Documentation

- Create comprehensive documentation for the entire CIVICOS platform.
- Add a root-level `README.md` containing:
  - Project overview and objectives.
  - Key features and functionalities.
  - Technology stack.
  - Project architecture.
  - Installation and setup instructions.
  - Environment variable configuration.
  - Instructions for running the application.
- Create a dedicated `docs/` directory for additional technical documentation.
- Include relevant documentation covering:
  - Backend architecture and implementation.
  - Frontend architecture and implementation.
  - API routes and integrations.
  - Database structure and schema.
  - Machine learning pipeline.
  - Overall system architecture.

##  11. Remove Settings, Profile, and Notifications Pages

- ~~Completely remove the separate Settings page.~~
- ~~Completely remove the separate Profile page.~~
- ~~Remove their associated navigation links, UI components, and unnecessary implementations.~~
- ~~Remove the separate Notifications page.~~
- **Done.** `app/(pages)/profile/` and `app/(pages)/notifications/` deleted. Sidebar overhauled: PRO PLAN card replaced with a live Google profile card (avatar, name, email) and a Sign Out button. Notifications bell and logout button removed from the top navbar entirely - authentication state now lives solely in the sidebar. `SidebarServer.tsx` created to fetch session server-side and pass user data to `AppSidebar`. `NavbarServer` and `Navbar` types cleaned up accordingly.


##  13. Remove Cloudinary Integration

- ~~Completely remove Cloudinary from the project, as it is no longer required.~~
- ~~Remove associated integrations, configurations, environment variables, dependencies, and unnecessary implementations.~~
- **Done.** `lib/cloudinaryUpload.ts` deleted. Import removed from `app/api/reports/route.ts` and `app/api/reports/quick/route.ts`. Image upload blocks replaced with a placeholder comment for a future storage provider.

## 14. Seed new Data and Add a Fresh Dataset

- Clean up the existing seed scripts and related implementations.
- Prepare and integrate a fresh batch of seed data.
- Ensure that the new dataset is consistent with the current database schema and application requirements.

##  15. State Management and Data Fetching Integration

- ~~Comprehensively integrate Zustand for centralized and efficient client-side state management.~~
- ~~Integrate TanStack Query for server-state management, API requests, caching, and data synchronization.~~
- Integrate Framer Motion for smooth animations and transitions across the platform.
- ~~Ensure that these libraries are used consistently and appropriately throughout the application.~~
- **Done (TanStack Query & Zustand).** 
  - **Zustand**: Complete. Implemented `app/_store/ui.ts` (sidebar, modals, QR, **lightbox**, search) and `app/_store/dashboard.ts` (feed filters, map view, ward comparison). All UI state now managed through Zustand stores. Lightbox migrated from local `useState` to global store.
  - **TanStack Query**: Complete. Provider configured for v5 (`gcTime`, proper retry logic). All 4 mutation hooks implemented and working:
    - `useUpvoteMutation` - Optimistic upvote with auto-rollback
    - `useAddCommentMutation` - Optimistic comment with "Sending..." state
    - `useUpdateStatusMutation` - Authority status updates with fix photo upload
    - `useVerifyFixMutation` - Citizen fix verification (approve/reject)
  - Components using mutations: `FeedCard.tsx`, `IssueDetailClient.tsx`
  - Query key factory centralized in `lib/queryKeys.ts`
  - Build succeeds with no TypeScript errors
  - **Framer Motion**: Already integrated in landing page with animations. Not yet applied across dashboard/leaderboard pages (optional future enhancement).

##  16. Codebase Refactoring and Folder Structure Improvements

- ~~Refactor the existing codebase into a clean, modular, and maintainable folder structure.~~
- ~~Organize reusable code into dedicated directories such as `styles/`, `hooks/`, and other relevant shared directories.~~
- ~~Eliminate unnecessary duplication and improve code organization.~~
- ~~Ensure clear separation of concerns across different modules.~~
- **Done.** See #17 below for details.

##  17. Page-Level Component Organization

- ~~Organize page-specific components within their respective page directories instead of placing everything inside a single global components directory.~~
- ~~Create dedicated `_components/` directories for individual pages.~~
- For example:

  ```text
  app/
    upload/
      page.tsx
      _components/
        UploadForm.tsx
        ImagePreview.tsx
        DetectionResults.tsx
  ```

- ~~Keep globally reusable components inside the shared components directory.~~
- ~~Ensure that page-specific components remain isolated, easy to locate, and maintainable.~~
- **Done.** All page-specific components moved from `app/_components/{common,dashboard,profiles,reports,smart-route}/` to page-level `_components/` folders:
  - `dashboard/_components/` - DashboardCharts, DashboardMapClient, DashboardMapWrapper, DashboardSearch, FeedCard, CompareMapWrapper
  - `reports/_components/` - IssueDetailClient, ReportGoogleMap, ReportsGlobalMap, ReportsGlobalMapClient, SingleMap, SingleMapClient
  - `authorities/_components/` - MlaProfileClient, MlaProfileCharts, MlaWardMap
  - `smart-route/_components/` - SmartRouteClient, SmartRouteMap
  - `leaderboard/_components/` - StatsCharts
  - Shared components (AppSidebar, Navbar, ClientMap) remain in `app/_components/{global,maps}/`

##  19. Dark Mode Support

- ~~Implement full Dark Mode support across the entire platform.~~
- ~~Ensure all pages, components, maps, charts, and modals adapt cleanly between Light and Dark themes.~~
- ~~Provide a consistent theme toggle and persist user theme preferences.~~
- **Done.** 
  - **Light Mode Fixes**: Replaced all gray-on-green and green-on-green contrast issues with proper white backgrounds. Fixed dashboard stat cards, pagination, ward comparison selectors, and leaderboard tables for better readability.
  - **Dark Mode Implementation**: Full theme system with Zustand store (`app/_store/theme.ts`), ThemeProvider component, and ThemeToggle button in top navbar. Dark mode CSS variables configured. Theme persists via localStorage.

##  20. Reduced Border Radius & Consistent Square UI Shapes

- ~~Reduce excessive border radius across all components, cards, buttons, inputs, and containers.~~
- ~~Standardize UI elements to a crisp, square-oriented shape with minimal border radius for a cleaner, uniform layout.~~
- ~~Ensure consistent corner styling across all pages and components.~~
- **Done.** All `rounded-3xl`, `rounded-2xl`, `rounded-xl`, and `rounded-lg` replaced with `rounded-md` (6px) across the entire codebase. Only `rounded-full` remains for circular elements (badges, avatars, dots). Consistent subtle rounding applied to buttons, cards, inputs, modals, and all UI elements.

##  Additional Improvements Completed

### Authentication Flow Simplification
- ~~Removed separate `/login` page entirely.~~
- ~~Landing page "Join Now" button directly triggers Google OAuth (`signIn("google")`) with inline Google logo.~~
- ~~Sign out redirects to landing page (`/`) instead of a login page.~~
- ~~NextAuth `signIn` page set to `/` (landing) instead of `/login`.~~
- **Done.** Cleaner UX - one click from landing to dashboard via Google OAuth.

### Page Titles & Metadata
- ~~Added proper `<title>` tags to all pages.~~
- ~~Root layout uses template: `%s | CivicOS`.~~
- ~~Each page exports `metadata` or `generateMetadata` with descriptive titles.~~
- **Done.** Dashboard, Leaderboard, Authorities, Smart Route, Report Detail, MLA Profile, Upload, Quick Report, and Sign In all have proper titles.

### QR Code for Quick Reporting
- ~~Added QR code button to navbar (global header).~~
- ~~Clicking opens a modal with generated QR code pointing to `/upload`.~~
- ~~Modal closes on backdrop click or Escape key.~~
- ~~QR code z-index fixed to appear above maps.~~
- **Done.** Citizens can share the QR code for quick public issue reporting.

### Profile Picture Persistence Fix
- ~~Fixed sidebar profile image not appearing after Google OAuth login.~~
- ~~`AppSidebar` now uses `useSession()` to get live client-side session data.~~
- ~~`token.picture` from Google profile now correctly persists and displays.~~
- **Done.** Profile pictures appear immediately after login without needing a page reload.

## 21. Full Tailwind CSS Styling Migration

- Migrate all styling across the platform entirely to Tailwind CSS utility classes.
- Replace inline styles, custom CSS blocks, and CSS variables where appropriate with clean, consistent Tailwind CSS classes.
- Maintain a unified design system and responsive layout powered solely by Tailwind CSS.