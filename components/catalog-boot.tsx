"use client";

import type { ReactNode } from "react";
import { setProducts, type PublicCatalog } from "@/lib/catalog/public";
import { CONTENT } from "@/lib/content";

const CODE_CONTENT = { ...CONTENT };
let applied: PublicCatalog | undefined;

/** Puts the server's finished catalog (prices, stock, page copy) in place before any child reads it. */
export function CatalogBoot({ catalog, children }: { catalog: PublicCatalog; children: ReactNode }) {
  if (catalog !== applied) {
    applied = catalog;
    setProducts(catalog.products);
    for (const id of Object.keys(CONTENT)) delete CONTENT[id];
    Object.assign(CONTENT, CODE_CONTENT, catalog.content);
  }
  return <>{children}</>;
}
