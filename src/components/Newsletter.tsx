import React from "react";
import GetTheApp from "@/components/GetTheApp";
import { platformsAnswer } from "@/lib/downloads";

const Newsletter = () => (
  <section id="download" className="bg-background py-0">
    <div className="section-container opacity-0 animate-on-scroll">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-center gap-4 mb-6">
          <div className="pulse-chip">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-pulse-500 text-[#0D0C0C] mr-2">07</span>
            <span>Download</span>
          </div>
        </div>

        <h2 className="text-4xl sm:text-5xl font-display font-bold mb-4 text-center">Get the app</h2>
        <p className="text-xl text-gray-700 mb-10 text-center max-w-3xl mx-auto">
          {platformsAnswer()}
        </p>

        <div className="flex flex-col items-center gap-4">
          <GetTheApp arrow primaryClassName="cta-primary" secondaryClassName="button-secondary text-center" noteClassName="text-sm text-gray-600" />
        </div>
      </div>
    </div>
  </section>
);

export default Newsletter;
