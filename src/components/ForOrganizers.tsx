import React from "react";
import { ArrowUpRight } from "lucide-react";
import { ORGANIZERS_URL } from "@/lib/links";


const ForOrganizers = () => (
  <section id="organizers" className="bg-background" aria-labelledby="organizers-title">
    <div className="section-container">
      <div className="rounded-3xl border border-pulse-200 bg-pulse-50 px-6 py-8 sm:px-10 sm:py-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between opacity-0 animate-on-scroll">
        <div>
          <h2 id="organizers-title" className="text-2xl sm:text-3xl font-display font-bold text-gray-900">
            Hosting events or running a venue?
          </h2>
          <p className="mt-2 text-gray-700 text-base sm:text-lg max-w-2xl">
            Organizers and venues have their own site, with what Blend’n does for the people who put the night on.
          </p>
        </div>
        <div className="shrink-0 md:max-w-60">
          <a href={ORGANIZERS_URL} className="cta-primary">
            Blend’n for organizers
            <ArrowUpRight className="cta-arrow ml-2 w-4 h-4" aria-hidden="true" />
          </a>
          <p className="mt-3 text-sm text-gray-700">
            For organizers and venues in India. Hosting somewhere else?{" "}
            <a href="mailto:support@blendn.app" className="text-gray-900 underline underline-offset-2">
              Write to us
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  </section>
);

export default ForOrganizers;
