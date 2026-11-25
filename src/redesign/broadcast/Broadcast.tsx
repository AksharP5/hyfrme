import { useState } from "react";
import { ControlRoom, feeds } from "./ControlRoom";
import { Masthead } from "./Masthead";
import { Rundown } from "./Rundown";
import {
  Channels,
  Credits,
  Footer,
  ProgramGuide,
  Segments,
  SignalCheck,
} from "./Sections";
import "./broadcast.css";

export default function Broadcast() {
  const [onAir, setOnAir] = useState(feeds[0]?.slug ?? "");
  return (
    <div className="br-root" id="top">
      <a className="br-skip" href="#br-main">
        Skip to content
      </a>
      <Masthead />
      <main id="br-main">
        <ControlRoom onProgram={setOnAir} />
        <Channels />
        <Rundown onAir={onAir} />
        <Segments />
        <SignalCheck />
        <ProgramGuide />
        <Credits />
      </main>
      <Footer />
      <div className="br-grain" aria-hidden="true" />
    </div>
  );
}
