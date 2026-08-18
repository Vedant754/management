# Decisions

| Decision | Rationale |
| --- | --- |
| Modular monolith | Appropriate for a small business; keeps transactions and deployment simple. |
| Supabase RLS | Enforces ownership at the data boundary. |
| Integer paise | Avoids floating-point money errors. |
| Asia/Kolkata business dates | Matches the kitchen’s daily operating calendar. |
| Separate order/payment state | Preparing food and collecting money have distinct lifecycles. |
| No provider integrations yet | Payment and messaging credentials/webhooks need explicit operational setup. |
