"use client";

import { useEffect } from "react";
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
