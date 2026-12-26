import { describe, expect, it } from "vitest";
import { cx } from "@/lib/cx";
import imageLoader from "@/lib/image-loader";
import { imageVariant, parseImagePath } from "@/lib/image-sets";

describe("parseImagePath", () => {
  it("reads set and name from a built image path", () => {
    expect(parseImagePath("/images/dishes/tiramisu.webp")).toEqual({ set: "dishes", name: "tiramisu" });
  });
  it.each(["/dishes/tiramisu.webp", "/images/other/x.webp", "https://site/images/dishes/x.webp", "/images/dishes/../x.webp"])("ignores %s", (src) =>
    expect(parseImagePath(src)).toBeNull(),
  );
});

describe("imageVariant (next/image loader)", () => {
  it("picks the smallest file at least as wide as asked", () => {
    expect(imageVariant("/images/dishes/tiramisu.webp", 96)).toBe("/images/dishes/tiramisu-320.webp");
    expect(imageVariant("/images/dishes/tiramisu.webp", 640)).toBe("/images/dishes/tiramisu-640.webp");
    expect(imageVariant("/images/photos/juices.webp", 1100)).toBe("/images/photos/juices-1440.webp");
  });
  it("falls back to the largest file", () => {
    expect(imageVariant("/images/photos/juices.webp", 3840)).toBe("/images/photos/juices-1920.webp");
  });
  it("leaves any other source untouched", () => {
    expect(imageLoader({ src: "/custom/photo.jpg", width: 640 })).toBe("/custom/photo.jpg");
  });
});

describe("cx", () => {
  it("joins only the truthy class names", () => expect(cx("a", false, undefined, "b", null)).toBe("a b"));
});
