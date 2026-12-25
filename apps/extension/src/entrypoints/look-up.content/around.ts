import type { Chosen } from "@/lib/card-port";
import { textToLookUp } from "@/lib/selected-text";
import { sentenceAround } from "@/lib/sentence";

/** What holds text that is not of the page's own. */
const NOT_READ = "script, style, noscript, template, textarea, select, svg, iframe";

const displayOf = (element: Element) => getComputedStyle(element).display;
const isInline = (display: string) => /^(inline|contents|ruby)/.test(display);

/** Whether `element` is the number of a footnote, as "[1]" on Wikipedia. */
const isFootnote = (element: Element) =>
  element.matches("sup") && /^\s*\[.*\]\s*$/s.test(element.textContent ?? "");

/** The paragraph, heading, cell or the like that all of `range` is in. */
function blockAround(range: Range): Node {
  const ancestor = range.commonAncestorContainer;
  let at = ancestor instanceof Element ? ancestor : ancestor.parentElement;
  while (at?.parentElement && isInline(displayOf(at))) at = at.parentElement;
  // Right in a shadow tree, it has no element around it.
  return at ?? ancestor.getRootNode();
}

/** `chosen`, the text of `range`, with what is around it. It reads no more of the page than the block that is in. */
export function readAround(range: Range, chosen: string): Chosen {
  let text = "";
  let from = -1;
  let to = -1;

  function read(node: Node) {
    if (node instanceof Text) {
      if (range.intersectsNode(node)) {
        const start = node === range.startContainer ? range.startOffset : 0;
        const end = node === range.endContainer ? range.endOffset : node.length;
        if (end > start) {
          if (from < 0) from = text.length + start;
          to = text.length + end;
        }
      }
      const parent = node.parentElement;
      const keepsBreaks = parent !== null && /^(pre|break-spaces)/.test(getComputedStyle(parent).whiteSpace);
      text += keepsBreaks ? node.data : node.data.replaceAll("\n", " ");
    } else if (node instanceof Element) {
      if (node.matches("br")) text += "\n";
      if (node.matches(NOT_READ)) return;
      const { display, visibility } = getComputedStyle(node);
      const within = range.intersectsNode(node);
      if (display === "none" || (!within && (visibility === "hidden" || isFootnote(node)))) return;
      if (isInline(display)) return node.childNodes.forEach(read);
      // A block within the block is of other sentences.
      text += "\n";
      if (within) node.childNodes.forEach(read);
      text += "\n";
    }
  }
  blockAround(range).childNodes.forEach(read);

  // Gone from the page since it was chosen.
  if (from < 0) return { text: chosen, before: "", sentence: null };
  const written = textToLookUp(text.slice(from, to));
  return {
    // CSS may show it in capitals it is not written in.
    text: written?.toLowerCase() === chosen.toLowerCase() ? written : chosen,
    before: text.slice(text.lastIndexOf("\n", from) + 1, from).slice(-200),
    sentence: sentenceAround(text, from, to),
  };
}
