import React from "react";
import DocPage from "@/components/DocPage";
import terms from "@/content/terms.html?raw";

/**
 * The Terms of use, from src/content/terms.html (the lawyer's text, as HTML).
 * The file is ours, never user input; src/lib/terms.test.ts keeps scripts, handlers and
 * javascript: links out of it.
 */
const TermsPage: React.FC = () => (
  <DocPage title="Terms of use" lastUpdated="27 October 2026">
    <div dangerouslySetInnerHTML={{ __html: terms }} />
  </DocPage>
);

export default TermsPage;
