import { Flag, type CountryCode } from "./flag";

export { Flag, type CountryCode } from "./flag";

export function CountryLabel({ code, label }: { code: CountryCode; label: string }) {
  return (
    <span>
      <Flag code={code} className="me-1.5 inline-block align-middle" />
      {label}
    </span>
  );
}
