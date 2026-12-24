// The colours of each category: the ground, the text on it and the pixels or marks drawn on it.
import type { Shelf } from "./shelves";

export type Look = [ground: string, ink: string, mark: string];
export const HOME_LOOK: Look = ["#B9F54A", "#0B0C0E", "#0B0C0E"];
const LOOKS: Partial<Record<Shelf, Look>> = {
  ai: ["#0B0C0E", "#FFFFFF", "#B9F54A"], design: ["#6D28D9", "#FFFFFF", "#FFFFFF"], music: ["#1ED760", "#0B0C0E", "#0B0C0E"],
  learn: ["#FFE14D", "#0B0C0E", "#0B0C0E"], soft: ["#FF7A45", "#0B0C0E", "#0B0C0E"], social: ["#39ADF0", "#0B0C0E", "#FFFFFF"],
};
export const lookOf = (s: Shelf): Look => LOOKS[s] ?? HOME_LOOK;
