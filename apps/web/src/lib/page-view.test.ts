import { describe, expect, it } from "vitest";
import { pageViewAddress } from "./page-view";

const at = (path: string) => pageViewAddress(`https://flumii.app${path}`);

describe("pageViewAddress", () => {
  it("keeps the address of a page of content", () => {
    expect(at("/")).toBe("https://flumii.app/");
    expect(at("/ngu-phap/dong-tu-to-be")).toBe("https://flumii.app/ngu-phap/dong-tu-to-be");
    expect(at("/tu-vung/so-tay")).toBe("https://flumii.app/tu-vung/so-tay");
  });

  it("drops the parameters and the hash", () => {
    expect(at("/dang-nhap/xac-nhan?t=secret")).toBe("https://flumii.app/dang-nhap/xac-nhan");
    expect(at("/ban-be?q=Lan#ket-qua")).toBe("https://flumii.app/ban-be");
  });

  it("names the route in place of a Learner or a Word List", () => {
    expect(at("/nguoi-hoc/abc123")).toBe("https://flumii.app/nguoi-hoc/[id]");
    expect(at("/tu-vung/so-tay/abc123")).toBe("https://flumii.app/tu-vung/so-tay/[danh-sach]");
    expect(at("/tu-vung/so-tay/abc123/hoc")).toBe("https://flumii.app/tu-vung/so-tay/[danh-sach]/hoc");
  });
});
