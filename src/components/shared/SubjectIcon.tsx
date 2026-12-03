import React from "react";
import {
  Atom,
  BookOpen,
  Calculator,
  Dna,
  FlaskConical,
  Landmark,
  Languages,
  Terminal,
} from "lucide-react";

export function SubjectIcon({
  icon,
  className = "h-5 w-5",
}: {
  icon: string;
  className?: string;
}) {
  switch (icon) {
    case "calculator":
      return <Calculator className={className} />;
    case "atom":
      return <Atom className={className} />;
    case "flask":
      return <FlaskConical className={className} />;
    case "landmark":
      return <Landmark className={className} />;
    case "dna":
      return <Dna className={className} />;
    case "terminal":
      return <Terminal className={className} />;
    case "languages":
      return <Languages className={className} />;
    default:
      return <BookOpen className={className} />;
  }
}
