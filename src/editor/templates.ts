import type { Node as PMNode } from 'prosemirror-model';
import { htmlToDoc } from './html';
import { defaultMeta, type DocMeta } from './docMeta';
import { EXTRA_TEMPLATE_SEEDS } from './templateCatalog';

export type TemplateAccent = 'plain' | 'letter' | 'report' | 'urdu';

export interface TemplateDef {
  id: string;
  name: string;
  description: string;
  category: string;
  keywords: string[];
  accent: TemplateAccent;
  build: () => { doc: PMNode; meta: DocMeta; suggestedName: string };
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>\"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '\"': '&quot;',
    "'": '&#39;',
  })[character] ?? character);
}

const TEMPLATE_RECIPES: Record<string, { first: string; second: string; third: string; firstPrompt: string; secondPrompt: string; thirdPrompt: string }> = {
  'Business & Work': {
    first: 'Purpose and audience', second: 'Key details', third: 'Actions and ownership',
    firstPrompt: 'Who needs this document, what do they need to know, and what outcome should follow?',
    secondPrompt: 'Add the evidence, options, decisions, dates, and constraints that make this specific.',
    thirdPrompt: 'List the next action, its owner, and the date it should be reviewed.',
  },
  'Education & Research': {
    first: 'Learning or research goal', second: 'Evidence and activities', third: 'Review and next steps',
    firstPrompt: 'State the question, learning outcome, or skill this work is designed to address.',
    secondPrompt: 'Collect the sources, examples, activities, materials, and observations that support the goal.',
    thirdPrompt: 'Explain how progress or findings will be checked and what should happen next.',
  },
  'Personal & Home': {
    first: 'What matters', second: 'Details and options', third: 'A manageable next step',
    firstPrompt: 'Write what you want to remember, organize, or make easier for yourself.',
    secondPrompt: 'Gather the details, preferences, dates, and choices that will help you move forward.',
    thirdPrompt: 'Choose one small action and note when you would like to return to this page.',
  },
  'Creative Writing': {
    first: 'Core idea and voice', second: 'Shape and details', third: 'Draft and revision notes',
    firstPrompt: 'Capture the central image, question, character, or promise that gives this piece energy.',
    secondPrompt: 'Develop the sequence, setting, examples, or transitions that carry the reader through.',
    thirdPrompt: 'Draft freely, then leave a note about what to strengthen in the next pass.',
  },
  'Marketing & Communication': {
    first: 'Audience and purpose', second: 'Message and proof', third: 'Channel and action',
    firstPrompt: 'Describe who this is for and what they should understand, feel, or do.',
    secondPrompt: 'Choose one clear message and support it with a specific benefit or credible evidence.',
    thirdPrompt: 'Adapt the message to its channel and make the next action unmistakable.',
  },
  'Project Planning': {
    first: 'Outcome and scope', second: 'Milestones and dependencies', third: 'Risks and next actions',
    firstPrompt: 'Define a measurable outcome and what is explicitly inside or outside the work.',
    secondPrompt: 'Break delivery into checkpoints; name dependencies, owners, and target dates.',
    thirdPrompt: 'Record uncertainties, mitigations, and the next decision the team must make.',
  },
  'Career & Job Search': {
    first: 'Role and direction', second: 'Evidence of impact', third: 'Tailoring and follow-up',
    firstPrompt: 'Name the opportunity or professional direction and the needs it is asking you to meet.',
    secondPrompt: 'Use concrete examples, outcomes, skills, and context to show the value of your experience.',
    thirdPrompt: 'Tailor this draft to its reader and record the next contact or revision date.',
  },
  'Finance & Administration': {
    first: 'Purpose and period', second: 'Amounts and supporting details', third: 'Approval or payment',
    firstPrompt: 'State the transaction, reporting period, or request and who is responsible for it.',
    secondPrompt: 'Itemize dates, amounts, categories, assumptions, and supporting records.',
    thirdPrompt: 'Set out the requested approval, payment method, deadline, and follow-up contact.',
  },
  'Events & Travel': {
    first: 'Purpose and people', second: 'Schedule and logistics', third: 'Contingencies and checklist',
    firstPrompt: 'Describe the experience or destination and who needs to be included.',
    secondPrompt: 'Collect times, locations, bookings, contacts, access needs, and budget notes.',
    thirdPrompt: 'Check the essentials, identify a backup plan, and assign any remaining tasks.',
  },
  'Wellbeing & Reflection': {
    first: 'Current picture', second: 'Supportive practices', third: 'Reflection and adjustment',
    firstPrompt: 'Notice what is happening for you without judgment; record only what feels useful.',
    secondPrompt: 'Choose sustainable activities, supports, and boundaries that fit your circumstances.',
    thirdPrompt: 'Review what helped and adjust gently; seek qualified support when you need it.',
  },
  'Urdu & Language': {
    first: 'مقصد اور مخاطب', second: 'اہم تفصیل', third: 'اگلا قدم',
    firstPrompt: 'یہاں تحریر کا مقصد اور پڑھنے والے کا تعارف لکھیں۔',
    secondPrompt: 'ضروری معلومات، تاریخیں، اصطلاحات اور مثالیں شامل کریں۔',
    thirdPrompt: 'اگلی کارروائی اور اس کی ذمہ داری واضح کریں۔',
  },
};

