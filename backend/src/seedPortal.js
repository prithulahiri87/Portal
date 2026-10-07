import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

const assetDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend', 'public', 'portal');

const FILES = {
  emblem: ['mountain-emblem.svg', 'image/svg+xml'],
  generative: ['course-generative.png', 'image/png'],
  datascience: ['course-datascience.png', 'image/png'],
  agents: ['course-agents.png', 'image/png'],
  python: ['python-emblem.svg', 'image/svg+xml'],
  pythonSmall: ['python-emblem-small.svg', 'image/svg+xml'],
  brainCircuit: ['brain-circuit.svg', 'image/svg+xml'],
  brain: ['brain.svg', 'image/svg+xml'],
  chart: ['chart.svg', 'image/svg+xml'],
  cpu: ['cpu.svg', 'image/svg+xml'],
  bot: ['bot.svg', 'image/svg+xml'],
  cloud: ['cloud-upload.svg', 'image/svg+xml'],
  blocks: ['blocks.svg', 'image/svg+xml'],
  userCheck: ['user-check.svg', 'image/svg+xml'],
  shield: ['shield-check.svg', 'image/svg+xml'],
  rocket: ['rocket.svg', 'image/svg+xml'],
  priya: ['avatar-priya.png', 'image/png'],
  arjun: ['avatar-arjun.png', 'image/png'],
  fatima: ['avatar-fatima.png', 'image/png'],
  rajesh: ['avatar-rajesh.png', 'image/png'],
  facebook: ['facebook.svg', 'image/svg+xml'],
  twitter: ['twitter.svg', 'image/svg+xml'],
  youtube: ['youtube.svg', 'image/svg+xml'],
};

async function insertMedia(client, key) {
  const [fileName, contentType] = FILES[key];
  const bytes = readFileSync(join(assetDir, fileName));
  const { rows } = await client.query(
    `INSERT INTO portal_media (file_name, content_type, bytes) VALUES ($1, $2, $3) RETURNING id`,
    [fileName, contentType, bytes],
  );
  return rows[0].id;
}

