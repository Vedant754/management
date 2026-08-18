import { CustomerShell } from "@/components/customer-shell";
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) { return <CustomerShell>{children}</CustomerShell>; }
