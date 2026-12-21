/** Kbit/s of an MPEG Layer III frame by its bitrate index: MPEG 1, then MPEG 2 and 2.5. */
const BITRATES = [
  [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
];
const SAMPLE_RATES = [44100, 48000, 32000];

/** How long the MP3 `audio` plays, in milliseconds, counted frame by frame; null when it holds no MP3 frame. */
export function mp3LengthMs(audio: Uint8Array): number | null {
  let at = 0;
  // An ID3v2 tag comes first, its size in four bytes of seven bits each.
  if (audio[0] === 0x49 && audio[1] === 0x44 && audio[2] === 0x33 && audio.length >= 10) {
    at = 10 + ((audio[6] << 21) | (audio[7] << 14) | (audio[8] << 7) | audio[9]);
  }
  let seconds = 0;
  while (at + 4 <= audio.length) {
    const version = (audio[at + 1] >> 3) & 3; // 3 is MPEG 1, 2 is MPEG 2, 0 is MPEG 2.5
    const layer = (audio[at + 1] >> 1) & 3; // 1 is Layer III
    const bitrate = BITRATES[version === 3 ? 0 : 1][audio[at + 2] >> 4];
    const baseRate = SAMPLE_RATES[(audio[at + 2] >> 2) & 3];
    const synced = audio[at] === 0xff && audio[at + 1] >> 5 === 7;
    if (!synced || version === 1 || layer !== 1 || !bitrate || !baseRate) {
      at += 1;
      continue;
    }
    const sampleRate = version === 3 ? baseRate : version === 2 ? baseRate / 2 : baseRate / 4;
    const samples = version === 3 ? 1152 : 576;
    const padding = (audio[at + 2] >> 1) & 1;
    seconds += samples / sampleRate;
    at += Math.floor((samples * bitrate * 125) / sampleRate) + padding;
  }
  return seconds > 0 ? Math.round(seconds * 1000) : null;
}
