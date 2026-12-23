"use strict";
const $ = (s) => document.querySelector(s),
  root = $("article"),
  list = $("#list"),
  q = $("#q"),
  cat = $("#category"),
  vendor = $("#vendor"),
  modal = $("#modal");
const paths = {
  chip: "M7 4h10q3 0 3 3v10q0 3-3 3H7q-3 0-3-3V7q0-3 3-3M9 9h6v6H9zM9 1v3m6-3v3M9 20v3m6-3v3M1 9h3m-3 6h3m16-6h3m-3 6h3",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  compare: "M9 4H3v16h6zM15 4h6v16h-6zM12 2v20",
  plus: "M5 12h14M12 5v14",
  search: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6",
  edit: "M14 5l5 5M3 21l5-1L21 7q2-2 0-4t-4 0L4 16z",
  bolt: "M14 2L4 14h7l-1 8 10-13h-7z",
  mem: "M2 5h20v12H2zM5 20h14M6 9v4m4-4v4m4-4v4m4-4v4",
  speed:
    "M3 18a10 10 0 1 1 18 0M12 15l6-7M4 12h1m2-5 1 1m4-4v2M11 16a1 1 0 1 1 2 0 1 1 0 0 1-2 0",
  link: "M14 3h7v7M21 3L10 14M10 5H4v15h15v-6",
  tick: "M4 12l5 5L20 6",
  arrow: "M9 5l7 7-7 7",
  swap: "M3 8h17l-4-4M21 16H4l4 4",
  spec: "M3 5h18M3 12h18M3 19h18M8 3v4m8 3v4m-9 3v4",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  paths[k] +
  '"/></svg>';
document
  .querySelectorAll("[data-i]")
  .forEach((i) => (i.innerHTML = icon(i.dataset.i)));
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
let timer;
function toast(t) {
  $("#toast").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 2800);
}
let cards = [],
  current,
  version,
  pair = [],
  comparing = false;
const fields = {
  vendor: "厂商",
  name: "型号",
  cat: "产品类型",
  arch: "计算架构",
  l2: "L2 缓存",
  cubeCores: "Cube 核心数",
  vectorCores: "Vector 核心数",
  fp: "FP32 算力",
  fp16: "FP16 算力",
  int8: "INT8 算力",
  ai: "AI 算力",
  mem: "显存容量",
  kind: "显存类型",
  bw: "显存带宽",
  bus: "显存位宽",
  cores: "计算核心数",
  power: "最大功耗",
  base: "基础频率",
  boost: "加速频率",
  url: "资料链接",
  note: "备注",
};
const units = {
  l2: "MB",
  cubeCores: "",
  vectorCores: "",
  fp: "TFLOPS",
  fp16: "TFLOPS",
  int8: "TOPS",
  ai: "TOPS",
  mem: "GB",
  bw: "GB/s",
  bus: "bit",
  cores: "",
  power: "W",
  base: "GHz",
  boost: "GHz",
};
// Each precision has an optional aggregate, Cube and Vector measurement.
const formats = [
  ["fp64", "FP64"],
  ["fp", "FP32", null, "vectorFp"],
  ["tf32", "TF32", "cubeTf32"],
  ["bf16", "BF16", "cubeBf16", "vectorBf16"],
  ["fp16", "FP16", "cubeFp16", "vectorFp16"],
  ["fp8", "FP8", "cubeFp8"],
  ["fp6", "FP6"],
  ["fp4", "FP4"],
  ["hif8", "HiF8", "cubeHif8"],
  ["mxfp8", "MXFP8", "cubeMxfp8"],
  ["mxfp6", "MXFP6"],
  ["mxfp4", "MXFP4", "cubeMxfp4"],
  ["int4", "INT4"],
  ["int8", "INT8", "cubeInt8", "vectorInt8"],
  ["int16", "INT16", null, "vectorInt16"],
  ["int32", "INT32", null, "vectorInt32"],
  ["int64", "INT64", null, "vectorInt64"],
];
const precisionKeys = [];
for (const [total, name, cube, vector] of formats) {
  for (const [key, prefix] of [
    [total, ""],
    [cube, "Cube "],
    [vector, "Vector "],
  ]) {
    if (!key) continue;
    precisionKeys.push(key);
    fields[key] = prefix + name + (prefix ? "" : " 算力");
    units[key] = name.startsWith("INT") ? "TOPS" : "TFLOPS";
  }
}
Object.assign(fields, {
  memOptions: "显存选项 (GB)",
  bwOptions: "带宽选项 (GB/s)",
  l2Options: "L2 选项 (MB)",
});
const variants = (x, k) => x[k + "Options"];
const val = (x, k) =>
  variants(x, k)
    ? esc(variants(x, k)) + " <em>" + units[k] + "</em>"
    : x[k] == null || x[k] === ""
      ? "—"
      : k in units
        ? Number(x[k]).toLocaleString("en-US", { maximumFractionDigits: 5 }) +
          (units[k] ? " <em>" + units[k] + "</em>" : "")
        : esc(x[k]);
