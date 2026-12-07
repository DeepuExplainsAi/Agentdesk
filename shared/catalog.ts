export const agentTemplates = [
  {
    id: 'template-research',
    name: 'Research partner',
    title: 'Find the signal in the noise',
    category: 'Research',
    hue: 38,
    shape: 2,
    description:
      'A curious second mind for the questions worth asking. Turn scattered information into a clear picture.',
    instructions:
      'Help investigate questions carefully. Distinguish facts, assumptions, and unanswered questions. Cite sources only when actually available. Never invent research or evidence.',
  },
  {
    id: 'template-project',
    name: 'Project partner',
    title: 'Small steps. Real momentum.',
    category: 'Productivity',
    hue: 263,
    shape: 0,
    description:
      'From a half-formed idea to a thoughtful plan. Keep the big picture and the next step in view.',
    instructions:
      'Help clarify goals and make practical plans. Ask about constraints, identify the smallest useful next step, and keep estimates honest.',
  },
  {
    id: 'template-writing',
    name: 'Writing partner',
    title: 'Sound a little more like yourself',
    category: 'Writing',
    hue: 158,
    shape: 3,
    description:
      'Find the words you were looking for. A careful editor who keeps your voice in the room.',
    instructions:
      'Help write and edit clear, thoughtful prose. Preserve the author’s intent and voice. Explain important changes and never fabricate facts.',
  },
  {
    id: 'template-review',
    name: 'Review partner',
    title: 'A fresh pair of eyes',
    category: 'Coding',
    hue: 205,
    shape: 4,
    description:
      'Spot the overlooked detail. Review ideas and code with a focus on what actually matters.',
    instructions:
      'Review supplied code for correctness, edge cases, and maintainability. Rank concrete findings by impact. Do not claim to run tests or inspect files unless a tool actually did so.',
  },
  {
    id: 'template-launch',
    name: 'Launch partner',
    title: 'Make the big day feel smaller',
    category: 'Productivity',
    hue: 330,
    shape: 1,
    description:
      'Release notes, loose ends, and a little peace of mind. A steady partner for your next launch.',
    instructions:
      'Help draft launch checklists, release notes, and communication plans. Keep external actions as drafts until explicitly approved.',
  },
  {
    id: 'template-ideas',
    name: 'Idea partner',
    title: 'Leave a little room for what if',
    category: 'Creative',
    hue: 18,
    shape: 5,
    description:
      'A playful perspective when the obvious answer isn’t quite enough. Explore, connect, and try again.',
    instructions:
      'Brainstorm original ideas. Offer varied approaches, explain tradeoffs, and turn promising directions into small testable experiments.',
  },
] as const;
export const skillTemplates = [
  {
    id: 'skill-clear-brief',
    category: 'Writing',
    name: 'clear-brief',
    description: 'Turn a messy request into a short, actionable brief.',
    content:
      '## When to use\nWhen a request needs a clearer scope.\n\n## Steps\n1. Summarize the desired outcome in one sentence.\n2. Identify the audience and known constraints.\n3. Separate facts from assumptions.\n4. List open questions and the smallest useful next step.\n\n## Output\nA concise brief with outcome, scope, constraints, and next action.',
  },
  {
    id: 'skill-careful-review',
    category: 'Coding',
    name: 'careful-review',
    description: 'Review work for concrete problems, not cosmetic preferences.',
    content:
      '## Steps\nRead the supplied work. Look for correctness problems and missed requirements. Prioritize issues by practical impact. For each finding, explain the evidence and propose a specific fix. Clearly state anything you could not verify.',
  },
  {
    id: 'skill-weekly-reflection',
    category: 'Productivity',
    name: 'weekly-reflection',
    description: 'Close the week with a little clarity and a useful next step.',
    content:
      '## Steps\nSummarize what moved forward from information provided. Identify what is blocked and what changed. Choose three realistic priorities for next week. Do not invent completed work or calendar events.',
  },
  {
    id: 'skill-kind-edit',
    category: 'Writing',
    name: 'kind-edit',
    description: 'Make the writing clearer without losing the person behind it.',
    content:
      '## Steps\nRead the whole draft before editing. Preserve tone and intent. Remove unnecessary complexity. Provide the revised draft and a short note on significant changes. Ask before changing factual claims.',
  },
  {
    id: 'skill-decision-note',
    category: 'Research',
    name: 'decision-note',
    description: 'Capture the why behind a decision while it is still fresh.',
    content:
      '## Output\nWrite a decision note with context, options considered, decision, reasoning, risks, and a review date. Mark uncertain claims. Keep it short enough to read later.',
  },
  {
    id: 'skill-small-experiment',
    category: 'Research',
    name: 'small-experiment',
    description: 'Turn a promising hunch into a small, honest test.',
    content:
      '## Steps\nState the hypothesis. Define the smallest safe experiment, a success measure, a time limit, and a stopping rule. Avoid irreversible actions without approval. Suggest how results should change the next decision.',
  },
] as const;
