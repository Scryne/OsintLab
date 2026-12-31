import { cn } from "@/lib/utils";

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-current/35 px-1 font-mono text-xs leading-none font-normal opacity-80 pointer-coarse:hidden",
        className
      )}
    >
      {children}
    </kbd>
  );
}
