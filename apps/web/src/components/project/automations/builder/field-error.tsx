import { useTranslation } from "react-i18next";

type FieldErrorProps = {
  id: string;
  // A key under settings:automations.builder.validation, or a message from
  // the API (shown as is).
  error?: string;
  serverMessage?: string;
};

export function FieldError({ id, error, serverMessage }: FieldErrorProps) {
  const { t } = useTranslation();
  const message =
    serverMessage ??
    (error ? t(`settings:automations.builder.validation.${error}`) : null);
  if (!message) return null;
  return (
    <p id={id} className="text-destructive-foreground text-xs">
      {message}
    </p>
  );
}
