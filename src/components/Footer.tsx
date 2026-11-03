
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Instagram } from "lucide-react";
import AndroidBeta from "@/components/AndroidBeta";
import { IOS_BETA_URL, NEW_TAB } from "@/lib/betaLinks";
import { ORGANIZERS_URL } from "@/lib/links";

const POLICIES = [
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
  { to: "/pricing", label: "Pricing" },
  { to: "/terms", label: "Terms" },
  { to: "/privacy", label: "Privacy" },
  { to: "/refund-policy", label: "Refunds & cancellation" },
  { to: "/shipping", label: "Shipping & delivery" },
  { to: "/help", label: "Help" },
  { to: "/safety", label: "Safety" },
  { to: "/community-guidelines", label: "Community guidelines" },
  { to: "/delete-account", label: "Delete account" },
];

const Footer = () => {
  // Off the home page (the policy pages), section links lead back to it.
  const onHome = useLocation().pathname === "/";
  const sectionHref = (id: string) => (onHome ? `#${id}` : `/#${id}`);

  return (
    <footer id="footer" className="w-full border-t bg-background">
      <div className="section-container">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand + Tagline */}
          <div className="space-y-4">
            <a href={sectionHref("top")} className="inline-flex items-center gap-3" aria-label="Blend'n home">
              <img src="/brand/blendn-lockup.svg" alt="Blend'n" className="h-9 md:h-10 w-auto" loading="lazy" width={141} height={40} />
            </a>
            <p className="text-gray-600 text-sm leading-relaxed max-w-sm">
              Blend'n is a free app for nights out, for adults 18 and over in India
              and Canada. Made by Matrix Social Labs.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Explore</h3>
            <ul className="space-y-1.5 sm:space-y-2 text-base md:text-lg">
              <li>
                <a href={sectionHref("features")} className="block py-1.5 md:py-2 text-gray-700 hover:text-pulse-500 transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href={sectionHref("how-it-works")} className="block py-1.5 md:py-2 text-gray-700 hover:text-pulse-500 transition-colors">
                  How it works
                </a>
              </li>
              <li>
                <a href={sectionHref("blendn-plus")} className="block py-1.5 md:py-2 text-gray-700 hover:text-pulse-500 transition-colors">
                  Blend'n+
                </a>
              </li>
              <li>
                <a href={sectionHref("faq")} className="block py-1.5 md:py-2 text-gray-700 hover:text-pulse-500 transition-colors">
                  FAQ
                </a>
              </li>
              <li>
                <a href={IOS_BETA_URL} {...NEW_TAB} className="block py-1.5 md:py-2 text-gray-700 hover:text-pulse-500 transition-colors">
                  Get the iOS beta
                </a>
              </li>
              <li>
                <AndroidBeta
                  linkClassName="block py-1.5 md:py-2 text-gray-700 hover:text-pulse-500 transition-colors"
                  noteClassName="block py-1.5 md:py-2 text-gray-500"
                />
              </li>
              <li>
                <a href={ORGANIZERS_URL} className="block py-1.5 md:py-2 text-gray-700 hover:text-pulse-500 transition-colors">
                  For organizers
                </a>
              </li>
            </ul>
          </div>

          {/* Social */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Follow</h3>
            <div className="flex items-center flex-wrap gap-4 sm:gap-6">
              <a
                href="https://www.instagram.com/blendn.social"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="@blendn.social on Instagram"
                className="inline-flex items-center gap-3 group"
                title="Blendn on Instagram"
              >
                <span className="h-12 w-12 md:h-14 md:w-14 rounded-full border border-[#CFC7C2] flex items-center justify-center transition-colors group-hover:border-[#0D0C0C]">
                  <Instagram className="h-7 w-7 md:h-8 md:w-8 text-[#0D0C0C]" strokeWidth={2} />
                </span>
                <span className="text-base sm:text-lg md:text-xl font-medium text-gray-900">@blendn.social</span>
              </a>
              <a
                href="https://www.instagram.com/matrix.social.labs"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="@matrix.social.labs, Matrix Social Labs on Instagram"
                className="inline-flex items-center gap-3 group"
                title="Matrix Social Labs on Instagram"
              >
                <span className="h-12 w-12 md:h-14 md:w-14 rounded-full border border-[#CFC7C2] flex items-center justify-center transition-colors group-hover:border-[#0D0C0C]">
                  <Instagram className="h-7 w-7 md:h-8 md:w-8 text-[#0D0C0C]" strokeWidth={2} />
                </span>
                <span className="text-base sm:text-lg md:text-xl font-medium text-gray-900">@matrix.social.labs</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 pt-6 border-t flex flex-col md:flex-row items-center justify-between gap-3">
          {/* The year is the build's in the prerendered HTML and the visitor's once hydrated. */}
          <p className="text-xs text-gray-500" suppressHydrationWarning>
            © {new Date().getFullYear()} Matryx Social Labs Private Limited
          </p>
          <nav aria-label="Policies" className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
            {POLICIES.map(({ to, label }) => (
              <Link key={to} to={to} className="inline-block py-1 text-gray-600 hover:text-pulse-500 transition-colors">
                {label}
              </Link>
            ))}
          </nav>
          <p className="text-xs text-gray-500">
            Site by {" "}
            <a
              href="https://unbothered.studio"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#C2410C] underline underline-offset-2 hover:text-[#9A3412]"
            >
              Studio Unbothered
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
