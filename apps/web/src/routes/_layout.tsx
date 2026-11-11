import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { CardButtonRunHost } from "@/components/automation/buttons/card-button-run-host";
import CommandPalette from "@/components/command-palette";
import SearchCommandMenu from "@/components/search-command-menu";

// layout for the main app
export const Route = createFileRoute("/_layout")({
  component: RouteComponent,
});

function RouteComponent() {
  const [searchOpen, setSearchOpen] = useState(false);
  return (
    <>
      <Outlet />
      <CommandPalette />
      <CardButtonRunHost />
      <SearchCommandMenu open={searchOpen} setOpen={setSearchOpen} />
    </>
  );
}
