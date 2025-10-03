import * as React from "react";
import { cn } from "../lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", ...props }, ref) => {
    const base =
      "inline-flex items-center justify-center whitespace-nowrap text-sm font-medium transition-colors rounded-xl px-4 py-2";
    const styles =
      variant === "default"
        ? "bg-emerald-500 text-white hover:bg-emerald-600"
        : "border border-gray-300 hover:bg-gray-100 bg-white";
    return (
      <button ref={ref} className={cn(base, styles, className)} {...props} />
    );
  }
);
Button.displayName = "Button";
