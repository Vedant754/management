"use client";
export default function Error({ error, reset }: { error: Error; reset: () => void }) { void error; return <section className="rounded-2xl bg-red-50 p-6 text-center"><h1 className="text-xl font-bold text-red-900">Dashboard data could not be loaded</h1><button onClick={reset} className="mt-4 rounded-xl bg-[#b9533d] px-4 py-2 font-bold text-white">Try again</button></section>; }
