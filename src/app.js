import {
  ImagePlus,
  Video,
  Plus,
  Sticker,
  Layers,
  ChevronRight,
  CircleHelp,
  ArrowLeft,
  Trash2,
  Pencil,
  X,
  Volume2,
  Download,
  MessageCircle,
  Check,
  StepForward,
  StepBack,
  Play,
  RotateCcw,
  Move,
  ChevronLeft,
  Images,
  FolderPlus,
  Scissors,
} from "lucide";
import { load, items, packs, id, commit } from "./storage";
import { send, status, support, member } from "./export";
import * as media from "./media";

const tags = [
  "🙂",
  "😂",
  "😍",
  "😮",
  "😢",
  "😡",
  "🥳",
  "👍",
  "❤️",
  "🔥",
  "🙏",
  "👏",
  "😎",
  "🤔",
  "🤣",
  "😘",
];
const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog");
const icons = {
  ImagePlus,
  Video,
  Plus,
  Sticker,
  Layers,
  ChevronRight,
  CircleHelp,
  ArrowLeft,
  Trash2,
  Pencil,
  X,
  Volume2,
  Download,
  MessageCircle,
  Check,
  StepForward,
  StepBack,
  Play,
  RotateCcw,
  Move,
  ChevronLeft,
  Images,
  FolderPlus,
  Scissors,
};
function icon(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24">' +
    icons[name]
      .map(
        ([tag, attrs]) =>
          "<" +
          tag +
          " " +
          Object.entries(attrs)
            .map(([k, v]) => k + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join("") +
    "</svg>"
  );
}
const esc = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
let actions = [],
  urls = [],
  tab = 0,
  current = null,
  editor = null,
  timer,
  aborted = false;
const url = (b) => {
  const u = URL.createObjectURL(b);
  urls.push(u);
  return u;
};
function btn(label, fn, symbol, cls = "", title = "") {
  return (
    '<button class="' +
    cls +
    '" data-action="' +
    (actions.push(fn) - 1) +
    '" ' +
    (title ? 'aria-label="' + title + '"' : "") +
    ">" +
    (symbol ? icon(symbol) : "") +
    label +
    "</button>"
  );
}
const small = (symbol, fn, title) => btn("", fn, symbol, "small", title);
function toast(s) {
  if (dialog.open) dialog.append($("aside"));
  clearTimeout(timer);
  $("aside").hidden = false;
  $("aside").textContent = s;
  timer = setTimeout(() => ($("aside").hidden = true), 5200);
}
function error(e) {
  console.error(e);
  toast(
    e?.name === "QuotaExceededError"
      ? "Sem espaço. Libere memória no dispositivo."
      : e?.name === "AbortError"
        ? "Operação cancelada."
        : e?.message &&
            /^[A-ZÁÉÍÓÚÃ].*[áéíóúãõçêíÁÉ]|^(Use |Imagem |Som |WebP |Escolha |Falha |Sem |A |Não |Vídeo )/.test(
              e.message,
            )
          ? e.message
          : "Não foi possível processar. Confira o arquivo, o espaço livre e a versão do WebView.",
  );
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-action]");
  if (!b || b.disabled) return;
  b.disabled = true;
  try {
    await actions[b.dataset.action](b);
  } catch (e) {
    error(e);
  } finally {
    b.disabled = false;
  }
});
function progress(s, n) {
  if (aborted) throw new DOMException("", "AbortError");
  $("#busy strong").textContent = s;
  if (n == null) $("progress").removeAttribute("value");
  else $("progress").value = n;
}
$("#cancel").onclick = () => {
  aborted = true;
  $("#busy strong").textContent = "Cancelando…";
};
async function work(label, fn, cancel = false) {
  aborted = false;
  $("#busy").hidden = false;
  $("#cancel").hidden = !cancel;
  progress(label);
  try {
    return await fn();
  } finally {
    $("#busy").hidden = true;
  }
}
function close() {
  document.body.append($("aside"));
  dialog.close();
  dialog.replaceChildren();
}
function modal(title, body) {
  close();
  dialog.innerHTML =
    "<header><h2>" +
    title +
    "</h2>" +
    small("X", close, "Fechar") +
    "</header>" +
    body;
  dialog.showModal();
}
dialog.oncancel = close;
function confirmDelete(title, note, fn) {
  modal(
    title,
    "<p>" +
      note +
      '</p><div class="row">' +
      btn("Cancelar", close) +
      btn(
        "Confirmar",
        async () => {
          await fn();
          close();
          render();
        },
        "Trash2",
        "danger",
      ) +
      "</div>",
  );
}
function choose(type, fn) {
  const el = document.createElement("input");
  el.type = "file";
  el.accept = type + "/*";
  el.onchange = async () => {
    if (el.files[0])
      try {
        await fn(el.files[0]);
      } catch (e) {
        error(e);
      }
  };
  el.click();
}
function reset() {
  close();
  actions = [];
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
  window.scrollTo(0, 0);
}
const heading = (title, go, extra = "") =>
  "<header>" +
  small("ArrowLeft", go, "Voltar") +
  "<h2>" +
  title +
  "</h2>" +
  extra +
  "</header>";
