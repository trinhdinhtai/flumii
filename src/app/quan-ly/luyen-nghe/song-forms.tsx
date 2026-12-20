"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createSongLessonAction } from "./actions";
import { LevelField } from "./lesson-forms";

/** Starts a draft Song Lesson from a YouTube link, its title, singer, level and lyrics. */
export function CreateSongLessonForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      // Not `action`: React would clear the pasted lyrics after a link that was refused.
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setError(null);
        startTransition(async () => {
          setError((await createSongLessonAction({ error: null }, formData)).error);
        });
      }}
      className="flex flex-col gap-4"
    >
      <h2 className="text-lg font-semibold tracking-tight">Thêm bài hát</h2>
      <div className="flex flex-col gap-2">
        <Label htmlFor="song-link">Link YouTube</Label>
        <Input
          id="song-link"
          name="youtubeLink"
          // Not type="url": a link pasted without https:// is fine too.
          inputMode="url"
          required
          placeholder="https://www.youtube.com/watch?v=…"
          disabled={pending}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_10rem]">
        <div className="flex flex-col gap-2">
          <Label htmlFor="song-title">Tên bài hát</Label>
          <Input id="song-title" name="title" required maxLength={120} disabled={pending} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="song-artist">Ca sĩ</Label>
          <Input id="song-artist" name="artist" required maxLength={120} disabled={pending} />
        </div>
        <LevelField id="song-level" disabled={pending} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="song-lyrics">Lời bài hát</Label>
        <Textarea
          id="song-lyrics"
          name="lyrics"
          lang="en"
          rows={10}
          spellCheck={false}
          disabled={pending}
          aria-describedby="song-lyrics-hint"
        />
        <p id="song-lyrics-hint" className="text-xs text-muted-foreground">
          Mỗi dòng lời không trống thành một dòng của bài, theo thứ tự; dòng trống được bỏ qua.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          <Plus />
          Tạo bản nháp
        </Button>
        <p aria-live="polite" className="text-sm text-destructive">
          {error}
        </p>
      </div>
    </form>
  );
}
