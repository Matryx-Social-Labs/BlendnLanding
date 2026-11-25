import { ArrowRight } from "lucide-react";
import { comingSoon, downloadLinks, NEW_TAB } from "@/lib/downloads";

type GetTheAppProps = {
  /** Classes for the first (best) link: a store once there is one, else the beta. */
  primaryClassName: string;
  /** Classes for any other link. */
  secondaryClassName: string;
  /** Classes for the "Coming soon to …" note, shown until both stores have a listing. */
  noteClassName: string;
  /** Words before the first link's label, e.g. "Don't have Blend'n yet?". */
  lead?: string;
  arrow?: boolean;
  onClick?: () => void;
};

/** Every download button on the site: the links from downloadState, then the stores still to come. */
export default function GetTheApp({ primaryClassName, secondaryClassName, noteClassName, lead, arrow, onClick }: GetTheAppProps) {
  const note = comingSoon();
  return (
    <>
      {downloadLinks().map((d, i) => (
        <a key={d.platform} href={d.url ?? undefined} {...NEW_TAB} className={i === 0 ? primaryClassName : secondaryClassName} onClick={onClick}>
          {i === 0 && lead ? `${lead} ${d.label}` : d.label}
          {i === 0 && arrow && <ArrowRight className="cta-arrow ml-2 w-4 h-4" aria-hidden="true" />}
        </a>
      ))}
      {note && <span className={noteClassName}>{note}</span>}
    </>
  );
}
