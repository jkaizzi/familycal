import type { Weather } from "@/lib/weather";
import type { CalEvent } from "@/lib/calendar";
import type { DayMode } from "@/lib/settings";
import type { SchoolBadge } from "@/lib/school";
import type { RoutineLite } from "@/lib/routines";

export type MemberLite = {
  id: string;
  name: string;
  roleLabel: string;
  type: string;
  color: string;
  birthday: string | null;
  avatar: string | null;
};

export type ContentLite = { id: string; text: string; sticker: string | null } | null;

export type SlowData = {
  familyName: string;
  timezone: string;
  clockFormat: "12h" | "24h";
  tempUnit: "F" | "C";
  photoRotationMinutes: number;
  eveningMode: { enabled: boolean; startHour: number };
  theme: "light" | "dark" | "auto";
  locationLabel: string;
  weather: Weather | null;
  calendar: { events: CalEvent[]; stale: boolean; connected: boolean };
  members: MemberLite[];
  dinner: {
    main: string | null;
    side1: string | null;
    side2: string | null;
    side3: string | null;
    ingredientsOnHand: boolean;
    recipeUrl: string | null;
    imageUrl: string | null;
  } | null;
  dinnerWeek: { dayOfWeek: number; main: string | null; imageUrl: string | null }[];
  countdowns: {
    id: string;
    title: string;
    date: string; // YYYY-MM-DD
    sticker: string;
    memberId: string | null;
  }[];
  dayModes: DayMode[];
  shoppingCount: number;
  schoolBadges: SchoolBadge[];
  routines: RoutineLite[];
  screenOff: boolean; // schedule/override says the screen should be dark
  sleepScreen: "black" | "clock";
  photos: { family: string[]; pet: string[] };
  daily: {
    joke: ContentLite;
    fact: ContentLite;
    kindness: ContentLite;
    affirmation: ContentLite;
    miniAffirmation: ContentLite;
  };
  quote: {
    text: string;
    author: string | null;
    source: "zenquotes" | "dummyjson" | "mine";
    imageUrl: string | null;
  };
};

