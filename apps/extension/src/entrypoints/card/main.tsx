import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/assets/globals.css";
import { Card } from "./card";
import { openPort } from "./port";

const root = createRoot(document.getElementById("root")!);

// Empty when the page put the card there itself: no frame knows its key.
void openPort(({ chosen, focus, port }) => {
  root.render(
    <StrictMode>
      <Card chosen={chosen} focus={focus} port={port} />
    </StrictMode>,
  );
});
