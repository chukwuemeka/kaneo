import { composePageTitle } from "@/lib/compose-page-title";
import { useInstanceNameStore } from "@/store/instance-name";

export default function PageTitle({ title }: { title?: string }) {
  const instanceName = useInstanceNameStore((state) => state.instanceName);
  if (!title) return null;

  return <title>{composePageTitle(title, instanceName)}</title>;
}
