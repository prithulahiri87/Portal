import { useEffect, useState } from 'react';

const SPRITE = '/portal/academy/sprite.png';

export function Crop({ className, style, img, src = SPRITE }) {
  return (
    <div className={`crop ${className || ''}`} style={style}>
      <img alt="" src={src} style={{ width: img.w, height: img.h, left: img.l, top: img.t }} />
    </div>
  );
}

const CLASSES = [
  {
    grade: 7,
    className: 'tile-7',
    line1: 'Class 7: Coding',
    line2: 'Foundations',
    body: ['Intro to Algorithms,', 'Scratch-programming,', 'Internet safety.'],
    art: { w: '1052.63%', h: '1312.94%', l: '-99.47%', t: '-578.82%' },
    face: { w: '5714.29%', h: '3188.57%', l: '-942.86%', t: '-1948.57%' },
    faceLeft: 141,
  },
  {
    grade: 8,
    className: 'tile-8',
    line1: 'Class 8: Programming',
    line2: 'Essentials',
    body: ['Intro to Python, Web', '(HTML/GSS), Building simple', 'AI chethots.'],
    art: { w: '1052.63%', h: '1312.94%', l: '-207.37%', t: '-578.82%' },
    face: { w: '5714.29%', h: '3188.57%', l: '-1525.71%', t: '-1948.57%' },
    faceLeft: 140,
  },
  {
    grade: 9,
    className: 'tile-9',
    line1: 'Class 9: Advanced',
    line2: 'Concepts',
    body: ['Python,Bote Structures,', 'App development, Machine', 'Learning basics.'],
    art: { w: '1052.63%', h: '1312.94%', l: '-315.26%', t: '-578.82%' },
    face: { w: '5714.29%', h: '3188.57%', l: '-2111.43%', t: '-1948.57%' },
    faceLeft: 140,
  },
  {
    grade: 10,
    className: 'tile-10',
    line1: 'Class 10: Innovation',
    line2: '& AI Projects',
    body: ['AIB kies, Advanced MI,', 'Projects, Game development,', 'preparing for contests.'],
    art: { w: '1052.63%', h: '1312.94%', l: '-423.16%', t: '-578.82%' },
    face: { w: '5714.29%', h: '3188.57%', l: '-2694.29%', t: '-1948.57%' },
    faceLeft: 139,
  },
];

function studentInitials(student) {
  const first = String(student.firstName || '').trim();
  const last = String(student.lastName || '').trim();
  const firstLetter = first.charAt(0);
  const lastLetter = last && last.toLowerCase() !== first.toLowerCase() ? last.charAt(0) : '';
  return (firstLetter + lastLetter).toUpperCase() || 'S';
}

