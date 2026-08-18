import Link from "next/link";
import { Bell, ChartNoAxesCombined, ClipboardList, CookingPot, LayoutDashboard, Settings, Users } from "lucide-react";

const links = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard }, { href: "/admin/orders", label: "Orders", icon: ClipboardList }, { href: "/admin/catalogue", label: "Catalogue", icon: CookingPot }, { href: "/admin/menu", label: "Daily menu", icon: CookingPot }, { href: "/admin/customers", label: "Customers", icon: Users }, { href: "/admin/payments", label: "Payments", icon: ClipboardList }, { href: "/admin/notifications", label: "Notifications", icon: Bell }, { href: "/admin/reports", label: "Reports", icon: ChartNoAxesCombined }, { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="min-h-screen md:grid md:grid-cols-[15rem_1fr]"><aside className="hidden border-r border-stone-200 bg-white p-5 md:block"><Link href="/admin" className="mb-8 block font-serif text-xl font-bold">Ghar Ka Khana <span className="text-sm font-sans text-[#b9533d]">Admin</span></Link><nav className="space-y-1">{links.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-stone-700 hover:bg-orange-50 hover:text-[#b9533d]"><Icon size={18} aria-hidden="true" />{label}</Link>)}</nav></aside><main className="p-5 md:p-8"><div className="mb-6 flex items-center justify-between md:hidden"><Link href="/admin" className="font-serif text-lg font-bold">Ghar Ka Khana</Link><span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-[#b9533d]">ADMIN</span></div>{children}</main></div>;
}
