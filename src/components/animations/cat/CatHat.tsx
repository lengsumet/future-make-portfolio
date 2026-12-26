import { HATS } from "@/components/fx/festival/art";
import type { FestivalId } from "@/lib/festivals/calendar";

/** The festival's hat, in the head's own coordinates. */
export default function CatHat({ id }: { id: FestivalId }) {
  return <g>{HATS[id]}</g>;
}
