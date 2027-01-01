import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[84px] w-full rounded-[10px] border border-[#D5E0EA] bg-white px-3.5 py-2.5 text-sm text-[#142E43] shadow-[0_1px_2px_rgba(20,46,67,0.03)] transition-colors placeholder:text-[#53697D]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]/35 focus-visible:border-[#F28C28] disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
