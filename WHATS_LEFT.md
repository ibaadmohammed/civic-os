# 📋 What's Left to Do

Based on the roadmap, here's what still needs to be completed:

---

## 🚧 High Priority (Core Functionality)

### 3. Fix Map-Related Issues ⚠️
**Status:** Not started  
**Description:**
- Investigate and resolve existing map bugs
- Fix map rendering, location detection, marker placement
- Verify map features work reliably across the platform

**Files likely involved:**
- `components/maps/ClientMap.tsx`
- `app/(pages)/dashboard/_components/DashboardMapWrapper.tsx`
- `app/(pages)/reports/_components/SingleMapClient.tsx`
- All other map-related components

---

### 4. Complete ML-Based Reporting Workflow 🤖
**Status:** Not started  
**Description:**
- Replace existing upload page with ML-based workflow
- Integrate ML pipeline for automated civic issue detection
- Process uploaded images through ML for auto-categorization

**Files likely involved:**
- `app/(pages)/upload/page.tsx`
- New API routes for ML processing
- Integration with AI model (Groq API already configured)

---

## 📚 Medium Priority (Documentation & Quality)

### 10. Comprehensive Project Documentation 📖
**Status:** Not started  
**Description:**
- Create root `README.md` with:
  - Project overview and objectives
  - Key features and functionalities
  - Technology stack
  - Architecture
  - Installation and setup
  - Environment variables
  - Running instructions
- Expand `docs/` directory with:
  - Backend architecture
  - Frontend architecture
  - API routes documentation
  - Database schema documentation
  - ML pipeline documentation
  - System architecture diagrams

---

### 14. Remove Seeded Data and Add Fresh Dataset 🗃️
**Status:** Not started  
**Description:**
- Remove all existing seeded data
- Clean up seed scripts
- Prepare and integrate fresh dataset
- Ensure consistency with current schema

**Files likely involved:**
- `prisma/seed.ts` (or similar seed scripts)
- Database migration files
- Sample data JSON files

---

## 🎨 Low Priority (Polish & Enhancement)

### 12. Upstash Redis Integration – Caching Optimization 🚀
**Status:** Not started  
**Description:**
- Integrate Upstash Redis for performance
- Identify caching opportunities
- Implement caching for frequently accessed data

**Suggested caching targets:**
- Dashboard stats
- MLA leaderboard rankings
- Report feed lists
- Ward counts for heatmap

---

### 18. Consistent UI Implementation Using shadcn/ui 🎨
**Status:** Not started  
**Description:**
- Use shadcn/ui as primary component library
- Replace custom components with shadcn/ui equivalents
- Maintain consistent design system

**Components to migrate:**
- Buttons
- Inputs
- Modals
- Dropdowns
- Cards
- Badges

---

### 19. Dark Mode Support 🌙
**Status:** Not started  
**Description:**
- Implement full dark mode across platform
- Ensure all pages/components adapt to dark theme
- Add theme toggle and persist user preference

**Files likely involved:**
- `tailwind.config.ts` - Add dark mode colors
- `app/layout.tsx` - Add theme provider
- All component files - Add dark: variants

---

### 21. Full Tailwind CSS Styling Migration 💅
**Status:** Not started  
**Description:**
- Replace all inline styles with Tailwind classes
- Remove custom CSS blocks and CSS variables
- Ensure consistent Tailwind usage throughout

**Files to check:**
- `app/page.tsx` - Landing page has inline styles
- Other pages with `<style>` blocks
- Components with inline `style={{}}` props

---

## ✅ Optional Enhancements (Nice to Have)

### Framer Motion Animations 🎬
**Status:** Partial (landing page done)  
**Description:**
- Add smooth animations across dashboard/leaderboard
- Fade-in effects for cards
- Smooth transitions between states

**Currently animated:**
- Landing page hero section
- Landing page feature cards
- Landing page carousel

**Could be animated:**
- Dashboard stat cards
- Feed card grid (staggered fade-in)
- Leaderboard rankings
- Modal open/close transitions

---

### Dashboard Filters Connection to Zustand 🔄
**Status:** Optional (URL params work fine)  
**Description:**
- Connect dashboard filters to `useDashboardStore()`
- Replace URL param reading with store state
- Add URL sync logic (optional)

**Current state:** Server Components read URL params (works perfectly)  
**Why change?** Only if you want client-side filter state management

---

## 📊 Priority Summary

| Priority | Tasks | Completion |
|----------|-------|------------|
| **Critical** | Map fixes, ML workflow | 0/2 (0%) |
| **Important** | Documentation, Fresh dataset | 0/2 (0%) |
| **Nice to have** | Redis, shadcn/ui, Dark mode, Tailwind migration | 0/4 (0%) |
| **Optional** | Framer Motion, Dashboard store connection | 1/2 (50%) |

---

## 🎯 Recommended Next Steps

Based on impact and dependencies:

1. **Fix Map Issues** (Critical - affects UX)
2. **ML-Based Reporting** (Critical - core feature)
3. **Project Documentation** (Important - helps onboarding)
4. **Fresh Dataset** (Important - better demo data)
5. **Dark Mode** (Nice polish, high user value)
6. **shadcn/ui Migration** (Consistency improvement)
7. **Redis Caching** (Performance optimization)
8. **Tailwind Migration** (Code quality improvement)

---

## 💡 Notes

### Why Some Items Are Lower Priority

**Dashboard Store Connection:**
- Current URL params work perfectly with Server Components
- Zustand connection would be client-side only
- Not needed unless you want fancy client-side filtering

**Framer Motion:**
- Landing page already has animations
- Dashboard/leaderboard work fine without animations
- Would add polish but not critical

**Tailwind Migration:**
- Most code already uses Tailwind
- Inline styles are mainly in landing page
- Doesn't affect functionality

---

**Total Completed:** 20/29 items (69%)  
**Total Remaining:** 9/29 items (31%)

---

## 🚀 State Management Status

**✅ COMPLETE** - All state management work is done:
- TanStack Query: 4 mutations implemented and working
- Zustand: 2 stores fully integrated
- Lightbox migrated to global store
- Build succeeds with no errors
- Ready for production use

---

**Last Updated:** After completing State Management Migration (#15)
