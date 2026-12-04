import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  ProgressBar,
  Ring,
  Select,
  TextArea,
  TextInput,
} from './ui';
import { Icon } from './Icon';
import { useStore } from '../lib/store';
import { useTick } from '../hooks/useTick';
import { compareText, splitMaterialIntoSections } from '../lib/feynman/compare';
import { hasPersian } from '../lib/feynman/persian';
import type { FeynmanSession } from '../lib/types';
import { playChime } from '../lib/audio';
import { notifySystem } from '../lib/desktop';
import { addMinutes, formatClock, formatMinutes, pluralize, stripHtml, uid } from '../lib/utils';

const SAMPLE_MATERIAL = `The cell membrane is a selectively permeable barrier.

It is built from a phospholipid bilayer. Each phospholipid has a hydrophilic head facing the water and two hydrophobic tails facing inward. This arrangement forms a stable barrier in water.

Proteins are embedded in or attached to the bilayer. Integral proteins span the membrane and can act as channels or carriers. Peripheral proteins sit on one side and often participate in signalling.

The fluid mosaic model describes the membrane as a fluid structure in which lipids and proteins move laterally. Cholesterol modulates membrane fluidity.

Small non-polar molecules diffuse directly through the bilayer. Ions and large polar molecules require transport proteins or active transport that consumes ATP.`;

