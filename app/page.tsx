"use client";

import { Collection, Concierge, Hero, Shield, Steps, useReveal } from "@/components/sections";
import { ComboSection } from "@/components/combos";

export default function Home() {
  useReveal();
  return (
    <main>
      <Hero />
      <Collection />
      <ComboSection />
      <Steps />
      <Shield />
      <Concierge />
    </main>
  );
}
