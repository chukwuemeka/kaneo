const WORD = /(?<![-\w])Kaneo(?!\w)(?!\s+Cloud)/g;

/** Swap the product name for the instance name in one piece of template copy. */
export function brandText(text: string, name: string) {
  return name === "Kaneo" ? text : text.replace(WORD, () => name);
}

/**
 * Apply `brandText` to every string in a copy object, including the strings
 * its functions return. Only use it on template copy, never on user content.
 */
export function brandCopy<T>(value: T, name: string): T {
  if (name === "Kaneo") return value;
  if (typeof value === "string") return brandText(value, name) as T;
  if (typeof value === "function") {
    return ((...args: unknown[]) =>
      brandResult(
        (value as (...a: unknown[]) => unknown)(...args),
        args,
        name,
      )) as T;
  }
  if (Array.isArray(value)) return value.map((v) => brandCopy(v, name)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, brandCopy(v, name)]),
    ) as T;
  }
  return value;
}

/**
 * Brand what a copy function returned, but keep the text of its string
 * arguments (a person's name, say) exactly as given.
 */
function brandResult(result: unknown, args: unknown[], name: string) {
  if (typeof result !== "string") return brandCopy(result, name);
  const given = args.filter(
    (a): a is string => typeof a === "string" && a !== "",
  );
  let protectedText = result;
  given.forEach((arg, index) => {
    protectedText = protectedText.split(arg).join(`\u0000${index}\u0000`);
  });
  let branded = brandText(protectedText, name);
  given.forEach((arg, index) => {
    branded = branded.split(`\u0000${index}\u0000`).join(arg);
  });
  return branded;
}
