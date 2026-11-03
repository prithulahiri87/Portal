import { pool } from './db.js';

const CLASSES = [
  {
    grade: 7,
    verb: 'Explore',
    summary: 'Understand computers and AI',
    goal: 'Students understand basic computing concepts, develop logical thinking and recognize how AI works in everyday applications.',
    hours: '80–100',
    project: 'Build a simple AI-powered classification demonstration or interactive educational quiz.',
  },
  {
    grade: 8,
    verb: 'Create',
    summary: 'Use data and build simple projects',
    goal: 'Students progress from understanding technology to creating basic programs, interpreting data and designing a simple AI solution.',
    hours: '100–120',
    project: 'Create a basic no-code image classifier, demonstrate its predictions and document when it makes mistakes.',
  },
  {
    grade: 9,
    verb: 'Code',
    summary: 'Python or Java and AI concepts',
    goal: 'Students become comfortable writing code and understanding the methods used to build intelligent applications.',
    hours: '120–140',
    project: 'Build a Python-based student-help application, such as a rule-based FAQ assistant enhanced with a carefully supervised AI feature.',
  },
  {
    grade: 10,
    verb: 'Build',
    summary: 'Apply and evaluate solutions',
    goal: 'Students learn to evaluate AI systems, apply more advanced programming concepts and complete a meaningful final project.',
    hours: '140–160',
    project: 'Create a small document-based study assistant that answers questions from teacher-approved learning materials, cites the source and identifies unanswered questions.',
  },
];

const CBSE = {
  7: {
    'Computer Science': [
      ['Large Numbers Around Us', 'Large numbers, comparison, numerical patterns', 'Analyze structured information and solve problems'],
      ['Arithmetic Expressions', 'Operations, expressions, order of calculations', 'Follow rules and step-by-step procedures'],
      ['A Peek Beyond the Point', 'Decimal numbers, logical reasoning', 'Recognize numerical relationships'],
      ['Expressions Using Letter-Numbers', 'Variables, expressions, pattern rules', 'Understand variable-based logic'],
      ['Parallel and Intersecting Lines', 'Spatial relationships, geometry', 'Develop visual and abstract reasoning'],
      ['Number Play', 'Numerical puzzles, constraints', 'Solve problems using multiple rules'],
      ['A Tale of Three Intersecting Lines', 'Geometric and logical relationships', 'Analyze interconnected conditions'],
      ['Working with Fractions', 'Fractions, transformations', 'Break complex tasks into smaller parts'],
    ],
    'Artificial Intelligence': [
      ['AI Domains and Applications', 'Data Science, Computer Vision, NLP, prediction', 'Identify different AI technologies'],
      ['AI in Industries', 'Healthcare, education, transport, communication', 'Understand real-world AI uses'],
      ['Data Visualization and Analysis', 'Collecting data, charts, interpreting results', 'Find patterns in small datasets'],
      ['Ethics and AI Bias Awareness', 'Fairness, bias, privacy, digital citizenship', 'Recognize responsible and irresponsible AI use'],
    ],
  },
  8: {
    'Computer Science': [
      ['A Square and a Cube', 'Squares, cubes and spatial reasoning', 'Analyze relationships between shapes and numbers'],
      ['Power Play', 'Powers, numerical rules', 'Understand patterns and transformations'],
      ['A Story of Numbers', 'Number systems and mathematical representations', 'Apply structured numerical reasoning'],
      ['Quadrilaterals', 'Shapes and geometric relationships', 'Solve visual problems'],
      ['Number Play', 'Patterns, rules, constraints', 'Apply algorithmic reasoning'],
      ['We Distribute Yet Things Multiply', 'Distribution, mathematical logic', 'Break problems into steps'],
      ['Proportional Reasoning', 'Ratios, comparisons, structured reasoning', 'Evaluate relationships'],
    ],
    'Artificial Intelligence': [
      ['AI Project Lifecycle', 'Define problems, collect data, test tools, improve', 'Plan an AI project'],
      ['AI and Its Applications', 'AI systems in everyday life and industry', 'Explain benefits and limitations'],
      ['Data and Fairness in AI', 'Datasets, bias, representation', 'Identify unfair data and outcomes'],
      ['Ethics and Responsible AI', 'Privacy, accountability and human oversight', 'Assess AI risks'],
    ],
  },
  9: {
    'Computer Science': [
      ['Computer Fundamentals', 'Computer Applications pathway: hardware, software and digital systems', 'Explain how a computer system is organized'],
      ['Digital Systems', 'Digital representation and everyday computer systems', 'Describe how digital systems store and process information'],
      ['Cyber Safety', 'Safe computer use and online responsibility', 'Apply cyber-safety practices'],
      ['Office Productivity Tools', 'Documents, spreadsheets and presentations', 'Complete a small office-productivity task'],
      ['Employability Skills', 'Communication, self-management, ICT, entrepreneurial and green skills', 'Connect computing work with workplace skills'],
    ],
    'Artificial Intelligence': [
      ['AI Reflection, Project Cycle and Ethics', 'Three AI domains, problem scoping, data acquisition, exploration, modelling, evaluation, AI ethics', 'Define an AI problem'],
      ['Data Literacy', 'Data collection, organization, cleaning, visualization, interpreting datasets', 'Analyze a small dataset'],
      ['Math for AI', 'Statistics, mean, median, mode, probability', 'Calculate descriptive statistics'],
      ['Introduction to Generative AI', 'Generative versus other AI, AI-generated content, uses, limitations, responsible use', 'Evaluate generated content'],
      ['Introduction to Python', 'Variables, data types, operators, conditions, lists, basic input and output', 'Write introductory Python programs'],
    ],
  },
  10: {
    'Computer Science': [
      ['Advanced Python', 'Python programming and data-handling skills for AI', 'Complete practical programming tasks'],
      ['Employability Skills II', 'Communication, self-management, ICT, entrepreneurship and green skills', 'Apply workplace skills to a computing project'],
      ['Practical Assessment', 'Hands-on programming and data tasks', 'Demonstrate the practical work for the year'],
      ['Project Assessment', 'Planning, building and presenting a computing project', 'Present a finished project'],
    ],
    'Artificial Intelligence': [
      ['Revisiting AI Project Cycle and Ethical Frameworks', 'Problem scoping, AI domains, responsible AI and ethical frameworks', 'Define a real-world AI problem'],
      ['Advanced Concepts of Modelling in AI', 'AI versus ML versus Deep Learning, supervised, unsupervised and reinforcement learning', 'Compare learning approaches'],
      ['Evaluating Models', 'Accuracy, prediction errors, evaluation concepts and metrics', 'Evaluate classifier predictions'],
      ['Statistical Data', 'Data analysis, interpretation and practical statistics', 'Analyze datasets'],
      ['Computer Vision', 'Digital images, pixels, image processing and recognition concepts', 'Demonstrate image classification'],
      ['Natural Language Processing', 'Text processing, language applications, NLP techniques', 'Build a basic text-analysis activity'],
    ],
  },
};

