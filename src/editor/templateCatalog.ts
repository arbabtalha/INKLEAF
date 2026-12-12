import type { TemplateAccent } from './templates';

export interface TemplateSeed {
  id: string;
  name: string;
  category: string;
  accent: TemplateAccent;
  description: string;
  keywords: string[];
  opening: string;
}

type SeedRow = readonly [id: string, name: string, description: string, keywords: string, opening: string];

function group(category: string, accent: TemplateAccent, rows: readonly SeedRow[]): TemplateSeed[] {
  return rows.map(([id, name, description, keywords, opening]) => ({
    id,
    name,
    category,
    accent,
    description,
    keywords: keywords.split(',').map((keyword) => keyword.trim()),
    opening,
  }));
}

export const EXTRA_TEMPLATE_SEEDS: TemplateSeed[] = [
  ...group('Business & Work', 'report', [
    ['client-proposal', 'Client proposal', 'Present a client problem, your approach, scope, fees, and a clear decision.', 'proposal,client,services,scope,pricing,work', 'Summarize the client need, the outcome you will deliver, and why this approach fits.'],
    ['project-proposal', 'Project proposal', 'Make the case for a project with objectives, options, costs, and approval steps.', 'proposal,project,approval,business case,objectives', 'State the opportunity, the change you recommend, and the value expected if it is approved.'],
    ['project-brief', 'Project brief', 'Align a team on purpose, audience, scope, deliverables, owners, and constraints.', 'brief,project,scope,team,deliverables', 'Give collaborators the context they need to start the work without guessing.'],
    ['business-plan', 'Business plan', 'Outline your customers, offer, operating model, milestones, and financial assumptions.', 'business,startup,company,market,operations,strategy', 'Describe the organization and the customer need it exists to serve.'],
    ['executive-summary', 'Executive summary', 'Give decision-makers a concise overview of a proposal, report, or initiative.', 'summary,leadership,decision makers,overview,brief', 'Lead with the most important conclusion, then make the supporting case easy to scan.'],
    ['strategic-plan', 'Strategic plan', 'Turn a long-term direction into measurable priorities, owners, and review dates.', 'strategy,planning,goals,priorities,leadership', 'Describe the future state you are working toward and the choices that will get you there.'],
    ['swot-analysis', 'SWOT analysis', 'Map strengths, weaknesses, opportunities, and threats before a key decision.', 'swot,strengths,weaknesses,opportunities,threats,analysis', 'Capture observations honestly; separate internal capabilities from outside conditions.'],
    ['meeting-agenda', 'Meeting agenda', 'Set a meeting purpose, timed topics, owners, and decisions needed.', 'agenda,meeting,schedule,discussion,team', 'Tell attendees what the meeting must accomplish and what preparation is useful.'],
    ['meeting-follow-up', 'Meeting follow-up email', 'Share decisions, action owners, due dates, and open questions after a meeting.', 'meeting,follow up,email,decisions,actions,minutes', 'Thank participants, recap what was decided, and make ownership unmistakable.'],
    ['decision-log', 'Decision log', 'Record important choices with context, options, owners, and review triggers.', 'decision,log,record,options,governance', 'Write down the decision while its reasoning and alternatives are still clear.'],
    ['status-report', 'Status report', 'Summarize progress, milestones, blockers, risks, and support needed.', 'status,progress,report,blockers,weekly,team', 'Give readers a truthful snapshot of where the work stands today.'],
    ['project-status', 'Project status update', 'Provide a short stakeholder update on schedule, scope, budget, and next actions.', 'project,status,stakeholder,update,schedule,budget', 'State overall health first, then call out changes that need attention.'],
    ['annual-report', 'Annual report', 'Review a year of outcomes, finances, people, lessons, and priorities ahead.', 'annual,yearly,report,organization,results,review', 'Tell the year’s story with evidence, perspective, and a clear view forward.'],
    ['standard-operating-procedure', 'Standard operating procedure', 'Document a repeatable process, prerequisites, safety checks, and escalation path.', 'sop,procedure,process,operations,workflow,how to', 'Name the task, who performs it, and when this procedure should be used.'],
    ['process-checklist', 'Process checklist', 'Turn a recurring workflow into ordered steps, checks, owners, and completion criteria.', 'checklist,process,workflow,operations,steps', 'Use one action per item so a teammate can confidently verify each step.'],
    ['client-onboarding', 'Client onboarding plan', 'Welcome a new client with milestones, contacts, access needs, and first deliverables.', 'client,onboarding,customer,implementation,checklist', 'Set expectations early and show the client what happens after kickoff.'],
  ]),
  ...group('Education & Research', 'report', [
    ['lesson-plan', 'Lesson plan', 'Plan learning outcomes, a class sequence, materials, differentiation, and checks for understanding.', 'lesson,teaching,classroom,education,activities,assessment', 'Design the lesson around what learners should be able to do by the end.'],
    ['course-outline', 'Course outline', 'Organize a course into units, readings, assignments, milestones, and learning goals.', 'course,outline,education,units,learning,syllabus', 'Describe the learning journey and how each unit builds on the last.'],
    ['syllabus', 'Course syllabus', 'Set course expectations, schedule, policies, resources, and ways to get help.', 'syllabus,class,course,policies,students,education', 'Welcome learners and explain how the course is structured and supported.'],
    ['lecture-notes', 'Lecture notes', 'Capture a lecture’s central ideas, examples, questions, and follow-up reading.', 'lecture,notes,study,class,education,learning', 'Write down the argument and examples, not only isolated facts.'],
    ['study-guide', 'Study guide', 'Create a focused revision aid with key terms, concepts, practice prompts, and a review plan.', 'study,revision,exam,guide,flashcards,education', 'Identify what mastery looks like and what deserves another pass.'],
    ['research-proposal', 'Research proposal', 'Frame a research question, significance, method, ethics, and a feasible timeline.', 'research,proposal,academic,question,method,thesis', 'Introduce the question and explain why answering it matters.'],
    ['literature-review', 'Literature review', 'Synthesize sources by theme, method, debate, and gap rather than listing summaries.', 'literature,review,academic,research,sources,thesis', 'Establish the scope of the review and the question guiding your reading.'],
    ['lab-report', 'Lab report', 'Report a scientific investigation with method, observations, results, and limitations.', 'lab,report,science,experiment,results,method', 'Describe what you set out to test and the conditions of the investigation.'],
    ['case-study', 'Case study', 'Analyze a real or hypothetical case, evidence, constraints, options, and lessons.', 'case,study,analysis,teaching,business,research', 'Introduce the situation and the decision or question at its center.'],
    ['reading-response', 'Reading response', 'Connect a reading’s central claim with evidence, questions, and your own analysis.', 'reading,response,book,essay,reflection,school', 'Name the reading and the idea that most changed or sharpened your thinking.'],
    ['assignment-brief', 'Assignment brief', 'Explain a task, intended learning, submission requirements, criteria, and support.', 'assignment,brief,students,course,homework,rubric', 'Make the expected outcome and the route to completing it explicit.'],
    ['thesis-outline', 'Thesis outline', 'Organize a thesis into chapters, claims, evidence, and research tasks.', 'thesis,dissertation,outline,academic,chapter,research', 'State your working argument and how each chapter will contribute to it.'],
  ]),
  ...group('Personal & Home', 'plain', [
    ['daily-journal', 'Daily journal', 'A gentle page for noticing the day, capturing thoughts, and choosing one next step.', 'journal,diary,daily,reflection,personal', 'Start with what is on your mind; there is no need to make it polished.'],
    ['weekly-planner', 'Weekly planner', 'Coordinate priorities, appointments, small tasks, and breathing room for the week.', 'weekly,planner,schedule,personal,organize', 'Choose the few outcomes that would make this week feel worthwhile.'],
    ['goal-plan', 'Personal goal plan', 'Turn a personal goal into reasons, small milestones, support, and a review rhythm.', 'goal,personal,plan,milestones,motivation,habit', 'Describe what you want to change and why it matters to you.'],
    ['habit-tracker', 'Habit tracker', 'Define a small repeatable habit, cues, a simple log, and a kind reset plan.', 'habit,tracker,routine,personal,wellbeing,streak', 'Make the habit small enough to begin on an ordinary day.'],
    ['personal-statement', 'Personal statement', 'Shape an authentic personal statement around motivation, experience, and future aims.', 'personal,statement,application,story,admissions', 'Choose a specific moment or motivation that explains why this path matters.'],
    ['gratitude-journal', 'Gratitude journal', 'Record specific people, moments, and ordinary details worth remembering.', 'gratitude,journal,reflection,wellbeing,personal', 'Look for something concrete rather than trying to force a positive mood.'],
    ['book-notes', 'Book notes', 'Keep a book’s key ideas, memorable passages, questions, and personal connections together.', 'book,reading,notes,quotes,ideas,learning', 'Record the idea you want to remember and why it stayed with you.'],
    ['recipe-card', 'Recipe card', 'Save ingredients, preparation steps, timing, substitutions, and serving notes.', 'recipe,cooking,food,ingredients,kitchen', 'Note the source and what you would change the next time you make it.'],
    ['moving-checklist', 'Moving checklist', 'Coordinate a move with dates, utilities, packing, documents, and handover tasks.', 'moving,house,relocation,checklist,home,packing', 'Set the move date first, then work backward through the tasks.'],
    ['home-maintenance-log', 'Home maintenance log', 'Track repairs, service dates, warranties, supplies, and follow-up for a home.', 'home,maintenance,repairs,log,property,service', 'Record the issue, when it was noticed, and what has already been tried.'],
  ]),
  ...group('Creative Writing', 'plain', [
    ['short-story', 'Short story draft', 'Find a focused story arc with a character, change, conflict, and resonant ending.', 'story,fiction,short story,creative,plot,writing', 'Begin with a character who wants something and a reason it is not simple.'],
    ['novel-outline', 'Novel outline', 'Sketch a novel’s premise, turning points, character arcs, and chapter sequence.', 'novel,fiction,outline,plot,characters,writing', 'Write the central promise of the story before mapping the chapters.'],
    ['character-profile', 'Character profile', 'Build a character through goals, contradictions, history, relationships, and voice.', 'character,fiction,profile,worldbuilding,story', 'Look for the tension between what the character wants and what they need.'],
    ['worldbuilding-notes', 'Worldbuilding notes', 'Keep a fictional setting’s rules, places, cultures, history, and open questions consistent.', 'worldbuilding,fantasy,science fiction,setting,fiction', 'Decide which details shape the characters’ choices, not just the scenery.'],
    ['screenplay-scene', 'Screenplay scene', 'Draft a playable scene with clear location, action, conflict, and a shift.', 'screenplay,script,film,scene,dialogue,writing', 'Give the scene an immediate objective and a reason it can change.'],
    ['podcast-script', 'Podcast episode script', 'Plan an episode hook, segments, transitions, guest beats, and closing takeaway.', 'podcast,script,audio,episode,show,interview', 'Tell the listener what they will get from staying through the episode.'],
    ['blog-post', 'Blog post draft', 'Shape a useful article with a clear promise, skimmable sections, examples, and conclusion.', 'blog,article,writing,web,content,how to', 'Lead with the reader’s question and the practical answer you can offer.'],
    ['newsletter-issue', 'Newsletter issue', 'Prepare a readable newsletter with an opening note, curated links, and one main idea.', 'newsletter,email,editorial,writing,issue', 'Choose one theme so every section feels connected to this edition.'],
    ['speech-draft', 'Speech draft', 'Build a spoken message with an opening, central idea, examples, and memorable close.', 'speech,remarks,presentation,public speaking,writing', 'Write for the ear: one clear idea, natural language, and a reason to listen.'],
    ['poem-draft', 'Poem draft', 'Collect images, sounds, lines, and revisions around one emotional or sensory center.', 'poem,poetry,verse,creative,writing', 'Begin with a concrete image or sound and let the poem discover its shape.'],
  ]),
  ...group('Marketing & Communication', 'letter', [
    ['content-calendar', 'Content calendar', 'Plan publishing dates, channels, themes, owners, and campaign links in one place.', 'content,calendar,social,editorial,marketing,schedule', 'Set the audience and goal for each publishing window before filling dates.'],
    ['campaign-brief', 'Campaign brief', 'Align a campaign around audience insight, message, channels, budget, and measures.', 'campaign,marketing,brief,advertising,launch,audience', 'State the change in audience behavior the campaign should make possible.'],
    ['product-description', 'Product description', 'Explain a product’s benefits, proof, differentiators, and fit in customer language.', 'product,description,ecommerce,copywriting,marketing,sales', 'Start from the customer problem and show how the product helps solve it.'],
    ['press-release', 'Press release', 'Draft a news announcement with a clear lead, supporting facts, quote, and media contact.', 'press,release,news,media,announcement,public relations', 'Put the most newsworthy fact in the first paragraph.'],
    ['email-announcement', 'Email announcement', 'Write a concise announcement with context, audience benefit, and a clear next step.', 'email,announcement,communication,launch,newsletter', 'Make the subject and first sentence useful even to a skimming reader.'],
    ['social-media-post', 'Social media post set', 'Draft platform-ready messages with a consistent point, variations, and response prompt.', 'social,media,post,caption,marketing,content', 'Keep the core message steady while adapting length and tone for each channel.'],
    ['brand-voice-guide', 'Brand voice guide', 'Define voice traits, tone shifts, vocabulary, examples, and writing guardrails.', 'brand,voice,tone,style guide,copy,marketing', 'Describe how the brand should sound and what it should never sound like.'],
    ['customer-persona', 'Customer persona', 'Summarize a target audience’s context, needs, barriers, and decision cues.', 'customer,persona,audience,research,marketing,user', 'Base this profile on observed evidence; mark assumptions that still need testing.'],
    ['landing-page-copy', 'Landing page copy', 'Structure a page around a promise, proof, benefits, objections, and action.', 'landing,page,website,copywriting,conversion,marketing', 'Make the value clear before asking the visitor to take action.'],
    ['media-pitch', 'Media pitch email', 'Offer a journalist a timely angle, reliable facts, and a low-friction reply path.', 'media,pitch,journalist,press,email,public relations', 'Explain why the story is timely for this specific outlet’s readers.'],
  ]),
  ...group('Project Planning', 'report', [
    ['project-charter', 'Project charter', 'Authorize a project with its purpose, scope, sponsor, measures, and constraints.', 'project,charter,scope,governance,approval', 'Record the reason for the project and the authority to begin.'],
    ['sprint-planning', 'Sprint planning notes', 'Choose a sprint goal, work items, owners, dependencies, and confidence checks.', 'sprint,agile,scrum,planning,backlog,software', 'Write the sprint goal first so the team can make sensible trade-offs.'],
    ['retrospective', 'Project retrospective', 'Review what helped, what hindered, and which improvement to try next.', 'retrospective,retro,team,lessons,project,agile', 'Keep the conversation blameless and focused on changes the team can control.'],
    ['risk-register', 'Risk register', 'Track risks with likelihood, impact, mitigation, owners, and review triggers.', 'risk,register,mitigation,project,planning,compliance', 'Describe uncertain events and their consequences, not issues that already happened.'],
    ['product-roadmap', 'Product roadmap', 'Communicate outcomes, themes, horizons, and dependencies without overpromising dates.', 'product,roadmap,planning,priorities,software,release', 'Organize around outcomes customers need rather than a list of features.'],
    ['launch-checklist', 'Launch checklist', 'Coordinate readiness across product, communications, support, analytics, and rollback.', 'launch,checklist,release,product,go live,operations', 'List verifiable launch conditions and name an owner for each one.'],
    ['stakeholder-update', 'Stakeholder update', 'Brief stakeholders on outcomes, changes, risks, decisions, and upcoming milestones.', 'stakeholder,update,project,leadership,communication', 'Lead with what changed and where you need stakeholder input.'],
    ['requirements-document', 'Requirements document', 'Capture user needs, functional requirements, constraints, acceptance checks, and open questions.', 'requirements,product,specification,software,engineering,scope', 'Describe needs in observable terms so the delivered result can be verified.'],
    ['bug-report', 'Bug report', 'Record reproducible steps, expected and actual results, environment, and impact.', 'bug,issue,defect,software,QA,testing,report', 'Make the issue repeatable for someone who has never seen it before.'],
  ]),
  ...group('Career & Job Search', 'letter', [
    ['resume', 'Resume', 'Organize a concise career story around relevant experience, impact, skills, and education.', 'resume,cv,job,career,experience,employment', 'Lead with the experience most relevant to the role you want next.'],
    ['cover-letter', 'Cover letter', 'Connect your experience to an employer’s needs with specific, credible examples.', 'cover letter,job,application,career,hiring', 'Name the role and one concrete reason your experience fits its needs.'],
    ['portfolio-bio', 'Portfolio biography', 'Introduce your practice, strengths, working style, and selected achievements.', 'portfolio,bio,about,career,designer,writer,freelance', 'Help a prospective collaborator understand what you do and how you work.'],
    ['interview-prep', 'Interview preparation notes', 'Prepare role-specific examples, thoughtful questions, and a concise introduction.', 'interview,job,preparation,questions,career,hiring', 'Collect examples that show your actions and outcomes, not only responsibilities.'],
    ['performance-review', 'Performance review', 'Reflect on outcomes, strengths, challenges, feedback, and a growth plan.', 'performance,review,work,feedback,manager,career', 'Use specific examples to describe impact and identify what you want to improve.'],
    ['promotion-packet', 'Promotion case', 'Make a clear evidence-based case for expanded scope, impact, and readiness.', 'promotion,career,work,achievement,leadership,review', 'Map your strongest evidence to the expectations of the next level.'],
    ['networking-email', 'Networking email', 'Write a respectful, specific introduction with context and a small, clear request.', 'networking,email,introduction,career,contact,job search', 'Explain how you found the person and why a brief conversation would help.'],
    ['resignation-letter', 'Resignation letter', 'Communicate a resignation professionally with dates, thanks, and transition details.', 'resignation,letter,job,notice,career,employment', 'State your final working date clearly and keep the tone gracious.'],
  ]),
  ...group('Finance & Administration', 'report', [
    ['invoice', 'Invoice', 'Itemize services, quantities, payment terms, due date, and remittance details.', 'invoice,billing,payment,finance,freelance,accounts', 'Include enough detail for the recipient to verify the work and pay correctly.'],
    ['expense-report', 'Expense report', 'Record business expenses with dates, categories, purposes, receipts, and totals.', 'expense,report,receipt,reimbursement,finance,accounting', 'Describe the business purpose for each expense and attach supporting evidence.'],
    ['purchase-request', 'Purchase request', 'Explain a purchase need, options, cost, budget source, and approval route.', 'purchase,request,procurement,approval,budget,admin', 'Explain why the item is needed now and what alternatives were considered.'],
    ['reimbursement-request', 'Reimbursement request', 'Summarize an expense claim with dates, amounts, receipts, and payment details.', 'reimbursement,claim,expense,receipt,payment,admin', 'Match each requested amount to a receipt and a clear business purpose.'],
    ['monthly-budget', 'Monthly budget', 'Plan monthly income, fixed costs, variable spending, savings, and review notes.', 'budget,monthly,money,finance,expenses,income', 'Use realistic estimates and leave room for costs that do not arrive every month.'],
    ['savings-plan', 'Savings plan', 'Set a savings target, timeline, contribution plan, and progress review.', 'savings,money,goal,finance,planning,personal', 'Choose a target and date, then calculate a contribution that fits your budget.'],
    ['payment-reminder', 'Payment reminder', 'Send a courteous reminder with invoice details, due date, amount, and contact.', 'payment,reminder,invoice,billing,overdue,accounts', 'Keep the note factual and make the payment path easy to find.'],
  ]),
  ...group('Events & Travel', 'letter', [
    ['event-plan', 'Event plan', 'Coordinate an event with purpose, venue, schedule, suppliers, accessibility, and contingencies.', 'event,plan,conference,party,venue,schedule', 'Define the experience you want guests to have and the practical limits.'],
    ['event-invitation', 'Event invitation', 'Share the occasion, date, location, RSVP details, and guest information clearly.', 'invitation,event,party,meeting,RSVP,announcement', 'Make the who, what, when, and where easy to spot at a glance.'],
    ['travel-itinerary', 'Travel itinerary', 'Collect transport, lodging, reservations, local contacts, and day-by-day plans.', 'travel,itinerary,trip,holiday,journey,booking', 'Keep confirmation details together and note realistic transfer time.'],
    ['packing-list', 'Packing list', 'Prepare a destination-aware checklist for essentials, documents, weather, and medication.', 'packing,list,travel,trip,luggage,checklist', 'Adjust the list to the trip length, activities, and expected weather.'],
    ['trip-report', 'Trip report', 'Summarize a work trip’s purpose, meetings, outcomes, expenses, and follow-ups.', 'trip,report,business travel,meeting,expenses,follow up', 'Connect each activity to the purpose of the trip and its outcome.'],
  ]),
  ...group('Wellbeing & Reflection', 'plain', [
    ['wellness-plan', 'Wellbeing plan', 'Choose sustainable routines, personal supports, and small signals to review over time.', 'wellbeing,wellness,self care,routine,reflection,health', 'Focus on supportive habits and personal observations, not medical diagnosis.'],
    ['fitness-log', 'Fitness and movement log', 'Track movement sessions, duration, energy, recovery, and notes at your own pace.', 'fitness,exercise,movement,log,training,wellness', 'Record what you did and how it felt so your plan can stay realistic.'],
    ['meal-plan', 'Weekly meal plan', 'Plan flexible meals, ingredients, preparation time, and a practical shopping list.', 'meal,food,weekly,menu,shopping,cooking', 'Build a plan around your schedule, preferences, and available ingredients.'],
    ['reflection-journal', 'Reflection journal', 'Explore a recent experience, your response, what you learned, and what may help next.', 'reflection,journal,personal,learning,wellbeing,review', 'Describe the event without judging yourself, then notice what it taught you.'],
  ]),
  ...group('Urdu & Language', 'urdu', [
    ['urdu-personal-letter', 'Urdu personal letter', 'Draft a warm Urdu letter with a greeting, clear message, and respectful sign-off.', 'urdu,اردو,letter,خط,personal,language', 'اپنے خط کا مقصد اور مخاطب واضح کریں، پھر مناسب انداز میں بات شروع کریں۔'],
    ['urdu-meeting-notes', 'Urdu meeting notes', 'Capture an Urdu meeting’s agenda, decisions, action owners, and follow-up dates.', 'urdu,اردو,meeting,notes,اجلاس,actions', 'اجلاس کا موضوع لکھیں اور فیصلوں کے ساتھ ذمہ دار افراد بھی درج کریں۔'],
    ['bilingual-glossary', 'Bilingual glossary', 'Build a consistent Urdu–English glossary with definitions, context, and usage examples.', 'urdu,english,bilingual,glossary,translation,terminology,ترجمہ', 'Add terms that your readers actually encounter and record context for each translation.'],
  ]),
];
