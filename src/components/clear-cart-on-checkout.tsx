"use client";
import { useEffect, useRef } from "react";
import { useCart } from "@/components/cart-provider";
export function ClearCartOnCheckout() { const { clear } = useCart(); const didClear = useRef(false); useEffect(() => { if (!didClear.current) { didClear.current = true; clear(); } }, [clear]); return null; }
