import { useDescribeAutomation } from "../references/use-describe-automation";
import type { AutomationButton } from "./merge-button-states";

// What the button will do, as the builder's sentence.
export function ButtonRunSteps({ button }: { button: AutomationButton }) {
  const sentence = useDescribeAutomation(button);
  return (
    <ul className="list-disc px-6 pl-10 text-sm">
      <li>{sentence}</li>
    </ul>
  );
}