const options = (k, all) =>
  '<option value="">' +
  all +
  "</option>" +
  [...new Set(cards.map((x) => x[k]))]
    .map((v) => "<option>" + esc(v) + "</option>")
    .join("");
function reset() {
  vendor.innerHTML = options("vendor", "全部厂商");
  cat.innerHTML = options("cat", "全部类型");
  q.value = "";
  list.scrollTop = 0;
}
const norm = (s) => s.toLowerCase().replace(/[\s-]/g, "");
function results() {
  return cards.filter(
    (x) =>
      (!vendor.value || vendor.value === x.vendor) &&
      (!cat.value || cat.value === x.cat) &&
      q.value
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((t) =>
          norm(
            [
              x.vendor,
              {
                华为: "Huawei Ascend 昇腾",
                昆仑芯: "Kunlunxin 百度",
                平头哥: "阿里云 T-Head",
                沐曦: "MetaX",
                寒武纪: "Cambricon",
              }[x.vendor],
              x.name,
              x.cat,
              x.arch,
              x.kind,
              x.mem + "GB",
              x.memOptions
                ?.split("/")
                .map((m) => m.trim() + "GB")
                .join(" "),
              x.cat === "笔记本" ? "Laptop" : "",
            ].join(" "),
          ).includes(norm(t)),
        ),
  );
}
const illustration = (x) =>
  x.cat === "NPU 处理器" ? "assets/npu.svg" : "assets/gpu.svg";
