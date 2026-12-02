import { SearchIcon } from "lucide-react";
import type { ReactNode } from "react";

import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";

export function SearchField({ children }: { children: ReactNode }) {
  return (
    <InputGroup>
      {children}
      <InputGroupAddon>
        <SearchIcon aria-hidden="true" />
      </InputGroupAddon>
    </InputGroup>
  );
}
