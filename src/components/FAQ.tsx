import React from "react";
import GetTheApp from "@/components/GetTheApp";
import { platformsAnswer } from "@/lib/downloads";
import { ORGANIZERS_URL } from "@/lib/links";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

const PLATFORMS_ANSWER = platformsAnswer();

/** Answer first, one fact per sentence: each is shown in the accordion and in the FAQPage structured data. */
const FAQS: { id: string; question: string; answer: string }[] = [
  {
    id: "what-is",
    question: "What is Blend’n?",
    answer:
      "Blend’n is a free app for meeting people at events, starting in Bengaluru. You find events and places near you, check in when you get there, and talk to the other people in the room under a nickname. Wave at someone, and you can talk one to one if they wave back.",
  },
  {
    id: "why",
    question: "What do people use Blend’n for?",
    answer:
      "People use Blend’n to find something to do tonight, and maybe meet someone there. When you check in you say why you’re out, whether that’s networking, making friends, or just the event.",
  },
  {
    id: "where",
    question: "Where can I use Blend’n?",
    answer: "We’re starting in Bengaluru, and Canada comes next. Blend’n is strictly for adults 18 and over.",
  },
  {
    id: "safety",
    question: "What keeps a room in check?",
    answer:
      "You have to check in at the event to get into its room. Messages, posts and photos are checked automatically for safety, including by OpenAI. You can report or block anyone.",
  },
  { id: "free", question: "Is Blend’n free?", answer: "Yes. Blend’n is free." },
  { id: "platforms", question: "Is Blend’n on iPhone and Android?", answer: PLATFORMS_ANSWER },
  {
    id: "organizers",
    question: "I host events or run a venue. Where do I start?",
    answer: "Blend’n for organizers has its own site, at organizers.blendn.app.",
  },
  {
    id: "who",
    question: "Who makes Blend’n?",
    answer:
      "Blend’n is made by Matrix Social Labs, a company in Bengaluru founded by Sagar Kishore, Hemanth Ramesh and Likhith Gowda. Its legal name is Matryx Social Labs Private Limited.",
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
    <GetTheApp primaryClassName="cta-primary px-4 py-2.5" secondaryClassName="button-secondary py-2.5 px-4 text-sm" noteClassName="text-sm text-gray-600" />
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
        Quick hits on what it is, where it works, what it costs, and how to get it.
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
