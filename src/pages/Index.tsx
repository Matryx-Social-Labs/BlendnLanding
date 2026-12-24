
import React, { useEffect } from "react";
import { useNavigationType } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import HumanoidSection from "@/components/HumanoidSection";
import HowItWorks from "@/components/HowItWorks";
import SpecsSection from "@/components/SpecsSection";
import Features from "@/components/Features";
import Safety from "@/components/Safety";
import ForOrganizers from "@/components/ForOrganizers";
import Newsletter from "@/components/Newsletter";
import Footer from "@/components/Footer";
import FAQ from "@/components/FAQ";

const scrollToSection = (id: string, behavior: ScrollBehavior) => {
  const target = document.getElementById(id);
  if (!target) return;
  // Increased offset to account for mobile nav
  const offset = window.innerWidth < 768 ? 100 : 80;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: target.offsetTop - offset, behavior: reduce ? "instant" : behavior });
};

const Index = () => {
  const arrivedBy = useNavigationType();

  // Initialize intersection observer to detect when elements enter viewport
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("animate-fade-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    
    const elements = document.querySelectorAll(".animate-on-scroll");
    elements.forEach((el) => observer.observe(el));
    
    return () => {
      elements.forEach((el) => observer.unobserve(el));
    };
  }, []);

  useEffect(() => {
    // This helps ensure smooth scrolling for the anchor links. The skip link stands outside #top: the browser moves the focus for it.
    document.querySelectorAll('#top a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function (e) {
        e.preventDefault();
        
        const targetId = this.getAttribute('href')?.substring(1);
        if (!targetId) return;
        
        scrollToSection(targetId, 'smooth');
      });
    });

    // Arriving from another page at /#faq: the browser looked for #faq before
    // React had rendered it, so go there now. Opened by a link within the site, the page starts at the top,
    // or it would keep the scroll position of the page before; back and forward ("POP") are the browser's to place.
    const arrivingAt = window.location.hash.substring(1);
    if (arrivingAt) scrollToSection(arrivingAt, 'instant');
    else if (arrivedBy !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen app-fade-in" id="top">
      <Navbar />
      <main id="main" tabIndex={-1} className="space-y-4 focus:outline-none sm:space-y-8"> {/* Reduced space on mobile */}
        <Hero />
        <HumanoidSection />
        <SpecsSection />
        <HowItWorks />
        <Features />
        <Safety />
        <ForOrganizers />
        <FAQ />
        <Newsletter />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
