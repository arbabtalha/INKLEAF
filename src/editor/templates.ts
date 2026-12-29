import type { Node as PMNode } from 'prosemirror-model';
import { htmlToDoc } from './html';
import { defaultMeta, type DocMeta } from './docMeta';

export interface TemplateDef {
  id: string;
  name: string;
  description: string;
  accent: 'plain' | 'letter' | 'report' | 'urdu';
  build: () => { doc: PMNode; meta: DocMeta; suggestedName: string };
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

const BASE_TEMPLATES: TemplateDef[] = [
  {
    id: 'blank',
    name: 'Blank document',
    description: 'A plain page with the default Calibri-metric body style.',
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
];

const EDU_TEMPLATE_DEFS: { id: string; name: string; description: string; accent: TemplateDef['accent']; html: string; footer: string }[] = [
  {
    id: 'exam', name: 'Exam paper', description: 'Unit title, questions, answer space and key points.', accent: 'plain', footer: 'Exam paper',
    html: `<h1>Unit Title</h1><h2>Q1. Question Here</h2><p><strong>Answer:</strong> Write your answer here.</p><p>Key points:</p><ul><li>Point one</li><li>Point two</li><li>Point three</li></ul><h2>Q2. Second Question</h2><p><strong>Answer:</strong> Write your answer here.</p><hr><h2>Q3. Third Question</h2><p><strong>Answer:</strong> Write your answer here.</p>`,
  },
  {
    id: 'chapter', name: 'Chapter outline', description: 'Definition, explanation, key points, summary and terms.', accent: 'report', footer: 'Chapter outline',
    html: `<h1>Chapter Title</h1><h2>Definition</h2><p>Write the main definition here.</p><h2>Explanation</h2><p>Detailed explanation of the topic goes here. Include examples and important concepts.</p><h2>Key Points</h2><ul><li>First key point</li><li>Second key point</li><li>Third key point</li></ul><h2>Summary</h2><p>Brief summary of everything covered in this chapter.</p><hr><h3>Important Terms</h3><table><tbody><tr><th><p>Term</p></th><th><p>Meaning</p></th></tr><tr><td><p>Term 1</p></td><td><p>Definition 1</p></td></tr><tr><td><p>Term 2</p></td><td><p>Definition 2</p></td></tr></tbody></table>`,
  },
  {
    id: 'qa', name: 'Q&A sheet', description: 'A subject heading with three question-and-answer sections.', accent: 'plain', footer: 'Questions and answers',
    html: `<h1>Subject Name — Q&amp;A</h1><h2>Q1. Write your first question here?</h2><p><strong>Answer:</strong> Write the complete answer here. Add as much detail as needed.</p><hr><h2>Q2. Write your second question here?</h2><p><strong>Answer:</strong> Write the complete answer here.</p><hr><h2>Q3. Write your third question here?</h2><p><strong>Answer:</strong> Write the complete answer here.</p>`,
  },
  {
    id: 'science', name: 'Science report', description: 'Topic, hypothesis, materials, procedure, results and conclusion.', accent: 'report', footer: 'Science report',
    html: `<h1>Science Report</h1><h2>Topic</h2><p>Write topic name here.</p><h2>Hypothesis</h2><p>What do you expect to happen?</p><h2>Materials</h2><ul><li>Material 1</li><li>Material 2</li><li>Material 3</li></ul><h2>Procedure</h2><ol><li>First step</li><li>Second step</li><li>Third step</li></ol><h2>Results</h2><table><tbody><tr><th><p>Observation</p></th><th><p>Data</p></th></tr><tr><td><p>Test 1</p></td><td><p>Result</p></td></tr><tr><td><p>Test 2</p></td><td><p>Result</p></td></tr></tbody></table><h2>Conclusion</h2><p>What did the results show? Was your hypothesis correct?</p>`,
  },
  {
    id: 'compare', name: 'Comparison chart', description: 'A real comparison table followed by a summary.', accent: 'report', footer: 'Comparison',
    html: `<h1>Comparison: A vs B</h1><table><tbody><tr><th><p>Feature</p></th><th><p>Option A</p></th><th><p>Option B</p></th></tr><tr><td><p>Feature 1</p></td><td><p>Detail</p></td><td><p>Detail</p></td></tr><tr><td><p>Feature 2</p></td><td><p>Detail</p></td><td><p>Detail</p></td></tr><tr><td><p>Feature 3</p></td><td><p>Detail</p></td><td><p>Detail</p></td></tr><tr><td><p>Cost</p></td><td><p>Low</p></td><td><p>High</p></td></tr><tr><td><p>Best For</p></td><td><p>Purpose</p></td><td><p>Purpose</p></td></tr></tbody></table><h2>Summary</h2><p>Write your conclusion about which is better and why.</p>`,
  },
  {
    id: 'vocab', name: 'Vocabulary list', description: 'Word, meaning and example rows with memory tips.', accent: 'plain', footer: 'Vocabulary list',
    html: `<h1>Vocabulary List — Subject Name</h1><table><tbody><tr><th><p>Word</p></th><th><p>Meaning</p></th><th><p>Example</p></th></tr><tr><td><p>Word 1</p></td><td><p>Definition here</p></td><td><p>Sentence using it</p></td></tr><tr><td><p>Word 2</p></td><td><p>Definition here</p></td><td><p>Sentence using it</p></td></tr><tr><td><p>Word 3</p></td><td><p>Definition here</p></td><td><p>Sentence using it</p></td></tr><tr><td><p>Word 4</p></td><td><p>Definition here</p></td><td><p>Sentence using it</p></td></tr></tbody></table><h2>Memory Tips</h2><ul><li>Tip 1</li><li>Tip 2</li></ul>`,
  },
];

const EDU_TEMPLATES: TemplateDef[] = EDU_TEMPLATE_DEFS.map((definition) => ({
  id: definition.id,
  name: definition.name,
  description: definition.description,
  accent: definition.accent,
  build: () => ({
    doc: htmlToDoc(definition.html),
    meta: defaultMeta({ footer: definition.footer, pageNumbers: true }),
    suggestedName: definition.name,
  }),
}));

/** Keep existing INKLEAF templates authoritative if names or ids overlap. */
export const TEMPLATES: TemplateDef[] = [
  ...BASE_TEMPLATES,
  ...EDU_TEMPLATES.filter((candidate) => !BASE_TEMPLATES.some((existing) => existing.id === candidate.id || existing.name.toLowerCase() === candidate.name.toLowerCase())),
];

export function templateById(id: string): TemplateDef | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export function welcomeDocument(): { doc: PMNode; meta: DocMeta; suggestedName: string } {
  const template = TEMPLATES.find((t) => t.id === 'welcome') ?? TEMPLATES[0];
  return template.build();
}
