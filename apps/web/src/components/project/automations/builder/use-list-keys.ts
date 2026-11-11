import { useRef, useState } from "react";
import { moveItem } from "@/components/automation/model/move-item";

// Conditions and steps have no ids, so the clause that edits a list keeps a
// parallel list of React keys and updates it with every remove or move; added items get a fresh key.
export function useListKeys(length: number) {
  const counter = useRef(0);
  const make = () => `item-${counter.current++}`;
  const [keys, setKeys] = useState(() => Array.from({ length }, make));
  const current =
    keys.length >= length
      ? keys.slice(0, length)
      : [...keys, ...Array.from({ length: length - keys.length }, make)];

  return {
    keys: current,
    remove: (index: number) => setKeys(current.filter((_, i) => i !== index)),
    move: (from: number, to: number) => setKeys(moveItem(current, from, to)),
  };
}
