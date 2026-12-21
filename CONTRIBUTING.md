# Contributing to CivicOS

Thanks for helping improve CivicOS. Keep changes small, focused, and easy to review.

## Getting started

1. Clone the repository and move into it:

   ```bash
   git clone <repo-url>
   cd civic-os
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file with the variables listed under **Environment Variables** in the README (database URL, NextAuth secrets, Google OAuth, AI/ML keys, blob token).

4. Set up the database:

   ```bash
   npx prisma generate
   npx prisma migrate dev
   ```

   Optionally load demo data:

   ```bash
   npm run seed
   ```

5. Run the app:

   ```bash
   npm run dev
   ```

6. Before opening a PR, make sure these pass:

   ```bash
   npm run lint
   npx tsc --noEmit
   npm run build
   ```

## Branch naming

Use short, prefixed branch names:

- `fix/<short-description>` - bug fixes
- `feat/<short-description>` - new features
- `docs/<short-description>` - documentation
- `refactor/<short-description>` - code restructuring
- `chore/<short-description>` - tooling, deps, cleanup

Examples: `fix/report-status-update`, `feat/ward-filter`, `docs/api-examples`.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/) style:

- `feat: add ward-wise report filter`
- `fix: correct MLA assignment on escalation`
- `docs: update API examples`
- `refactor: move routing loaders under server/`
- `chore: bump prisma client`

Keep the subject line under 72 characters, imperative mood, and no trailing period.

## Pull requests

- One PR per change; keep it focused.
- Describe what changed and why in the PR body.
- Ensure lint, typecheck, and build pass before requesting review.
