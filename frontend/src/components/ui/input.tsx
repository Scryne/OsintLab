import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

/** Metin alanlarının ortak yüzeyi. 16 px altı yazı iOS'ta odakta yakınlaştırdığı için mobilde `text-base`. */
export const fieldClass =
  "w-full min-w-0 rounded-md border border-input bg-well px-2.5 text-base text-foreground transition-colors placeholder:text-text-tertiary hover:border-text-tertiary focus-visible:border-ring focus-visible:outline-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:border-line disabled:text-text-tertiary aria-invalid:border-priority-critical md:text-sm"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        fieldClass,
        "h-8 py-1 file:mr-3 file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Input }
