import { useReducedMotion } from "../shared/hooks";
import { Browse } from "./Browse";
import { Customize } from "./Customize";
import { Explorer } from "./Explorer";
import { Films } from "./Films";
import { Credits, Footer, Header, Rail } from "./Frame";
import { Install } from "./Install";
import { Launch } from "./Launch";
import { Sky } from "./Sky";
import { Verified } from "./Verified";
import { useMedia } from "./util";
import "./orbit.css";

export default function Orbit() {
  const reduced = useReducedMotion();
  const compact = useMedia("(max-width: 760px)");
  const pinned = !reduced && !compact;

  return (
    <div className="ob-root" data-reduced={reduced ? "true" : "false"}>
      <a className="ob-skip" href="#ob-browse">
        Skip to content
      </a>
      <Sky reduced={reduced} />
      <Header compact={compact} />
      {compact ? null : <Rail reduced={reduced} />}
      <main className="ob-main">
        <Launch key={compact ? "compact" : "wide"} pinned={pinned} compact={compact} reduced={reduced} />
        <Browse reduced={reduced} />
        <Customize reduced={reduced} />
        <Install reduced={reduced} />
        <Verified reduced={reduced} />
        <Films pinned={pinned} />
        <Explorer reduced={reduced} compact={compact} />
        <Credits />
      </main>
      <Footer />
    </div>
  );
}
