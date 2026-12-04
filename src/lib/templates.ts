/**
 * Hafez — VSnote templates.
 *
 * Every template builds a small visual board (nodes + connectors) that the user
 * can freely rearrange. Nothing here is a fixed layout or a "document".
 */

import type {
  Block,
  BlockType,
  CanvasConnector,
  CanvasNode,
  CanvasNodeKind,
  CanvasState,
  NotePage,
  PomodoroConfig,
  StudyDocument,
} from './types';
import { connectNodes, createMindMap, createNode, defaultViewport } from './canvas';
import { uid } from './utils';

export const createBlock = (
  type: BlockType,
  text = '',
  extra: Partial<Block> = {},
): Block => ({ id: uid(), type, text, ...extra });

export const createPage = (title = 'Untitled board'): NotePage => ({
  id: uid(),
  title,
  blocks: [],
  canvas: {
    nodes: [
      createNode('heading', 96, 88, {
        text: title,
        width: 360,
      }),
    ],
    connectors: [],
    groups: [],
    viewport: defaultViewport(),
  },
});

interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  pages: () => NotePage[];
}

const board = (
  title: string,
  nodes: CanvasNode[],
  edges: [string, string, Partial<CanvasConnector>?][] = [],
  extra?: (canvas: CanvasState) => CanvasState,
): NotePage => {
  let canvas: CanvasState = {
    nodes,
    connectors: [],
    groups: [],
    viewport: defaultViewport(),
  };
  edges.forEach(([from, to, patch]) => {
    canvas = connectNodes(canvas, from, to, patch);
  });
  if (extra) canvas = extra(canvas);
  return { id: uid(), title, blocks: [], canvas };
};

const h = (text: string, x: number, y: number, width = 400): CanvasNode =>
  createNode('heading', x, y, { text, width, height: 54 });

const note = (text: string, x: number, y: number, width = 300, height = 170): CanvasNode =>
  createNode('note', x, y, { text, width, height });

const text = (html: string, x: number, y: number, width = 340, height = 140): CanvasNode =>
  createNode('text', x, y, { text: html, width, height });

const checklist = (
  items: string[],
  x: number,
  y: number,
  width = 280,
): CanvasNode =>
  createNode('checklist', x, y, {
    width,
    height: 56 + items.length * 30,
    items: items.map((label) => ({ id: uid(), text: label, done: false })),
  });

