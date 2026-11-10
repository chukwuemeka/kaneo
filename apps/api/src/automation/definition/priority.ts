import { z } from "../../openapi";
import { VALID_PRIORITIES } from "../../task/validate-task-fields";

export const prioritySchema = z.enum(VALID_PRIORITIES);
