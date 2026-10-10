import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// shadcn/ui's class-merge helper — later Tailwind classes win over earlier
// conflicting ones, so component defaults can be overridden via className.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
