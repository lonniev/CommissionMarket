/** Hire or Studio: the same npub's commissions as the client, or as the professional. */

import { Link } from "react-router-dom";
import { useT } from "../i18n";
import { LENS_HREF, LENSES, type Lens } from "../lib/lens";

export default function LensSwitch({ lens }: { lens: Lens }) {
  const t = useT();
  return (
    <nav className="lens-switch" aria-label={t("lens.label")}>
      {LENSES.map((l) => (
        <Link key={l} to={LENS_HREF[l]} className={l === lens ? "chip chip-on" : "chip"} aria-current={l === lens ? "page" : undefined}>
          {t(`lens.${l}`)}
        </Link>
      ))}
    </nav>
  );
}