function buildSeedTemplate(seed: (typeof EXTRA_TEMPLATE_SEEDS)[number]) {
  const recipe = TEMPLATE_RECIPES[seed.category];
  const html = `<p class=\"doc-p doc-p--caption\">${escapeHtml(seed.category)} · editable starter</p>
<h1>${escapeHtml(seed.name)}</h1>
<p>${escapeHtml(seed.description)}</p>
<p>${escapeHtml(seed.opening)}</p>
<h2>${escapeHtml(recipe.first)}</h2><p>${escapeHtml(recipe.firstPrompt)}</p>
<h2>${escapeHtml(recipe.second)}</h2><ul><li>${escapeHtml(recipe.secondPrompt)}</li><li>[Add a relevant example, source, date, or supporting detail.]</li></ul>
<h2>${escapeHtml(recipe.third)}</h2><p>${escapeHtml(recipe.thirdPrompt)}</p>`;
  return {
    id: seed.id,
    name: seed.name,
    description: seed.description,
    category: seed.category,
    keywords: seed.keywords,
    accent: seed.accent,
    build: () => ({
      doc: htmlToDoc(html),
      meta: defaultMeta({ footer: `INKLEAF · ${seed.category}`, pageNumbers: true, language: seed.accent === 'urdu' ? 'ur' : 'en' }),
      suggestedName: seed.name,
    }),
  };
}

const WELCOME_HTML = `
<p class="doc-p doc-p--caption">Sample document — replace it with your own writing.</p>
<h1>Welcome to INKLEAF</h1>
<p>INKLEAF is a word processor that runs in the browser and keeps your writing on your own device. There is no account to create and no upload. Every control in the ribbon does its job: nothing is a mock-up.</p>
<h2>What already works</h2>
<ul>
  <li>Open and save <strong>.docx</strong> files, and export PDF, HTML, Markdown or plain text.</li>
  <li>Measured pagination: pages break where they should, with running headers and page numbers.</li>
  <li>Comments, find and replace, a style gallery, tables, images and a real outline.</li>
  <li>Right-to-left text and the Nastaliq script, treated as first-class rather than an add-on.</li>
  <li>Autosave to this browser, with version history you can restore.</li>
</ul>
<h2>A first table</h2>
<table>
  <tbody>
    <tr><th><p><strong>Task</strong></p></th><th><p><strong>Owner</strong></p></th><th><p><strong>Status</strong></p></th></tr>
    <tr><td><p>Draft the introduction</p></td><td><p>You</p></td><td><p>In progress</p></td></tr>
    <tr><td><p>Review the figures</p></td><td><p>Team</p></td><td><p>Waiting</p></td></tr>
  </tbody>
</table>
<h2>Urdu and Arabic</h2>
<p dir="rtl" style="text-align:right"><span style="font-family:'Noto Nastaliq Urdu'; font-size:15pt">اردو لکھنا اب کسی اضافی سافٹ ویئر کا محتاج نہیں۔ سمت، فونٹ اور سطر کی اونچائی سب خیال میں رکھی گئی ہے۔</span></p>
<p>A paragraph can switch direction with <strong>Home → Right to left</strong>. Numbers and Latin words inside an Urdu line stay readable.</p>
<blockquote><p>Write first. The formatting can wait — the autosave cannot.</p></blockquote>
<p>Use <strong>File → New from template</strong> for a letter, a report or an Urdu letter, or press <strong>Ctrl+/</strong> to search every command by name.</p>
`;

