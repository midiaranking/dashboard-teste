import * as React from "react";
import * as SwitchPrimitives from "@radix-ui/react-switch";

import { cn } from "@/lib/utils";

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, checked, defaultChecked, onCheckedChange, ...props }, ref) => {
  const [pulseKey, setPulseKey] = React.useState(0);
  const [shakeKey, setShakeKey] = React.useState(0);
  const prev = React.useRef<boolean | undefined>(
    checked !== undefined ? Boolean(checked) : Boolean(defaultChecked)
  );

  const handleChange = (next: boolean) => {
    const wasChecked = prev.current;
    if (!wasChecked && next) setPulseKey((k) => k + 1);
    if (wasChecked && !next) setShakeKey((k) => k + 1);
    prev.current = next;
    onCheckedChange?.(next);
  };

  return (
    <span
      key={shakeKey || undefined}
      className={cn("relative inline-flex", shakeKey ? "animate-shake" : "")}
    >
      <SwitchPrimitives.Root
        className={cn(
          "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors data-[state=checked]:bg-primary data-[state=unchecked]:bg-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={handleChange}
        {...props}
        ref={ref}
      >
        <SwitchPrimitives.Thumb
          className={cn(
            "pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0",
          )}
        />
      </SwitchPrimitives.Root>
      {pulseKey > 0 && (
        <span
          key={pulseKey}
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-primary/60 animate-pulse-ring"
        />
      )}
    </span>
  );
});
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
