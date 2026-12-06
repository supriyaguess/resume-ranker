import { expect, it } from "vitest";
import { formatBytes } from "@/lib/format";

it.each([
  [0, "0 B"],
  [512, "512 B"],
  [1024, "1.0 KB"],
  [1536, "1.5 KB"],
  [1024 * 1024, "1.0 MB"],
  [5 * 1024 * 1024, "5.0 MB"],
])("formats %i bytes as %s", (bytes, expected) => {
  expect(formatBytes(bytes)).toBe(expected);
});
