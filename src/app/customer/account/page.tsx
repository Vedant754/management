import Link from "next/link";
export default function AccountPage() { return <><h1 className="font-serif text-3xl font-bold">Account</h1><p className="mt-2 text-stone-600">Manage your profile and payment preferences.</p><Link href="/auth/sign-in" className="mt-8 inline-block rounded-xl bg-[#b9533d] px-4 py-3 font-semibold text-white">Sign in</Link></>; }
