import type { CountryCode } from "@job-board/job-boards";
import { cn } from "cn";
import Image from "next/image";

export type { CountryCode } from "@job-board/job-boards";

export function Flag({ code, className }: { code: CountryCode; className?: string }) {
  return (
    <Image
      src={`/flags/${code.toLowerCase()}`}
      alt=""
      width={16}
      height={12}
      loading="lazy"
      decoding="async"
      unoptimized
      className={cn(
        "h-3 w-4 shrink-0 rounded-(--flag-radius) border border-foreground/20 object-cover",
        className,
      )}
    />
  );
}
