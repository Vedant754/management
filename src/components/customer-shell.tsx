import Link from "next/link";
import { ClipboardList, House, ShoppingBag, UserRound } from "lucide-react";

const links = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/menu", label: "Menu", icon: ShoppingBag },
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/customer/account", label: "Account", icon: UserRound },
];

export function CustomerShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="mx-auto min-h-screen max-w-xl pb-24">
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-[#fffaf2]/95 px-5 py-4 backdrop-blur"><Link href="/customer" className="font-serif text-xl font-bold">Ghar Ka Khana</Link><Link href="/auth/sign-in" className="text-sm font-semibold text-[#b9533d]">Sign in</Link></header>
    <main className="px-5 py-6">{children}</main>
    <nav aria-label="Customer navigation" className="fixed bottom-0 left-0 right-0 z-20 mx-auto flex max-w-xl justify-around border-t border-stone-200 bg-white px-2 py-2 shadow-[0_-5px_20px_rgba(47,41,37,.06)]">
      {links.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="flex min-w-16 flex-col items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium text-stone-600 hover:text-[#b9533d]"><Icon size={20} aria-hidden="true" />{label}</Link>)}
    </nav>
  </div>;
}
