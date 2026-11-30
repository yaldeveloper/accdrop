"use client";

import { Collection, Concierge, Hero, Shield, Steps, useReveal } from "@/components/sections";

export default function Home() {
  useReveal();
  return (
    <main>
      <Hero />
      <Collection />
      <Steps />
      <Shield />
      <Concierge />
    </main>
  );
}
