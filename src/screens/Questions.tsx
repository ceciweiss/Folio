import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, Chip, StepActions } from '../components/ui';
import { analyze } from '../content/analyze';
import { go, setState, useStore } from '../store';

// Step 2 (Figma 17:1656). Asked only when the idea is too vague to write well.
// Questions are about the topic, never a form: level, the creator's own voice, and length.

type Level = 'most' | 'some' | 'none' | 'skip' | '';
type Length = 'quick' | 'short' | 'deep';

const VOICES: Array<{ key: 'personal' | 'neutral'; label: string }> = [
  { key: 'personal', label: 'Personal · in my voice' },
  { key: 'neutral', label: 'Neutral · like a guide' },
];

const LENGTHS: Array<{ key: Length; label: string }> = [
  { key: 'quick', label: 'Quick read · ~10 min' },
  { key: 'short', label: 'Short guide · ~25 min' },
  { key: 'deep', label: 'In depth · ~45 min' },
];

export const LENGTH_MIN: Record<Length, number> = { quick: 10, short: 25, deep: 45 };


export function Questions() {
  const brief = useStore((s) => s.brief);
  const a = useMemo(() => analyze(brief), [brief]);
  const needTopic = a.missing.includes('topic');
  const topic = (brief.answers.topic ?? a.topic ?? 'the topic').toLowerCase();
  const isTarot = a.theme === 'tarot';

  const [topicVal, setTopicVal] = useState(brief.answers.topic ?? '');
  const [level, setLevel] = useState<Level>('');
  const [voice, setVoice] = useState<'personal' | 'neutral'>(brief.answers.voice ?? 'personal');
  const [length, setLength] = useState<Length>((brief.answers.length as Length) ?? 'short');
  const [error, setError] = useState(false);

  const q1 = isTarot ? 'Do your followers already have a tarot deck?' : `How familiar are your readers with ${topic}?`;
  const q1Chips: Array<[Level, string]> = isTarot
    ? [['most', 'Most do'], ['some', 'Some do'], ['none', 'Most don’t']]
    : [['most', 'They know the basics'], ['some', 'A mix'], ['none', 'They’re new to it']];
  const levelText: Record<Exclude<Level, ''>, string> = isTarot
    ? { most: 'Beginners who already have a deck', some: 'Beginners, some with a deck', none: 'Total beginners without a deck yet', skip: 'Total beginners' }
    : { most: 'Readers who know the basics', some: 'Mixed beginners', none: 'Total beginners', skip: 'Total beginners' };

  function finish(useAssumptions: boolean) {
    if (needTopic && !topicVal.trim()) {
      setError(true);
      document.getElementById('q-topic')?.focus();
      return;
    }
    const answers = { ...brief.answers };
    if (needTopic) answers.topic = topicVal.trim();
    answers.audience = useAssumptions || !level ? levelText.skip : levelText[level];
    answers.voice = useAssumptions ? 'personal' : voice;
    answers.length = useAssumptions ? 'short' : length;
    answers.tone = answers.tone ?? 'Warm & practical';
    answers.goal = answers.goal ?? a.goal ?? 'A free gift for your community';
    const nb = { ...brief, answers, skipped: ['audience', 'goal', 'topic'].filter((k) => k !== 'topic' || !needTopic) };
    setState({ brief: nb, analysis: analyze(nb), titleRound: 0, title: null, plan: [] });
    go('title');
  }

  let n = 0;
  return (
    <main className="screen questions" id="main">
      <h1 className="h1">A few questions to make it yours</h1>
      <p className="lede">Your idea may be too general to write a good guide yet. These answers make it more specific to your community.</p>

      <div className="safeguard-panel">
        {needTopic && (
          <div className="q-block">
            <label className="q-title" htmlFor="q-topic">
              {++n}. What is the book about?
            </label>
            <p className="q-why">A few words is enough.</p>
            <input
              id="q-topic"
              className={`input ${error ? 'is-error' : ''}`}
              placeholder="e.g. Reading tarot for the first time"
              value={topicVal}
              onChange={(e) => {
                setTopicVal(e.target.value);
                setError(false);
              }}
              aria-invalid={error}
            />
            {error && <p className="field-error">Tell us the topic in a few words.</p>}
          </div>
        )}

        <div className="q-block">
          <p className="q-title" id="q1">
            {++n}. {q1}
          </p>
          <div className="q-chips" role="group" aria-labelledby="q1">
            {q1Chips.map(([k, label]) => (
              <Chip key={k} selected={level === k} onClick={() => setLevel(level === k ? '' : k)}>
                {label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="q-block">
          <p className="q-title" id="q2">
            {++n}. Whose voice should it be in?
          </p>
          <div className="q-chips" role="radiogroup" aria-labelledby="q2">
            {VOICES.map((v) => (
              <Chip key={v.key} role="radio" aria-checked={voice === v.key} selected={voice === v.key} onClick={() => setVoice(v.key)}>
                {v.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="q-block">
          <p className="q-title" id="q3">
            {++n}. How long should it feel?
          </p>
          <div className="q-chips" role="radiogroup" aria-labelledby="q3">
            {LENGTHS.map((l) => (
              <Chip key={l.key} role="radio" aria-checked={length === l.key} selected={length === l.key} onClick={() => setLength(l.key)}>
                {l.label}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <div className="assume-card">
        <Icon name="sparkle" size={20} />
        <div>
          <p className="assume-title">If you skip, we’ll assume</p>
          <p className="assume-text">
            Readers are new to {isTarot ? 'tarot' : topic} · written in your voice · a short guide, about 25 minutes. You can change these in the draft.
          </p>
        </div>
      </div>

      <StepActions onBack={() => go('start')}>
        {!needTopic && (
          <Button variant="secondary" size="lg" onClick={() => finish(true)}>
            Skip, use assumptions
          </Button>
        )}
        <Button size="lg" onClick={() => finish(false)}>
          Continue
        </Button>
      </StepActions>
    </main>
  );
}
