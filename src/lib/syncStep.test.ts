import { expect, it } from "vitest";
import { SYNC_CASES, syncCaseResult } from "./syncStep.cases";

it.each(SYNC_CASES)("%s", (name, _facts, expected) => expect(syncCaseResult(name)).toBe(expected));
