// How the policy pages (src/content/*.md) become pages. No JSX and no "@/"
// imports here, so src/lib/markdown.test.ts can run this under plain Node.
import remarkGfm from "remark-gfm";
import type { Heading, Nodes, Parent, PhrasingContent, Root } from "mdast";

/** Text the drafts leave for the owner to fill in, e.g. [[PROPOSED: 30 days]]. */
export const PLACEHOLDER = /\[\[[^\]]+\]\]/g;

export type ParsedDoc = { title: string; lastUpdated?: string; body: string };

/**
 * The first "# " heading becomes the page title and a "Last updated: …" line the
 * date; both leave the body, since DocPage renders them itself.
 */
export function parseDoc(markdown: string): ParsedDoc {
  const title = markdown.match(/^# (.+)$/m)?.[1].trim();
  if (!title) throw new Error("A policy page needs a '# Title' line");
  const lastUpdated = markdown.match(/^Last updated: (.+)$/m)?.[1].trim();
  const body = markdown.replace(/^# .+$/m, "").replace(/^Last updated: .+$/m, "").trim();
  return { title, lastUpdated, body };
}

const textOf = (node: Nodes): string =>
  "value" in node ? node.value : "children" in node ? node.children.map(textOf).join("") : "";

/** GitHub's heading slugs: lower case, punctuation dropped, spaces to hyphens. */
export const slug = (text: string) =>
  text.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");

function collect(node: Nodes, type: string, found: Nodes[] = []): Nodes[] {
  if (node.type === type) found.push(node);
  if ("children" in node) node.children.forEach((child) => collect(child, type, found));
  return found;
}

/**
 * Gives every heading an id so a section can be linked (/privacy#location).
 * When two headings share a name, the higher-level one gets the plain id: the
 * privacy policy has "## Location" and a "### Location" table, and its own
 * "#location" link means the section.
 */
function headingIds() {
  return (tree: Root) => {
    const headings = collect(tree, "heading") as Heading[];
    const byLevel = [...headings].sort((a, b) => a.depth - b.depth);
    const taken = new Set<string>();
    for (const heading of byLevel) {
      const base = slug(textOf(heading));
      let id = base;
      for (let n = 1; taken.has(id); n++) id = `${base}-${n}`;
      taken.add(id);
      heading.data = { ...heading.data, hProperties: { ...heading.data?.hProperties, id } };
    }
  };
}

/**
 * remark-gfm links a bare "www.…" by itself, to http://. Ours goes to https://, and one with "…" in it
 * ("www.blendn.app/f/…") is an example, so it stays plain text. The words are the page's own either way.
 */
function bareAddresses() {
  const visit = (node: Nodes) => {
    if (!("children" in node)) return;
    const parent = node as Parent;
    parent.children = parent.children.flatMap((child) => {
      visit(child);
      const address = textOf(child);
      if (child.type !== "link" || child.url !== `http://${address}`) return [child];
      return address.includes("…") ? child.children : [{ ...child, url: `https://${address}` }];
    }) as Parent["children"];
  };
  return (tree: Root) => visit(tree);
}

/** Wraps each [[…]] in a yellow <mark>, brackets kept, so none slips past a review. */
function highlightPlaceholders() {
  const mark = (value: string) =>
    ({
      type: "text",
      value,
      data: {
        hName: "mark",
        hProperties: { className: ["rounded", "bg-yellow-200", "px-1", "text-gray-900", "ring-1", "ring-yellow-400", "box-decoration-clone"] },
      },
    }) as PhrasingContent;

  const split = (value: string): PhrasingContent[] => {
    const parts: PhrasingContent[] = [];
    let last = 0;
    for (const match of value.matchAll(PLACEHOLDER)) {
      if (match.index > last) parts.push({ type: "text", value: value.slice(last, match.index) });
      parts.push(mark(match[0]));
      last = match.index + match[0].length;
    }
    if (last < value.length) parts.push({ type: "text", value: value.slice(last) });
    return parts;
  };

  const visit = (node: Nodes) => {
    if (!("children" in node)) return;
    const parent = node as Parent;
    parent.children = parent.children.flatMap((child) => {
      if (child.type === "text" && child.value.includes("[[")) return split(child.value);
      visit(child);
      return [child];
    }) as Parent["children"];
  };
  return (tree: Root) => visit(tree);
}

export const REMARK_PLUGINS = [remarkGfm, headingIds, bareAddresses, highlightPlaceholders];
