import Link from "next/link";
import { TopTools } from "./TopTools";

/**
 * The first line of every page: its title (or the way back) on the left, the
 * round tools on the right.
 */
export function PageTop({
  title,
  back,
}: {
  title?: React.ReactNode;
  back?: { href: string; label: React.ReactNode };
}) {
  return (
    <header className="top">
      {back ? (
        <Link href={back.href} className="back">
          <span aria-hidden>←</span> {back.label}
        </Link>
      ) : null}
      {title ? <h1>{title}</h1> : null}
      <TopTools />
    </header>
  );
}
