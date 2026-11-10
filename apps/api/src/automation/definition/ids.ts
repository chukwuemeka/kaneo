import { z } from "../../openapi";

export const idSchema = z.string().min(1).max(128);
export const idListSchema = z.array(idSchema).min(1).max(100);
