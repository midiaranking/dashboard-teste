import { useCountUp } from "@/hooks/useCountUp";
import { useInView } from "@/hooks/useInView";

interface CountUpProps {
  value: number;
  duration?: number;
  locale?: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  format?: (n: number) => string;
  className?: string;
}

export function CountUp({
  value,
  duration = 1500,
  locale = "pt-BR",
  prefix,
  suffix,
  decimals = 0,
  format,
  className,
}: CountUpProps) {
  const { ref, inView } = useInView<HTMLSpanElement>({ threshold: 0.25 });
  const animated = useCountUp(value, { duration, enabled: inView });
  const rounded = decimals > 0 ? animated : Math.round(animated);

  const formatted =
    format?.(rounded) ??
    rounded.toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  return (
    <span ref={ref} className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
