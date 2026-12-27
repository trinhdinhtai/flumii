"use client";

import { Tags } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import type { Topic } from "@flumii/core";
import { CreateTopicForm } from "../create-topic-form";

/** The Topics of Passages, and the form that adds one. */
export function TopicsDialog({ topics }: { topics: Topic[] }) {
  return (
    <ResponsiveDialog>
      <ResponsiveDialogTrigger render={<Button variant="outline" />}>
        <Tags />
        Chủ đề
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Chủ đề bài đọc</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            Chủ đề của bài đọc trong Luyện dịch. Bộ từ dùng danh sách chủ đề từ vựng cố định riêng.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody>
          <ul className="flex flex-wrap gap-2">
            {topics.map((topic) => (
              <li key={topic.id} className="rounded-md bg-muted px-2.5 py-1 text-sm">
                {topic.name}
              </li>
            ))}
          </ul>
          <CreateTopicForm />
        </ResponsiveDialogBody>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
