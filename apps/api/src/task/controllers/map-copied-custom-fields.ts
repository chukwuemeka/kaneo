import {
  isChoiceType,
  parseChoiceValue,
  readHiddenOptions,
  readOptions,
} from "../../custom-field/choice-options";
import type { customFieldDefinitionTable } from "../../database/schema";

type Definition = typeof customFieldDefinitionTable.$inferSelect;

// Values follow a field by name and type; the destination project owns its own
// field ids. Choices the destination no longer offers are dropped.
export function mapCopiedCustomFields({
  sourceDefinitions,
  destinationDefinitions,
  values,
}: {
  sourceDefinitions: Definition[];
  destinationDefinitions: Definition[];
  values: { fieldId: string; value: string | null }[];
}): { fieldId: string; value: string }[] {
  const sourceById = new Map(sourceDefinitions.map((d) => [d.id, d]));
  const copied: { fieldId: string; value: string }[] = [];

  for (const { fieldId, value } of values) {
    const source = sourceById.get(fieldId);
    const destination = source
      ? destinationDefinitions.find(
          (d) => d.name === source.name && d.type === source.type,
        )
      : undefined;
    if (!destination) continue;

    if (!isChoiceType(destination.type)) {
      copied.push({ fieldId: destination.id, value: value ?? "" });
      continue;
    }

    const options = readOptions(destination.options);
    const hidden = readHiddenOptions(destination.hiddenOptions, options);
    const choices = parseChoiceValue(value, destination.type).filter(
      (choice) => options.includes(choice) && !hidden.includes(choice),
    );
    if (!choices.length) continue;
    copied.push({
      fieldId: destination.id,
      value:
        destination.type === "dropdown"
          ? (choices[0] ?? "")
          : JSON.stringify(choices),
    });
  }

  return copied;
}
