import { zipSync } from "fflate";
import { items } from "./storage";
import { validate, checkSound, square, draw, still } from "./media";
export const member = (id) => items.find((x) => x.id === id);
export const support = () => window.Android?.support() || 0;
export const status = () =>
  [
    "Importação indisponível. Use o app Android com WhatsApp atualizado ou exporte os arquivos.",
    "Som indisponível. Atualize o WhatsApp para 2.26.48.10 ou superior ou adicione sem som.",
    "Versão compatível com som ao toque.",
  ][support()];
export async function cover(p) {
  if (p.cover) return p.cover;
  if (!p.ids.length) throw Error("Escolha uma capa ou adicione uma figurinha.");
  const c = square(96),
    b = await createImageBitmap(member(p.ids[0]).blob);
  draw(c, b);
  b.close();
  return still(c);
}
export async function files(p, strict, silent) {
  const list = p.ids.map(member);
  if (strict && (list.length < 3 || list.length > 30))
    throw Error("São necessárias de 3 a 30 figurinhas.");
  if (strict && list.some((r) => r.moving !== list[0].moving))
    throw Error("Separe fixas e animadas.");
  const tray = await cover(p);
  if (strict) await validate(tray, false, true);
  const files = { "tray.webp": tray };
  for (const r of list) {
    if (strict) await validate(r.blob, r.moving);
    files[r.id + ".webp"] = r.blob;
    if (r.sound && !silent) {
      if (strict) await checkSound(r.sound);
      files[r.id + ".opus"] = r.sound;
    }
  }
  return files;
}
function base64(blob) {
  return new Promise((ok, no) => {
    const f = new FileReader();
    f.onload = () => ok(f.result.split(",")[1]);
    f.onerror = no;
    f.readAsDataURL(blob);
  });
}
export async function send(p, zip = false, silent = false) {
  const state = support();
  if (!zip && !state) throw Error(status());
  const data = await files(p, !zip, !zip && (state === 1 || silent));
  if (zip) {
    if (window.Android) {
      if (!Android.startZip()) throw Error("Sem espaço para criar o ZIP.");
      for (const [name, b] of Object.entries(data)) {
        if (!Android.zipEntry(name, await base64(b)))
          throw Error("Falha ao criar o ZIP. Verifique o espaço livre.");
      }
      Android.save();
      return;
    }
    const bytes = {};
    for (const [name, b] of Object.entries(data))
      bytes[name] = new Uint8Array(await b.arrayBuffer());
    const blob = new Blob([zipSync(bytes, { level: 0 })], {
      type: "application/zip",
    });
    {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = p.name + ".zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
    return;
  }
  const meta = {
    id: p.id,
    name: p.name,
    moving: member(p.ids[0]).moving,
    ids: p.ids,
    emojis: p.ids.map((i) => member(i).emoji || "🙂"),
  };
  if (!Android.begin(JSON.stringify(meta)))
    throw Error(
      "Não foi possível preparar o pacote. Verifique o espaço livre.",
    );
  for (const [name, b] of Object.entries(data)) {
    if (!Android.write(name, await base64(b)))
      throw Error("Falha ao copiar o pacote. Verifique o espaço livre.");
  }
  if (!Android.install())
    throw Error("Falha ao abrir o WhatsApp. Atualize o app ou exporte o ZIP.");
}