const LETTER_HTML = `
<p style="text-align:right">14 March 2026</p>
<p>Amna Farooq<br>Head of Operations<br>Northline Studios<br>Karachi</p>
<p style="margin-top:18pt">Dear Amna,</p>
<p>Thank you for the time you and your team gave us last week. The walkthrough answered most of our questions, and the notes below record what we agreed so that nothing depends on memory.</p>
<p>We will send the revised schedule on Monday. It keeps the two review points we discussed and moves the handover to the following Thursday. If that date is impossible for your side, tell me before Friday and we will find a second option.</p>
<p>One small request: please confirm the contact who should receive the weekly progress note. We would rather write to one person than to four.</p>
<p style="margin-top:18pt">With thanks,</p>
<p><strong>Yusuf Ahmed</strong><br>Programme lead</p>
`;

const REPORT_HTML = `
<h1>Quarterly report</h1>
<p class="doc-p doc-p--caption">Operations · Q1 2026 · Prepared for the board</p>
<h2>Summary</h2>
<p>Revenue grew by eleven per cent against the same quarter last year. Two of the three service lines met their targets; the third is behind by a margin that is recoverable before the year closes. Costs stayed within the approved envelope.</p>
<h2>Performance</h2>
<table>
  <tbody>
    <tr><th><p><strong>Service line</strong></p></th><th><p><strong>Target</strong></p></th><th><p><strong>Actual</strong></p></th><th><p><strong>Variance</strong></p></th></tr>
    <tr><td><p>Support</p></td><td><p>100</p></td><td><p>108</p></td><td><p>+8</p></td></tr>
    <tr><td><p>Delivery</p></td><td><p>80</p></td><td><p>81</p></td><td><p>+1</p></td></tr>
    <tr><td><p>Advisory</p></td><td><p>45</p></td><td><p>39</p></td><td><p>−6</p></td></tr>
  </tbody>
</table>
<h2>Risks</h2>
<ul>
  <li><strong>Single supplier.</strong> The primary supplier has no tested alternative for one component.</li>
  <li><strong>Capacity.</strong> Two open roles remain unfilled; overtime is covering the gap at a cost.</li>
</ul>
<h2>Next quarter</h2>
<ol>
  <li>Close the two open roles by the end of April.</li>
  <li>Qualify a second supplier before the summer peak.</li>
  <li>Re-baseline the advisory target with the board in June.</li>
</ol>
`;

const NOTES_HTML = `
<h1>Meeting notes</h1>
<p><strong>Subject:</strong> Website launch readiness<br><strong>Date:</strong> 12 March 2026<br><strong>Present:</strong> Amna, Yusuf, Sana, Bilal</p>
<h2>Decisions</h2>
<ul>
  <li>The launch moves to 28 March so the accessibility pass can finish.</li>
  <li>The old documentation site stays online for one month after launch.</li>
</ul>
<h2>Actions</h2>
<table>
  <tbody>
    <tr><th><p><strong>Action</strong></p></th><th><p><strong>Owner</strong></p></th><th><p><strong>Due</strong></p></th></tr>
    <tr><td><p>Finish the contrast audit</p></td><td><p>Sana</p></td><td><p>18 Mar</p></td></tr>
    <tr><td><p>Write the rollback plan</p></td><td><p>Bilal</p></td><td><p>20 Mar</p></td></tr>
    <tr><td><p>Brief the support team</p></td><td><p>Yusuf</p></td><td><p>24 Mar</p></td></tr>
  </tbody>
</table>
<h2>Open questions</h2>
<blockquote><p>Who signs off the final content changes after 20 March?</p></blockquote>
`;

