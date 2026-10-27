import React from "react";
import AndroidBeta from "@/components/AndroidBeta";
import { ANDROID_BETA_URL, IOS_BETA_URL, NEW_TAB } from "@/lib/betaLinks";
import { ORGANIZERS_URL } from "@/lib/links";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

const PLATFORMS_ANSWER = ANDROID_BETA_URL
  ? "Both, in beta. The iOS beta is on TestFlight and the Android beta is open too. Neither is in the App Store or Google Play yet."
  : "iPhone first. The iOS beta is open now on TestFlight, Apple’s app for testing new apps. The Android beta is coming soon. Blend’n is not in the App Store or Google Play yet.";

/** Answer first, one fact per sentence: each is shown in the accordion and in the FAQPage structured data. */
const FAQS: { id: string; question: string; answer: string }[] = [
  {
    id: "what-is",
    question: "What is Blend’n?",
    answer:
      "Blend’n is a free app for nights out. You find events and places near you, check in when you get there, and talk to the other people in the room under made-up names. You only match with someone when you both say yes.",
  },
  {
    id: "dating",
    question: "Is Blend’n a dating app?",
    answer:
      "Not only. Every room starts from a real event, not a feed of profiles, and you choose why you’re out: networking, making friends, dating, or just the event.",
  },
  {
    id: "where",
    question: "Where is Blend’n available, and who can use it?",
    answer: "Blend’n is launching in India and Canada. It is strictly for adults 18 and over.",
  },
  {
    id: "safety",
    question: "How does Blend’n keep me safe?",
    answer:
      "You appear under a made-up name, and you choose if and when to show who you are. Only people checked in at the event get into its room. Messages, posts and photos are checked automatically for safety, including by OpenAI. You can report or block anyone, and our team reads every report.",
  },
  {
    id: "free",
    question: "Is Blend’n free? What is Blend’n+?",
    answer:
      "Yes, everything you need for a night out is free. Blend’n+ is optional and adds two things: staying live where you are past the free window, up to 4 hours, and your full night history beyond the last 3 nights. It is bought only in the app, and the price is shown there. During launch in your city, both may be free for everyone.",
  },
  {
    id: "never-for-sale",
    question: "What can’t you pay for?",
    answer:
      "Seeing who liked you, more asks or board requests than the caps allow, seeing a venue’s room without going live there, a way round the reveal, or boosting yourself in someone’s Grid. None of these are for sale, on any plan.",
  },
  { id: "platforms", question: "Is Blend’n on iOS and Android?", answer: PLATFORMS_ANSWER },
  {
    id: "organizers",
    question: "I host events or run a venue. Where do I start?",
    answer: "Blend’n for organizers has its own site, at organizers.blendn.app.",
  },
];

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

const PlatformLinks = () => (
  <div className="mt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
    <a href={IOS_BETA_URL} {...NEW_TAB} className="cta-primary px-4 py-2.5">
      Get the iOS beta
    </a>
    <AndroidBeta linkClassName="button-secondary py-2.5 px-4 text-sm" noteClassName="text-sm text-gray-600" />
  </div>
);

const FAQ = () => (
  <section id="faq" className="py-12 sm:py-16 md:py-20 bg-background relative">
    <div className="section-container opacity-0 animate-on-scroll">
      <div className="flex items-center justify-center gap-4 mb-6">
        <div className="pulse-chip">
          <span>FAQ</span>
        </div>
      </div>

      <h2 className="text-4xl sm:text-5xl font-display font-bold mb-6 text-center">Questions? We got you.</h2>
      <p className="text-xl text-gray-700 mb-10 text-center max-w-3xl mx-auto">
        Quick hits on what it is, safety, money, and when you can get it.
      </p>

      <div className="max-w-2xl md:max-w-3xl w-full mx-auto">
        <Accordion type="single" collapsible className="w-full">
          {FAQS.map(({ id, question, answer }) => (
            <AccordionItem key={id} value={id} className="border-gray-200">
              <AccordionTrigger className="text-left text-lg">{question}</AccordionTrigger>
              {/* forceMount: a closed answer stays in the page, hidden, so the prerendered HTML carries every answer. */}
              <AccordionContent forceMount>
                <p className="text-gray-700">{answer}</p>
                {id === "platforms" && <PlatformLinks />}
                {id === "organizers" && (
                  <a href={ORGANIZERS_URL} className="mt-3 inline-block text-gray-900 underline underline-offset-2">
                    Go to Blend’n for organizers
                  </a>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </div>
    {/* FAQPage structured data, from the same answers as the accordion. */}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }} />
  </section>
);

export default FAQ;