function renderList() {
  const items = results();
  $("#total").textContent = items.length + " 款";
  list.innerHTML =
    items
      .map(
        (x) =>
          '<div class="item ' +
          (!comparing && current === x ? "active" : "") +
          '"><button class="pick" data-id="' +
          x.id +
          '"><img src="' +
          illustration(x) +
          '" alt=""><span><b>' +
          esc(x.name) +
          "</b><small>" +
          esc(x.cat) +
          " · " +
          (x.mem ? (x.memOptions ? "最高 " : "") + x.mem + " GB" : "—") +
          " " +
          esc(x.kind) +
          '</small></span></button><button class="box ' +
          (pair.includes(x) ? "checked" : "") +
          '" aria-pressed="' +
          pair.includes(x) +
          '" data-pair="' +
          x.id +
          '" title="选择对比" aria-label="对比 ' +
          esc(x.name) +
          '">' +
          icon("tick") +
          "</button></div>",
      )
      .join("") || '<p>没有匹配的显卡</p><button id="clear">清空筛选</button>';
  if ($("#clear"))
    $("#clear").onclick = () => {
      reset();
      filter();
    };
  $("#count").textContent = pair.length ? pair.length + "/2" : "";
  $("#home").classList.toggle("on", !comparing);
  $("#compare").classList.toggle("on", comparing);
}
function source(x) {
  return /^https?:\/\//i.test(x.url)
    ? '<a href="' +
        esc(x.url) +
        '" target="_blank" rel="noopener noreferrer">' +
        (x.url.startsWith("https://www.nvidia.com/")
          ? "NVIDIA 官方资料"
          : "参考资料") +
        icon("link") +
        "</a>"
    : "";
}
function precisionPanel(x) {
  const split = formats.some(([, , c, v]) => x[c] != null || x[v] != null);
  const rows = formats.filter(([k, , c, v]) =>
    [k, c, v].some((key) => key && x[key] != null),
  );
  if (!rows.length) return "";
  const number = (key) =>
    !key || x[key] == null
      ? "—"
      : Number(x[key]).toLocaleString("en-US", { maximumFractionDigits: 5 });
  return (
    '<section class="precision"><div class="row"><h2>' +
    icon("bolt") +
    "分精度算力</h2><small>" +
    (split ? "总计取官方规格" : "理论峰值") +
    "</small></div>" +
    "<table><thead><tr><th>精度</th><th>单位</th><th>" +
    (split ? "总计" : "算力") +
    "</th>" +
    (split ? "<th>Cube</th><th>Vector</th>" : "") +
    "</tr></thead><tbody>" +
    rows
      .map(
        ([k, label, c, v]) =>
          '<tr><th scope="row">' +
          label +
          "</th><td>" +
          units[k] +
          "</td><td>" +
          number(k) +
          "</td>" +
          (split
            ? "<td>" + number(c) + "</td><td>" + number(v) + "</td>"
            : "") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></section>"
  );
}
function detail() {
  let x = current;
  const selected = pair.includes(x);
  const primary =
    ["fp", "fp16", "bf16", "int8", ...precisionKeys, "ai"].find(
      (k) => x[k] != null,
    ) || "fp";
  root.innerHTML =
    '<div class="hero"><div><div class="badges"><b>' +
    esc(x.vendor) +
    "</b><span>" +
    esc(x.cat) +
    "</span></div><h1>" +
    esc(x.name) +
    '</h1><div class="buttons"><button class="primary" id="join">' +
    icon(selected ? "tick" : "compare") +
    (selected ? "已加入对比" : "加入对比") +
    '</button><button id="edit">' +
    icon("edit") +
    '编辑</button></div></div><img src="' +
    illustration(x) +
    '" alt="硬件示意图" title="外观示意图"></div>' +
    '<div class="metrics">' +
    [primary, "mem", "bw", "l2"]
      .map(
        (k, i) =>
          "<section><div><i>" +
          icon(["bolt", "mem", "speed", "chip"][i]) +
          "</i>" +
          fields[k] +
          (variants(x, k) ? "上限" : "") +
          (k === "fp" && x.note?.includes("估算")
            ? " <small>估算</small>"
            : "") +
          "</div><strong>" +
          (variants(x, k)
            ? Number(x[k]).toLocaleString("en-US") +
              " <em>" +
              units[k] +
              "</em>"
            : val(x, k)) +
          "</strong></section>",
      )
      .join("") +
    "</div>" +
    precisionPanel(x) +
    '<section class="spec"><div class="row"><h2>' +
    icon("spec") +
    "详细参数</h2>" +
    source(x) +
    '</div><div class="specgrid">' +
    [
      "arch",
      "kind",
      ...(x.cubeCores || x.vectorCores
        ? ["cubeCores", "vectorCores"]
        : ["cores"]),
      "l2",
      ...["mem", "bw"].filter((k) => variants(x, k)),
      "bus",
      "base",
      "boost",
      "ai",
      "power",
    ]
      .filter((k) => x.cat !== "NPU 处理器" || x[k] != null)
      .map(
        (k) =>
          '<div class="row"><span>' +
          (k === "cores" && x.vendor === "NVIDIA" ? "CUDA 核心数" : fields[k]) +
          "</span><b>" +
          val(x, k) +
          "</b></div>",
      )
      .join("") +
    '</div></section><div class="foot">' +
    esc(x.note) +
    (x.rateUrl ? source({ url: x.rateUrl }) : "") +
    " 规格库含历史型号，未核实实时库存。</div>";
  $("#edit").onclick = () => editor(x);
  $("#join").onclick = () => toggle(x);
}
function toggle(x) {
  if (pair.includes(x)) pair = pair.filter((y) => y !== x);
  else if (pair.length < 2) pair.push(x);
  else return toast("已选两张，请先取消一张");
  if (pair.length === 2) {
    comparing = true;
    toast("");
    if (innerWidth < 761) root.scrollIntoView();
  } else if (!comparing && pair.length) toast("已加入对比，请勾选第二张显卡");
  render();
}
function comparison() {
  let [a, b] = pair;
  root.innerHTML =
    '<section class="comparison"><div class="row"><h2>双卡对比</h2><button id="swap">' +
    icon("swap") +
    '交换位置</button></div><div class="selectors">' +
    [a, b]
      .map(
        (x, i) =>
          '<select aria-label="显卡 ' +
          (i + 1) +
          '"><option value="">选择第' +
          (i ? "二" : "一") +
          "张显卡</option>" +
          cards
            .map(
              (y) =>
                '<option value="' +
                y.id +
                '" ' +
                (x === y ? "selected" : pair.includes(y) ? "disabled" : "") +
                ">" +
                esc(y.vendor + " " + y.name + " · " + y.cat) +
                "</option>",
            )
            .join("") +
          "</select>",
      )
      .join("") +
    "</div>" +
    (b
      ? [
          ...precisionKeys.filter((k) => a[k] != null || b[k] != null),
          "l2",
          ...["cubeCores", "vectorCores"].filter(
            (k) => a[k] != null || b[k] != null,
          ),
          "mem",
          "bw",
          "cores",
          "ai",
          "power",
          "arch",
          "kind",
          "bus",
          "base",
          "boost",
          "cat",
        ]
          .map((k) => {
            let max = Math.max(a[k], b[k]);
            return (
              '<div class="line"><span>' +
              fields[k] +
              "</span>" +
              [a, b]
                .map(
                  (x) =>
                    "<b>" +
                    val(x, k) +
                    (k in units &&
                    !variants(a, k) &&
                    !variants(b, k) &&
                    max > 0 &&
                    a[k] != null &&
                    b[k] != null
                      ? '<div><i style="width:' +
                        (x[k] / max) * 100 +
                        '%"></i></div>'
                      : "") +
                    "</b>",
                )
                .join("") +
              "</div>"
            );
          })
          .join("") +
        '<div class="foot">横条表示数值大小。AI 算力的精度与稀疏性口径可能不同。<br>' +
        [a, b]
          .map((x) => esc(x.name) + " · " + esc(x.note) + " " + source(x))
          .join("<br>") +
        "</div>"
      : "<p>请选择两张显卡，可从左侧列表勾选或使用上方下拉框。</p>") +
    "</section>";
  $("#swap").disabled = !b;
  $("#swap").onclick = () => {
    pair.reverse();
    render();
  };
  document.querySelectorAll(".selectors select").forEach(
    (s, i) =>
      (s.onchange = () => {
        pair[i] = cards.find((x) => x.id === s.value);
        pair = pair.filter(Boolean);
        render();
      }),
  );
}
function render() {
  renderList();
  if (comparing) comparison();
  else if (current) detail();
}
function filter() {
  list.scrollTop = 0;
  let first = results()[0];
  if (first && !comparing) current = first;
  render();
  if (!first && !comparing)
    root.innerHTML =
      "<section><p>没有匹配结果，请修改关键词或筛选条件。</p></section>";
}
q.oninput = vendor.onchange = cat.onchange = filter;
list.onclick = (e) => {
  let t = e.target.closest("button");
  if (!t) return;
  let x = cards.find((y) => y.id === (t.dataset.id || t.dataset.pair));
  if (!x) return;
  if (t.dataset.pair) return toggle(x);
  current = x;
  comparing = false;
  render();
  if (innerWidth < 761) root.scrollIntoView({ behavior: "smooth" });
};
$("#home").onclick = () => {
  comparing = false;
  filter();
};
$("#compare").onclick = () => {
  comparing = true;
  render();
};
$("#add").onclick = () => editor();
document.onkeydown = (e) => {
  if (
    e.key === "/" &&
    !modal.open &&
    !$("#manager").open &&
    document.activeElement !== q
  ) {
    e.preventDefault();
    q.focus();
  }
};
function editor(x) {
  $("#form h2").textContent = x ? "编辑显卡" : "添加显卡";
  let init = x || { cat: "桌面显卡" };
  const inputs = (keys) =>
    keys
      .map(
        (k) =>
          "<label>" +
          fields[k] +
          (units[k] ? " (" + units[k] + ")" : "") +
          '<input name="' +
          k +
          '" value="' +
          esc(init[k]) +
          '" ' +
          (k in units
            ? 'type="number" min="0" step="any"'
            : k === "url"
              ? 'type="url"'
              : k === "vendor" || k === "cat"
                ? 'list="' + k + 's"'
                : "") +
          (["vendor", "cat", "name"].includes(k) ? " required" : "") +
          "></label>",
      )
      .join("");
  const groups = {
    其他精度算力: precisionKeys.filter(
      (k) => !["fp", "fp16", "int8"].includes(k) && !/^(cube|vector)/.test(k),
    ),
    "Cube 矩阵单元": [
      "cubeCores",
      ...precisionKeys.filter((k) => k.startsWith("cube")),
    ],
    "Vector 向量单元": [
      "vectorCores",
      ...precisionKeys.filter((k) => k.startsWith("vector")),
    ],
    "多档容量与带宽（用 / 分隔）": ["memOptions", "bwOptions", "l2Options"],
  };
  const optional = new Set(Object.values(groups).flat());
  $("#fields").innerHTML =
    inputs(Object.keys(fields).filter((k) => !optional.has(k))) +
    Object.entries(groups)
      .map(
        ([title, keys]) =>
          "<details><summary>" +
          title +
          '</summary><div class="fieldgroup">' +
          inputs(keys) +
          "</div></details>",
      )
      .join("") +
    ["vendor", "cat"]
      .map(
        (k) =>
          '<datalist id="' +
          k +
          's">' +
          [
            ...new Set(
              cards
                .map((y) => y[k])
                .concat(
                  k === "vendor" ? ["AMD", "Intel", "海光", "摩尔线程"] : [],
                ),
            ),
          ]
            .map((v) => '<option value="' + esc(v) + '">')
            .join("") +
          "</datalist>",
      )
      .join("");
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    let d = { id: x?.id };
    for (let [k, v] of new FormData(e.target))
      if (v || !optional.has(k) || x?.[k] != null)
        d[k] = k in units ? (v ? Number(v) : null) : v.trim();
    if (!d.name || !d.vendor || !d.cat) return alert("请填写厂商、型号和类型");
    const submit = $("#form .primary");
    submit.disabled = true;
    try {
      const result = await api({ mode: x ? "edit" : "create", card: d });
      modal.close();
      loadRows(result);
      $(".active")?.scrollIntoView({ block: "nearest" });
      toast("已保存到 data/gpus.json");
    } catch (error) {
      alert(error.message);
    } finally {
      submit.disabled = false;
    }
  };
  modal.showModal();
}
document
  .querySelectorAll(".cancel")
  .forEach((b) => (b.onclick = () => modal.close()));
