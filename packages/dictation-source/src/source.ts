/** A lesson as dailydictation.com's API gives it: only what this tool reads. */
export type SourceLesson = {
  id: number;
  name: string;
  levelName: string;
  challenges: SourceChallenge[];
};

/** One line of a source lesson, with its audio and the other ways its words may be written. */
export type SourceChallenge = {
  position: number;
  content: string;
  /** For each word or phrase, how it is written first and then the alternatives, as [["OK.", "okay"]]. */
  solution: string[][];
  audioSrc: string;
};

const SITE = "https://dailydictation.com";

/**
 * The site answers 403 to a request without a browser's User-Agent, as
 * Node's default one, so every request gives one.
 */
const HEADERS = { "user-agent": "Mozilla/5.0" };

/** The lesson id a dailydictation.com exercise address ends in, as 2364 in …/cam21-test-1-part-1.2364/listen-and-type; a bare id is that id. */
export function lessonIdFrom(addressOrId: string): number {
  const text = addressOrId.trim();
  const match = /^\d+$/.test(text) ? [text, text] : text.match(/\.(\d+)(?:\/[^/]*)?\/?(?:[?#].*)?$/);
  if (!match) throw new Error(`No lesson id in "${addressOrId}"`);
  return Number(match[1]);
}

async function get(url: string): Promise<Response> {
  let failure: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, { headers: HEADERS });
      if (response.ok) return response;
      failure = new Error(`${url}: ${response.status}`);
      if (response.status === 404) break;
    } catch (error) {
      failure = error;
    }
    await new Promise((done) => setTimeout(done, 1000 * (attempt + 1)));
  }
  throw failure;
}

/** The lesson with `id`, from the site's API. */
export async function fetchSourceLesson(id: number): Promise<SourceLesson> {
  const lesson = (await (await get(`${SITE}/api/lessons/${id}`)).json()) as SourceLesson;
  if (!Array.isArray(lesson.challenges) || lesson.challenges.length === 0) throw new Error(`Lesson ${id} has no lines`);
  return lesson;
}

/** The bytes of the mp3 at `url`; throws when they are not an mp3. */
export async function fetchAudio(url: string): Promise<Uint8Array> {
  const body = new Uint8Array(await (await get(url)).arrayBuffer());
  const id3 = body[0] === 0x49 && body[1] === 0x44 && body[2] === 0x33;
  if (!id3 && body[0] !== 0xff) throw new Error(`${url} is not an mp3`);
  return body;
}

/** The file name of a line's audio, as 07.mp3 for position 7. */
export function audioFileName(position: number): string {
  return `${String(position).padStart(2, "0")}.mp3`;
}
