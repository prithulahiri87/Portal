import { useState } from 'react';

export function formatInr(value) {
  const amount = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value) || 0);
  return `₹ ${amount}`;
}

export function Paragraphs({ text }) {
  const parts = String(text || '').split(/\n+/).map((part) => part.trim()).filter(Boolean);
  return (
    <div className="prose">
      {parts.map((part, index) => <p key={`${index}-${part.slice(0, 24)}`}>{part}</p>)}
    </div>
  );
}

export function CourseCard({ course, onOpen }) {
  return (
    <article className="course-card">
      {course.artworkStyle === 'python' ? (
        <div className="course-python">
          {course.artworkUrl && <img className="asset" alt="" src={course.artworkUrl} width={62} height={62} />}
        </div>
      ) : (
        course.artworkUrl && <img className="course-cover" alt="" src={course.artworkUrl} />
      )}
      <div className="course-body">
        <h3>{course.title}</h3>
        <Paragraphs text={course.summary} />
        <div className="rating">
          <span>★★★★★</span>
          <small>({Number(course.rating).toFixed(1)})</small>
        </div>
        <p className="price">{formatInr(course.priceInr)}</p>
        <div className="meta-row">
          <span className="meta-item">
            <img className="asset" alt="" src="/portal/calendar-days.svg" width={11} height={11} />
            {course.durationWeeks} Weeks
          </span>
          <span className="meta-item">
            <img className="asset" alt="" src="/portal/users.svg" width={11} height={11} />
            {course.learnerLabel}
          </span>
          <span className="meta-item">
            <img className="asset" alt="" src="/portal/clock.svg" width={11} height={11} />
            {course.studyHours} Hours
          </span>
        </div>
        <button type="button" className="view-course" onClick={() => onOpen(course.slug)}>View Course →</button>
      </div>
    </article>
  );
}

export function ClassCard({ item, onOpen }) {
  return (
    <button type="button" className="class-card" onClick={() => onOpen(item.grade)}>
      <span className="class-grade">{item.grade}</span>
      <strong>{item.verb}</strong>
      <span>{item.summary}</span>
      <small>{item.annualHours} hours a year</small>
    </button>
  );
}

export function HomePage({ home, courses, classes = [], heading, query, onQuery, onSearch, onCategory, onOpenCourse, onOpenClass, onStart }) {
  const terms = home.search?.extra?.terms || [];
  return (
    <>
      <section className="portal-hero">
        <img className="hero-net asset" alt="" src="/portal/connected-intelligence.svg" width={1440} height={150} />
        <h1>
          {String(home.hero?.title || '').split('\n').map((line) => (
            <span key={line} className="hero-line">{line}</span>
          ))}
        </h1>
        <p>{home.hero?.body}</p>
        <div className="hero-actions">
          <button type="button" className="portal-pill wide" onClick={() => document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' })}>
            {home.hero?.extra?.primary || 'Explore Courses'}
          </button>
          <button type="button" className="portal-pill ghost" onClick={onStart}>
            {home.hero?.extra?.secondary || 'Start Learning'}
          </button>
        </div>
      </section>
      <section className="discover">
        <aside className="about-card" id="about">
          <div className="block">
            <h2>{home.about?.title}</h2>
            <Paragraphs text={home.about?.body} />
          </div>
          <div className="block">
            <h2>{home.vision?.title}</h2>
            <Paragraphs text={home.vision?.body} />
          </div>
        </aside>
        <div className="catalog" id="courses">
          <form className="search-form" onSubmit={onSearch}>
            <input
              aria-label={home.search?.title || 'Search courses'}
              placeholder={home.search?.title || 'What do you want to learn?'}
              value={query}
              onChange={(event) => onQuery(event.target.value)}
            />
            <button className="search-go" type="submit" aria-label="Search">
              <img className="asset" alt="" src="/portal/search.svg" width={22} height={22} />
            </button>
          </form>
          <div className="chip-row">
            <strong>{classes.length ? 'Select a class:' : (home.search?.extra?.label || 'Explore:')}</strong>
            {classes.length ? classes.map((item) => (
              <button key={item.grade} type="button" onClick={() => onOpenClass(item.grade)}>
                Class {item.grade}
              </button>
            )) : terms.map((term) => (
              <button key={term} type="button" className={query === term ? 'on' : ''} onClick={() => onQuery(term, true)}>
                {term}
              </button>
            ))}
          </div>
          <h2>{classes.length ? 'Class-wise learning progression' : heading}</h2>
          {classes.length > 0 ? (
            <div className="class-grid">
              {classes.map((item) => <ClassCard key={item.grade} item={item} onOpen={onOpenClass} />)}
            </div>
          ) : (
            <>
              {courses.length === 0 && <p>No courses match that search yet.</p>}
              <div className="course-grid">
                {courses.map((course) => <CourseCard key={course.id} course={course} onOpen={onOpenCourse} />)}
              </div>
            </>
          )}
          {classes.length === 0 && (
            <div className="category-block">
              <h2>Course Categories</h2>
              <div className="category-grid">
                {(home.categories || []).map((category) => (
                  <button key={category.id} type="button" onClick={() => onCategory(category.linkSlug)}>
                    {category.imageUrl && <img className="asset" alt="" src={category.imageUrl} width={44} height={44} />}
                    {category.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
      <section className="band">
        <div className="band-inner">
          <h2>{home.featuresHeading?.title}</h2>
          <div className="feature-grid">
            {(home.features || []).map((feature) => (
              <article key={feature.id}>
                <div className="icon-tile">
                  {feature.imageUrl && <img className="asset" alt="" src={feature.imageUrl} width={40} height={40} />}
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="band mint">
        <div className="band-inner">
          <h2>{home.storiesHeading?.title}</h2>
          {home.storiesHeading?.subtitle && <p className="band-note">{home.storiesHeading.subtitle}</p>}
          <div className="story-grid">
            {(home.stories || []).map((story) => (
              <article key={story.id} className="story-card">
                <div className="person">
                  {story.imageUrl && <img className="asset" alt="" src={story.imageUrl} width={48} height={48} />}
                  <div>
                    <strong>{story.title}</strong>
                    <small>{story.subtitle}</small>
                  </div>
                </div>
                <p>{story.body}</p>
                <div className="stars">★★★★★</div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="band" id="faq">
        <div className="band-inner">
          <h2>Frequently Asked Questions</h2>
          <FaqList faqs={home.faqs || []} />
        </div>
      </section>
    </>
  );
}

function FaqList({ faqs }) {
  const [open, setOpen] = useState(faqs[0]?.id || null);
  return (
    <div className="faq-list">
      {faqs.map((faq) => {
        const isOpen = open === faq.id;
        return (
          <div className="faq-item" key={faq.id}>
            <button type="button" className="faq-q" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : faq.id)}>
              <span>{faq.title}</span>
              <span className={isOpen ? 'faq-mark open' : 'faq-mark'}>{isOpen ? '−' : '+'}</span>
            </button>
            {isOpen && <Paragraphs text={faq.body} />}
          </div>
        );
      })}
      <div className="rule" />
    </div>
  );
}
