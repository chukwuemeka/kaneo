import { Copy, History, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";

type AutomationRowMenuProps = {
  name: string;
  onEdit: () => void;
  onDuplicate: () => void;
  onViewRuns: () => void;
  onDelete: () => void;
};

const NS = "settings:automations.row";

export function AutomationRowMenu({
  name,
  onEdit,
  onDuplicate,
  onViewRuns,
  onDelete,
}: AutomationRowMenuProps) {
  const { t } = useTranslation();
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t(`${NS}.menu`, { name })}
          />
        }
      >
        <MoreHorizontal aria-hidden />
      </MenuTrigger>
      <MenuPopup align="end" className="min-w-40">
        <MenuItem onClick={onEdit}>
          <Pencil aria-hidden />
          {t(`${NS}.edit`)}
        </MenuItem>
        <MenuItem onClick={onDuplicate}>
          <Copy aria-hidden />
          {t(`${NS}.duplicate`)}
        </MenuItem>
        <MenuItem onClick={onViewRuns}>
          <History aria-hidden />
          {t(`${NS}.viewRuns`)}
        </MenuItem>
        <MenuSeparator />
        <MenuItem variant="destructive" onClick={onDelete}>
          <Trash2 aria-hidden />
          {t(`${NS}.delete`)}
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