const create = (moving, replace) =>
  choose(moving ? "video" : "image", (file) =>
    openEditor(file, moving, replace),
  );
const addButtons = () =>
  '<div class="row">' +
  btn("Foto", () => create(false), "ImagePlus", "primary") +
  btn("Vídeo", () => create(true), "Video", "white") +
  "</div>";
const count = (n) => n + " figurinha" + (n === 1 ? "" : "s");
function tile(r, fn, checked = false) {
  return btn(
    '<img src="' +
      url(r.blob) +
      '" alt="Figurinha ' +
      (r.moving ? "animada" : "fixa") +
      '">' +
      (checked
        ? icon("Check")
        : r.sound
          ? icon("Volume2")
          : r.moving
            ? icon("Play")
            : ""),
    fn,
    null,
    "tile" + (checked ? " marked" : ""),
  );
}
function empty(pack) {
  return (
    '<section class="empty">' +
    icon(pack ? "Layers" : "Sticker") +
    "<h3>" +
    (pack ? "Organize suas figurinhas" : "Sua primeira figurinha começa aqui") +
    "</h3><p>" +
    (pack
      ? "Crie um pacote para enviar ao WhatsApp."
      : "Escolha uma foto ou um vídeo acima.") +
    "</p></section>"
  );
}
function help() {
  modal(
    "Como usar",
    "<p>1. Escolha uma foto ou um vídeo, ajuste o corte e salve.</p><p>2. Em Pacotes, reúna de 3 a 30 figurinhas do mesmo tipo. A primeira vira a capa se você não escolher outra.</p><p>3. Abra o pacote e confirme a inclusão no WhatsApp. O som toca ao tocar na figurinha, sem sincronia garantida.</p><p>" +
      status() +
      "</p><p>Suas criações ficam neste dispositivo. Limpar dados ou desinstalar apaga a biblioteca. Exporte o ZIP para guardar uma cópia.</p>",
  );
}
document.addEventListener("visibilitychange", () => {
  if (
    !document.hidden &&
    current &&
    !editor &&
    !dialog.open &&
    $("#busy").hidden
  )
    render();
});
function render() {
  reset();
  if (current) return packView(packs.find((p) => p.id === current));
  main.innerHTML =
    '<header><div class="brand"><img src="logo.svg" alt="">Figô</div>' +
    small("CircleHelp", help, "Como usar") +
    "</header>" +
    '<section class="hero"><img src="art.svg" alt=""><div><h1>Crie sua figurinha</h1><p>Transforme fotos e vídeos em figurinhas.</p>' +
    addButtons() +
    "</div></section>" +
    '<header class="library"><h2>Minha biblioteca</h2>' +
    (tab ? btn("Novo pacote", () => form(), "Plus", "link") : "") +
    "</header>" +
    '<div class="tabs">' +
    ["Figurinhas", "Pacotes"]
      .map((name, i) =>
        btn(
          name + " <b>" + (i ? packs : items).length + "</b>",
          () => {
            tab = i;
            render();
          },
          i ? "Layers" : "Sticker",
          i === tab ? "active" : "",
        ),
      )
      .join("") +
    "</div>" +
    (tab
      ? packs.length
        ? packs
            .map((p) =>
              btn(
                (p.cover || p.ids.length
                  ? '<img alt="" src="' +
                    url(p.cover || member(p.ids[0]).blob) +
                    '">'
                  : icon("Layers")) +
                  "<span>" +
                  esc(p.name) +
                  "<small>" +
                  count(p.ids.length) +
                  "</small></span>" +
                  icon("ChevronRight"),
                () => {
                  current = p.id;
                  render();
                },
                null,
                "pack",
              ),
            )
            .join("")
        : empty(true)
      : items.length
        ? '<div class="grid">' +
          items.map((r) => tile(r, () => detail(r))).join("") +
          "</div>"
        : empty(false));
}
function form(p, initial) {
  if (!p && packs.length >= 10) throw Error("Use até 10 pacotes.");
  let cover = p?.cover;
  modal(
    p ? "Editar pacote" : "Novo pacote",
    '<label>Nome<input type="text" maxlength="128" placeholder="Ex. Reações" value="' +
      esc(p?.name || "") +
      '"></label><div class="row"><img id="cover" alt="Capa" ' +
      (cover ? 'src="' + url(cover) + '"' : "hidden") +
      ">" +
      btn(
        "Escolher capa",
        () =>
          choose("image", async (f) => {
            const c = media.square(96),
              img = await media.photo(f);
            media.draw(c, img);
            img.close();
            cover = await media.still(c);
            $("#cover").src = url(cover);
            $("#cover").hidden = false;
          }),
        "Images",
      ) +
      "</div><p>Sem capa, usamos a primeira figurinha.</p>" +
      btn(
        p ? "Salvar" : "Criar pacote",
        async () => {
          const name = $("dialog input").value.trim();
          if (!name) {
            $("dialog input").placeholder = "Digite um nome";
            $("dialog input").focus();
            return;
          }
          const obj = {
            id: p?.id || id(),
            ids: p?.ids || (initial ? [initial.id] : []),
            name,
            cover,
          };
          await commit([obj]);
          tab = 1;
          current = obj.id;
          render();
        },
        "Check",
        "primary",
      ),
  );
}
function pick(p) {
  const base = actions.length,
    initialUrls = urls.length;
  let ids = [...p.ids];
  function show() {
    actions.length = base;
    urls.splice(initialUrls).forEach((u) => URL.revokeObjectURL(u));
    modal(
      "Escolher figurinhas",
      "<p>" +
        ids.length +
        ' de 30 • Use apenas fixas ou apenas animadas.</p><div class="grid">' +
        items
          .map((r) =>
            tile(
              r,
              () => {
                if (ids.includes(r.id)) ids = ids.filter((x) => x !== r.id);
                else if (canAdd(ids, r)) ids.push(r.id);
                else return;
                const top = dialog.scrollTop;
                show();
                dialog.scrollTop = top;
              },
              ids.includes(r.id),
            ),
          )
          .join("") +
        "</div>" +
        btn(
          "Salvar seleção",
          async () => {
            const save = () => commit([{ ...p, ids }]);
            if (p.ids.some((i) => !ids.includes(i)))
              return confirmDelete(
                "Remover do pacote?",
                "As figurinhas continuam na biblioteca.",
                save,
              );
            await save();
            render();
          },
          "Check",
          "primary sticky",
        ),
    );
  }
  show();
}
function canAdd(ids, r) {
  if (ids.length >= 30) {
    toast("O pacote já tem 30 figurinhas.");
    return false;
  }
  if (ids.length && member(ids[0]).moving !== r.moving) {
    toast("Separe fixas e animadas em pacotes diferentes.");
    return false;
  }
  return true;
}
function packView(p) {
  const n = p.ids.length;
  main.innerHTML =
    heading(
      esc(p.name),
      () => {
        current = null;
        render();
      },
      small("Pencil", () => form(p), "Editar pacote") +
        small(
          "Trash2",
          () =>
            confirmDelete(
              "Excluir pacote?",
              "As figurinhas continuam na biblioteca.",
              async () => {
                await commit([], p);
                current = null;
              },
            ),
          "Excluir pacote",
        ),
    ) +
    "<p>" +
    n +
    "/30 " +
    (n ? (member(p.ids[0]).moving ? "animadas" : "fixas") : "figurinhas") +
    '</p><div class="grid">' +
    p.ids.map((i) => tile(member(i), () => detail(member(i), p))).join("") +
    btn(
      "Adicionar",
      () =>
        modal(
          "Adicionar",
          addButtons() +
            (items.length
              ? btn("Da biblioteca", () => pick(p), "Layers")
              : " "),
        ),
      "Plus",
      "tile add",
    ) +
    "</div>" +
    '<section class="info"><h3>' +
    (n >= 3 ? "Quantidade suficiente" : "Adicione mais " + count(3 - n)) +
    "</h3><p>" +
    status() +
    "</p>" +
    btn(
      "Adicionar " +
        (support() === 1 && p.ids.some((i) => member(i).sound)
          ? "sem som "
          : "") +
        "ao WhatsApp",
      () => work("Validando pacote…", () => send(p)),
      "MessageCircle",
      "green",
    ) +
    (support() === 2 && p.ids.some((i) => member(i).sound) && n >= 3
      ? btn(
          "Adicionar sem som",
          () => work("Validando pacote…", () => send(p, false, true)),
          "MessageCircle",
        )
      : "") +
    (n
      ? btn(
          "Exportar ZIP",
          () => work("Preparando arquivos…", () => send(p, true)),
          "Download",
        ) +
        "<small>Arquivos separados para guardar ou compartilhar. O WhatsApp não importa o ZIP diretamente.</small>"
      : "") +
    "</section>";
  $(".green").disabled = n < 3 || !support();
}
const modes = {
  smooth: [
    "Fluidez",
    "Mantém até 30 FPS. Se precisar, suaviza os detalhes antes de reduzir os quadros.",
  ],
  balanced: [
    "Equilíbrio",
    "Ajusta os detalhes e os quadros por segundo juntos para caber em 500 KB.",
  ],
  sharp: [
    "Nitidez",
    "Preserva detalhes e texto. O movimento pode ficar menos fluido.",
  ],
};
const decimal = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
function qualityControls() {
  return (
    '<fieldset class="quality"><legend>O que priorizar?</legend><div>' +
    Object.entries(modes)
      .map(
        ([id, [title]]) =>
          `<label><input type="radio" id="${id}" name="mode" value="${id}"><span>${title}</span></label>`,
      )
      .join("") +
    '</div><small id="hint" aria-live="polite"></small></fieldset>'
  );
}
function statsLine(r) {
  if (!r.stats) return "";
  const { mode, frames, fps, ms, side } = r.stats;
  return `<section id="stats"><strong>${decimal(fps)} FPS</strong> · ${frames} quadros · ${decimal(ms / 1000)} s
    <small>${modes[mode][0]} · ${Math.ceil(r.blob.size / 1024)} de 500 KB · 512 × 512</small>
    ${side < 512 ? "<small>Detalhes suavizados para preservar o movimento.</small>" : ""}
    ${fps < 16 ? "<small>Para tentar mais fluidez, use um trecho mais curto.</small>" : ""}</section>`;
}
function detail(r, p) {
  const i = p?.ids.indexOf(r.id);
  async function move(d) {
    const ids = [...p.ids];
    ids.splice(i, 1);
    ids.splice(i + d, 0, r.id);
    await commit([{ ...p, ids }]);
    render();
  }
  modal(
    "Figurinha",
    '<img class="preview" alt="Prévia" src="' +
      url(r.blob) +
      '">' +
      statsLine(r) +
      (r.sound ? '<audio controls src="' + url(r.sound) + '"></audio>' : "") +
      (p
        ? '<div class="row">' +
          (i ? btn("Antes", () => move(-1), "ChevronLeft") : "") +
          (i < p.ids.length - 1
            ? btn("Depois", () => move(1), "ChevronRight")
            : "") +
          "</div>" +
          btn(
            "Remover do pacote",
            () =>
              confirmDelete(
                "Remover do pacote?",
                "A figurinha continua na biblioteca.",
                () => commit([{ ...p, ids: p.ids.filter((x) => x !== r.id) }]),
              ),
            "Trash2",
            "danger",
          )
        : btn(
            "Adicionar a pacote",
            () =>
              modal(
                "Adicionar a pacote",
                btn(
                  "Novo pacote",
                  () => form(null, r),
                  "FolderPlus",
                  "primary",
                ) +
                  packs
                    .filter((p) => !p.ids.includes(r.id))
                    .map((p) =>
                      btn(esc(p.name), async () => {
                        if (canAdd(p.ids, r)) {
                          await commit([{ ...p, ids: [...p.ids, r.id] }]);
                          tab = 1;
                          current = p.id;
                          render();
                        }
                      }),
                    )
                    .join(""),
              ),
            "Plus",
            "primary",
          ) +
          btn(
            "Editar",
            () =>
              r.moving
                ? modal(
                    "Reeditar vídeo",
                    "<p>Selecione o vídeo original para refazer o corte. A nova versão substituirá esta em todos os pacotes.</p>" +
                      btn("Escolher vídeo", () => create(true, r), "Video"),
                  )
                : openEditor(r.blob, false, r),
            "Pencil",
          ) +
          btn(
            "Excluir figurinha",
            () =>
              confirmDelete(
                "Excluir figurinha?",
                "Ela também será removida de todos os pacotes.",
                () =>
                  commit(
                    packs
                      .filter((p) => p.ids.includes(r.id))
                      .map((p) => ({
                        ...p,
                        ids: p.ids.filter((x) => x !== r.id),
                      })),
                    r,
                  ),
              ),
            "Trash2",
            "danger",
          )),
  );
}

