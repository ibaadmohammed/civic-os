# CIVICOS – Future Enhancements

This document outlines the planned enhancements, modifications, and codebase improvements to be implemented in the CIVICOS platform.

## 1. Authentication – Google OAuth Only

- Replace all existing authentication mechanisms with Google OAuth.
- Make Google Sign-In the sole authentication method across the platform.
- Remove all other authentication options, including DEMO authentication.
- Clean up associated UI components, API integrations, and backend implementations.

## 2. Reporting API Route Modification

- Change the reporting API route from `reports/new` to `upload`.
- Update all relevant frontend API calls, backend route definitions, and references accordingly.

## 3. Fix Map-Related Issues

- Investigate and resolve all existing map-related bugs.
- Ensure that map rendering, location detection, marker placement, and other related functionalities work correctly.
- Verify that all map-related features function reliably across the platform.

## 4. Complete ML-Based Reporting Workflow

- Completely replace the existing upload page with a comprehensive ML-based reporting workflow.
- Integrate the machine learning pipeline directly into the reporting process.
- Ensure that uploaded images are processed through the ML pipeline for automated civic issue detection and reporting.
- Ensure that the complete reporting workflow is properly integrated with the frontend and backend.

## 5. AI API Provider Migration

- Replace the existing Gemini AI API integration with the Groq API.
- Use the OpenAI GPT-OSS 120B (`gpt-oss-120b`) model through Groq.
- Update all relevant backend integrations, API configurations, and environment variables.
- Remove the existing Gemini-related implementations and unnecessary dependencies.

## 6. Move Ward Comparison to Dashboard

- Remove the separate Ward Comparison page.
- Integrate the existing ward comparison functionality directly into the Dashboard.
- Ensure that users can access ward-level comparisons without navigating to a separate page.

## 7. Remove AI Assistant

- Completely remove the AI Assistant feature from the platform.
- Remove its associated UI components, API integrations, backend implementations, and unnecessary dependencies.

## 8. Move Feed to Dashboard

- Remove the separate Feed page.
- Integrate the existing feed functionality directly into the Dashboard.
- Implement Load More functionality or pagination within the Dashboard to efficiently manage and display additional content.

## 9. Integrate Authorities into Leaderboard

- Remove the separate Authorities page.
- Introduce a dedicated section within the existing Leaderboard page for Authorities and MLAs.
- Display individual authorities and MLAs using separate information cards.
- Keep citizen rankings and authority-related information clearly organized within the same Leaderboard page.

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

## 11. Remove Settings and Profile Pages

- Completely remove the separate Settings page.
- Completely remove the separate Profile page.
- Remove their associated navigation links, UI components, and unnecessary implementations.

## 12. Upstash Redis Integration – Caching Optimization

- Integrate Upstash Redis to improve application performance and reduce response times.
- Identify appropriate caching opportunities across the platform.
- Implement caching wherever it provides meaningful performance improvements.

## 13. Remove Cloudinary Integration

- Completely remove Cloudinary from the project, as it is no longer required.
- Remove associated integrations, configurations, environment variables, dependencies, and unnecessary implementations.

## 14. Remove Seeded Data and Add a Fresh Dataset

- Completely remove all existing seeded data.
- Clean up the existing seed scripts and related implementations.
- Prepare and integrate a fresh batch of seed data.
- Ensure that the new dataset is consistent with the current database schema and application requirements.

## 15. State Management and Data Fetching Integration

- Comprehensively integrate Zustand for centralized and efficient client-side state management.
- Integrate TanStack Query for server-state management, API requests, caching, and data synchronization.
- Integrate Framer Motion for smooth animations and transitions across the platform.
- Ensure that these libraries are used consistently and appropriately throughout the application.

## 16. Codebase Refactoring and Folder Structure Improvements

- Refactor the existing codebase into a clean, modular, and maintainable folder structure.
- Organize reusable code into dedicated directories such as `styles/`, `hooks/`, and other relevant shared directories.
- Eliminate unnecessary duplication and improve code organization.
- Ensure clear separation of concerns across different modules.

## 17. Page-Level Component Organization

- Organize page-specific components within their respective page directories instead of placing everything inside a single global components directory.
- Create dedicated `_components/` directories for individual pages.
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

- Keep globally reusable components inside the shared components directory.
- Ensure that page-specific components remain isolated, easy to locate, and maintainable.

## 18. Consistent UI Implementation Using shadcn/ui

- Use shadcn/ui as the primary component library for UI development across the platform.
- Ensure consistent usage of shadcn/ui components throughout all pages and features.
- Replace custom implementations with appropriate shadcn/ui components wherever possible.
- Maintain a consistent design system, styling approach, and user experience across the application.

## 19. Dark Mode Support

- Implement full Dark Mode support across the entire platform.
- Ensure all pages, components, maps, charts, and modals adapt cleanly between Light and Dark themes.
- Provide a consistent theme toggle and persist user theme preferences.

## 20. Reduced Border Radius & Consistent Square UI Shapes

- Reduce excessive border radius across all components, cards, buttons, inputs, and containers.
- Standardize UI elements to a crisp, square-oriented shape with minimal border radius for a cleaner, uniform layout.
- Ensure consistent corner styling across all pages and components.

## 21. Full Tailwind CSS Styling Migration

- Migrate all styling across the platform entirely to Tailwind CSS utility classes.
- Replace inline styles, custom CSS blocks, and CSS variables where appropriate with clean, consistent Tailwind CSS classes.
- Maintain a unified design system and responsive layout powered solely by Tailwind CSS.
