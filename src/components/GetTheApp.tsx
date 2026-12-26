import { ArrowRight } from "lucide-react";
import { comingSoon, downloadLinks, NEW_TAB, type Download } from "@/lib/downloads";

type GetTheAppProps = {
  /** Classes for the first (best) link: a store once there is one, else the beta. */
  primaryClassName: string;
  /** Classes for any other link. */
  secondaryClassName: string;
  /** Classes for the note. */
  noteClassName?: string;
  /** The words after the links: "Coming soon to …" until both stores have a listing, when absent; null for none. */
  note?: string | null;
  arrow?: boolean;
  onClick?: () => void;
  /** The downloads this visitor may be offered (offerFor); every platform when absent. */
  offer?: Download[];
};

/** Every download button on the site: the links from downloadState, then a note. */
export default function GetTheApp({ primaryClassName, secondaryClassName, noteClassName, arrow, onClick, offer, note = comingSoon() }: GetTheAppProps) {
  return (
    <>
      {downloadLinks(offer).map((d, i) => (
        <a key={d.platform} href={d.url ?? undefined} {...NEW_TAB} className={i === 0 ? primaryClassName : secondaryClassName} onClick={onClick}>
          {d.label}
          {i === 0 && arrow && <ArrowRight className="cta-arrow ml-2 w-4 h-4" aria-hidden="true" />}
        </a>
      ))}
      {note && <span className={noteClassName}>{note}</span>}
    </>
  );
}
