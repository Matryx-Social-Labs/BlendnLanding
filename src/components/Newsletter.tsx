import React from "react";
import { ArrowRight } from "lucide-react";
import AndroidBeta from "@/components/AndroidBeta";
import { IOS_BETA_URL, NEW_TAB } from "@/lib/betaLinks";

const Newsletter = () => {
  

  return <section id="newsletter" className="bg-background py-0">
      <div className="section-container opacity-0 animate-on-scroll">
          <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-center gap-4 mb-6">
            <div className="pulse-chip">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-pulse-500 text-[#0D0C0C] mr-2">05</span>
              <span>Beta</span>
            </div>
          </div>
          
          <h2 className="text-5xl font-display font-bold mb-4 text-center">Try the beta</h2>
          <p className="text-xl text-gray-700 mb-10 text-center">
            Blend’n is in beta on iPhone. Install it through TestFlight and tell us what you think.
          </p>
          
          <div className="flex flex-col items-center gap-4">
            <a
              href={IOS_BETA_URL}
              {...NEW_TAB}
              className="flex items-center justify-center group text-center"
              style={{
                backgroundColor: '#F97316',
                borderRadius: '1440px',
                boxSizing: 'border-box',
                color: '#0D0C0C',
                fontWeight: 700,
                cursor: 'pointer',
                fontSize: '14px',
                lineHeight: '20px',
                padding: '16px 24px',
                border: '1px solid white',
              }}
            >
              Get the iOS beta
              <ArrowRight className="ml-2 w-4 h-4 transition-transform group-hover:translate-x-1" />
            </a>
            <AndroidBeta linkClassName="button-secondary text-center" noteClassName="text-sm text-gray-600" />
          </div>
        </div>
      </div>
    </section>;
};

export default Newsletter;