const tableNode = (rows: string[][], header: boolean, x: number, y: number, width = 340): CanvasNode =>
  createNode('note', x, y, {
    width,
    height: 60 + rows.length * 36,
    text: `<table class="cv-table">${
      header ? `<thead><tr>${rows[0].map((cell) => `<th>${cell}</th>`).join('')}</tr></thead>` : ''
    }<tbody>${(header ? rows.slice(1) : rows)
      .map((row) => `<tr>${row.map((cell) => `<td>${cell || '&nbsp;'}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`,
  });

export const NOTE_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'blank',
    name: 'Blank canvas',
    description: 'An empty board and a title. Start from nothing.',
    pages: () => [
      board('Untitled board', [
        h('Untitled board', 96, 88, 360),
        text(
          '<p class="cv-hint">Double-click anywhere to write. Drag from the right edge of a card to connect it to another card.</p>',
          96,
          152,
          380,
          90,
        ),
      ]),
    ],
  },
  {
    id: 'mind-map',
    name: 'Mind map',
    description: 'A central topic with three branches, ready to expand.',
    pages: () => {
      const mind = createMindMap('Central topic');
      return [
        {
          id: uid(),
          title: 'Mind map',
          blocks: [],
          canvas: mind.canvas,
        },
      ];
    },
  },
  {
    id: 'chapter-summary',
    name: 'Chapter summary',
    description: 'Definition, key ideas, example and takeaways, connected.',
    pages: () => {
      const title = h('Chapter summary', 92, 76, 420);
      const definition = createNode('definition', 92, 190, {
        text: 'Write the core idea of the chapter in one sentence.',
        width: 320,
      });
      const ideas = note('Key ideas', 470, 176, 300, 220);
      ideas.text =
        '<ul class="cv-list"><li>First main idea</li><li>Second main idea</li><li>Third main idea</li></ul>';
      const example = createNode('example', 470, 440, {
        text: 'Add the example that made the idea click.',
        width: 300,
      });
      const takeaways = checklist(
        ['I can explain this without the book', 'I can give one example', 'I know the exceptions'],
        826,
        176,
        280,
      );
      return [
        board(
          'Chapter summary',
          [title, definition, ideas, example, takeaways],
          [
            [title.id, definition.id],
            [title.id, ideas.id],
            [ideas.id, example.id],
            [title.id, takeaways.id],
          ],
        ),
      ];
    },
  },
  {
    id: 'lesson-notes',
    name: 'Lesson notes',
    description: 'Objectives, definitions, a formula and a question.',
    pages: () => {
      const title = h('Lesson title', 92, 76, 380);
      const objectives = checklist(
        ['Objective one', 'Objective two', 'Objective three'],
        92,
        180,
        280,
      );
      const definition = createNode('definition', 430, 180, {
        text: 'Definition of the central term.',
        width: 300,
      });
      const formula = createNode('formula', 430, 380, {
        text: 'a² + b² = c²',
        width: 300,
        height: 92,
      });
      const question = createNode('question', 790, 180, {
        text: 'What would change if …?',
        width: 300,
      });
      const example = createNode('example', 790, 390, {
        text: 'Worked example here.',
        width: 300,
      });
      return [
        board(
          'Lesson notes',
          [title, objectives, definition, formula, question, example],
          [
            [title.id, objectives.id],
            [title.id, definition.id],
            [definition.id, formula.id],
            [title.id, question.id],
            [question.id, example.id],
          ],
        ),
      ];
    },
  },
  {
    id: 'exam-revision',
    name: 'Exam revision',
    description: 'Must-know facts, weak spots and active-recall prompts.',
    pages: () => {
      const title = h('Exam revision', 92, 76, 400);
      const important = createNode('important', 92, 176, {
        text: 'The five facts you cannot afford to forget.',
        width: 320,
        height: 170,
      });
      const weak = note('Weak spots', 470, 176, 300, 200);
      weak.text = '<ul class="cv-list"><li>Topic I keep failing</li><li>Formula I mix up</li></ul>';
      const prompts = checklist(
        ['Explain … from memory', 'Compare … and …', 'Derive … without notes'],
        470,
        416,
        300,
      );
      const question = createNode('question', 826, 176, {
        text: 'If the exam asked the hardest question on this topic, what would it be?',
        width: 300,
      });
      return [
        board(
          'Exam revision',
          [title, important, weak, prompts, question],
          [
            [title.id, important.id],
            [title.id, weak.id],
            [weak.id, prompts.id],
            [title.id, question.id],
          ],
        ),
      ];
    },
  },
  {
    id: 'concept-map',
    name: 'Concept map',
    description: 'Several concepts linked by labelled relationships.',
    pages: () => {
      const center = createNode('note', 440, 300, {
        text: 'Core concept',
        width: 220,
        height: 84,
        style: {
          fill: 'var(--accent-soft)',
          border: 'var(--accent)',
          radius: 12,
          fontSize: 16,
          fontWeight: 600,
          align: 'center',
        },
      });
      const parts = [
        { label: 'Related concept A', x: 120, y: 150 },
        { label: 'Related concept B', x: 120, y: 470 },
        { label: 'Related concept C', x: 780, y: 150 },
        { label: 'Related concept D', x: 780, y: 470 },
      ].map((item) => note(item.label, item.x, item.y, 200, 84));
      return [
        board(
          'Concept map',
          [center, ...parts],
          [
            [center.id, parts[0].id, { label: 'causes', route: 'curved' }],
            [center.id, parts[1].id, { label: 'part of', route: 'curved' }],
            [center.id, parts[2].id, { label: 'contrasts with', route: 'curved' }],
            [center.id, parts[3].id, { label: 'example of', route: 'curved' }],
          ],
        ),
      ];
    },
  },
  {
    id: 'cornell',
    name: 'Cornell board',
    description: 'Cues, notes and a summary as three connected areas.',
    pages: () => {
      const title = h('Cornell notes', 92, 76, 360);
      const cues = createNode('note', 92, 170, {
        text: '<p><strong>Cues</strong></p><p>Question or keyword</p>',
        width: 230,
        height: 300,
      });
      const notes = createNode('note', 360, 170, {
        text: '<p><strong>Notes</strong></p><p>Main ideas from the lecture…</p>',
        width: 430,
        height: 300,
      });
      const summary = note('Summary', 92, 510, 230, 150);
      summary.text = '<p><strong>Summary</strong></p><p>Five sentences in your own words.</p>';
      return [
        board(
          'Cornell notes',
          [title, cues, notes, summary],
          [
            [title.id, cues.id],
            [title.id, notes.id],
            [cues.id, summary.id, { route: 'elbow' }],
          ],
        ),
      ];
    },
  },
  {
    id: 'problem-solving',
    name: 'Problem solving',
    description: 'Question, given data, method and answer in a chain.',
    pages: () => {
      const question = createNode('question', 92, 90, {
        text: 'State the problem in your own words.',
        width: 340,
      });
      const given = note('Given', 500, 84, 300, 150);
      given.text = '<ul class="cv-list"><li>Known values</li><li>Constraints</li></ul>';
      const formula = createNode('formula', 92, 300, {
        text: 'method / formula',
        width: 340,
        height: 92,
      });
      const steps = checklist(['Step 1', 'Step 2', 'Step 3'], 500, 300, 300);
      const answer = createNode('example', 92, 500, {
        text: 'Answer with units and a sanity check.',
        width: 340,
        height: 160,
      });
      return [
        board(
          'Problem solving',
          [question, given, formula, steps, answer],
          [
            [question.id, given.id],
            [question.id, formula.id],
            [formula.id, steps.id],
            [steps.id, answer.id, { route: 'elbow' }],
          ],
        ),
      ];
    },
  },
  {
    id: 'research',
    name: 'Research project',
    description: 'Question, sources, findings and next steps.',
    pages: () => {
      const title = h('Research notes', 92, 76, 400);
      const question = createNode('question', 92, 170, {
        text: 'What exactly am I trying to find out?',
        width: 320,
      });
      const sources = tableNode(
        [
          ['Source', 'Key claim'],
          ['Author (year)', ''],
          ['Author (year)', ''],
        ],
        true,
        470,
        164,
        380,
      );
      const findings = note('Findings', 92, 400, 320, 220);
      findings.text = '<ul class="cv-list"><li>Finding one</li><li>Finding two</li></ul>';
      const next = checklist(['Read the next source', 'Draft the argument'], 470, 430, 300);
      return [
        board(
          'Research notes',
          [title, question, sources, findings, next],
          [
            [title.id, question.id],
            [title.id, sources.id],
            [question.id, findings.id],
            [findings.id, next.id],
          ],
        ),
      ];
    },
  },
  {
    id: 'formula-sheet',
    name: 'Formula sheet',
    description: 'Formulas grouped around a topic with a definitions card.',
    pages: () => {
      const title = h('Formula sheet', 92, 76, 360);
      const definitions = createNode('definition', 92, 170, {
        text: 'Symbols and units used below.',
        width: 300,
        height: 220,
      });
      const formulas = ['v = d / t', 'F = m · a', 'E = ½ m v²', 'P = W / t'].map((formula, index) =>
        createNode('formula', 470, 160 + index * 112, {
          text: formula,
          width: 260,
          height: 88,
        }),
      );
      return [
        board(
          'Formula sheet',
          [title, definitions, ...formulas],
          [
            [title.id, definitions.id],
            ...formulas.map(
              (formula) => [definitions.id, formula.id, { route: 'elbow' }] as [
                string,
                string,
                Partial<CanvasConnector>,
              ],
            ),
          ],
        ),
      ];
    },
  },
  {
    id: 'comparison',
    name: 'Comparison board',
    description: 'Two things side by side with criteria in the middle.',
    pages: () => {
      const title = h('Comparison', 92, 76, 360);
      const left = note('Option A', 92, 190, 300, 360);
      left.text =
        '<p><strong>Option A</strong></p><ul class="cv-list"><li>Strength</li><li>Weakness</li><li>Does not apply to both the same way</li></ul>';
      const criteria = createNode('important', 440, 190, {
        text: 'Criteria: cost, accuracy, speed, effort.',
        width: 260,
        height: 170,
        label: 'CRITERIA',
      });
      const right = note('Option B', 750, 190, 300, 360);
      right.text =
        '<p><strong>Option B</strong></p><ul class="cv-list"><li>Strength</li><li>Weakness</li></ul>';
      return [
        board(
          'Comparison',
          [title, left, criteria, right],
          [
            [title.id, left.id],
            [title.id, criteria.id],
            [title.id, right.id],
            [criteria.id, right.id, { route: 'curved', dashed: true }],
          ],
        ),
      ];
    },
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
    pages[0].title = title;
    const heading = pages[0].canvas?.nodes.find((node) => node.kind === 'heading');
    if (heading) heading.text = title;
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

export type { CanvasNodeKind };
