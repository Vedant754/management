# Product specification

Ghar Ka Khana is a home-food ordering system for Indian customers and a small kitchen team. Customers authenticate, browse a published daily menu, build a cart, choose Pay Now or approved weekly/monthly credit, and track orders and payments. Admins manage products, menus, orders, customers, receivables, manual payments, reports, and settings.

Order lifecycle: `PENDING → ACCEPTED → READY → COMPLETED`; `PENDING → REJECTED`; customer cancellation is `CANCELLED` where allowed. Payment lifecycle is independent: `UNPAID`, `PENDING`, `PAID`, `PARTIALLY_PAID`, `FAILED`, or `REFUNDED`.

The initial foundation intentionally excludes Razorpay, email, and WhatsApp delivery. Their settings and server-side adapters are planned boundaries, not client-side integrations.
