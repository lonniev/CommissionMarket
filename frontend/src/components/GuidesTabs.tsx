/** The four Guides pages, as tabs on each of them. Existing `/learn`, `/guide`, `/glossary` and `/catalog` routes stay. */

import { Link, useLocation } from "react-router-dom";
import { matchesPath } from "@tollbooth-dpyc/web/react";
import { BookA, BookOpen, Coffee, Compass } from "lucide-react";
import { useT } from "../i18n";
import type { MessageKey } from "../i18n/en";

export const GUIDE_PAGES: { href: string; label: MessageKey; icon: typeof BookOpen }[] = [
  { href: "/learn", label: "nav.learn", icon: BookOpen },
  { href: "/guide", label: "nav.guide", icon: Compass },
  { href: "/glossary", label: "nav.glossary", icon: BookA },
  { href: "/catalog", label: "nav.catalog", icon: Coffee },
];

export function isGuidesPath(pathname: string): boolean {
  return GUIDE_PAGES.some(({ href }) => matchesPath(pathname, href));
}

export default function GuidesTabs() {
  const t = useT();
  const { pathname } = useLocation();
  return (
    <nav className="tabs" aria-label={t("nav.guides")}>
      {GUIDE_PAGES.map(({ href, label, icon: Icon }) => {
        const on = matchesPath(pathname, href);
        return (
          <Link key={href} to={href} className={on ? "chip chip-on" : "chip"} aria-current={on ? "page" : undefined}>
            <Icon size={16} aria-hidden />{t(label)}
          </Link>
        );
      })}
    </nav>
  );
}
