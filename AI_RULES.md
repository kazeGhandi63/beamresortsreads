# AI Development Rules for Pool Maintenance App

This document outlines the rules and conventions for AI-driven development of this application. Adhering to these rules ensures consistency, maintainability, and leverages the chosen tech stack effectively.

## Tech Stack Overview

This is a modern web application built with the following technologies:

- **Framework**: React with TypeScript for a type-safe, component-based architecture.
- **Build Tool**: Vite for fast development and optimized builds.
- **Backend & Database**: Supabase for authentication, database (PostgreSQL), and other backend services.
- **Styling**: Tailwind CSS, following a design system defined in `src/index.css`.
- **UI Components**: A comprehensive set of pre-built components from `shadcn/ui`.
- **Routing**: `react-router-dom` for all client-side navigation.
- **Data Fetching**: TanStack Query for managing server state, caching, and data synchronization with Supabase.
- **Forms**: `react-hook-form` for performance and `zod` for robust schema validation.
- **Charts & Analytics**: `recharts` for data visualization.
- **Utilities**: `date-fns` for date manipulation and `lucide-react` for icons.

## Library Usage Rules

To maintain code quality and consistency, follow these strict rules for library usage:

### 1. UI and Styling
- **Component Library**: **ALWAYS** use components from `shadcn/ui` (`@/components/ui/...`) for all UI elements (buttons, cards, forms, dialogs, etc.). Do not create custom components for things that already exist in the library.
- **Styling**: **ONLY** use Tailwind CSS utility classes for styling. Do **NOT** use custom CSS files or inline styles. Adhere strictly to the design tokens (colors, spacing, radii) defined in `tailwind.config.ts` and `src/index.css`. Avoid hardcoding colors (e.g., `bg-white`, `text-black`).

### 2. Routing
- **Router**: All application routes **MUST** be defined within the `<Routes>` component in `src/App.tsx` using `react-router-dom`.
- **Navigation**: Use the `useNavigate` hook for programmatic navigation and the `<Link>` component for declarative navigation.

### 3. Data & State Management
- **Server State**: For any data fetching, caching, or mutation related to the Supabase backend, you **MUST** use TanStack Query (`useQuery`, `useMutation`).
- **Client State**: For simple, local component state, use React's built-in hooks (`useState`, `useReducer`). Avoid complex global state management libraries.
- **Backend Client**: All interactions with the backend (database queries, auth) **MUST** use the pre-configured Supabase client from `@/integrations/supabase/client`.

### 4. Forms
- **Form Handling**: All forms **MUST** be built using `react-hook-form`.
- **Validation**: All form validation **MUST** be implemented using `zod` schemas, integrated with `react-hook-form` via `@hookform/resolvers/zod`.

### 5. Analytics & Visualization
- **Charts**: For displaying charts and graphs (e.g., on the Treatment Dashboard), **ONLY** use the `recharts` library.

### 6. Utilities
- **Icons**: All icons **MUST** be imported from the `lucide-react` package.
- **Date & Time**: **ALWAYS** use `date-fns` for any date formatting, parsing, or calculations.
- **Notifications**: Use `sonner` to display toast notifications for user feedback after important actions (e.g., saving data, errors).