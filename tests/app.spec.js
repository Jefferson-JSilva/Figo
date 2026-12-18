const { test, expect } = require("@playwright/test");
const { unzipSync } = require("fflate");
const fs = require("node:fs");
test.beforeEach(async ({ page: p }) => {
  p.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("InvalidStateError"))
      console.log(m.text());
  });
  p.on("pageerror", (e) => console.log(e));
  await p.goto("/");
  await expect(p.locator(".hero")).toBeVisible();
});
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).click({ timeout: 4000 });
async function choose(p, name, file) {
  const wait = p.waitForEvent("filechooser");
  await click(p, name);
  await (await wait).setFiles(file);
}
async function png(p, i) {
  const data = await p.evaluate((i) => {
    const c = document.createElement("canvas"),
      g = c.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, 300, 150);
    g.fillStyle = "purple";
    g.fillRect(50 + i * 10, 30, 130, 90);
    return c.toDataURL().split(",")[1];
  }, i);
  return {
    name: "foto.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  };
}
test("fotos, persistência, pacote, ZIP e exclusões", async ({ page: p }) => {
  await p.screenshot({ path: "out/home.png" });
  for (let i = 0; i < 3; i++) {
    await choose(p, "Foto", await png(p, i));
    await p.getByText("Remover fundo uniforme").click();
    await p.getByText("Contorno branco").click();
    await click(p, "Salvar figurinha");
    await expect(p.locator(".tile")).toHaveCount(i + 1);
  }
  await p.reload();
  await expect(p.locator(".tile")).toHaveCount(3);
  await p.locator(".tabs button").last().click();
  await click(p, "Novo pacote");
  await p.fill("input[type=text]", "Teste <3");
  await click(p, "Criar pacote");
  await click(p, "Adicionar");
  await click(p, "Da biblioteca");
  for (let i = 0; i < 3; i++) await p.locator("dialog .tile").nth(i).click();
  await click(p, "Salvar seleção");
  await p.locator(".tile").first().click();
  await click(p, "Depois");
  const download = p.waitForEvent("download");
  await click(p, "Exportar ZIP");
  const files = unzipSync(fs.readFileSync(await (await download).path()));
  expect(Object.keys(files)).toHaveLength(4);
  expect(files["tray.webp"].length).toBeLessThan(51200);
  await p.locator(".tile").first().click();
  await click(p, "Remover do pacote");
  await click(p, "Confirmar");
  await expect(p.locator(".tile img")).toHaveCount(2);
  await click(p, "Excluir pacote");
  await click(p, "Confirmar");
  await p.locator(".tabs button").first().click();
  await p.locator(".tile").first().click();
  await click(p, "Excluir figurinha");
  await click(p, "Confirmar");
  await expect(p.locator(".tile")).toHaveCount(2);
  await p.reload();
  await expect(p.locator(".tile")).toHaveCount(2);
});
for (const mp4 of [false, true])
  test(
    (mp4 ? "MP4" : "WebM") + " com corte, áudio e WebP animado",
    async ({ page: p }) => {
      const bytes = fs.readFileSync(
        mp4 ? "tests/teste.mp4" : "tests/teste.webm",
      );
      await choose(p, "Vídeo", {
        name: mp4 ? "teste.mp4" : "teste.webm",
        mimeType: mp4 ? "video/mp4" : "video/webm",
        buffer: Buffer.from(bytes),
      });
      await expect(p.locator("#time")).toHaveText("0:00.000");
      await click(p, "Próximo quadro");
      await expect(p.locator("#time")).not.toHaveText("0:00.000");
      await click(p, "Quadro anterior");
      await expect(p.locator("#time")).toHaveText("0:00.000");
      await click(p, "Próximo quadro");
      await p.waitForTimeout(200);
      await click(p, "Início");
      await p.locator("#seek").evaluate((el) => {
        el.value = "1.2";
        el.dispatchEvent(new Event("input"));
      });
      await expect(p.locator("#time")).toHaveText(/^0:01/);
      await click(p, "Fim");
      await p.check("#sound");
      await click(p, "Prévia da animação");
      await expect(p.locator("audio")).toBeVisible({ timeout: 10000 });
      await click(p, "Reproduzir juntos");
      await expect
        .poll(() => p.locator("audio").evaluate((a) => a.duration))
        .toBeGreaterThan(0.6);
      await click(p, "Fechar");
      const wav = Buffer.alloc(44 + 48000 * 4);
      wav.write("RIFF");
      wav.writeUInt32LE(wav.length - 8, 4);
      wav.write("WAVEfmt ", 8);
      wav.writeUInt32LE(16, 16);
      wav.writeUInt16LE(1, 20);
      wav.writeUInt16LE(1, 22);
      wav.writeUInt32LE(48000, 24);
      wav.writeUInt32LE(96000, 28);
      wav.writeUInt16LE(2, 32);
      wav.writeUInt16LE(16, 34);
      wav.write("data", 36);
      wav.writeUInt32LE(wav.length - 44, 40);
      for (let i = 44; i < wav.length; i += 2)
        wav.writeInt16LE(Math.round(6000 * Math.sin(i * 0.03)), i);
      await choose(p, "Escolher áudio", {
        name: "som.wav",
        mimeType: "audio/wav",
        buffer: wav,
      });
      await expect(p.locator("#track")).toContainText("externo");
      await click(p, "Prévia da animação");
      await click(p, "Salvar figurinha");
      await expect(p.locator(".tile")).toHaveCount(1);
      await p.reload();
      await p.locator(".tile").first().click();
      const preview = p.locator("dialog img");
      const first = await preview.screenshot();
      await p.waitForTimeout(480);
      expect(first.equals(await preview.screenshot())).toBeFalsy();
      await expect
        .poll(() => p.locator("audio").evaluate((a) => a.duration))
        .toBeGreaterThan(0);
    },
  );
