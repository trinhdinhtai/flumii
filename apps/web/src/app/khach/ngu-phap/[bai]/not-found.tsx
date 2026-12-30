import GrammarLessonNotFound from "@/app/(khung)/ngu-phap/[bai]/not-found";
import { VisitorFrame } from "../../visitor-frame";

/** No such lesson, for a Visitor. */
export default function VisitorGrammarLessonNotFound() {
  return (
    <VisitorFrame address="/ngu-phap">
      <GrammarLessonNotFound />
    </VisitorFrame>
  );
}