async function api(payload) {
  let response;
  try {
    response = await fetch(
      "/api/gpus",
      payload
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, version }),
          }
        : {},
    );
  } catch {
    throw new Error("无法连接本地服务，请运行 GPU-Atlas.cmd");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "请求失败");
  return result;
}

function loadRows(result) {
  cards = result.cards;
  version = result.version;
  const byId = new Map(cards.map((x) => [x.id, x]));
  current = byId.get(result.id) || cards[0];
  pair = pair.map((x) => byId.get(x.id)).filter(Boolean);
  comparing = false;
  reset();
  if (current) render();
  else filter();
}

const manager = $("#manager"),
  upload = $("#upload"),
  summary = $("#summary"),
  apply = $("#apply");
let pending;
$("#manage").onclick = () => {
  upload.value = "";
  pending = null;
  summary.textContent = "";
  apply.disabled = true;
  manager.showModal();
};
$("#close-data").onclick = () => manager.close();
$("#export").onclick = async () => {
  try {
    const data = await api();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(data.cards, null, 2)], {
        type: "application/json",
      }),
    );
    link.download = "gpus.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch (error) {
    summary.textContent = error.message;
  }
};
upload.onchange = async () => {
  const file = upload.files[0];
  pending = null;
  apply.disabled = true;
  summary.textContent = "";
  if (!file) return;
  upload.disabled = true;
  try {
    const format = file.name.split(".").pop().toLowerCase();
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
    const result = await api({ mode: "preview", format, text });
    if (file !== upload.files[0]) return;
    pending = { format, text };
    summary.textContent =
      "将新增 " + result.added + " 条，更新 " + result.changed + " 条。";
    apply.disabled = !result.added && !result.changed;
  } catch (error) {
    summary.textContent = "无法导入 · " + error.message;
  } finally {
    upload.disabled = false;
  }
};
apply.onclick = async () => {
  if (!pending) return;
  apply.disabled = upload.disabled = true;
  try {
    const result = await api({ mode: "import", ...pending });
    manager.close();
    loadRows(result);
    $(".active")?.scrollIntoView({ block: "nearest" });
    toast("已新增 " + result.added + " 条，更新 " + result.changed + " 条");
  } catch (error) {
    summary.textContent = error.message;
  } finally {
    upload.disabled = false;
  }
};

async function start() {
  $("main").inert = $("header").inert = true;
  try {
    loadRows(await api());
    const searchFromLink = () => {
      const query = new URLSearchParams(location.hash.slice(1)).get("q");
      if (query !== null) {
        reset();
        comparing = false;
        q.value = query;
        filter();
      }
    };
    window.addEventListener("hashchange", searchFromLink);
    searchFromLink();
    $("main").inert = $("header").inert = false;
  } catch (error) {
    root.textContent = error.message;
  }
}
start();
