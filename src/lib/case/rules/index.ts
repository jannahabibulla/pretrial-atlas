import type { StateRules } from "../outcome";
import { CA } from "./ca";
import { IL } from "./il";
import { KY } from "./ky";
import { NJ } from "./nj";
import { NY } from "./ny";
import { TX } from "./tx";

/** States whose release rules are modeled, in display order. */
export const RULES: StateRules[] = [KY, NJ, NY, IL, TX, CA];
export const rulesFor = (code: string) => RULES.find((r) => r.code === code);
