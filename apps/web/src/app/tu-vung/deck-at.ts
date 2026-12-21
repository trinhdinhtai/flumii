import { cache } from "react";
import { core } from "@/server/core";
import { levelOfSlug } from "@/app/tu-vung-labels";

/**
 * The published Curated Deck a path /tu-vung/[khoa-hoc]/[trinh-do]/[chu-de]
 * names, with its Course, or null when there is none. Cached for the
 * request, so a page and its metadata look it up once.
 */
export const deckAt = cache(
  async (courseSlug: string, levelParam: string, topicKey: string) => {
    const course = await core.getCourse(courseSlug);
    const level = course && levelOfSlug(course.levels, levelParam);
    if (!course || !level) return null;
    const decks = await core.listCuratedDecks({ course: course.slug, level });
    const summary = decks.find((d) => d.topic.key === topicKey);
    const deck = summary && (await core.getCuratedDeck(summary.slug));
    return deck ? { course, deck } : null;
  },
);