const ICSE = {
  7: {
    'Computer Science': [
      ['Computer Fundamentals', 'Hardware, software, CPU, RAM, storage, input and output', 'Identify computer components'],
      ['Operating Systems', 'Windows, files, folders, file types', 'Organize a digital folder structure'],
      ['Number Systems', 'Binary, decimal, basic conversion', 'Convert simple binary numbers'],
      ['Spreadsheets', 'Cells, rows, columns, formulas, charts', 'Create a student marksheet'],
      ['Introduction to Algorithms', 'Sequence, loops, conditions, flowcharts', 'Draw a traffic-light algorithm'],
      ['Programming Fundamentals', 'Variables, basic Scratch or Python concepts', 'Build a simple quiz'],
      ['Internet and Networking', 'Internet, browser, search, email', 'Research safely online'],
      ['Cybersecurity', 'Passwords, phishing, privacy', 'Identify unsafe messages'],
      ['Digital Creativity', 'Presentations, graphics, multimedia', 'Create a digital presentation'],
    ],
    'Artificial Intelligence': [
      ['Introduction to Artificial Intelligence', 'AI versus traditional programming, machines versus human intelligence, voice assistants, recommendation systems and maps', 'Identify 10 AI and non-AI applications', 'enrichment'],
      ['Computational Thinking and Coding', 'Algorithms, decomposition, pattern recognition, abstraction, conditions and loops', 'Build a rule-based chatbot using Scratch', 'enrichment'],
      ['Data for AI', 'Data collection, tabular data, classification, basic statistics and visualization', 'Analyze classmates\' favourite sports using anonymized data', 'enrichment'],
      ['Introduction to Machine Learning', 'Training examples, labels, predictions, image recognition and mistakes made by AI', 'Train an image classifier with a supervised no-code tool', 'enrichment'],
      ['Generative AI and Responsible Use', 'Text-generation tools, simple prompts, checking AI answers, hallucinations, consent and avoiding personal-data sharing', 'Compare an AI-generated answer with a school textbook', 'enrichment'],
    ],
  },
  8: {
    'Computer Science': [
      ['Computer Architecture', 'CPU, memory, hardware, software', 'Understand the processing cycle'],
      ['Number Systems', 'Decimal, binary, hexadecimal', 'Perform basic conversions'],
      ['Advanced Spreadsheets', 'Functions, formulas, sorting, charting', 'Build a marks and attendance analyzer'],
      ['Programming Logic', 'Algorithms, flowcharts, pseudocode', 'Solve logical problems'],
      ['Introduction to Java', 'Variables, data types, operators, input and output', 'Write simple Java programs'],
      ['Decision Making', 'if, else, nested conditions', 'Build grade-calculation logic'],
      ['Iteration', 'for and while loops', 'Generate multiplication tables'],
      ['Databases', 'Tables, records, fields, basic queries', 'Design a library record system'],
      ['Computer Networks', 'LAN, WAN, internet protocols', 'Explain network connectivity'],
      ['Internet Safety', 'Malware, privacy, online threats', 'Prepare a cyber-safety guide'],
    ],
    'Artificial Intelligence': [
      ['AI Project Cycle', 'Identify a problem, gather data, experiment, evaluate, improve', 'Plan a school waste-management solution', 'enrichment'],
      ['Machine Learning Basics', 'Training data, testing data, labels and predictions', 'Train a simple sound classifier', 'enrichment'],
      ['Classification and Regression', 'Predict categories versus numerical values', 'Classify sports equipment and predict simple numerical trends', 'enrichment'],
      ['Computer Vision', 'Pixels, image data, image recognition', 'Identify two categories of objects', 'enrichment'],
      ['Natural Language Processing', 'Text, words, sentiment, language understanding', 'Create a keyword-based feedback analyzer', 'enrichment'],
      ['Python Foundations', 'Variables, input and output, conditions, loops, lists', 'Build a Python quiz or calculator', 'enrichment'],
      ['Prompt Engineering', 'Clear instructions, context, examples, output formatting', 'Compare weak and strong prompts', 'enrichment'],
      ['Ethical AI', 'Bias, fairness, misinformation, privacy', 'Audit an AI tool with a checklist', 'enrichment'],
    ],
  },
  9: {
    'Computer Science': [
      ['Object-Oriented Programming', 'Objects, classes, abstraction, encapsulation', 'Understand the OOP approach'],
      ['Java Fundamentals', 'Java structure, program execution, classes', 'Write Java programs'],
      ['Data Types and Variables', 'Primitive types, literals, variables', 'Store and manipulate data'],
      ['Operators', 'Arithmetic, relational, logical, assignment', 'Build expressions'],
      ['Input in Java', 'Input techniques, Scanner class', 'Accept user inputs'],
      ['Mathematical Functions', 'Standard mathematical operations and library methods', 'Solve calculations'],
      ['Conditional Statements', 'if, if-else, nested conditions, switch', 'Make decisions in programs'],
      ['Iterative Constructs', 'for, while, do-while', 'Solve repetitive tasks'],
      ['Nested Loops', 'Number patterns, star patterns', 'Develop more complex logic'],
      ['Computing Ethics', 'Safe, responsible computer use', 'Understand technology responsibilities'],
    ],
    'Artificial Intelligence': [
      ['Python for AI', 'Lists, dictionaries, strings, functions, loops and basic data processing', 'Create a Python student-performance analyzer', 'enrichment'],
      ['Introduction to Machine Learning', 'Supervised versus unsupervised learning, features, labels, training, testing and simple classification', 'Train a simple classifier using a prepared dataset', 'enrichment'],
      ['Generative AI and LLM Foundations', 'Tokens, prompts, context, model outputs, hallucinations, limitations and factual verification', 'Evaluate an educational chatbot using a test set of questions', 'enrichment'],
      ['Data Science and Visualization', 'CSV files, data cleaning, spreadsheets, charts and introductory Python data libraries', 'Visualize anonymized school survey data', 'enrichment'],
      ['Responsible AI and Project Design', 'Bias, privacy, consent, evaluation, explainability and the limits of automation', 'Develop an ethical-risk checklist for a student-facing AI application', 'enrichment'],
    ],
  },
  10: {
    'Computer Science': [
      ['Java Revision', 'Data types, operators, conditions and loops', 'Solve integrated programming problems'],
      ['Classes and Objects', 'Object creation, state, behavior', 'Create a Student class'],
      ['User-Defined Methods', 'Parameters, return values, method calling', 'Build reusable utility methods'],
      ['Constructors', 'Initialization and constructor overloading', 'Initialize objects'],
      ['Method Overloading', 'Same method name with different parameter lists', 'Create multiple calculation methods'],
      ['Library Classes', 'String processing and standard Java classes', 'Build a text analyzer'],
      ['Encapsulation', 'Fields, methods, access concepts', 'Design a simple account object'],
      ['Arrays', 'One-dimensional and two-dimensional arrays', 'Analyze marks and matrices'],
      ['Searching and Sorting', 'Linear search, binary search, basic sorting', 'Search a student database stored in arrays'],
      ['String Handling', 'Character analysis, string methods, transformations', 'Build a word-processing program'],
    ],
    'Artificial Intelligence': [
      ['Python for Data Science', 'Functions, files, lists, dictionaries, Pandas basics', 'Clean and explore a CSV', 'enrichment'],
      ['Machine Learning', 'Classification, regression, clustering', 'Train a basic predictive model', 'enrichment'],
      ['Model Evaluation', 'Train and test split, confusion matrix, accuracy, precision and recall', 'Compare model predictions', 'enrichment'],
      ['NLP', 'Tokenization, text classification, sentiment analysis', 'Analyze anonymized feedback', 'enrichment'],
      ['Computer Vision', 'Images, pixels, labels and classifiers', 'Train an image-recognition model', 'enrichment'],
      ['Generative AI', 'LLM fundamentals, prompting, context, verification', 'Create a supervised study assistant', 'enrichment'],
      ['Introduction to RAG', 'Documents, retrieval, grounded answers, citations', 'Prototype a document question-and-answer system', 'enrichment'],
      ['AI Agents and Workflows', 'Goals, tools, workflows, human approval', 'Design a simple agent workflow diagram', 'enrichment'],
      ['Responsible AI', 'Privacy, security, bias and human oversight', 'Conduct an AI safety review', 'enrichment'],
    ],
  },
};

