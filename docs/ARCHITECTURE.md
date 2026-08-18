# Architecture

This is a modular monolith built with Next.js App Router and TypeScript. Route groups separate customer and admin experiences; `src/lib` holds domain constants, validation, money formatting, and Supabase access. Supabase provides Auth, Postgres, and RLS. Server actions/API routes own transactional checkout, admin workflow transitions, and payment webhooks. `src/services/notifications` is the only provider boundary for Resend and WhatsApp; business workflows queue durable notification jobs and never call providers directly.

Browser code may use only the Supabase URL and anon key. Service-role credentials are server-only and reserved for tightly scoped jobs. Domain modules must validate input with Zod, represent money as integer paise, and derive business dates in `Asia/Kolkata`.