const URDU_HTML = `
<p dir="rtl" style="text-align:right"><span style="font-family:'Noto Nastaliq Urdu'; font-size:16pt">بسم اللہ الرحمن الرحیم</span></p>
<h1 dir="rtl" style="text-align:right">مکرمی جناب صاحب</h1>
<p dir="rtl" style="text-align:right"><span style="font-family:'Noto Nastaliq Urdu'; font-size:14pt">السلام علیکم،</span></p>
<p dir="rtl" style="text-align:right"><span style="font-family:'Noto Nastaliq Urdu'; font-size:14pt">آپ کا خط ملا۔ اس میں آپ نے جو سوالات لکھے تھے، ان کے جوابات نیچے درج ہیں۔ ہمارا دفتر پیر سے جمعرات تک صبح نو بجے سے شام پانچ بجے تک کھلا رہتا ہے۔ آپ کسی بھی دن تشریف لا سکتے ہیں۔</span></p>
<p dir="rtl" style="text-align:right"><span style="font-family:'Noto Nastaliq Urdu'; font-size:14pt">مہربانی ہو گی کہ آنے سے ایک دن پہلے اطلاع دے دیں تاکہ کاغذات تیار رکھے جائیں۔</span></p>
<p dir="rtl" style="text-align:right"><span style="font-family:'Noto Nastaliq Urdu'; font-size:14pt">والسلام</span></p>
<p dir="rtl" style="text-align:right"><span style="font-family:'Noto Nastaliq Urdu'; font-size:14pt">علی حسن</span></p>
`;

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'blank',
    name: 'Blank document',
    description: 'A plain page with the default Calibri-metric body style.',
    category: 'Basics',
    keywords: ['blank', 'empty', 'new page', 'start writing', 'general'],
    accent: 'plain',
    build: () => ({
      doc: htmlToDoc('<p></p>'),
      meta: defaultMeta({ footer: 'INKLEAF', pageNumbers: true }),
      suggestedName: 'Untitled document',
    }),
  },
  {
    id: 'welcome',
    name: 'Welcome sample',
    description: 'A labelled sample that tours the commands which are built.',
    category: 'Basics',
    keywords: ['welcome', 'sample', 'features', 'guide', 'example'],
    accent: 'plain',
    build: () => ({
      doc: htmlToDoc(WELCOME_HTML),
      meta: defaultMeta({ footer: 'INKLEAF · sample', pageNumbers: true }),
      suggestedName: 'Welcome to INKLEAF',
    }),
  },
  {
    id: 'letter',
    name: 'Business letter',
    description: 'Sender, date, salutation and sign-off on one page.',
    category: 'Business & Work',
    keywords: ['business', 'letter', 'client', 'formal', 'correspondence'],
    accent: 'letter',
    build: () => ({
      doc: htmlToDoc(LETTER_HTML),
      meta: defaultMeta({ footer: 'Yusuf Ahmed · Programme lead', pageNumbers: false }),
      suggestedName: 'Letter',
    }),
  },
  {
    id: 'report',
    name: 'Quarterly report',
    description: 'Summary, data table, risks and next steps under numbered headings.',
    category: 'Business & Work',
    keywords: ['quarterly', 'report', 'business', 'board', 'performance', 'risks'],
    accent: 'report',
    build: () => ({
      doc: htmlToDoc(REPORT_HTML),
      meta: defaultMeta({ footer: 'Operations · Q1 2026', pageNumbers: true }),
      suggestedName: 'Quarterly report',
    }),
  },
  {
    id: 'notes',
    name: 'Meeting notes',
    description: 'Decisions, owners and due dates for a short working meeting.',
    category: 'Business & Work',
    keywords: ['meeting', 'notes', 'minutes', 'decisions', 'actions', 'team'],
    accent: 'report',
    build: () => ({
      doc: htmlToDoc(NOTES_HTML),
      meta: defaultMeta({ footer: 'Meeting notes', pageNumbers: true }),
      suggestedName: 'Meeting notes',
    }),
  },
  {
    id: 'urdu',
    name: 'Urdu letter',
    description: 'Right-to-left Nastaliq on an A4 page, with a matching sign-off.',
    category: 'Urdu & Language',
    keywords: ['urdu', 'اردو', 'letter', 'خط', 'rtl', 'nastaliq'],
    accent: 'urdu',
    build: () => ({
      doc: htmlToDoc(URDU_HTML),
      meta: defaultMeta({
        footer: 'INKLEAF',
        pageNumbers: true,
        language: 'ur',
        pageSetup: {
          size: 'a4',
          orientation: 'portrait',
          margins: { top: 1.2, bottom: 1, left: 1, right: 1 },
        },
      }),
      suggestedName: 'اردو خط',
    }),
  },
  ...EXTRA_TEMPLATE_SEEDS.map(buildSeedTemplate),
];

export function templateById(id: string): TemplateDef | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export function welcomeDocument(): { doc: PMNode; meta: DocMeta; suggestedName: string } {
  const template = TEMPLATES.find((t) => t.id === 'welcome') ?? TEMPLATES[0];
  return template.build();
}
