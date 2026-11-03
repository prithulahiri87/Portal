import { useState } from 'react';
import { Crop } from './AcademyHome.jsx';

const PIN = '/portal/academy/pin.png';
const MODULES = '/portal/academy/modules.png';

const CLASS_MENU = [
  { grade: 7, title: 'Class 7', note: 'Coding Foundations', tint: '#e6f4fb', ink: '#246482', art: { w: '1052.63%', h: '1312.94%', l: '-99.47%', t: '-578.82%' } },
  { grade: 8, title: 'Class 8', note: 'Programming Essentials', tint: '#e9f4e6', ink: '#3d6c3e', art: { w: '1052.63%', h: '1312.94%', l: '-207.37%', t: '-578.82%' } },
  { grade: 9, title: 'Class 9', note: 'Advanced Concepts', tint: '#fff0d1', ink: '#855a0b', art: { w: '1052.63%', h: '1312.94%', l: '-315.26%', t: '-578.82%' } },
  { grade: 10, title: 'Class 10', note: 'Innovation & AI Projects', tint: '#ffe9dc', ink: '#aa4a19', art: { w: '1052.63%', h: '1312.94%', l: '-423.16%', t: '-578.82%' } },
];

export function CoursesPopup({ onClose, onOpenClass }) {
  return (
    <div className="fig-backdrop" onClick={onClose} role="presentation">
      <div className="courses-pop" role="dialog" aria-modal="true" aria-label="Explore courses" onClick={(event) => event.stopPropagation()}>
        <p className="pop-kicker">Explore courses</p>
        <h2>Choose your class</h2>
        {CLASS_MENU.map((row) => (
          <button key={row.grade} type="button" className="course-row" style={{ background: row.tint, color: row.ink }} onClick={() => onOpenClass(row.grade)}>
            <span className="course-pic" aria-hidden="true"><Crop style={{ inset: 0 }} img={row.art} /></span>
            <span className="course-label"><strong>{row.title}</strong><small>{row.note}</small></span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function AboutPage({ onCourses }) {
  const steps = [
    ['01', '#e3f3fb', 'Learn the concepts', 'Explore clear explanations of coding and AI, starting with the fundamentals.'],
    ['02', '#e9f4e6', 'Practise with support', 'Use guided tasks, coding hints and teacher feedback to work through challenges.'],
    ['03', '#fff0d1', 'Build real projects', 'Apply ideas to websites, games, chatbots and other creative student projects.'],
    ['04', '#ffe9dc', 'Reflect and progress', 'Use module assessments to recognise strengths and decide what to practise next.'],
  ];
  return (
    <>
      <section className="page-block about-hero">
        <p className="crumb">Home &gt; About Us</p>
        <p className="eyebrow">ABOUT TECHLEARN ACADEMY</p>
        <h1>AI-powered learning.<br />Future-ready students.</h1>
        <p className="lead">We help students understand technology, think creatively and build practical skills for an AI-shaped world.</p>
        <p className="tagline">Learn with curiosity. Create with confidence.</p>
        <Crop className="about-photo" style={{ left: 700, top: 47, width: 355, height: 240, borderRadius: 18 }} img={{ w: '467.29%', h: '413.33%', l: '-363.32%', t: '-51.11%' }} />
      </section>
      <section className="page-block about-band">
        <img className="about-books" alt="" src="/portal/academy/robot-books.png" />
        <h2>A practical platform, not just a library of videos.</h2>
        <p>TechLearn Academy makes AI education simple, structured and accessible. Our student experience combines computer science courses, AI chatbot support, guided activities and teacher feedback—so learners can understand a concept, practise it and apply it to a real project.</p>
      </section>
      <section className="page-block about-cards">
        <article>
          <i className="accent vision" />
          <h2>Our Vision</h2>
          <h3>An AI-ready generation, with opportunity for everyone.</h3>
          <p>Make practical AI education accessible to everyone, nurturing confident, creative and responsible problem-solvers who are ready to shape their future.</p>
          <strong>Confidence · Creativity · Responsible innovation</strong>
        </article>
        <article>
          <i className="accent mission" />
          <h2>Our Mission</h2>
          <h3>Turn curiosity into practical capability.</h3>
          <p>Make AI learning clear and hands-on through structured courses, guided practice, real-world projects and supportive teacher feedback.</p>
          <strong>Clear learning · Guided practice · Real projects</strong>
        </article>
      </section>
      <section className="page-block about-steps">
        <h2>How we help students become future-ready</h2>
        <p className="center-note">Build knowledge, confidence and practical habits—not just memorised answers.</p>
        <div className="step-row">
          {steps.map(([num, color, title, body]) => (
            <article key={num} style={{ background: color }}>
              <span>{num}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="page-block about-safe">
        <h2>AI supports learning. It doesn’t replace thinking.</h2>
        <p>We encourage students to question AI answers, protect personal information and use technology thoughtfully. Human guidance, discussion and hands-on practice remain central to meaningful learning.</p>
        <img alt="" src="/portal/academy/assistant.svg" />
      </section>
      <section className="page-block about-cta">
        <h2>Start building your future.</h2>
        <p>One concept, one project, one new possibility at a time.</p>
        <button type="button" onClick={onCourses}>Explore Courses</button>
      </section>
    </>
  );
}

const TEACHERS = [
  ['Nova — AI Chatbot', 'AI learning assistant', 'AI + coding support', 'Explains coding concepts, offers hints and suggests practice tasks. Helps you think through a problem while teachers guide deeper learning.', 'Support: Classes 7–10', true],
  ['Alice Morgan', 'Python educator', 'Python fundamentals', 'Makes first steps in Python approachable through short examples, guided exercises and friendly feedback on student programs.', 'Teaching focus: Classes 7–8', false],
  ['Bob Carter', 'Programming & robotics educator', 'Robotics + logic', 'Connects coding with real-world problem solving.', 'Teaching focus: Classes 8–10', false],
  ['Maya Shah', 'Web development educator', 'HTML + CSS', 'Helps learners turn ideas into web pages.', 'Teaching focus: Classes 8–9', false],
  ['Daniel Kim', 'Computational thinking educator', 'Algorithms + Scratch', 'Builds confidence with puzzles, step-by-step algorithms.', 'Teaching focus: Classes 7–8', false],
  ['Priya Nair', 'AI & data literacy educator', 'AI + responsible use', 'Introduces data, machine learning and chatbot concepts.', 'Teaching focus: Classes 9–10', false],
  ['Sofia Martinez', 'Creative coding educator', 'Games + storytelling', 'Combines storytelling, art and code to help students create.', 'Teaching focus: Classes 7–9', false],
  ['James Wilson', 'Projects & assessment educator', 'Projects + feedback', 'Guides students from a project plan to a working solution.', 'Teaching focus: Classes 8–10', false],
];

export function ResourcesPage() {
  return (
    <>
      <section className="page-block guide-hero">
        <p className="crumb">Home &gt; Resources</p>
        <h1>Meet your learning guides</h1>
        <p>Curious minds. Friendly mentors. AI-powered support. Discover the people and tools behind your coding journey.</p>
        <p className="tagline">8 profiles · Classes 7–10</p>
        <Crop style={{ left: 900, top: 40, width: 140, height: 160 }} img={{ w: '1333.33%', h: '759.18%', l: '-10.67%', t: '-613.61%' }} />
      </section>
      <section className="page-block teacher-wrap">
        <h2>Our teachers &amp; AI assistant</h2>
        <p className="center-note">Sample educator profiles — replace with your team’s details.</p>
        <div className="teacher-grid">
          {TEACHERS.map(([name, role, specialty, body, focus, nova]) => (
            <article key={name} className={nova ? 'nova' : ''}>
              {nova ? (
                <Crop style={{ width: 112, height: 112, borderRadius: 14, position: 'relative' }} img={{ w: '1333.33%', h: '759.18%', l: '-10.67%', t: '-613.61%' }} />
              ) : (
                <span className="avatar">{name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>
              )}
              <div>
                <h3>{name}</h3>
                <p>{role}</p>
                <span>{specialty}</span>
              </div>
              <p className="bio">{body}</p>
              <strong>{focus}</strong>
            </article>
          ))}
        </div>
      </section>
      <section className="page-block about-safe">
        <img alt="" src="/portal/academy/faq-robot.png" />
        <h2>AI assistance. Human guidance.</h2>
        <p>Use the chatbot for explanations and practice. Turn to your teachers for deeper guidance.</p>
        <p className="tagline">Never share personal information with a learning chatbot.</p>
      </section>
    </>
  );
}

const FAQ = [
  ['Courses & getting started', [
    ['Who are the courses designed for?', 'Our student courses are organised for Classes 7–10, with a progression from coding foundations to more advanced AI and practical projects.'],
    ['Which topics does each class cover?', 'Class 7: coding foundations. Class 8: programming essentials. Class 9: advanced concepts. Class 10: innovation and AI projects.'],
    ['Do I need coding experience?', 'Start with coding foundations if you are new. Use each course overview to check the skills expected before moving to advanced topics.'],
    ['What is included in Class 8?', 'Python basics, conditions, loops, functions and practical coding projects, plus extension activities in HTML/CSS and simple AI chatbots.'],
  ]],
  ['Learning, assessments & certificates', [
    ['How will I learn and practise?', 'Follow clear explanations, practise in guided activities and apply what you learn in each module.'],
    ['What is a module assessment?', 'A check of what you have learned through quizzes or coding tasks.'],
    ['What projects will I create?', 'Projects vary by course. Class 8 includes a mini text adventure and a calculator for totals and averages.'],
    ['How do I earn an AI course certificate?', 'Complete the required modules, assessments and projects. Check the course page for the certificate steps.'],
  ]],
  ['AI support, teachers & online safety', [
    ['What can the AI chatbot help me with?', 'Ask for explanations, coding hints and practice ideas. Use the assistant to think through a problem.'],
    ['Can AI answers be incorrect?', 'Yes. AI can make mistakes. Check answers against your lessons, teachers and practice.'],
    ['Will I also learn with human teachers?', 'The learning approach combines AI support with teacher guidance, discussion and hands-on practice.'],
    ['How should I protect my privacy?', 'Do not share passwords, contact details or sensitive information with a learning chatbot.'],
  ]],
  ['Accounts, technical help & enrolment', [
    ['How do I create a student account?', 'Choose Sign Up and enter your name, username, email and password.'],
    ['What device or software do I need?', 'A computer with a modern browser and internet access is practical for every class.'],
    ['What are the fees and refund terms?', 'Contact the academy for current course pricing, payment options and refund terms.'],
    ['How do I get help with login or course issues?', 'Use the Contact form, email info@techlearnacademy.ai or call 073-635-5578.'],
  ]],
];

export function FaqPage({ onContact }) {
  return (
    <>
      <section className="page-block guide-hero">
        <p className="crumb">Home &gt; FAQ</p>
        <h1>Frequently asked questions</h1>
        <p>A little clarity goes a long way. Find answers about courses, learning, AI support and your student account.</p>
        <p className="tagline">16 answers · 4 helpful topics · Classes 7–10</p>
        <img className="faq-art" alt="" src="/portal/academy/faq-robot.png" />
      </section>
      {FAQ.map(([title, items]) => (
        <section key={title} className="page-block faq-group">
          <h2>{title}</h2>
          <div className="faq-grid">
            {items.map(([question, answer]) => (
              <article key={question}>
                <h3>{question}</h3>
                <p>{answer}</p>
              </article>
            ))}
          </div>
        </section>
      ))}
      <section className="page-block about-cta">
        <h2>Still have a question?</h2>
        <p>Send a message through the Contact page or reach our team directly.</p>
        <p className="tagline">info@techlearnacademy.ai · 073-635-5578</p>
        <button type="button" onClick={onContact}>Contact</button>
      </section>
    </>
  );
}

export function ContactPage() {
  const [sent, setSent] = useState(false);
  return (
    <section className="page-block contact-page">
      <h2>Contact Information</h2>
      <h2 className="reach">Reach out to Us</h2>
      <Crop src={PIN} style={{ left: 159, top: 145, width: 36, height: 42 }} img={{ w: '3329.31%', h: '937.31%', l: '-517.24%', t: '-231.34%' }} />
      <div className="info-block address">
        <h3>Company Address</h3>
        <p>123 Education Lane,<br />Tech City, CA 90210</p>
      </div>
      <Crop src={PIN} style={{ left: 158, top: 278, width: 37, height: 29 }} img={{ w: '3272.88%', h: '1395.56%', l: '-508.47%', t: '-713.33%' }} />
      <div className="info-block email">
        <h3>Email Id</h3>
        <p>info@techlearnacademy.ai</p>
      </div>
      <Crop src={PIN} style={{ left: 158, top: 373, width: 37, height: 37 }} img={{ w: '3329.31%', h: '1082.76%', l: '-517.24%', t: '-739.66%' }} />
      <div className="info-block phone">
        <h3>Phone Number</h3>
        <p>073-635-5578</p>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); setSent(true); }}>
        <input aria-label="Name" placeholder="Name" required />
        <input aria-label="Phone Number (e.g., optional)" placeholder="Phone Number (e.g., optional)" />
        <textarea aria-label="Your Query or Message" placeholder="Your Query or Message" required />
        <button type="submit">{sent ? 'QUERY RECEIVED' : 'SUBMIT QUERY'}</button>
        {sent && <p className="query-note">Your message stays on this page. Email info@techlearnacademy.ai if you need a reply.</p>}
      </form>
      <Crop style={{ left: 160, top: 459, width: 110, height: 108 }} img={{ w: '1333.33%', h: '759.18%', l: '-10.67%', t: '-613.61%' }} />
    </section>
  );
}

const CLASS_MODULES = [
  {
    title: 'Module 1: Getting Started with Python',
    summary: 'Variables, data types, and simple input/output',
    points: ['Set up Python and run your first program', 'Variables, numbers, strings and booleans', 'Read input and display formatted output', 'Convert data types and fix simple errors'],
    practice: 'Practice: build a personal profile and a simple input-based calculator.',
    teacher: 'Instructor Alice',
    art: { w: '512.82%', h: '587.37%', l: '-48.21%', t: '-262.63%' },
    progress: 47,
  },
  {
    title: 'Module 2: Control Flow and Logic',
    summary: 'If-else statements, loops (for, while), and operators',
    points: ['Arithmetic, comparison and logical operators', 'Make decisions with if, elif and else', 'Repeat tasks with for and while loops', 'Use ranges, counters, break and continue'],
    practice: 'Practice: create a number-guessing game and a traffic-light decision program.',
    teacher: 'Instructor Alice',
    art: { w: '512.82%', h: '587.37%', l: '-153.33%', t: '-262.63%' },
    progress: 22,
  },
  {
    title: 'Module 3: Functions and Reusability',
    summary: 'Creating, calling, and structuring code with functions',
    points: ['Define functions and call them by name', 'Pass inputs using parameters and arguments', 'Return results and understand local scope', 'Break a program into reusable parts'],
    practice: 'Practice: turn your calculator into reusable functions and test different inputs.',
    teacher: 'Instructor Bob',
    art: { w: '673.4%', h: '672.29%', l: '-428.28%', t: '-302.41%' },
    progress: 50,
  },
  {
    title: 'Module 4: Practical Coding Projects',
    summary: 'Building a mini text adventure and a data calculator',
    points: ['Plan a project with steps and pseudocode', 'Combine inputs, conditions and loops', 'Structure your solution with functions', 'Test, debug and explain your final program'],
    practice: 'Projects: a branching text adventure and a calculator for totals and averages.',
    teacher: 'Instructor Alice & Bob',
    art: { w: '671.14%', h: '672.29%', l: '-532.89%', t: '-302.41%' },
    progress: 72,
  },
];

export function ClassEight({ onBoards }) {
  return (
    <>
      <section className="academy-section academy-hero">
        <Crop style={{ left: 0, top: 0, width: 1155, height: 261 }} img={{ w: '173.16%', h: '427.59%', l: '0%', t: '-55.17%' }} />
        <Crop className="academy-cover" style={{ left: 0, top: 0, width: 1155, height: 261 }} img={{ w: '247.22%', h: '610.46%', l: '-145.12%', t: '-99.33%' }} />
        <div className="hero-shade" />
        <h1 className="hero-title">Empowering Next-Gen Innovators:<br />Code, Create, and Explore AI!</h1>
        <p className="hero-sub">Interactive Computer Science &amp; AI<br />courses for classes 7-10.</p>
      </section>
      <section className="page-block class-head">
        <p>Home &gt; Courses &gt; Class 8: Programming Essentials</p>
        <h1>MODULES FOR CLASS 8: PROGRAMMING ESSENTIALS</h1>
        <p>Learn Python step by step, practise your logic, and build projects you can explain.</p>
        <button type="button" className="board-link" onClick={onBoards}>CBSE and ICSE board modules</button>
      </section>
      <section className="page-block module-grid">
        {CLASS_MODULES.map((item) => (
          <article key={item.title}>
            <Crop src={MODULES} style={{ left: 0, top: 0, width: '100%', height: 190 }} img={item.art} />
            <h2>{item.title}</h2>
            <p>{item.summary}</p>
            <h3>WHAT YOU WILL LEARN</h3>
            <ul>{item.points.map((point) => <li key={point}>{point}</li>)}</ul>
            <p className="practice">{item.practice}</p>
            <div className="module-foot">
              <button type="button" onClick={onBoards}>START MODULE</button>
              <div>
                <strong>{item.teacher}</strong>
                <span><i style={{ width: `${item.progress}%` }} /></span>
              </div>
            </div>
          </article>
        ))}
      </section>
      <section className="page-block extensions">
        <h2>EXPLORE WEB &amp; AI</h2>
        <p>Extension topics from the Class 8 overview — put your programming skills into practice.</p>
        <div>
          <article className="ext-ai">
            <h3>Building simple AI chatbots</h3>
            <ul>
              <li>Understand rule-based and AI-powered replies</li>
              <li>Design questions, responses and a conversation flow</li>
              <li>Explore privacy, safe use and chatbot limitations</li>
            </ul>
            <strong>Mini project: create a helpful study-assistant chatbot.</strong>
          </article>
          <article className="ext-web">
            <h3>Web fundamentals: HTML &amp; CSS</h3>
            <ul>
              <li>Structure a page with headings, links and images</li>
              <li>Style colours, spacing and layouts with CSS</li>
              <li>Connect page content and test it in a browser</li>
            </ul>
            <strong>Mini project: build a personal learning portfolio.</strong>
          </article>
        </div>
      </section>
    </>
  );
}