const fmt = (t) =>
  Math.floor(t / 60) + ":" + (t % 60).toFixed(3).padStart(6, "0");
async function openEditor(file, moving, replace) {
  if (moving && !window.VideoDecoder)
    throw Error("Vídeo indisponível. Atualize o Android System WebView.");
  const source = await work("Abrindo arquivo…", () =>
    moving ? media.video(file) : media.photo(file),
  );
  reset();
  const v = moving ? source : null,
    o = {
      zoom: 1,
      x: 0,
      y: 0,
      line: false,
      from: 0,
      to: Math.min(3, v?.duration || 0),
    };
  let frame,
    cutout,
    external,
    track = v?.audio,
    pending = null,
    seeking = false,
    result;
  function exit() {
    editor = null;
    if (v) v.source.dispose();
    else source.close();
    external?.dispose();
    render();
  }
  editor = exit;
  main.innerHTML =
    heading(
      moving ? "Editar vídeo" : "Editar foto",
      exit,
      small(
        "RotateCcw",
        () => {
          Object.assign(o, { x: 0, y: 0, zoom: 1 });
          $("#zoom").value = 1;
          paint();
        },
        "Centralizar",
      ),
    ) +
    '<section class="editor"><div><canvas width="512" height="512" aria-label="Prévia do corte"></canvas><small>' +
    icon("Move") +
    ' Arraste para reposicionar</small><label>Zoom<input id="zoom" type="range" min=".25" max="5" step=".01" value="1"></label>' +
    '<details><summary>Ajustar posição</summary><label>Horizontal<input id="xx" type="range" min="-2" max="2" step=".01"></label><label>Vertical<input id="yy" type="range" min="-2" max="2" step=".01"></label></details></div><div>' +
    (v
      ? '<div class="row">' +
        small("StepBack", () => step(-1), "Quadro anterior") +
        '<strong id="time"></strong>' +
        small("StepForward", () => step(1), "Próximo quadro") +
        '</div><div class="timeline"><div id="selection"></div></div><input aria-label="Linha do tempo" type="range" id="seek" step=".001" min="0" max="' +
        v.duration +
        '" value="0"><div class="times"><span>0:00</span><span>' +
        fmt(v.duration) +
        '</span></div><div class="row">' +
        btn("Início", () => mark(false), "Scissors") +
        btn("Fim", () => mark(true), "Scissors") +
        '</div><p id="range"></p>' +
        qualityControls() +
        '<label><input id="sound" type="checkbox"> <span id="track">' +
        (track ? "Som original" : "Sem áudio compatível") +
        "</span></label>" +
        btn(
          "Escolher áudio",
          () =>
            choose("audio", async (f) => {
              const a = media.input(f),
                t = await a.getPrimaryAudioTrack();
              if (!t || !(await t.canDecode()))
                throw Error("Áudio incompatível. Tente MP3 ou AAC.");
              external?.dispose();
              external = a;
              track = t;
              $("#track").textContent = "Áudio externo desde o início";
              $("#sound").disabled = false;
              $("#sound").checked = true;
            }),
          "Volume2",
        ) +
        "<small>" +
        status() +
        " No WhatsApp, o som toca ao toque e pode ficar fora de sincronia.</small>"
      : '<label><input id="cut" type="checkbox"> Remover fundo uniforme</label><label><input id="line" type="checkbox"> Contorno branco</label>') +
    '<label>Emoji para busca<select id="emoji">' +
    tags
      .map(
        (t) =>
          "<option " +
          (t === replace?.emoji ? "selected" : "") +
          ">" +
          t +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    btn(
      v ? "Prévia da animação" : "Salvar figurinha",
      preview,
      v ? "Play" : "Check",
      "primary",
    ) +
    "</div></section>";
  const c = $("canvas");
  function paint() {
    $("#xx").value = o.x;
    $("#yy").value = o.y;
    if (v && !frame) return;
    media.draw(c, v ? frame.canvas : $("#cut").checked ? cutout : source, o);
  }
  for (const [key, name] of [
    ["zoom", "zoom"],
    ["xx", "x"],
    ["yy", "y"],
  ])
    $("#" + key).oninput = (e) => {
      o[name] = +e.target.value;
      paint();
    };
  let drag;
  c.onpointerdown = (e) => {
    c.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, o.x, o.y];
  };
  c.onlostpointercapture = () => (drag = null);
  c.onpointermove = (e) => {
    if (!drag) return;
    const limit = (x) => Math.max(-2, Math.min(2, x));
    o.x = limit(drag[2] + (e.clientX - drag[0]) / c.clientWidth);
    o.y = limit(drag[3] + (e.clientY - drag[1]) / c.clientHeight);
    paint();
  };
  function showRange() {
    $("#selection").style.left = (100 * o.from) / v.duration + "%";
    $("#selection").style.width = (100 * (o.to - o.from)) / v.duration + "%";
    $("#range").textContent =
      fmt(o.from) +
      " – " +
      fmt(o.to) +
      " • " +
      (o.to - o.from).toFixed(2) +
      " s";
  }
  function mark(end) {
    if (!frame || seeking) return;
    const t = frame.timestamp - v.start;
    if (end) {
      o.to = Math.min(v.duration, t + frame.duration);
      if (o.to - o.from < 0.1 || o.to - o.from > 10)
        o.from = Math.max(0, o.to - 10);
    } else {
      o.from = Math.max(0, t);
      if (o.to - o.from < 0.099 || o.to - o.from > 10)
        o.to = Math.min(v.duration, o.from + 10);
    }
    showRange();
  }
  async function seek(time) {
    pending = Math.max(0, Math.min(v.duration - 0.0001, time));
    if (seeking) return;
    seeking = true;
    try {
      while (pending !== null) {
        const t = pending;
        pending = null;
        frame = await v.sink.getCanvas(v.start + t);
        if (editor !== exit) return;
        if (!frame) throw Error("Quadro indisponível. Tente outro trecho.");
        $("#time").textContent = fmt(Math.max(0, frame.timestamp - v.start));
        if (pending === null) $("#seek").value = frame.timestamp - v.start;
        paint();
      }
    } finally {
      seeking = false;
    }
  }
  async function step(dir) {
    if (seeking || !frame) return;
    const t = frame.timestamp - v.start;
    if (dir < 0) return seek(t - 0.0001);
    // WebM may omit per-frame durations. Read the next presentation timestamp.
    seeking = true;
    let next;
    try {
      for await (const f of v.sink.canvases(frame.timestamp)) {
        if (f.timestamp > frame.timestamp + 0.000001) {
          next = f.timestamp - v.start;
          break;
        }
      }
    } finally {
      seeking = false;
    }
    if (editor === exit) await seek(pending ?? next ?? t);
  }
  if (v) {
    const preferred = replace?.stats?.mode || localStorage.getItem("priority");
    function updateMode() {
      o.mode = $('input[name="mode"]:checked').value;
      $("#hint").textContent = modes[o.mode][1];
    }
    document.getElementById(
      Object.hasOwn(modes, preferred) ? preferred : "smooth",
    ).checked = true;
    $(".quality").onchange = () => {
      updateMode();
      localStorage.setItem("priority", o.mode);
    };
    updateMode();
    $("#sound").disabled = !track;
    $("#sound").checked = !!track && support() === 2;
    $("#seek").oninput = (e) => seek(+e.target.value).catch(error);
    showRange();
    try {
      await seek(0);
    } catch (e) {
      exit();
      throw e;
    }
  } else {
    $("#line").onchange = (e) => {
      o.line = e.target.checked;
      paint();
    };
    $("#cut").onchange = () => {
      cutout ??= media.cut(source);
      paint();
    };
    paint();
  }
  async function save() {
    const r = {
      ...result,
      emoji: $("#emoji").value,
      id: replace?.id || id(),
      moving,
    };
    const affected = packs.filter((p) => p.ids.includes(r.id));
    if (current && !replace) {
      const p = packs.find((p) => p.id === current);
      if (canAdd(p.ids, r)) affected.push({ ...p, ids: [...p.ids, r.id] });
      else {
        await commit([r]);
        exit();
        toast("Salva só na biblioteca. Confira o tipo e o limite do pacote.");
        return;
      }
    }
    await commit([r, ...affected]);
    exit();
    toast("Figurinha salva!");
  }
  async function preview() {
    if (seeking) return toast("Aguarde o quadro carregar.");
    const pixels = c.getContext("2d").getImageData(0, 0, 512, 512).data;
    if (!pixels.some((x, i) => i % 4 === 3 && x))
      throw Error("Imagem vazia. Ajuste a posição ou o fundo.");
    if (!v) {
      result = { blob: await media.still(c) };
      await media.validate(result.blob);
      return save();
    }
    const ms = Math.round((o.to - o.from) * 1000);
    if (ms < 100 || ms > 10000) throw Error("Escolha de 0,1 a 10 segundos.");
    result = await work(
      "Preparando animação…",
      async () => {
        let sound;
        if ($("#sound").checked) {
          progress("Convertendo áudio…");
          try {
            sound = await media.sound(
              track,
              external ? await track.getFirstTimestamp() : v.start + o.from,
              ms,
            );
          } catch (e) {
            console.error(e);
            throw Error(
              "Não foi possível converter o áudio. Escolha outro ou desmarque o som.",
            );
          }
        }
        const { blob, stats } = await media.animation(
          v,
          o,
          ms,
          (p, f, attempt) =>
            progress(
              modes[o.mode][0] + " · " + f + " FPS · tentativa " + attempt,
              100 * p,
            ),
        );
        await media.validate(blob, true);
        progress("Pronto", 100);
        return { blob, sound, stats };
      },
      true,
    );
    const playback = () => {
      const img = $("dialog img");
      const old = img.src;
      img.src = url(result.blob);
      URL.revokeObjectURL(old);
      const a = $("audio");
      if (a) {
        a.currentTime = 0;
        a.play().catch(() => toast("Toque em reproduzir para ouvir."));
      }
    };
    modal(
      "Prévia",
      '<img class="preview" alt="Animação" src="' +
        url(result.blob) +
        '">' +
        statsLine(result) +
        (result.sound
          ? '<audio controls src="' +
            url(result.sound) +
            '"></audio>' +
            btn("Reproduzir juntos", playback, "Play") +
            "<small>O som toca separadamente no WhatsApp.</small>"
          : "") +
        btn("Salvar figurinha", save, "Check", "primary") +
        btn(
          "Ajustar qualidade",
          () => {
            close();
            $(".quality").scrollIntoView({ block: "center" });
          },
          "Pencil",
        ),
    );
  }
}
window.back = () => {
  if (!$("#busy").hidden) {
    if (!$("#cancel").hidden) aborted = true;
  } else if (dialog.open) close();
  else if (editor) editor();
  else if (current) {
    current = null;
    render();
  } else if (tab) {
    tab = 0;
    render();
  } else return false;
  return true;
};
window.toast = toast;
load().then(render).catch(error);