test("ponte Android de teste valida pacote antes da transferência", async ({
  page: p,
}) => {
  await p.evaluate(() => {
    window.transfer = [];
    window.Android = {
      support: () => 2,
      forget: () => {},
      begin: (meta) => !!transfer.push(JSON.parse(meta)),
      write: (name, b64) => !!transfer.push([name, atob(b64).slice(0, 4)]),
      install: () => !!transfer.push("intent"),
    };
  });
  for (let i = 0; i < 3; i++) {
    await choose(p, "Foto", await png(p, i));
    await click(p, "Salvar figurinha");
    await expect(p.locator(".tile")).toHaveCount(i + 1);
  }
  await p.locator(".tabs button").last().click();
  await click(p, "Novo pacote");
  await p.fill("input[type=text]", "Amostra");
  await choose(p, "Escolher capa", await png(p, 1));
  await expect(p.locator("#cover")).toBeVisible();
  await click(p, "Criar pacote");
  await expect(p.locator(".green")).toBeDisabled();
  await click(p, "Adicionar");
  await click(p, "Da biblioteca");
  for (let i = 0; i < 3; i++) await p.locator("dialog .tile").nth(i).click();
  await click(p, "Salvar seleção");
  await click(p, "Adicionar ao WhatsApp");
  await expect.poll(() => p.evaluate(() => transfer.length)).toBe(6);
  const data = await p.evaluate(() => transfer);
  expect(data[0].ids).toHaveLength(3);
  expect(data[1]).toEqual(["tray.webp", "RIFF"]);
  expect(data[5]).toBe("intent");
});
test("arquivo inválido não cria item e permite nova tentativa", async ({
  page: p,
}) => {
  await choose(p, "Foto", {
    name: "quebrado.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalido"),
  });
  await expect(p.locator("aside")).toBeVisible();
  await expect(p.locator(".tile")).toHaveCount(0);
  await choose(p, "Foto", await png(p, 0));
  await click(p, "Salvar figurinha");
  await expect(p.locator(".tile")).toHaveCount(1);
});
