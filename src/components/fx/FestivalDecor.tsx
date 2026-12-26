"use client";

import dynamic from "next/dynamic";
import { useShownFestival } from "@/lib/site-theme";

const FestivalScene = dynamic(() => import("./festival/FestivalScene"), { ssr: false });

/** The scene of today's festival, from the dates set at /admin/themes. Nothing out of season. */
export default function FestivalDecor() {
  const festival = useShownFestival();
  return festival && <FestivalScene id={festival} />;
}
