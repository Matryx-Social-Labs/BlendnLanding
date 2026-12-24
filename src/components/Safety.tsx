import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import HeldBackSlot from "@/components/HeldBackSlot";

// Each line is backed by the app or by /safety; keep them in step with src/content/safety.md.
const SAFETY_POINTS = [
  { title: "Strictly 18+", body: <>We ask for your date of birth when you join, and refuse anyone under 18. If you think someone in a room is younger, write to <a href="mailto:support@blendn.app" className="text-gray-900 underline underline-offset-2 hover:text-pulse-700 transition-colors">support@blendn.app</a>.</> },
  { title: "A nickname in every room", body: "People in the room see a nickname, a blurred photo, your field of work and the interests you share. They see your name if you choose to show it, or your crew reveals itself in a Mix." },
  { title: "You check in to get in", body: "A room opens to you once you’ve checked in at the event, so everyone in it came." },
  { title: "Checked automatically", body: "Messages, posts and photos are checked automatically for safety, including by OpenAI." },
  { title: "Report or block anyone", body: "You can report or block someone on Blend’n from their card in the room, and we never tell people who reported them." },
];

const Safety = () => (
  <section id="safety" className="relative py-12 sm:py-16 bg-background" aria-labelledby="safety-title">
    <div className="section-container">
      <div className="lg:grid lg:grid-cols-2 lg:gap-16 lg:items-center">
        <div>
          <div className="pulse-chip mb-3 sm:mb-4 opacity-0 animate-on-scroll">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-pulse-500 text-[#0D0C0C] mr-2">05</span>
            <span>Safety</span>
          </div>
          <h2 id="safety-title" className="section-title opacity-0 animate-on-scroll">
            Every room has rules
          </h2>
          <p className="section-subtitle opacity-0 animate-on-scroll">
            Rooms are full of people you haven’t met yet, so these five rules come with the room.
          </p>
          <ul className="mt-8 space-y-5">
            {SAFETY_POINTS.map((point, index) => (
              <li
                key={point.title}
                className="opacity-0 animate-on-scroll border-l-2 border-pulse-200 pl-4"
                style={{ animationDelay: `${index * 56}ms` }}
              >
                <h3 className="font-semibold text-gray-900 text-lg">{point.title}</h3>
                <p className="text-gray-700 leading-relaxed">{point.body}</p>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-gray-900 font-semibold opacity-0 animate-on-scroll">
            In an emergency, call 112 in India or 911 in Canada. Blend’n can’t send help.
          </p>
          <Link
            to="/safety"
            className="button-secondary mt-6 inline-flex items-center opacity-0 animate-on-scroll"
          >
            How safety works on Blend’n
            <ArrowRight className="ml-2 w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <figure className="mt-10 lg:mt-0 opacity-0 animate-on-scroll">
          <div className="rounded-3xl bg-[#0D0C0C] p-2 shadow-elegant max-w-md mx-auto">
            <HeldBackSlot />
          </div>
          <figcaption className="mt-4 text-center text-sm text-gray-700">
            What you see when a message you send is held back. Nobody else in the room sees it.
          </figcaption>
        </figure>
      </div>
    </div>
  </section>
);

export default Safety;
