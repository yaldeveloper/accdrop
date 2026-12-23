"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { itemOf, track } from "@/lib/analytics";
import { cardPrice } from "@/lib/versions";
import { productById } from "@/lib/catalog";

/** Reports a product list once, after it is on screen. Renders nothing. */
export function TrackList({ name, ids }: { name: string; ids: string[] }) {
  const key = ids.join();
  useEffect(() => {
    track("view_item_list", { item_list_name: name, items: key.split(",").filter(Boolean).slice(0, 24).map((id) => itemOf({ id, price: cardPrice(productById(id)).price })) });
  }, [name, key]);
  return null;
}

/** Reports each page the visitor opens (one «page_view» per route change). Renders nothing. */
export function TrackPages() {
  const path = usePathname();
  useEffect(() => { track("page_view"); }, [path]);
  return null;
}
