import type { ReactNode } from "react";

type BuilderClauseProps = {
  // "When", "If", "Then" or "Button".
  heading: string;
  headingId: string;
  children: ReactNode;
};

// One clause of the sentence: a small caps keyword beside its controls.
export function BuilderClause({
  heading,
  headingId,
  children,
}: BuilderClauseProps) {
  return (
    <section
      aria-labelledby={headingId}
      className="grid gap-2 sm:grid-cols-[4.5rem_1fr] sm:gap-3"
    >
      <h3
        id={headingId}
        className="pt-1 font-medium text-muted-foreground text-xs uppercase tracking-wide"
      >
        {heading}
      </h3>
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </section>
  );
}
