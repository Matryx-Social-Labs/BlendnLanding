import React from "react";
import Markdown, { defaultUrlTransform, type Components } from "react-markdown";
import DocPage from "@/components/DocPage";
import { parseDoc, REMARK_PLUGINS } from "@/lib/markdown";
import privacy from "@/content/privacy.md?raw";
import communityGuidelines from "@/content/community-guidelines.md?raw";
import deleteAccount from "@/content/delete-account.md?raw";
import help from "@/content/help.md?raw";
import safety from "@/content/safety.md?raw";
import childSafety from "@/content/child-safety.md?raw";

// The text of each page is its Markdown file; edit the file, not this.
const SOURCES = {
  privacy,
  "community-guidelines": communityGuidelines,
  "delete-account": deleteAccount,
  help,
  safety,
  "child-safety": childSafety,
};

// A wide table scrolls sideways in its own box, edge to edge on a phone, instead of widening the page.
const components: Components = {
  table: ({ node: _node, ...props }) => (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table {...props} />
    </div>
  ),
};

// In the app the three dots at the top of a profile are a button called "Report or block"; read aloud, "•••" names nothing.
const childSafetyComponents: Components = {
  ...components,
  strong: ({ node: _node, ...props }) =>
    props.children === "•••" ? <strong {...props} role="img" aria-label="Report or block" /> : <strong {...props} />,
};

// react-markdown drops tel: links by default.
const urlTransform = (url: string) => (url.startsWith("tel:") ? url : defaultUrlTransform(url));

/** A policy page, rendered from src/content/<page>.md. */
const MarkdownPage: React.FC<{ page: keyof typeof SOURCES }> = ({ page }) => {
  const { title, lastUpdated, body } = parseDoc(SOURCES[page]);
  return (
    <DocPage title={title} lastUpdated={lastUpdated}>
      <Markdown
        remarkPlugins={REMARK_PLUGINS}
        components={page === "child-safety" ? childSafetyComponents : components}
        urlTransform={urlTransform}
      >
        {body}
      </Markdown>
    </DocPage>
  );
};

export default MarkdownPage;
