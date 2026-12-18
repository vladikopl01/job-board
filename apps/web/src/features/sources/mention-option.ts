import {
  BookMarkedIcon,
  Building2Icon,
  CircleUserRoundIcon,
  FileTextIcon,
  GitForkIcon,
  GlobeIcon,
} from "lucide-react";
import type { SourceMention } from "./mentions";

function details({ kind, label, href, token }: SourceMention) {
  const address = href?.replace(/^https?:\/\/(?:www\.)?/iu, "").replace(/\/$/u, "") ?? "";
  switch (kind) {
    case "github":
      return { name: label, detail: address, type: "GitHub", Icon: GitForkIcon };
    case "repository":
      return {
        name: label.split(" · ")[0]?.split("/")[1] ?? label,
        detail: label,
        type: "Repository",
        Icon: BookMarkedIcon,
      };
    case "file": {
      const format = label.split(".").at(-1)?.toLowerCase();
      const detail =
        format === "pdf" ? "PDF document" : format === "md" ? "Markdown document" : "Text document";
      return { name: label, detail, type: "File", Icon: FileTextIcon };
    }
    default: {
      if (token.startsWith("$linkedin:") || token.startsWith("$x:")) {
        return {
          name: token.startsWith("$linkedin:") ? "LinkedIn" : "X",
          detail: address,
          type: "Social",
          Icon: CircleUserRoundIcon,
        };
      }
      const [domain, ...path] = address.split("/");
      const type = kind === "employer" ? "Employer" : kind === "social" ? "Social" : "Website";
      const Icon =
        kind === "employer" ? Building2Icon : kind === "social" ? CircleUserRoundIcon : GlobeIcon;
      return { name: domain || label, detail: path.length ? "/" + path.join("/") : "", type, Icon };
    }
  }
}

export function mentionOption(source: SourceMention) {
  const { name, detail, type, Icon } = details(source);
  const suffix = source.token.split("~")[1];
  return {
    value: source.token,
    label: source.token.slice(1),
    keywords: [source.label, name, detail, type],
    name,
    detail: suffix ? detail + " · " + suffix : detail,
    type,
    Icon,
  };
}
