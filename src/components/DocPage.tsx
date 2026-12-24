import React, { useEffect, useRef } from "react";
import { useNavigationType } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

type DocPageProps = {
  title: string;
  /** The date as the document states it, e.g. "28 September 2026". */
  lastUpdated?: string;
  children: React.ReactNode;
};

/** Layout for the policy pages: the site's navbar and footer around a readable column of prose. */
const DocPage: React.FC<DocPageProps> = ({ title, lastUpdated, children }) => {
  const heading = useRef<HTMLHeadingElement>(null);
  const arrivedBy = useNavigationType();

  useEffect(() => {
    // A link to a section (/privacy#location) lands on it; any other link starts at the top,
    // or a footer link would keep the footer's scroll position. Back and forward keep the browser's place.
    const section = window.location.hash ? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) : null;
    if (section) section.scrollIntoView({ behavior: "instant" });
    else if (arrivedBy !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
    // A link within the site changes the page but leaves the focus on the link, at the bottom of the new page.
    // Opened, reloaded or gone back to ("POP"), the page is the browser's to start.
    if (!section && arrivedBy !== "POP") heading.current?.focus({ preventScroll: true });
    const previousTitle = document.title;
    document.title = /Blend[’']n/.test(title) ? title : `${title} · Blend’n`;
    return () => {
      document.title = previousTitle;
    };
  }, [title]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen flex flex-col bg-background" id="top">
      <Navbar />
      <main id="main" className="flex-1 px-4 sm:px-6 pt-28 sm:pt-32 pb-16 sm:pb-24">
        <article className="mx-auto max-w-prose">
          <header className="mb-10 border-b border-gray-200 pb-8">
            <h1 ref={heading} tabIndex={-1} className="section-title text-gray-900 focus:outline-none">{title}</h1>
            {lastUpdated ? (
              <p className="mt-3 text-sm text-gray-500">Last updated: {lastUpdated}</p>
            ) : null}
          </header>
          <div className="prose prose-gray max-w-none break-words prose-headings:font-display prose-headings:tracking-tight prose-headings:scroll-mt-28 prose-a:text-[#C2410C] prose-a:underline-offset-2 hover:prose-a:text-[#9A3412] prose-li:marker:text-pulse-500 prose-th:text-left prose-th:align-bottom prose-td:min-w-[9rem] prose-code:rounded prose-code:bg-gray-100 prose-code:px-1 prose-code:font-normal prose-code:before:content-none prose-code:after:content-none">
            {children}
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
};

export default DocPage;