const TEACHERS = [
  ['Ananya', 'Rao', 'TCH-7001', 'CBSE', 'Computer Science'],
  ['Kabir', 'Mehta', 'TCH-7002', 'CBSE', 'Artificial Intelligence'],
  ['Diya', 'Kapoor', 'TCH-7003', 'ICSE', 'Computer Science'],
  ['Vivaan', 'Shah', 'TCH-7004', 'ICSE', 'Artificial Intelligence'],
];

async function addModules(client, classId, subjectId, boardId, rows) {
  for (let index = 0; index < rows.length; index += 1) {
    const [title, topics, outcome, track = 'official'] = rows[index];
    const inserted = await client.query(
      `INSERT INTO learning_modules (subject_id, board_id, title, sequence_no, topics, outcome, activity, track)
       VALUES ($1, $2, $3, $4, $5, $6, $6, $7)
       RETURNING id`,
      [subjectId, boardId, title, index + 1, topics, outcome, track],
    );
    await client.query(
      'INSERT INTO class_modules (class_id, module_id) VALUES ($1, $2)',
      [classId, inserted.rows[0].id],
    );
  }
}

export async function seedCurriculum() {
  const existing = await pool.query('SELECT COUNT(*)::int AS n FROM boards');
  if (existing.rows[0].n > 0) return;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM teachers');
    await client.query('DELETE FROM courses');

    const boardIds = {};
    for (const [code, name] of [['CBSE', 'Central Board of Secondary Education'], ['ICSE', 'Indian Certificate of Secondary Education']]) {
      const inserted = await client.query(
        'INSERT INTO boards (code, name) VALUES ($1, $2) RETURNING id',
        [code, name],
      );
      boardIds[code] = inserted.rows[0].id;
    }

    const subjectIds = {};
    for (const code of ['CBSE', 'ICSE']) {
      subjectIds[code] = {};
      for (const name of ['Computer Science', 'Artificial Intelligence']) {
        const inserted = await client.query(
          'INSERT INTO subjects (board_id, name) VALUES ($1, $2) RETURNING id',
          [boardIds[code], name],
        );
        subjectIds[code][name] = inserted.rows[0].id;
      }
    }

    const classIds = { CBSE: {}, ICSE: {} };
    for (const info of CLASSES) {
      for (const code of ['CBSE', 'ICSE']) {
        const inserted = await client.query(
          `INSERT INTO school_classes (board_id, name, grade, verb, summary, goal, final_project, annual_hours)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id`,
          [boardIds[code], `Class ${info.grade}`, info.grade, info.verb, info.summary, info.goal, info.project, info.hours],
        );
        classIds[code][info.grade] = inserted.rows[0].id;
      }
    }

    for (const [grade, subjects] of Object.entries(CBSE)) {
      for (const [subject, rows] of Object.entries(subjects)) {
        await addModules(client, classIds.CBSE[grade], subjectIds.CBSE[subject], boardIds.CBSE, rows);
      }
    }
    for (const [grade, subjects] of Object.entries(ICSE)) {
      for (const [subject, rows] of Object.entries(subjects)) {
        await addModules(client, classIds.ICSE[grade], subjectIds.ICSE[subject], boardIds.ICSE, rows);
      }
    }

    for (const [first, last, number, board, subject] of TEACHERS) {
      const teacher = await client.query(
        `INSERT INTO teachers (first_name, last_name, teacher_number, status)
         VALUES ($1, $2, $3, 'Active')
         RETURNING id`,
        [first, last, number],
      );
      await client.query(
        'INSERT INTO teacher_expertise (teacher_id, subject_id) VALUES ($1, $2)',
        [teacher.rows[0].id, subjectIds[board][subject]],
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
