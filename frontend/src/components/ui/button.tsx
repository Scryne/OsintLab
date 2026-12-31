import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/** Krem dolgu kullanıcının kararıdır (DESIGN.md "Colors"): bölmenin tek ana eylemi. */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-md border border-transparent text-base font-medium whitespace-nowrap transition-[background-color,border-color,color,scale] duration-150 ease-out select-none pointer-coarse:min-h-11 pointer-coarse:min-w-11 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary font-semibold text-primary-foreground shadow-[0_8px_18px_-10px_#000c] hover:brightness-105 disabled:bg-[#ffffff14] disabled:text-text-tertiary disabled:shadow-none",
        outline:
          "border-line-strong/60 bg-[#ffffff08] text-foreground hover:border-text-secondary hover:bg-[#ffffff14] active:bg-line aria-expanded:bg-line disabled:border-line disabled:text-text-tertiary",
        secondary:
          "bg-[#ffffff1a] text-foreground hover:bg-[#ffffff29] disabled:text-text-tertiary",
        ghost:
          "text-text-secondary hover:bg-line/70 hover:text-foreground active:bg-line aria-expanded:bg-line aria-expanded:text-foreground disabled:text-text-tertiary/70",
        destructive:
          "border-priority-critical/70 bg-transparent text-priority-critical-text hover:bg-priority-critical/15 disabled:opacity-50",
        link: "text-foreground underline decoration-line-strong underline-offset-3 hover:decoration-current",
      },
      size: {
        default: "h-10 gap-2 px-4",
        xs: "h-7 gap-1 px-2.5 text-sm [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 px-3 text-sm [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 gap-2 px-5",
        icon: "size-10",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />
  )
}

export { Button, buttonVariants }
