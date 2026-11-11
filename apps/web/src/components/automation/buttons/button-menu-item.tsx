import { MenuItem } from "@/components/ui/menu";

type ButtonMenuItemProps = {
  label: string;
  // Why the item can't run, shown under the label; null when it can.
  hint: string | null;
  onRun: () => void;
};

// A button in a menu. Items that can't run stay focusable (aria-disabled)
// and show their reason as visible text, not a hover-only title.
export function ButtonMenuItem({ label, hint, onRun }: ButtonMenuItemProps) {
  return (
    <MenuItem
      aria-disabled={hint ? true : undefined}
      closeOnClick={!hint}
      className={hint ? "cursor-not-allowed" : undefined}
      onClick={() => {
        if (!hint) onRun();
      }}
    >
      <span className="flex min-w-0 flex-col">
        <span className={hint ? "text-muted-foreground" : undefined}>
          {label}
        </span>
        {hint && <span className="text-muted-foreground text-xs">{hint}</span>}
      </span>
    </MenuItem>
  );
}
