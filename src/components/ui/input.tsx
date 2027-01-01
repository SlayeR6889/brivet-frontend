import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-[10px] border border-[#D5E0EA] bg-white px-3.5 py-2 text-sm text-[#142E43] shadow-[0_1px_2px_rgba(20,46,67,0.03)] transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#53697D]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]/35 focus-visible:border-[#F28C28] disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