export const FeynmanMode = () => {
  const { data, setFeynmanSession, updateFeynmanSession, addSession } = useStore();
  const session = data.feynman;
  const [material, setMaterial] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');
  const [studyMinutes, setStudyMinutes] = useState(10);
  const [target, setTarget] = useState(90);
  const [subjectId, setSubjectId] = useState('');
  const [docId, setDocId] = useState('');
  const [pageId, setPageId] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const selectedDocument = data.documents.find((doc) => doc.id === docId);
  const selectedPage = selectedDocument?.pages.find((page) => page.id === pageId);

  const importFromNote = () => {
    if (!selectedPage) return;
    const text = selectedPage.blocks
      .map((block) => stripHtml(block.text).trim())
      .filter(Boolean)
      .join('\n\n');
    setMaterial(text);
    setSourceTitle(`${selectedDocument?.title} — ${selectedPage.title}`);
  };

  const start = () => {
    const sections = splitMaterialIntoSections(material);
    if (sections.length === 0) return;
    const first = sections[0];
    const now = new Date();
    setFeynmanSession({
      id: uid(),
      title: sourceTitle.trim() || 'Feynman session',
      sourceTitle: first.title,
      sourceText: first.text,
      material,
      sections,
      sectionIndex: 0,
      studyMinutes,
      target,
      phase: 'study',
      startedAt: now.toISOString(),
      studyEndsAt: addMinutes(now, studyMinutes).toISOString(),
      draft: '',
      attempts: [],
      subjectId: subjectId || undefined,
    });
  };

  if (!session) {
    return (
      <div className="study-grid">
        <Card>
          <CardHeader
            title="Feynman recall"
            icon="brain"
            subtitle="Read one section, hide it, write it from memory, compare."
          />
          <Field label="Study material" hint={material ? `${material.split(/\s+/).filter(Boolean).length} words` : 'Paste text, import a VSnote page, or load a text file'}>
            <TextArea
              value={material}
              rows={9}
              placeholder="Paste the chapter, article or lecture notes here…"
              onChange={(event) => setMaterial(event.target.value)}
            />
          </Field>
          <div className="feynman-import">
            <Select
              aria-label="Import from VSnote"
              value={docId}
              onChange={(event) => {
                setDocId(event.target.value);
                setPageId('');
              }}
            >
              <option value="">Import from VSnote…</option>
              {data.documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title}
                </option>
              ))}
            </Select>
            {selectedDocument ? (
              <Select
                aria-label="VSnote page"
                value={pageId}
                onChange={(event) => setPageId(event.target.value)}
              >
                <option value="">Choose page…</option>
                {selectedDocument.pages.map((page) => (
                  <option key={page.id} value={page.id}>
                    {page.title}
                  </option>
                ))}
              </Select>
            ) : null}
            <Button variant="quiet" size="sm" onClick={importFromNote} disabled={!selectedPage}>
              Import
            </Button>
            <label className="file-button">
              <Icon name="upload" size={15} />
              Text file
              <input
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  setMaterial(await file.text());
                  setSourceTitle(file.name.replace(/\.[^.]+$/, ''));
                }}
              />
            </label>
            {!material ? (
              <Button variant="ghost" size="sm" onClick={() => setMaterial(SAMPLE_MATERIAL)}>
                Use sample text
              </Button>
            ) : null}
          </div>
          <div className="form-grid form-grid--3">
            <Field label="Section title">
              <TextInput
                value={sourceTitle}
                placeholder="e.g. Cell membranes"
                onChange={(event) => setSourceTitle(event.target.value)}
              />
            </Field>
            <Field label="Study time (minutes)">
              <TextInput
                type="number"
                min={1}
                max={90}
                value={studyMinutes}
                onChange={(event) => setStudyMinutes(Math.max(1, Number(event.target.value)))}
              />
            </Field>
            <Field label="Target score (%)">
              <TextInput
                type="number"
                min={30}
                max={100}
                step={5}
                value={target}
                onChange={(event) => setTarget(Math.min(100, Math.max(30, Number(event.target.value))))}
              />
            </Field>
          </div>
          <Field label="Subject">
            <Select value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
              <option value="">No subject</option>
              {data.subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="row row--between">
            <span className="tiny muted">All comparison happens on this device with word and sentence matching.</span>
            <Button variant="primary" icon="play" disabled={material.trim().length < 40} onClick={start}>
              Start Feynman session
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader title="The four steps" icon="list" />
          <ol className="feynman-steps">
            <li>
              <span>1</span>
              <div>
                <strong>Study the section</strong>
                <p>A timed read. The source is visible only now.</p>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <strong>Explain from memory</strong>
                <p>The material disappears. Write it in your own words.</p>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>Compare</strong>
                <p>Textual coverage is measured locally and missing points are listed.</p>
              </div>
            </li>
            <li>
              <span>4</span>
              <div>
                <strong>Repeat</strong>
                <p>Retry until you reach your target, or move to the next section.</p>
              </div>
            </li>
          </ol>
          <div className="info-note">
            <Icon name="info" size={15} />
            <span>
              The score is a <strong>textual similarity and coverage</strong> estimate, not proof of understanding.
              There is no AI involved and nothing leaves your computer.
            </span>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <FeynmanRunner
      session={session}
      update={updateFeynmanSession}
      onDiscard={() => setConfirmDiscard(true)}
      confirmDiscard={confirmDiscard}
      onCancelDiscard={() => setConfirmDiscard(false)}
      onFinish={() => {
        const best = session.attempts.reduce((max, attempt) => Math.max(max, attempt.score), session.result?.score ?? 0);
        const elapsed = Math.max(1, Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000));
        addSession({
          kind: 'feynman',
          title: session.title,
          subjectId: session.subjectId,
          startedAt: session.startedAt,
          endedAt: new Date().toISOString(),
          plannedMinutes: session.studyMinutes,
          actualSeconds: elapsed,
          completed: best >= session.target,
        });
        setFeynmanSession(null);
      }}
      onFinishDiscard={() => {
        setConfirmDiscard(false);
        setFeynmanSession(null);
      }}
      onNextSection={() => {
        const sections = session.sections ?? [];
        const nextIndex = (session.sectionIndex ?? 0) + 1;
        const next = sections[nextIndex];
        if (!next) return;
        updateFeynmanSession({
          phase: 'study',
          sourceTitle: next.title,
          sourceText: next.text,
          sectionIndex: nextIndex,
          studyEndsAt: addMinutes(new Date(), session.studyMinutes).toISOString(),
          draft: '',
          result: undefined,
          recallStartedAt: undefined,
        });
      }}
    />
  );
};

