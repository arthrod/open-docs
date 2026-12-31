/** The two assertions the tests use, over Node's. */
import nodeAssert from "node:assert/strict";

export const assertEquals = (actual: unknown, expected: unknown, message?: string): void =>
  nodeAssert.deepEqual(actual, expected, ...(message === undefined ? [] : [message]));
export function assert(value: unknown, message?: string): asserts value {
  nodeAssert.ok(value, ...(message === undefined ? [] : [message]));
}
