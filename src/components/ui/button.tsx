import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]/45 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-[#F28C28] text-white shadow-[0_1px_2px_rgba(242,140,40,0.28)] hover:bg-[#DD7A19]",
        navy: "bg-[#142E43] text-white shadow-[0_1px_2px_rgba(20,46,67,0.22)] hover:bg-[#1C3D57]",
        destructive: "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90",
        outline:
          "border border-[#D5E0EA] bg-white text-[#142E43] shadow-[0_1px_2px_rgba(20,46,67,0.03)] hover:bg-[#F7F9FC] hover:border-[#B9C9D8]",
        secondary: "bg-[#EEF3F8] text-[#142E43] hover:bg-[#E2EAF2]",
        ghost: "text-[#53697D] hover:bg-[#EEF3F8] hover:text-[#142E43]",
        link: "text-[#F28C28] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-[10px] px-3 text-xs",
        lg: "h-11 rounded-[10px] px-6",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
