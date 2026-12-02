import { Flag, type CountryCode } from "./flag";

export { Flag, type CountryCode } from "./flag";

export function CountryLabel({ code, label }: { code: CountryCode; label: string }) {
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 align-middle">
      <Flag code={code} />
      <span className="min-w-0">{label}</span>
    </span>
  );
}
