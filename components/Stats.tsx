"use client";
import { AnimatedNumber } from "./ui";
export { AnimatedNumber };
export function Count({ value }: { value: number }) { return <AnimatedNumber value={value} />; }
export function Pct({ value, decimals = 1 }: { value: number; decimals?: number }) { return <AnimatedNumber value={value} decimals={decimals} prefix={value >= 0 ? "+" : ""} suffix="%" />; }