export function AcademyNav({ student, selected = 'home', onHome, onCourses, onAbout, onResources, onFaq, onContact, onCrm, onLogin, onSignup, onLogout, onProfile }) {
  const [searching, setSearching] = useState(false);
  const [accountMenu, setAccountMenu] = useState(false);

  useEffect(() => {
    if (!accountMenu) return undefined;
    function close(event) {
      if (!event.target.closest('.nav-student')) setAccountMenu(false);
    }
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [accountMenu]);
  return (
    <header className="academy-section academy-nav">
      <Crop style={{ left: 48, top: 7, width: 35, height: 43 }} img={{ w: '5714.29%', h: '2595.35%', l: '-137.14%', t: '-220.93%' }} />
      <button type="button" className="academy-brand" onClick={onHome}>TechLearn Academy:</button>
      <button type="button" className={selected === 'home' ? 'academy-home-pill nav-home' : 'academy-hit nav-home'} onClick={onHome}>Home</button>
      <button type="button" className={selected === 'courses' ? 'academy-home-pill nav-courses-on' : 'academy-hit nav-courses'} onClick={onCourses}>Courses</button>
      <span className="nav-caret" aria-hidden="true">⌄</span>
      <button type="button" className={selected === 'about' ? 'academy-home-pill nav-about-on' : 'academy-hit nav-about'} onClick={onAbout}>About Us</button>
      <button type="button" className={selected === 'resources' ? 'academy-home-pill nav-resources-on' : 'academy-hit nav-resources'} onClick={onResources}>Resources</button>
      <button type="button" className={selected === 'faq' ? 'academy-home-pill nav-faq-on' : 'academy-hit nav-faq'} onClick={onFaq}>FAQ</button>
      <button type="button" className={selected === 'contact' ? 'academy-home-pill nav-contact-on' : 'academy-hit nav-contact'} onClick={onContact}>Contact</button>
      <button type="button" className={selected === 'crm' ? 'academy-home-pill nav-crm-on' : 'academy-hit nav-crm'} onClick={onCrm}>CRM</button>
      <button type="button" className="nav-search" aria-label="Search" onClick={() => setSearching((open) => !open)}>
        <Crop style={{ inset: 0 }} img={{ w: '10000%', h: '5072.73%', l: '-5215%', t: '-486.36%' }} />
      </button>
      {searching && (
        <input className="academy-search" aria-label="Search classes" placeholder="Search classes" onKeyDown={(event) => {
          if (event.key === 'Enter') onCourses();
        }} />
      )}
      {student ? (
        <div className="nav-student">
          <button type="button" className="nav-student-toggle" aria-expanded={accountMenu} onClick={() => setAccountMenu((open) => !open)}>
            <span className="nav-student-name">{student.firstName} {student.lastName}</span>
            {student.hasPhoto ? (
              <img className="nav-student-photo" alt="" src={`/api/portal/me/photo?v=${encodeURIComponent(student.updatedAt || '')}`} />
            ) : (
              <span className="nav-student-photo" aria-hidden="true">{studentInitials(student)}</span>
            )}
          </button>
          {accountMenu && (
            <div className="nav-menu">
              <button type="button" onClick={() => { setAccountMenu(false); onProfile(); }}>Profile</button>
              <button type="button" onClick={() => { setAccountMenu(false); onLogout(); }}>Log Out</button>
            </div>
          )}
        </div>
      ) : (
        <>
          <button type="button" className="nav-login" onClick={onLogin}>Log In</button>
          <button type="button" className="nav-signup" onClick={onSignup}>Sign Up</button>
        </>
      )}
    </header>
  );
}

export function AcademyHome({ onOpenClass }) {
  return (
    <>
      <section className="academy-section academy-hero">
        <Crop style={{ left: 0, top: 0, width: 1155, height: 261 }} img={{ w: '173.16%', h: '427.59%', l: '0%', t: '-55.17%' }} />
        <Crop className="academy-cover" style={{ left: 0, top: 0, width: 1155, height: 261 }} img={{ w: '247.22%', h: '610.46%', l: '-145.12%', t: '-99.33%' }} />
        <div className="hero-shade" />
        <h1 className="hero-title">Empowering Next-Gen Innovators:<br />Code, Create, and Explore AI!</h1>
        <p className="hero-sub">Interactive Computer Science &amp; AI<br />courses for classes 7-10.</p>
      </section>
      <section className="academy-section academy-journey" id="courses">
        <Crop style={{ left: 76, top: 40, width: 112, height: 314 }} img={{ w: '1785.71%', h: '355.41%', l: '-67.86%', t: '-141.72%' }} />
        <Crop style={{ left: 997, top: 22, width: 72, height: 323 }} img={{ w: '2777.78%', h: '345.51%', l: '-1384.72%', t: '-132.2%' }} />
        <h2 className="journey-title">YOUR LEARNING JOURNEY: CLASS-WISE PROGRESS</h2>
        <div className="journey-line" />
        {CLASSES.map((item) => (
          <button key={item.grade} type="button" className={`class-tile ${item.className}`} onClick={() => onOpenClass(item.grade)}>
            <Crop style={{ left: 0, top: 0, width: 190, height: 85 }} img={item.art} />
            <h3>{item.line1}<br />{item.line2}</h3>
            <p>{item.body.map((line) => <span key={line}>{line}<br /></span>)}</p>
            <Crop style={{ left: item.faceLeft, top: 190, width: 35, height: 35, borderRadius: 18 }} img={item.face} />
          </button>
        ))}
      </section>
      <section className="academy-section academy-about" id="about">
        <h2 className="about-title">About Us</h2>
        <p className="about-copy about-a">We are building an AI focused learning platform designed to help students, graduates, and working professionals become confident and capable in the age of Artificial intelligence. Our goal is to make AI education simple, practical, structured, and accessible to learners from different academis and professional backgrounds.</p>
        <p className="about-copy about-b">We believe that learning AI should go beyond watching videos or reading theory. Learners should understand concepts clearly, practice them in guided labs, work on real-world use cases, and build skills that skit that can be applied in education, careers, and the workplace.</p>
        <p className="vision-title">Our Vision</p>
        <p className="about-copy about-c">Our vision is to make practical AI education accessible to everyone and help create an AI-ready generation. We envision a future where every student understands the fundamentals of Artificial intelligence, every graduate has the opportunity to develop industry-relevant AI skills, and every working professional can confidently use AI to improve productivity, solve problems, and advance their career.</p>
        <Crop style={{ left: 16, top: 140, width: 150, height: 147 }} img={{ w: '1333.33%', h: '759.18%', l: '-10.67%', t: '-613.61%' }} />
        <Crop style={{ left: 1015, top: 132, width: 140, height: 185 }} img={{ w: '1428.57%', h: '603.24%', l: '-725%', t: '-483.24%' }} />
      </section>
      <section className="academy-section academy-why" id="resources">
        <h2 className="why-title">Why TechLearn Academy:</h2>
        <p className="why-lead">We are building on-technology learning possibilities and potential as a truly enriching academy, and working<br />professionals become familiar and capable in the world of intelligence.</p>
        <Crop style={{ left: 160, top: 168, width: 60, height: 63 }} img={{ w: '4761.9%', h: '2536.36%', l: '-3061.9%', t: '-1202.27%' }} />
        <h3 className="why-name why-a">Practical Learning</h3>
        <p className="why-copy why-at">Practical learning and plays the expert exploration<br />and beyond textbook illustrations and learns in the age of<br />artificial intelligence.</p>
        <Crop style={{ left: 601, top: 168, width: 60, height: 63 }} img={{ w: '4761.9%', h: '2536.36%', l: '-3797.62%', t: '-1202.27%' }} />
        <h3 className="why-name why-b">Interactive exercises</h3>
        <p className="why-copy why-bt">Interactive education, students learning to<br />innovative projects, handcrafts in AI learning and<br />interacting confidently.</p>
        <Crop style={{ left: 160, top: 286, width: 60, height: 63 }} img={{ w: '4761.9%', h: '2536.36%', l: '-3061.9%', t: '-1388.64%' }} />
        <h3 className="why-name why-c">Expert guidance</h3>
        <p className="why-copy why-ct">Expert graduates and guided ideas to create<br />knowledge ambitions and grow expertise and practical<br />maintenance.</p>
        <Crop style={{ left: 601, top: 286, width: 60, height: 63 }} img={{ w: '4761.9%', h: '2536.36%', l: '-3797.62%', t: '-1388.64%' }} />
        <h3 className="why-name why-d">Project-based approachs</h3>
        <p className="why-copy why-dt">Project-based applied learning and illustrations to<br />activities and opportunities and programs on and<br />project-based approaches.</p>
        <img className="why-mark why-e-icon" alt="" src="/portal/academy/assistant.svg" width="91" height="95" />
        <h3 className="why-name why-e">AI powered chatbot</h3>
        <p className="why-copy why-et">Ask for explanations, coding hints,<br />and practice ideas while you work<br />through a module.</p>
        <img className="why-mark why-f-icon" alt="" src="/portal/academy/why-assessment.svg" width="60" height="63" />
        <h3 className="why-name why-f">Each Module assessment</h3>
        <p className="why-copy why-ft">A check of what you have learned<br />through quizzes or coding tasks<br />at the end of each module.</p>
        <img className="why-mark why-g-icon" alt="" src="/portal/academy/why-certificate.svg" width="60" height="63" />
        <h3 className="why-name why-g">AI certification</h3>
        <p className="why-copy why-gt">Complete the modules, assessments,<br />and projects to earn your AI<br />course certificate.</p>
        <img className="why-mark why-h-icon" alt="" src="/portal/academy/why-lab.svg" width="60" height="63" />
        <h3 className="why-name why-h">Lab for each Modules</h3>
        <p className="why-copy why-ht">A lab with every module, where you<br />try the lesson, run the steps, and<br />keep what you build.</p>
      </section>
      <section className="academy-section academy-people" id="faq">
        <h2 className="people-title">Why people Choose TechLearn Academy:</h2>
        <article className="story story-1">
          <h3>Testimonials</h3>
          <p className="quote">“The is a joy with fun and hyperactive by learning practicals that reveal in the era possibilities to watch each new range of future so adapt our reasoned joy in their next new concept.”</p>
          <Crop style={{ left: 11, top: 104, width: 29, height: 29, borderRadius: 14 }} img={{ w: '10000%', h: '5580%', l: '-6470%', t: '-4175%' }} />
          <p className="who">TechLearn Academy:</p>
          <p className="role">Connected</p>
        </article>
        <article className="story story-2">
          <h3>Students to funduns</h3>
          <p className="quote">Our excellent skill for every student who explores to transform success and who learns to build practical projects and use new design concepts.</p>
          <Crop style={{ left: 11, top: 104, width: 29, height: 29, borderRadius: 14 }} img={{ w: '10000%', h: '5580%', l: '-7460%', t: '-4175%' }} />
          <p className="who">Vśrāfa</p>
          <p className="role">Prominent</p>
        </article>
        <article className="story story-3">
          <h3>Future development</h3>
          <p className="quote">We realize creativity and acknowledge students with new ideas and the new activity by transforming errors and human barriers and desire.</p>
          <Crop style={{ left: 11, top: 104, width: 29, height: 29, borderRadius: 14 }} img={{ w: '10000%', h: '5580%', l: '-8450%', t: '-4175%' }} />
          <p className="who">Ualld</p>
          <p className="role">Friendly</p>
        </article>
        <article className="story story-short story-1">
          <h3>Future readiness</h3>
          <p className="quote">We create opportunities to explore the possibilities of your business and future.</p>
        </article>
        <article className="story story-short story-2">
          <h3>Future readiness</h3>
          <p className="quote">Deep learning using tools online helps us confidently build useful classes and knowledge.</p>
        </article>
        <article className="story story-short story-3">
          <h3>Skill development</h3>
          <p className="quote">Challenge expanding knowledge towards and continuing with new learning resources.</p>
        </article>
      </section>
    </>
  );
}

export function AcademyFooter({ compact = false, onHome, onCourses, onAbout, onResources, onContact }) {
  const [sent, setSent] = useState(false);
  return (
    <footer className={`academy-section academy-footer${compact ? ' home-foot' : ''}`} id="contact">
      <h2 className="foot-title foot-quick">Quick links</h2>
      <div className="foot-links" style={{ left: 160 }}>
        <button type="button" onClick={onHome}>Home</button>
        <button type="button" onClick={onCourses}>Courses</button>
        <button type="button" onClick={onAbout}>About Us</button>
      </div>
      <div className="foot-links foot-more">
        <button type="button" onClick={onAbout}>About Us</button>
        <button type="button" onClick={onResources}>Resources</button>
        <button type="button" onClick={onContact}>Contact</button>
      </div>
      <h2 className="foot-title foot-sub">Subscribe for updates</h2>
      <form onSubmit={(event) => { event.preventDefault(); setSent(true); }}>
        <input className="foot-field" type="email" required aria-label="Email address" placeholder="Email address" />
        <button className="foot-send" type="submit" aria-label={sent ? 'Subscribed' : 'Subscribe'}>
          <Crop style={{ left: 18, top: 9, width: 29, height: 29 }} img={{ w: '10000%', h: '5580%', l: '-8315%', t: '-5015%' }} />
        </button>
      </form>
      <h2 className="foot-title foot-contact">Contact</h2>
      <Crop style={{ left: 804, top: 61, width: 23, height: 23 }} img={{ w: '12500%', h: '6975%', l: '-10856.25%', t: '-6218.75%' }} />
      <p className="foot-phone">073-635-5578</p>
      <Crop style={{ left: 804, top: 91, width: 23, height: 23 }} img={{ w: '12500%', h: '6975%', l: '-10856.25%', t: '-6350%' }} />
      <p className="foot-mail">info@techlearnacademy.ai</p>
      {!compact && (
        <>
          <p className="foot-connect">Connect with us</p>
          <a className="social-btn social-fb" href="https://www.facebook.com" target="_blank" rel="noopener noreferrer"><img alt="" src="/portal/academy/facebook.svg" width="22" height="22" />Facebook</a>
          <a className="social-btn social-li" href="https://www.linkedin.com" target="_blank" rel="noopener noreferrer"><img alt="" src="/portal/academy/linkedin.svg" width="22" height="22" />LinkedIn</a>
          <a className="social-btn social-go" href="https://www.google.com" target="_blank" rel="noopener noreferrer"><img alt="" src="/portal/academy/google.svg" width="22" height="22" />Google</a>
        </>
      )}
      <div className="foot-bar"><p>Access us info@techlearnacademy.ai</p></div>
    </footer>
  );
}
