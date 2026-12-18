const { test, expect } = require("@playwright/test");

async function decode(page) {
  return page.locator("dialog img").evaluate(async (img) => {
    await img.decode();
    const blob = window.blobs.get(img.src);
    const view = new DataView(await blob.arrayBuffer());
    let ms = 0,
      frames = 0,
      partial = 0,
      min = Infinity;
    const u24 = (i) => view.getUint32(i, true) & 0xffffff;
    for (let i = 12; i < view.byteLength;) {
      const n = view.getUint32(i + 4, true);
      if (view.getUint32(i) === 0x414e4d46) {
        const dt = u24(i + 20);
        min = Math.min(min, dt);
        ms += dt;
        frames++;
        const w = u24(i + 14) + 1,
          h = u24(i + 17) + 1;
        if (w * h < 256 * 256) partial++;
        if (w + 2 * u24(i + 8) > 512 || h + 2 * u24(i + 11) > 512)
          throw Error("Quadro fora da tela");
      }
      i += 8 + n + (n % 2);
    }
    return {
      ms,
      frames,
      min,
      fps: (frames * 1000) / ms,
      partial,
      bytes: blob.size,
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  });
}
const cases = ["tests/movimento.mp4", "tests/parcial.mp4"];
if (process.env.NOISE) cases.push(".tools/ruido.mp4");
if (process.env.LONG) cases.unshift(".tools/longo.mp4");
for (const path of cases)
  test(path, async ({ page: p }) => {
    test.setTimeout(150000);
    await p.addInitScript(() => {
      window.blobs = new Map();
      const create = URL.createObjectURL;
      URL.createObjectURL = (b) => {
        const u = create(b);
        window.blobs.set(u, b);
        return u;
      };
    });
    await p.goto("/");
    const event = p.waitForEvent("filechooser");
    await p.getByRole("button", { name: "Vídeo" }).click();
    await (await event).setFiles(path);
    await expect(p.locator("#time")).not.toBeEmpty();
    if (path.includes("longo")) {
      await p.locator("#seek").evaluate((el) => {
        el.value = el.max;
        el.dispatchEvent(new Event("input"));
      });
      await expect(p.locator("#time")).toHaveText(/^0:09/);
      await p.getByRole("button", { name: "Fim", exact: true }).click();
    }
    const baseline = !!process.env.BASELINE;
    if (!baseline) await expect(p.locator("#smooth")).toBeChecked();
    const measured = [];
    const modes = baseline
      ? ["old"]
      : path.includes("parcial") || path.includes("longo")
        ? ["smooth"]
        : ["smooth", "balanced", "sharp"];
    for (const mode of modes) {
      if (!baseline) await p.locator("#" + mode).check();
      const time = Date.now();
      await p.getByRole("button", { name: "Prévia da animação" }).click();
      await expect(p.locator("dialog img")).toBeVisible({ timeout: 45000 });
      const data = await decode(p);
      measured.push(data);
      console.log(path, mode, data, Date.now() - time);
      expect(data.bytes).toBeLessThanOrEqual(512000);
      expect(data.min).toBeGreaterThanOrEqual(8);
      expect(data.width).toBe(512);
      expect(data.height).toBe(512);
      expect(data.ms).toBe(
        path.includes("parcial") ? 2000 : path.includes("longo") ? 10000 : 3000,
      );
      if (!baseline) {
        if (path.includes("parcial")) {
          expect(data.partial).toBeGreaterThan(30);
          expect(data.frames).toBe(48);
        }
        if (mode === "smooth" && path.includes("movimento"))
          expect(data.frames).toBe(90);
        await expect(p.locator("#stats")).toContainText(
          data.frames + " quadros",
        );
        if (path.includes("movimento"))
          await p.screenshot({ path: "out/" + mode + ".png" });
      }
      if (!baseline && path.includes("movimento") && mode === "sharp") {
        expect(measured[0].fps).toBeGreaterThan(measured[2].fps);
        await p.getByRole("button", { name: "Salvar figurinha" }).click();
        await expect(p.locator(".tile")).toHaveCount(1);
        await p.reload();
        await p.locator(".tile").first().click();
        await expect(p.locator("#stats")).toContainText("Nitidez");
        await expect(p.locator("#stats")).toContainText(
          data.frames + " quadros",
        );
        await p.getByRole("button", { name: "Fechar" }).click();
        const file = p.waitForEvent("filechooser");
        await p.getByRole("button", { name: "Vídeo" }).click();
        await (await file).setFiles(path);
        await expect(p.locator("#sharp")).toBeChecked();
        await p.screenshot({ path: "out/editor.png", fullPage: true });
      } else
        await p
          .getByRole("button", {
            name: baseline ? "Fechar" : "Ajustar qualidade",
          })
          .click();
    }
  });
