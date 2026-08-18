# Engineering guide

- Inspect existing code before modifying it and preserve the established architecture.
- Never hardcode secrets or expose Supabase service-role credentials to the client.
- Store all money as integer paise; format only at the UI boundary.
- Use `Asia/Kolkata` for business dates and menu cut-offs.
- Keep order status and payment status separate.
- Use soft state transitions rather than deleting business transactions.
- Update tests with functionality, and run lint, typecheck, tests, and build before completion.
- Maintain responsive, accessible UI (keyboard support, labels, contrast, focus states).
- Do not use mock data in production paths.
- Keep Supabase migrations version controlled and document new environment variables in `.env.example`.
- Avoid destructive database operations without explicit justification.
