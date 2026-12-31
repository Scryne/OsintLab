"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"

import { cn } from "@/lib/utils"

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex min-w-0 flex-col", className)} {...props} />
}

/** Sekme şeridi. Dar ekranda kaymaz, alt satıra iner: kesilen sekme görülmeyen sekmedir. */
function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("flex flex-wrap gap-1", className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-2 rounded-md px-3 text-base font-medium whitespace-nowrap text-text-secondary transition-colors hover:bg-[#ffffff0d] hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:text-text-tertiary data-active:bg-[#ffffff1f] data-active:text-foreground data-active:shadow-[inset_0_1px_0_#ffffff1f] [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

/** Sekme sayacı: sıfırda görünmez. */
function TabCount({ value }: { value: number | null | undefined }) {
  if (!value) return null
  return <span className="text-text-tertiary tabular-nums">{value.toLocaleString("tr-TR")}</span>
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel data-slot="tabs-content" className={cn("flex-1 outline-none", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent, TabCount }
