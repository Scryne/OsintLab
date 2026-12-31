import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/** Künye etiketi: dikdörtgen, renksiz. Güven ve öncelik kendi bileşenlerini kullanır. */
const badgeVariants = cva(
  "inline-flex min-h-5 w-fit max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 font-display text-sm leading-snug font-medium [&>svg]:size-3.5 [&>svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-[#ffffff1f] text-foreground",
        outline: "border border-line-strong/50 text-text-secondary",
      },
    },
    defaultVariants: { variant: "outline" },
  }
)

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
