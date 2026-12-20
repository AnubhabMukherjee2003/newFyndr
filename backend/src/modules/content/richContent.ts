import { AppError } from "../../middleware/errorHandler";

type Mark = { type: "bold" | "italic" | "underline" | "strike" };
export type RichNode = {
  type: string;
  text?: string;
  marks?: Mark[];
  attrs?: { level?: number; start?: number };
  content?: RichNode[];
};

const prefix = "match-rich-text:v1:";
const marks = new Set(["bold", "italic", "underline", "strike"]);
const children: Record<string, string[]> = {
  doc: ["paragraph", "heading", "bulletList", "orderedList"],
  paragraph: ["text", "hardBreak"],
  heading: ["text", "hardBreak"],
  bulletList: ["listItem"],
  orderedList: ["listItem"],
  listItem: ["paragraph", "heading", "bulletList", "orderedList"],
  text: [],
  hardBreak: [],
};

function invalid(): never {
  throw new AppError(400, "Invalid rich text formatting.");
}

export function normalizeRichContent(value: unknown): RichNode {
  let count = 0;
  function read(value: unknown, allowed: string[], depth: number): RichNode {
    if (++count > 3000 || depth > 10 || !value || typeof value !== "object" || Array.isArray(value)) invalid();
    const raw = value as Record<string, unknown>;
    if (typeof raw.type !== "string" || !allowed.includes(raw.type)) invalid();
    const node: RichNode = { type: raw.type };
    if (node.type === "text") {
      if (typeof raw.text !== "string" || !raw.text.length) invalid();
      node.text = raw.text;
      if (raw.marks !== undefined) {
        if (!Array.isArray(raw.marks) || raw.marks.length > 4) invalid();
        node.marks = raw.marks.map(mark => {
          if (!mark || typeof mark !== "object" || !marks.has(mark.type)) invalid();
          return { type: mark.type };
        });
      }
    } else if (node.type === "heading") {
      const level = (raw.attrs as RichNode["attrs"])?.level;
      if (level !== 1 && level !== 2 && level !== 3) invalid();
      node.attrs = { level };
    } else if (node.type === "orderedList") {
      const start = (raw.attrs as RichNode["attrs"])?.start ?? 1;
      if (!Number.isSafeInteger(start) || start < 1 || start > 100000) invalid();
      node.attrs = { start };
    }
    if (raw.content !== undefined) {
      if (!Array.isArray(raw.content)) invalid();
      node.content = raw.content.map(child => read(child, children[node.type], depth + 1));
    }
    if (["doc", "bulletList", "orderedList", "listItem"].includes(node.type) && !node.content?.length) invalid();
    if (node.type === "listItem" && node.content?.[0].type !== "paragraph") invalid();
    return node;
  }
  return read(value, ["doc"], 0);
}

export function richPlainText(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  const parts = (node.content ?? []).map(richPlainText);
  if (node.type === "bulletList") return parts.map(part => "• " + part).join("\n");
  if (node.type === "orderedList") return parts.map((part, index) => ((node.attrs?.start ?? 1) + index) + ". " + part).join("\n");
  return parts.join(node.type === "paragraph" || node.type === "heading" ? "" : "\n");
}

export function encodeContent(plain: string, rich: unknown, max: number): string {
  if (rich === undefined || rich === null) {
    if (!plain.trim() || plain.trim().length > max) throw new AppError(400, `Content must be between 1 and ${max} characters.`);
    return plain.trim();
  }
  const document = normalizeRichContent(rich);
  const text = richPlainText(document).trim();
  if (!text || text.length > max) throw new AppError(400, `Content must be between 1 and ${max} characters.`);
  const serialized = prefix + JSON.stringify(document);
  if (serialized.length > 90000) throw new AppError(400, "This content has too much formatting.");
  return serialized;
}

export function decodeContent(stored: string): { plain: string; richContent?: RichNode } {
  if (stored.startsWith(prefix)) {
    try {
      const richContent = normalizeRichContent(JSON.parse(stored.slice(prefix.length)));
      return { plain: richPlainText(richContent).trim(), richContent };
    } catch { /* Preserve legacy plain text if it happens to start with the prefix. */ }
  }
  return { plain: stored };
}
