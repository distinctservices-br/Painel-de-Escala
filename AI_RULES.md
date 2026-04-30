# AI Rules & Project Guidelines

## Tech Stack
- **Framework**: React 18 with Vite as the build tool.
- **Language**: TypeScript for type safety and better developer experience.
- **Styling**: Tailwind CSS for utility-first styling and responsive design.
- **UI Components**: shadcn/ui (built on Radix UI) for accessible, unstyled components.
- **Icons**: Lucide React for a consistent and lightweight icon set.
- **Routing**: React Router 6 for client-side navigation.
- **State Management**: React Hooks (Context, State) and TanStack Query for data synchronization.
- **Forms & Validation**: React Hook Form combined with Zod for schema-based validation.
- **Utilities**: Date-fns for date manipulation and XLSX for Excel exports.
- **Notifications**: Sonner for sleek, toast-style notifications.

## Library Usage Rules

### 1. UI & Styling
- **Tailwind CSS**: Use Tailwind classes for all styling. Avoid writing custom CSS in `.css` files unless absolutely necessary (e.g., complex animations or third-party overrides).
- **shadcn/ui**: Always check if a component exists in `src/components/ui/` before building a new one. If a new shadcn component is needed, it should be added to that directory.
- **Responsive Design**: Use Tailwind's responsive prefixes (`sm:`, `md:`, `lg:`, etc.) to ensure the app works on all screen sizes.

### 2. Icons
- **Lucide React**: Use Lucide for all icons. Maintain consistent sizing (usually `h-4 w-4` or `h-5 w-5`) and stroke widths.

### 3. State & Data
- **Local State**: Use `useState` and `useReducer` for component-level state.
- **Persistence**: Use the existing storage layer in `src/lib/storage.ts` for any data that needs to persist in `localStorage`.
- **Data Fetching**: Use TanStack Query (`@tanstack/react-query`) for any future API integrations.

### 4. Routing
- **React Router**: Keep all route definitions in `src/App.tsx`. Use the `Link` component from `react-router-dom` for internal navigation.

### 5. Forms
- **Validation**: Use **Zod** to define schemas for any complex data structures or form inputs.
- **Form Handling**: Use **React Hook Form** for managing form state and validation errors.

### 6. Code Structure
- **Components**: Small, focused components in `src/components/`.
- **Pages**: Main view components in `src/pages/`.
- **Hooks**: Custom logic should be extracted into hooks in `src/hooks/`.
- **Lib**: Business logic, types, and utilities should reside in `src/lib/`.

### 7. Best Practices
- **TypeScript**: Avoid using `any`. Define interfaces or types for all data structures in `src/lib/types.ts`.
- **Performance**: Use `useMemo` and `useCallback` for expensive calculations or stable function references in large lists (like the schedule grid).
- **Error Handling**: Let errors bubble up or use toasts to inform the user of issues.