async function insertBlock(client, block) {
  await client.query(
    `INSERT INTO portal_blocks (section, sort_order, title, subtitle, body, media_id, link_slug, extra)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      block.section,
      block.sortOrder ?? 0,
      block.title ?? null,
      block.subtitle ?? null,
      block.body ?? null,
      block.mediaId ?? null,
      block.linkSlug ?? null,
      block.extra ?? {},
    ],
  );
}

export async function seedPortal() {
  const existing = await pool.query('SELECT COUNT(*)::int AS n FROM courses');
  if (existing.rows[0].n > 0) return;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const media = {};
    for (const key of Object.keys(FILES)) media[key] = await insertMedia(client, key);

    await insertBlock(client, {
      section: 'brand',
      title: 'Montora',
      subtitle: 'AI',
      body: 'LEARN • BUILD • INNOVATE',
      mediaId: media.emblem,
    });
    await insertBlock(client, {
      section: 'hero',
      title: 'Build Future-Ready Skills with\nArtificial Intelligence',
      body: 'Learn AI-Powered Office Productivity, Generative AI, Machine Learning, LLMs and modern AI applications—designed through structured courses, practical labs and real-world projects.',
      extra: { primary: 'Explore Courses', secondary: 'Start Learning' },
    });
    await insertBlock(client, {
      section: 'search',
      title: 'What do you want to learn?',
      extra: {
        label: 'Explore:',
        terms: ['Generative AI', 'Python', 'Machine Learning', 'Prompt Engineering', 'RAG', 'AI Agents'],
      },
    });
    await insertBlock(client, {
      section: 'about',
      title: 'About Us',
      body: 'We are building an AI-focused learning platform designed to help students, graduates, and working professionals become confident and capable in the age of Artificial Intelligence.\n\nOur goal is to make AI education simple, practical, structured, and accessible to learners from different academic and professional backgrounds.\n\nWe believe that learning AI should go beyond watching videos or reading theory. Learners should understand concepts clearly, practice them in guided labs, work on real-world use cases, and build skills that can be applied in education, careers, and the workplace.',
    });
    await insertBlock(client, {
      section: 'vision',
      title: 'Our Vision',
      body: 'Our vision is to make practical AI education accessible to everyone and help create an AI-ready generation.\n\nWe envision a future where every student understands the fundamentals of Artificial Intelligence, every graduate has the opportunity to develop industry-relevant AI skills, and every working professional can confidently use AI to improve productivity, solve problems, and advance their career.',
    });
    await insertBlock(client, { section: 'features_heading', title: 'Why Montora AI works' });
    const features = [
      ['Personalized Learning', 'Learn at your own pace with structured courses tailored to your background and goals. Whether you\'re a beginner or an experienced professional, Montora AI adapts to your level—helping you build confidence and mastery through guided labs and real-world projects.', 'userCheck'],
      ['Trusted Content', 'Courses crafted by AI practitioners and industry experts, covering Generative AI, Machine Learning, LLMs, Prompt Engineering, AI Agents and more. Every module is practical, up-to-date, and aligned with what learners and employers actually need.', 'shield'],
      ['Tools to empower Students to learn AI', 'Go beyond theory with hands-on labs, real-world use cases, and project-based learning. Montora AI equips students with the practical skills, tools, and confidence to apply AI in their education, careers, and everyday workflows.', 'rocket'],
    ];
    for (let i = 0; i < features.length; i += 1) {
      const [title, body, icon] = features[i];
      await insertBlock(client, { section: 'feature', sortOrder: i + 1, title, body, mediaId: media[icon] });
    }

    await insertBlock(client, {
      section: 'stories_heading',
      title: 'Why people choose Montora AI',
      subtitle: 'Illustrative sample learner stories — not verified endorsements',
    });
    const stories = [
      ['Priya S.', 'Graduate Student', 'priya', '"Montora AI gave me a clear, structured path into Generative AI. The guided labs made abstract concepts feel real and manageable. I went from knowing nothing to building my first AI project in just a few weeks."'],
      ['Arjun M.', 'Working Professional', 'arjun', '"The Python and Machine Learning courses on Montora AI were exactly what I needed to upskill without disrupting my day job. The self-paced format and practical labs fit perfectly into my schedule."'],
      ['Fatima R.', 'Recent Graduate', 'fatima', '"I had no technical background, but Montora AI\'s structured approach made AI accessible. The real-world projects gave me the confidence to talk about AI skills during job interviews."'],
      ['Rajesh K.', 'IT Manager', 'rajesh', '"Montora AI\'s AI Agents and LLM courses helped me understand how to integrate AI into our team\'s workflows. The content is current, practical, and clearly explained—even for busy professionals."'],
    ];
    for (let i = 0; i < stories.length; i += 1) {
      const [title, subtitle, icon, body] = stories[i];
      await insertBlock(client, { section: 'story', sortOrder: i + 1, title, subtitle, body, mediaId: media[icon] });
    }

    const faqs = [
      ['Who is Montora AI designed for?', 'Montora AI is designed for students, recent graduates, and working professionals who want to build practical, relevant AI skills. Whether you are exploring AI for the first time, looking to deepen your technical knowledge, or seeking to apply AI tools in your workplace, Montora AI offers structured learning paths suited to different backgrounds and experience levels.'],
      ['Do I need prior programming or AI experience to get started with Montora AI?', 'No. Generative AI Foundation starts from everyday tasks, and Python Fundamentals teaches programming from the first lesson. Later courses tell you which earlier course to take if you want a coding background.'],
      ['What AI topics does Montora AI cover?', 'The catalog covers Generative AI, machine learning, data science, AI engineering, AI agents, Python, cloud and MLOps, and Microsoft 365 and no-code AI workflows.'],
      ['What are guided labs and projects on Montora AI?', 'A guided lab is a short exercise inside a lesson: you follow a worked example, then complete a small project with the same tools. Each course ends with a project you can describe at work or in an interview.'],
      ['Can I learn at my own pace on Montora AI?', 'Yes. After you enroll, the lessons stay on your student record. You can pause and continue around work or study.'],
      ['How will Montora AI help me develop career-relevant AI skills?', 'Courses focus on tasks people already do: writing with generative tools, automating work in Python, preparing data, and connecting an agent to a workflow. The lesson text and projects are stored with the course so the material can be updated from the admissions desk.'],
      ['How do I choose the right Montora AI course for me?', 'Use search or a category. If you are new to AI, start with Generative AI Foundation. If you want to write code, start with Python Fundamentals, then Data Science for ML or AI Agent Development.'],
    ];
    for (let i = 0; i < faqs.length; i += 1) {
      await insertBlock(client, { section: 'faq', sortOrder: i + 1, title: faqs[i][0], body: faqs[i][1] });
    }

    const categories = [
      ['generative-ai', 'Generative AI', 'brainCircuit'],
      ['machine-learning', 'Machine\nLearning', 'brain'],
      ['data-science', 'Data Science', 'chart'],
      ['ai-engineering', 'AI Engineering', 'cpu'],
      ['ai-agents', 'AI Agents', 'bot'],
      ['python', 'Python', 'pythonSmall'],
      ['cloud-mlops', 'Cloud & MLOps', 'cloud'],
      ['microsoft-365', 'Microsoft 365\n& No-Code\nAI Courses', 'blocks'],
    ];
    for (let i = 0; i < categories.length; i += 1) {
      const [slug, title, icon] = categories[i];
      await insertBlock(client, { section: 'category', sortOrder: i + 1, title, linkSlug: slug, mediaId: media[icon] });
    }

    await insertBlock(client, { section: 'footer', title: 'Montora AI' });
    for (const [index, title] of ['Explore Courses', 'About Us', 'Resources', 'Login / Sign Up'].entries()) {
      await insertBlock(client, { section: 'footer_link', sortOrder: index + 1, title });
    }
    for (const [index, [title, icon]] of [['Facebook', 'facebook'], ['Twitter', 'twitter'], ['YouTube', 'youtube']].entries()) {
      await insertBlock(client, { section: 'footer_social', sortOrder: index + 1, title, mediaId: media[icon] });
    }

    const courses = [
      {
        slug: 'generative-ai-foundation',
        title: 'Generative AI Foundation',
        summary: 'Learn Generative AI, LLMs, Prompt Engineering and practical AI applications.',
        price: 2999,
        weeks: 8,
        learners: '120+ learners',
        hours: 24,
        category: 'generative-ai',
        popular: true,
        order: 1,
        art: 'generative',
        style: 'cover',
        lessons: [
          ['How generative models respond', 'You will see what a large language model does with a prompt, where it is reliable, and where you still need to check the result. The lab asks you to rewrite one work email three ways and compare the outputs.'],
          ['Prompt engineering lab', 'You will practice instructions, examples, and constraints. The project is a reusable prompt for a task you already do, such as summarizing notes or drafting a lesson plan.'],
          ['A small generative application', 'You will connect a prompt, a source document, and a final check into one workflow. The project write-up is stored with your enrollment so you can show the steps later.'],
        ],
      },
      {
        slug: 'data-science-for-ml',
        title: 'Data Science for ML',
        summary: 'Learn essential Data Science, Statistics, Python and Machine Learning foundations.',
        price: 3499,
        weeks: 6,
        learners: '85+ learners',
        hours: 18,
        category: 'data-science',
        popular: true,
        order: 2,
        art: 'datascience',
        style: 'cover',
        lessons: [
          ['Data and questions', 'You will turn a plain question into a table you can measure. The lab uses a small dataset and asks you to name the columns that can and cannot answer the question.'],
          ['Statistics you will actually use', 'You will calculate a center, a spread, and a simple comparison, then say what the numbers do not prove. The project is a one-page readout of a dataset.'],
          ['A first machine-learning model', 'You will train a simple model, look at where it fails, and write down one limit you would tell a colleague. Python Fundamentals is the useful starting point if you have not written code before.'],
        ],
      },
      {
        slug: 'python-fundamentals',
        title: 'Python Fundamentals',
        summary: 'Learn Python programming and build real-world applications and automation workflows.',
        price: 2499,
        weeks: 6,
        learners: '95+ learners',
        hours: 18,
        category: 'python',
        popular: true,
        order: 3,
        art: 'python',
        style: 'python',
        lessons: [
          ['Values, decisions, and loops', 'You will write small programs that read input, make a decision, and repeat a step. The lab is a checker that classifies a list of study tasks.'],
          ['Functions and files', 'You will move repeated steps into functions and read a text file. The project saves a short study log to a file and prints a summary.'],
          ['An automation workflow', 'You will chain a few functions into a script that cleans a list and writes a result. That script is the piece later courses expect you to recognize.'],
        ],
      },
      {
        slug: 'ai-agent-development',
        title: 'AI Agent Development',
        summary: 'Learn AI Agents and tools, LangChain, automation workflows and intelligent systems.',
        price: 3999,
        weeks: 8,
        learners: '65+ learners',
        hours: 24,
        category: 'ai-agents',
        popular: true,
        order: 4,
        art: 'agents',
        style: 'cover',
        lessons: [
          ['What an agent is responsible for', 'You will separate the model, the tools, and the person who approves an action. The lab maps one office task into those three parts.'],
          ['Tools and handoffs', 'You will describe a tool in plain language and decide which steps must stop for a person. The project is a written runbook for a research assistant.'],
          ['A guarded workflow', 'You will design an agent that can draft, and cannot send, until a person confirms. The lesson stores the limits next to the steps so the content can be revised from the desk.'],
        ],
      },
      {
        slug: 'machine-learning-essentials',
        title: 'Machine Learning Essentials',
        summary: 'Practice the model types, checks, and limits used in everyday machine-learning work.',
        price: 3299,
        weeks: 6,
        learners: '70+ learners',
        hours: 18,
        category: 'machine-learning',
        popular: false,
        order: 5,
        art: 'datascience',
        style: 'cover',
        lessons: [
          ['Models and mistakes', 'You will compare a simple baseline with a trained model and record which errors matter.'],
          ['Checking a result', 'You will hold out data, read a score, and write one sentence a non-specialist can use.'],
        ],
      },
      {
        slug: 'cloud-mlops-basics',
        title: 'Cloud & MLOps Basics',
        summary: 'See how a model, its data, and its updates move through a small cloud workflow.',
        price: 3599,
        weeks: 5,
        learners: '40+ learners',
        hours: 14,
        category: 'cloud-mlops',
        popular: false,
        order: 6,
        art: 'agents',
        style: 'cover',
        lessons: [
          ['From a notebook to a service', 'You will list what has to be saved, versioned, and checked before anyone else can run your work.'],
          ['A small release checklist', 'You will write the steps for updating a model without losing the previous version.'],
        ],
      },
      {
        slug: 'microsoft-365-ai',
        title: 'Microsoft 365 & No-Code AI',
        summary: 'Use no-code AI features in everyday documents, mail, and spreadsheets.',
        price: 1999,
        weeks: 4,
        learners: '110+ learners',
        hours: 10,
        category: 'microsoft-365',
        popular: false,
        order: 7,
        art: 'generative',
        style: 'cover',
        lessons: [
          ['A document workflow', 'You will draft, check, and file one document with the AI features already in the tools you use.'],
          ['A spreadsheet summary', 'You will ask for a summary, then verify the numbers against the sheet yourself.'],
        ],
      },
    ];

    for (const course of courses) {
      const inserted = await client.query(
        `INSERT INTO courses
          (slug, title, summary, price_inr, rating, duration_weeks, learner_label, study_hours, category_slug, popular, sort_order, artwork_media_id, artwork_style)
         VALUES ($1,$2,$3,$4,4.8,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING id`,
        [
          course.slug,
          course.title,
          course.summary,
          course.price,
          course.weeks,
          course.learners,
          course.hours,
          course.category,
          course.popular,
          course.order,
          media[course.art],
          course.style,
        ],
      );
      for (let i = 0; i < course.lessons.length; i += 1) {
        const [title, body] = course.lessons[i];
        await client.query(
          `INSERT INTO course_lessons (course_id, sort_order, title, body) VALUES ($1, $2, $3, $4)`,
          [inserted.rows[0].id, i + 1, title, body],
        );
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
