import React, { useEffect } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

type DocPageProps = {
  title: string;
  /** YYYY-MM-DD the text last changed. Leave it out until the page has real text. */
  lastUpdated?: string;
  children: React.ReactNode;
};

const formatDate = (isoDate: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );

/** Layout for the policy pages: the site's navbar and footer around a readable column of prose. */
const DocPage: React.FC<DocPageProps> = ({ title, lastUpdated, children }) => {
  useEffect(() => {
    // Arriving from a footer link would otherwise keep the footer's scroll position.
    window.scrollTo({ top: 0, behavior: "instant" });
    const previousTitle = document.title;
    document.title = `${title} · Blend'n`;
    return () => {
      document.title = previousTitle;
    };
  }, [title]);

  return (
    <div className="min-h-screen flex flex-col bg-white" id="top">
      <Navbar />
      <main id="main" className="flex-1 px-4 sm:px-6 pt-28 sm:pt-32 pb-16 sm:pb-24">
        <article className="mx-auto max-w-prose">
          <header className="mb-10 border-b border-gray-200 pb-8">
            <h1 className="section-title text-gray-900">{title}</h1>
            {lastUpdated ? (
              <p className="mt-3 text-sm text-gray-500">
                Last updated <time dateTime={lastUpdated}>{formatDate(lastUpdated)}</time>
              </p>
            ) : null}
          </header>
          <div className="prose prose-gray max-w-none prose-headings:font-display prose-headings:tracking-tight prose-a:text-pulse-600 prose-a:underline-offset-2 hover:prose-a:text-pulse-700 prose-li:marker:text-pulse-500 prose-table:block prose-table:overflow-x-auto prose-th:text-left">
            {children}
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
};

export default DocPage;
