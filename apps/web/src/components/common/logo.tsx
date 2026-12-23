import { Link } from "@tanstack/react-router";
import useBranding from "@/hooks/use-branding";

type LogoProps = {
  className?: string;
};

export function Logo({ className = "" }: LogoProps) {
  const { instanceName, logoLight, logoDark } = useBranding();
  const light = logoLight ?? "/logo-dark.svg";
  const dark = logoDark ?? "/logo-light.svg";

  return (
    <Link to="/dashboard" className={`w-auto ${className}`}>
      <img src={light} alt={instanceName} className="h-6 w-auto dark:hidden" />
      <img
        src={dark}
        alt={instanceName}
        className="hidden h-6 w-auto dark:block"
      />
    </Link>
  );
}
