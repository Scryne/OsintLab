import * as React from "react"

import { cn } from "@/lib/utils"

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn("flex items-center gap-2 font-display text-sm leading-tight font-medium text-text-secondary select-none", className)}
      {...props}
    />
  )
}

export { Label }
