import { createContext } from "react";
import type { BrandSnapshot } from "../brand";

export const BrandNameContext = createContext("Kaneo");
export const BrandLogosContext = createContext<BrandSnapshot["logos"]>(null);
