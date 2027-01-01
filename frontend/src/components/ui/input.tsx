import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

/** Metin alanlarının ortak yüzeyi. 16 px altı yazı iOS'ta odakta yakınlaştırdığı için mobilde `text-[1rem]`. */
export const fieldClass =
  "w-full min-w-0 rounded-md border border-input/55 bg-[#00000038] px-3 text-[1rem] text-foreground transition-colors placeholder:text-text-tertiary hover:border-text-tertiary focus-visible:border-ring focus-visible:outline-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:border-line disabled:text-text-tertiary aria-invalid:border-priority-critical md:text-base"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        fieldClass,
        "h-10 py-1 file:mr-3 file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-base file:font-medium file:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Input }
