import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/** Düğmeler renksizdir (DESIGN.md "Colors"): dolu mürekkep = bölmenin tek ana eylemi. */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-md border border-transparent text-sm font-medium whitespace-nowrap transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-white active:bg-text-secondary disabled:bg-line disabled:text-text-tertiary",
        outline:
          "border-line-strong/70 bg-transparent text-foreground hover:border-text-secondary hover:bg-line/60 active:bg-line aria-expanded:bg-line disabled:border-line disabled:text-text-tertiary",
        secondary:
          "bg-line text-foreground hover:bg-line-strong/50 active:bg-line disabled:text-text-tertiary",
        ghost:
          "text-text-secondary hover:bg-line/70 hover:text-foreground active:bg-line aria-expanded:bg-line aria-expanded:text-foreground disabled:text-text-tertiary/70",
        destructive:
          "border-priority-critical/70 bg-transparent text-priority-critical-text hover:bg-priority-critical/15 disabled:opacity-50",
        link: "text-foreground underline decoration-line-strong underline-offset-3 hover:decoration-current",
      },
      size: {
        default: "h-8 gap-1.5 px-3",
        xs: "h-6 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-7 gap-1.5 px-2.5 text-[0.8125rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-2 px-4",
        icon: "size-8",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-7",
        "icon-lg": "size-9",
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
