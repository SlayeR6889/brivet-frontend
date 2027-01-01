import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#F28C28] text-white",
        secondary: "border-[#DFE7EF] bg-[#EEF3F8] text-[#53697D]",
        destructive: "border-[#F7CFCF] bg-[#FEEFEF] text-[#C03535]",
        outline: "border-[#D5E0EA] bg-white text-[#142E43]",
        success: "border-[#BEE5D6] bg-[#E9F7F1] text-[#1E7E5A]",
        warning: "border-[#F7D7B5] bg-[#FEF3E7] text-[#B86214]",
        info: "border-[#CBE0F5] bg-[#EBF3FB] text-[#1C5C96]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
