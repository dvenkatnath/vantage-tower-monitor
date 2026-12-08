/* Sentence-by-sentence speech with word highlighting.
   Speaking one sentence at a time avoids Chrome cutting long utterances off,
   and a timed fallback keeps captions moving when there is no voice or no word boundaries. */
export type NarratorOptions = {
  voiceOn: boolean;
  rate: number;
  voiceURI: string;
  onWord: (index: number) => void;
  onDone: () => void;
};

export function listVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
}

export function pickVoice(uri: string): SpeechSynthesisVoice | null {
  const vs = listVoices();
  return (
    vs.find((v) => v.voiceURI === uri) ??
    vs.find((v) => /en-LK|en-IN/i.test(v.lang)) ??
    vs.find((v) => /en-GB/i.test(v.lang)) ??
    vs[0] ??
    null
  );
}

export class Narrator {
  private run = 0;
  private tick = 0;
  private wait = 0;

  stop() {
    this.run++;
    window.clearInterval(this.tick);
    window.clearTimeout(this.wait);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  start(text: string, o: NarratorOptions) {
    this.stop();
    const id = this.run;
    const words = text.split(/\s+/);
    const sentences: { t: string; w0: number }[] = [];
    let wi = 0;
    (text.match(/[^.!?]+[.!?]+|\S[^.!?]*$/g) ?? [text]).forEach((t) => {
      sentences.push({ t: t.trim(), w0: wi });
      wi += t.trim().split(/\s+/).length;
    });
    const voice = o.voiceOn ? pickVoice(o.voiceURI) : null;
    const finish = () => {
      if (id !== this.run) return;
      o.onWord(words.length);
      o.onDone();
    };

    if (!voice) {
      let n = 0;
      this.tick = window.setInterval(() => {
        if (id !== this.run) return;
        o.onWord(n++);
        if (n > words.length + 2) {
          window.clearInterval(this.tick);
          finish();
        }
      }, 380 / o.rate);
      return;
    }

    const synth = window.speechSynthesis;
    let s = 0;
    const next = () => {
      if (id !== this.run) return;
      if (s >= sentences.length) return finish();
      const cur = sentences[s];
      const sWords = cur.t.split(/\s+/);
      const u = new SpeechSynthesisUtterance(cur.t);
      u.voice = voice;
      u.rate = 0.98 * o.rate;
      let boundary = false;
      u.onboundary = (e) => {
        if (id !== this.run || e.name === "sentence") return;
        boundary = true;
        o.onWord(cur.w0 + cur.t.slice(0, e.charIndex).split(/\s+/).filter(Boolean).length);
      };
      u.onstart = () => {
        if (id !== this.run) return;
        o.onWord(cur.w0);
        let k = 0;
        window.clearInterval(this.tick);
        this.tick = window.setInterval(() => {
          if (!boundary && id === this.run && k < sWords.length) o.onWord(cur.w0 + k++);
        }, 330 / o.rate);
      };
      u.onend = () => {
        window.clearInterval(this.tick);
        if (id !== this.run) return;
        s++;
        this.wait = window.setTimeout(next, 120);
      };
      u.onerror = u.onend;
      synth.speak(u);
    };
    this.wait = window.setTimeout(next, 150);
  }
}
