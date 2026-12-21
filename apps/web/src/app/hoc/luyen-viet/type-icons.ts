import { FileText, Languages, Mail, NotebookPen, type LucideIcon } from "lucide-react";
import type { WritingTypeKey } from "@flumii/core";

/** The icon each Writing Type, a practice mode, is shown with. */
export const WRITING_TYPE_ICONS: Record<WritingTypeKey, LucideIcon> = {
  "dich-cau": Languages,
  "dich-doan": FileText,
  // TOEIC Writing asks for emails.
  "toeic-writing": Mail,
  "ielts-writing": NotebookPen,
};
