/**
 * 通用组件库复用率度量脚本。
 *
 * 目的：把“组件复用率≥80%”变成可复现、可 CI 校验的数字，而不是主观判断。
 * 做法：解析每个页面的 import 来源，判断 <Button>/<Select>/<Modal> 等标签
 * 来自「本项目通用组件库(components/ui)」还是「antd / 原生标签」，再按分类统计。
 *
 * 运行：node scripts/measure-ui-reuse.mjs [--min=80] [--json=path]
 *   --min=N  整体复用率低于 N% 时以非零码退出（用于 ratchet 门禁）。
 */

import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const SRC = join(ROOT, "src");
const args = process.argv.slice(2);
const minArg = args.find((a) => a.startsWith("--min="));
const jsonArg = args.find((a) => a.startsWith("--json="));
const MIN = minArg ? Number(minArg.split("=")[1]) : null;

// 排除：组件库自身、展示页、测试文件——它们不算“业务侧复用”。
function isExcluded(file) {
    const rel = relative(SRC, file).split(sep).join("/");
    return rel.startsWith("components/ui/") || rel.startsWith("pages/components/") || /\.test\.[jt]sx?$/.test(rel);
}

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) walk(full, out);
        else if (/\.(tsx|jsx)$/.test(name) && !isExcluded(full)) out.push(full);
    }
    return out;
}

// 分类 -> {shared: 标识符, legacyAntd: 标识符, raw: 原生标签}
const CATEGORIES = {
    buttons: { shared: ["UIButton"], legacy: ["Button"], raw: ["button"] },
    forms: {
        shared: ["UIInput", "UITextarea", "UISwitch", "UICheckbox", "UILabel", "UISlider", "FormField", "Select", "SelectTrigger", "SelectContent", "SelectItem"],
        legacy: ["Input", "Input.TextArea", "TextArea", "Switch", "Checkbox", "Slider", "Select"],
        raw: ["input", "textarea", "select"],
    },
    modals: { shared: ["Dialog"], legacy: ["Modal"], raw: [] },
    dropdowns: { shared: ["DropdownMenu"], legacy: ["Dropdown"], raw: [] },
    colors: { shared: ["UIColorPicker"], legacy: ["ColorPicker"], raw: ["input[type=color]"] },
    // 属性面板没有 antd/原生等价物，作为“新增采纳数”单独报告，不计入数字复用率。
};

function importedNames(source, code) {
    const names = new Set();
    const re = /import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;
    let m;
    while ((m = re.exec(code))) {
        const from = m[2];
        if (!from.includes(source)) continue;
        for (const part of m[1].split(",")) {
            const local = part
                .trim()
                .split(/\s+as\s+/)
                .pop();
            if (local) names.add(local);
        }
    }
    return names;
}

function esc(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const files = walk(SRC);
const totals = {};
for (const key of Object.keys(CATEGORIES)) totals[key] = { shared: 0, legacy: 0 };
let propertyPanelShared = 0;

for (const file of files) {
    const code = readFileSync(file, "utf8");
    const uiNames = importedNames("components/ui", code);
    const antdNames = importedNames("antd", code);

    for (const [cat, spec] of Object.entries(CATEGORIES)) {
        for (const tag of spec.shared) {
            // 只有当该标签确实从 components/ui 导入时才记为“复用”
            const base = tag.split(".")[0];
            if (!uiNames.has(base)) continue;
            const re = new RegExp(`<${esc(tag)}[\\s/>]`, "g");
            totals[cat].shared += (code.match(re) || []).length;
        }
        for (const tag of spec.legacy) {
            const base = tag.split(".")[0];
            if (!antdNames.has(base)) continue;
            const re = new RegExp(`<${esc(tag)}[\\s/>]`, "g");
            totals[cat].legacy += (code.match(re) || []).length;
        }
        for (const tag of spec.raw) {
            if (tag === "input[type=color]") {
                const re = /<input\b[^>]*type=["']color["']/g;
                totals[cat].legacy += (code.match(re) || []).length;
                continue;
            }
            const re = new RegExp(`<${esc(tag)}\\b[^>]*>`, "g");
            let m;
            while ((m = re.exec(code))) {
                const tagText = m[0];
                // 文件选择器 / 隐藏域 / 颜色输入（颜色单独归类）不算“可复用表单控件”。
                if (/type=["'](?:file|hidden|color)["']/.test(tagText)) continue;
                totals[cat].legacy += 1;
            }
        }
    }
    if (uiNames.has("PropertyPanel")) propertyPanelShared += (code.match(/<PropertyPanel[\s/>]/g) || []).length;
}

let totalShared = 0;
let totalAll = 0;
const rows = [];
for (const cat of Object.keys(CATEGORIES)) {
    const s = totals[cat].shared;
    const l = totals[cat].legacy;
    const t = s + l;
    totalShared += s;
    totalAll += t;
    rows.push({ category: cat, shared: s, legacy: l, total: t, rate: t ? +(100 * (s / t)).toFixed(1) : null });
}

const overall = totalAll ? +(100 * (totalShared / totalAll)).toFixed(1) : 0;
const report = { generatedAt: new Date().toISOString(), files: files.length, categories: rows, propertyPanelShared, overall };

const table = rows.map((r) => `  ${r.category.padEnd(11)} shared=${String(r.shared).padStart(3)} legacy=${String(r.legacy).padStart(4)} total=${String(r.total).padStart(4)} reuse=${r.rate === null ? "n/a" : r.rate + "%"}`).join("\n");
console.log("UI component-library reuse report");
console.log(`  scanned ${files.length} production files (excluded components/ui, pages/components, tests)`);
console.log(table);
console.log(`  property-panel adoption (new, no legacy comparator): ${propertyPanelShared}`);
console.log(`  OVERALL reuse (5 counted categories): ${overall}%`);

if (jsonArg) writeFileSync(jsonArg.split("=")[1], JSON.stringify(report, null, 2));
if (MIN !== null && overall < MIN) {
    console.error(`  FAIL: overall reuse ${overall}% below required ${MIN}%`);
    process.exit(1);
}
if (MIN !== null) console.log(`  OK: overall reuse ${overall}% meets required ${MIN}%`);
