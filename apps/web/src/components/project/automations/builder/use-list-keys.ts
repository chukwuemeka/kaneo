import { useRef } from "react";
import { moveItem } from "@/components/automation/model/move-item";

// Conditions and steps have no ids, so the clause that edits a list keeps a
// parallel list of React keys and updates it with every remove or move; added
// items get a fresh key. Keys live in a ref so an added item keeps its key
// across renders (a new key per render would remount its inputs on each keystroke).
export function useListKeys(length: number) {
  const counter = useRef(0);
  const keys = useRef<string[]>([]);
  const make = () => `item-${counter.current++}`;

  if (keys.current.length > length) {
    keys.current = keys.current.slice(0, length);
  }
  while (keys.current.length < length) keys.current.push(make());

  return {
    keys: keys.current,
    remove: (index: number) => {
      keys.current = keys.current.filter((_, i) => i !== index);
    },
    move: (from: number, to: number) => {
      keys.current = moveItem(keys.current, from, to);
    },
  };
}
