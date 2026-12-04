import type { Block, BlockType, NotePage, PomodoroConfig, StudyDocument } from './types';
import { uid } from './utils';

export const createBlock = (
  type: BlockType,
  text = '',
  extra: Partial<Block> = {},
): Block => ({ id: uid(), type, text, ...extra });

export const createPage = (title = 'Untitled page'): NotePage => ({
  id: uid(),
  title,
  blocks: [createBlock('heading1', 'Untitled page'), createBlock('paragraph', '')],
});

interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  pages: () => NotePage[];
}

const page = (title: string, blocks: Block[]): NotePage => ({ id: uid(), title, blocks });

const h = (text: string, level: 1 | 2 | 3 = 1): Block =>
  createBlock(level === 1 ? 'heading1' : level === 2 ? 'heading2' : 'heading3', text);
const p = (text = ''): Block => createBlock('paragraph', text);
const bullet = (text: string): Block => createBlock('bullet', text);
const check = (text: string, checked = false): Block => createBlock('checklist', text, { checked });
const callout = (text: string): Block =>
  createBlock('callout', text, { style: { color: 'accent' } });

export const NOTE_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'blank',
    name: 'Blank document',
    description: 'Start from an empty page with a title.',
    pages: () => [page('Untitled', [h('Untitled'), p('')])],
  },
  {
    id: 'school',
    name: 'School notes',
    description: 'Lesson objectives, key ideas, examples and homework.',
    pages: () => [
      page('Lesson notes', [
        h('Lesson notes'),
        createBlock('table', '', {
          table: {
            header: true,
            rows: [
              ['Subject', 'Date'],
              ['', new Date().toLocaleDateString()],
            ],
          },
        }),
        h('Objectives', 2),
        bullet('What should I be able to do after this lesson?'),
        h('Key ideas', 2),
        p(''),
        h('Examples', 2),
        p(''),
        h('Homework', 2),
        check('Review today’s notes for 10 minutes'),
        check('Finish exercises'),
        callout('Tip: explain the key idea out loud in one sentence before moving on.'),
      ]),
    ],
  },
  {
    id: 'university',
    name: 'University notes',
    description: 'Lecture header, definitions, theory, formulas and open questions.',
    pages: () => [
      page('Lecture', [
        h('Lecture title'),
        p('Course · Lecturer · Week · Date'),
        h('Definitions', 2),
        p(''),
        h('Main argument', 2),
        p(''),
        h('Formulas & notation', 2),
        createBlock('math', 'E = mc^2'),
        h('Questions to resolve', 2),
        check('Re-read the section on ...'),
        h('Summary', 2),
        p(''),
      ]),
    ],
  },
  {
    id: 'chapter-summary',
    name: 'Chapter summary',
    description: 'Condense one chapter into concepts, structure and takeaways.',
    pages: () => [
      page('Chapter summary', [
        h('Chapter summary'),
        p('Book · Chapter · Pages'),
        h('Big idea', 2),
        p(''),
        h('Structure', 2),
        bullet('Section 1 —'),
        bullet('Section 2 —'),
        bullet('Section 3 —'),
        h('Key terms', 2),
        createBlock('table', '', {
          table: {
            header: true,
            rows: [
              ['Term', 'Meaning'],
              ['', ''],
              ['', ''],
            ],
          },
        }),
        h('Takeaways', 2),
        check('I can explain this chapter without the book'),
      ]),
    ],
  },
  {
    id: 'exam-revision',
    name: 'Exam revision',
    description: 'Revision plan, must-know facts and a mistake log.',
    pages: () => [
      page('Revision plan', [
        h('Exam revision'),
        p('Exam date · Subject · Target grade'),
        h('Syllabus coverage', 2),
        check('Topic 1'),
        check('Topic 2'),
        check('Topic 3'),
        h('Must-know facts', 2),
        createBlock('callout', 'Write the five facts you cannot afford to forget.'),
        h('Mistake log', 2),
        createBlock('table', '', {
          table: {
            header: true,
            rows: [
              ['Question', 'What went wrong', 'Fix'],
              ['', '', ''],
            ],
          },
        }),
        h('Active recall prompts', 2),
        bullet('Explain ... from memory'),
        bullet('Compare ... and ...'),
      ]),
    ],
  },
  {
    id: 'mind-map',
    name: 'Mind map outline',
    description: 'A branching outline that maps a topic from centre to detail.',
    pages: () => [
      page('Mind map', [
        h('Central topic'),
        h('Branch 1', 2),
        bullet('Idea'),
        bullet('Example'),
        createBlock('paragraph', '', { style: { color: 'muted' } }),
        h('Branch 2', 2),
        bullet('Idea'),
        bullet('Example'),
        h('Branch 3', 2),
        bullet('Idea'),
        bullet('Counter-example'),
        h('Links between branches', 2),
        callout('Note the connections: cause → effect, part → whole, contrast.'),
      ]),
    ],
  },
  {
    id: 'cornell',
    name: 'Cornell notes',
    description: 'Cues, notes and a summary on one page.',
    pages: () => [
      page('Cornell notes', [
        h('Cornell notes'),
        p('Topic · Date · Course'),
        createBlock('table', '', {
          table: {
            header: true,
            rows: [
              ['Cues / questions', 'Notes', 'Details'],
              ['', '', ''],
              ['', '', ''],
              ['', '', ''],
              ['', '', ''],
            ],
          },
        }),
        h('Summary', 2),
        p('Write a five-sentence summary in your own words.'),
      ]),
    ],
  },
  {
    id: 'flashcards',
    name: 'Flashcard page',
    description: 'Prompt and answer pairs for active recall.',
    pages: () => [
      page('Flashcards', [
        h('Flashcards'),
        p('Cover the right column and answer from memory.'),
        createBlock('table', '', {
          table: {
            header: true,
            rows: [
              ['Prompt', 'Answer'],
              ['', ''],
              ['', ''],
              ['', ''],
              ['', ''],
            ],
          },
        }),
      ]),
    ],
  },
  {
    id: 'research',
    name: 'Research notes',
    description: 'Sources, method, findings and quotations.',
    pages: () => [
      page('Research', [
        h('Research notes'),
        p('Project · Researcher · Date'),
        h('Research question', 2),
        p(''),
        h('Sources', 2),
        createBlock('table', '', {
          table: {
            header: true,
            rows: [
              ['Source', 'Key claim', 'Use'],
              ['', '', ''],
            ],
          },
        }),
        h('Findings', 2),
        p(''),
        h('Quotations', 2),
        createBlock('quote', '“Add the exact quotation and page number here.”'),
        h('Next steps', 2),
        check('Read the next source'),
      ]),
    ],
  },
  {
    id: 'project',
    name: 'Project notes',
    description: 'Scope, milestones, risks and decisions.',
    pages: () => [
      page('Project', [
        h('Project notes'),
        p('Goal · Timeline · Owner'),
        h('Scope', 2),
        bullet('In scope'),
        bullet('Out of scope'),
        h('Milestones', 2),
        check('Milestone 1'),
        check('Milestone 2'),
        h('Risks', 2),
        p(''),
        h('Decisions', 2),
        p(''),
      ]),
    ],
  },
];

export const getTemplate = (id: string): TemplateDefinition =>
  NOTE_TEMPLATES.find((template) => template.id === id) ?? NOTE_TEMPLATES[0];

export const createDocumentFromTemplate = (
  templateId: string,
  title?: string,
): StudyDocument => {
  const template = getTemplate(templateId);
  const pages = template.pages();
  const now = new Date().toISOString();
  const docTitle = title ?? (template.id === 'blank' ? 'Untitled note' : template.name);
  if (title && pages[0]) {
    // keep template structure but use the requested title for the first page
    pages[0].title = title;
  }
  return {
    id: uid(),
    title: docTitle,
    tags: [],
    pages,
    template: template.id,
    favorite: false,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
  };
};

export const defaultPomodoroConfig: PomodoroConfig = {
  studyMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cycles: 3,
  autoStart: false,
  sound: true,
  notifications: true,
  sessionName: 'Study session',
};
