import { cn } from "@/lib/utils";

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-sm border border-current/35 px-1 font-mono text-[0.6875rem] leading-none font-normal opacity-80",
        className
      )}
    >
      {children}
    </kbd>
  );
}