const FeynmanRunner = ({
  session,
  update,
  onDiscard,
  confirmDiscard,
  onCancelDiscard,
  onFinish,
  onFinishDiscard,
  onNextSection,
}: {
  session: FeynmanSession;
  update: (patch: Partial<FeynmanSession>) => void;
  onDiscard: () => void;
  confirmDiscard: boolean;
  onCancelDiscard: () => void;
  onFinish: () => void;
  onFinishDiscard: () => void;
  onNextSection: () => void;
}) => {
  useTick(1000);
  const { data } = useStore();
  const [showSource, setShowSource] = useState(false);
  const sections = session.sections ?? [];
  const sectionIndex = session.sectionIndex ?? 0;
  const hasNextSection = sectionIndex + 1 < sections.length;
  const persian = hasPersian(session.sourceText);
  const secondsLeft = Math.max(0, (new Date(session.studyEndsAt).getTime() - Date.now()) / 1000);
  const totalStudySeconds = session.studyMinutes * 60;
  const progress = session.phase === 'study' ? 1 - secondsLeft / totalStudySeconds : 1;
  const bestScore = useMemo(
    () => session.attempts.reduce((max, attempt) => Math.max(max, attempt.score), 0),
    [session.attempts],
  );

  useEffect(() => {
    if (session.phase !== 'study') return;
    if (secondsLeft > 0) return;
    update({ phase: 'recall', recallStartedAt: new Date().toISOString() });
    playChime('end');
    void notifySystem('Time to recall', 'The material is hidden. Write what you remember.');
  }, [secondsLeft, session.phase, update]);

  const beginRecall = () => {
    update({ phase: 'recall', recallStartedAt: new Date().toISOString() });
    playChime('start');
  };

  const compare = () => {
    const result = compareText(session.sourceText, session.draft, { target: session.target });
    const attempt = {
      at: new Date().toISOString(),
      score: result.score,
      text: session.draft,
      durationSeconds: Math.max(
        1,
        Math.round((Date.now() - new Date(session.recallStartedAt ?? session.startedAt).getTime()) / 1000),
      ),
    };
    update({ phase: 'result', result, attempts: [...session.attempts, attempt] });
    if (result.score >= session.target) playChime('end');
  };

  const languageNote = persian
    ? 'این ارزیابی فقط شباهت واژگانی و پوشش جمله‌ها را می‌سنجد؛ درک معنایی در کار نیست.'
    : 'This measures word and sentence overlap only — it does not understand meaning.';

  return (
    <div className="feynman">
      <Card className="feynman-head">
        <div className="row row--between wrap">
          <div>
            <span className="page-eyebrow">Feynman mode · section {sectionIndex + 1} of {Math.max(1, sections.length)}</span>
            <h2 className="feynman-title">{session.sourceTitle}</h2>
            <p className="small muted">
              {session.phase === 'study'
                ? 'Read the material. It will hide automatically.'
                : session.phase === 'recall'
                  ? 'Write everything you can remember — no looking back.'
                  : 'Compare your recall with the source.'}
            </p>
          </div>
          <div className="row">
            <Badge tone="accent" icon="target">
              Target {session.target}%
            </Badge>
            <Button size="sm" variant="ghost" icon="close" onClick={onDiscard}>
              End session
            </Button>
          </div>
        </div>
        <div className="feynman-progress">
          <div className="row row--between tiny muted">
            <span>
              {session.phase === 'study' ? `${formatClock(secondsLeft)} left to read` : `${pluralize(session.attempts.length, 'attempt')} · best ${bestScore}%`}
            </span>
            <span>{formatMinutes(session.studyMinutes)} planned</span>
          </div>
          <ProgressBar value={session.phase === 'study' ? progress : Math.min(1, bestScore / 100)} />
        </div>
      </Card>

      {session.phase === 'study' ? (
        <Card>
          <CardHeader
            title="Source material"
            icon="book"
            subtitle="Visible only during this step"
            action={
              <Button size="sm" variant="primary" icon="eye" onClick={beginRecall}>
                Hide and write
              </Button>
            }
          />
          <article className="feynman-source" dir={persian ? 'rtl' : 'ltr'}>
            {session.sourceText.split(/\n+/).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </article>
        </Card>
      ) : null}

      {session.phase === 'recall' ? (
        <Card>
          <CardHeader
            title="From memory"
            icon="brain"
            subtitle="The source is hidden. Write the ideas, structure and details you can recall."
          />
          <TextArea
            className="feynman-input"
            dir={persian ? 'rtl' : 'ltr'}
            rows={14}
            value={session.draft}
            placeholder="Start writing…"
            onChange={(event) => update({ draft: event.target.value })}
          />
          <div className="row row--between">
            <span className="tiny muted">
              {session.draft.trim() ? pluralize(session.draft.trim().split(/\s+/).length, 'word') : 'Nothing written yet'}
            </span>
            <div className="row">
              <Button variant="ghost" onClick={() => update({ phase: 'study' })}>
                Back to material
              </Button>
              <Button variant="primary" icon="check" disabled={!session.draft.trim()} onClick={compare}>
                Compare
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      {session.phase === 'result' && session.result ? (
        <div className="feynman-result">
          <Card className="score-card">
            <div className="score-card__ring">
              <Ring
                progress={session.result.score / 100}
                size={180}
                tone={session.result.score >= session.target ? 'accent' : 'danger'}
              />
              <div className="score-card__value">
                <span>{session.result.score}%</span>
                <small>coverage</small>
              </div>
            </div>
            <div className="score-card__body">
              <Badge tone={session.result.score >= session.target ? 'success' : 'warning'}>
                {session.result.score >= session.target ? 'Target reached' : `${session.target - session.result.score} points to target`}
              </Badge>
              <div className="metric">
                <div className="metric__head">
                  <span>Sentence coverage</span>
                  <span>{session.result.coverage}%</span>
                </div>
                <ProgressBar value={session.result.coverage / 100} />
              </div>
              <div className="metric">
                <div className="metric__head">
                  <span>Vocabulary similarity (TF-IDF)</span>
                  <span>{session.result.similarity}%</span>
                </div>
                <ProgressBar value={session.result.similarity / 100} />
              </div>
              <div className="metric">
                <div className="metric__head">
                  <span>Key terms covered</span>
                  <span>{session.result.keywordCoverage}%</span>
                </div>
                <ProgressBar value={session.result.keywordCoverage / 100} />
              </div>
              <div className="metric">
                <div className="metric__head">
                  <span>Phrase order (bigrams)</span>
                  <span>{session.result.bigramDice}%</span>
                </div>
                <ProgressBar value={session.result.bigramDice / 100} />
              </div>
              <p className="tiny muted">{languageNote}</p>
            </div>
          </Card>

          <div className="feynman-result__grid">
            <Card>
              <CardHeader title="Missing key terms" icon="tag" subtitle="Source vocabulary absent from your answer" />
              {session.result.missingKeywords.length === 0 ? (
                <p className="small muted">Every extracted key term appeared in your answer.</p>
              ) : (
                <div className="chip-wrap">
                  {session.result.missingKeywords.map((keyword) => (
                    <span key={keyword} className="chip chip--warning">
                      {keyword}
                    </span>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Source sentences by coverage" icon="list" subtitle="Weakest first — these are the ideas to revisit" />
              <ul className="sentence-scores">
                {session.result.sentenceScores.slice(0, 8).map((sentence, index) => (
                  <li key={index}>
                    <div className="sentence-scores__head">
                      <span className={sentence.score < 50 ? 'is-weak' : sentence.score < 80 ? 'is-partial' : 'is-strong'}>
                        {sentence.score}%
                      </span>
                      <p dir={persian ? 'rtl' : 'ltr'}>{sentence.text}</p>
                    </div>
                    <div className="sentence-scores__bar">
                      <span style={{ width: `${sentence.score}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Attempts"
              icon="refresh"
              subtitle={`${session.attempts.length} in this section`}
              action={
                <Button size="sm" variant="ghost" onClick={() => setShowSource((value) => !value)}>
                  {showSource ? 'Hide source' : 'Show source'}
                </Button>
              }
            />
            <div className="attempt-list">
              {session.attempts.map((attempt, index) => (
                <div key={attempt.at} className="attempt">
                  <span className="attempt__index">{index + 1}</span>
                  <span className="attempt__score">{attempt.score}%</span>
                  <span className="attempt__time tiny muted">{formatMinutes(Math.round(attempt.durationSeconds / 60))}</span>
                  <span className="grow truncate tiny muted">{attempt.text.slice(0, 140)}</span>
                </div>
              ))}
            </div>
            {showSource ? (
              <article className="feynman-source feynman-source--revealed" dir={persian ? 'rtl' : 'ltr'}>
                {session.sourceText.split(/\n+/).map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </article>
            ) : null}
            <div className="row row--between wrap feynman-actions">
              <Button
                variant="secondary"
                icon="refresh"
                onClick={() =>
                  update({
                    phase: 'recall',
                    draft: '',
                    result: undefined,
                    recallStartedAt: new Date().toISOString(),
                  })
                }
              >
                Try again
              </Button>
              <div className="row">
                {hasNextSection ? (
                  <Button variant="secondary" icon="arrow-right" onClick={onNextSection}>
                    Next section
                  </Button>
                ) : null}
                <Button variant="primary" icon="check" onClick={onFinish}>
                  Finish session
                </Button>
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      {session.phase === 'study' && sections.length > 1 ? (
        <p className="tiny muted center">
          Section {sectionIndex + 1} of {sections.length} · {pluralize(sections.length, 'section')} detected from headings and length
        </p>
      ) : null}

      {!data.documents.length ? (
        <EmptyState compact icon="note" title="Tip" description="You can import material from a VSnote page." />
      ) : null}

      <ConfirmDialog
        open={confirmDiscard}
        title="End this Feynman session?"
        message="The session will be saved with the time you spent. You can start again with new material."
        confirmLabel="Save and end"
        onCancel={onCancelDiscard}
        onConfirm={onFinishDiscard}
      />
    </div>
  );
};
