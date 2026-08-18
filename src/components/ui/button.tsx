import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Button({ children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return <button className={`rounded-xl bg-[#b9533d] px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-[#9f4431] disabled:cursor-not-allowed disabled:opacity-50 ${className}`} {...props}>{children}</button>;
}
