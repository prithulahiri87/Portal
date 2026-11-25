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

const WB = {
  7: {
    'Computer Science': [
      ['Parts of a Computer', 'Input, processing, output, storage', 'Name the main parts of a computer and what each one does'],
      ['Working with Files', 'Files, folders, names, copy and move', 'Organise class work in folders'],
      ['Number Systems', 'Decimal and binary, place value', 'Convert small decimal numbers to binary'],
      ['Word Processing', 'Pages, fonts, lists, pictures', 'Prepare a one-page class notice'],
      ['Spreadsheets', 'Cells, rows, columns, a simple formula', 'Make a small marks table'],
      ['Algorithms and Flowcharts', 'Sequence, decision, start and stop', 'Draw a flowchart for a morning routine'],
      ['The Internet', 'Browser, search, website address, email', 'Find a school topic and record the source'],
      ['Digital Safety', 'Passwords, strangers, personal information', 'Spot an unsafe online message'],
    ],
    'Artificial Intelligence': [
      ['AI in Daily Life', 'Voice assistants, maps, recommendations', 'Sort everyday tools into AI and not AI'],
      ['Data and Patterns', 'Tables, counts, simple charts', 'Find a pattern in a class survey'],
      ['How Machines Learn', 'Examples, labels, a prediction', 'Explain that a model learns from examples'],
      ['Careful Use of AI', 'Checking answers, privacy, asking a teacher', 'Compare an AI answer with a textbook line'],
    ],
  },
  8: {
    'Computer Science': [
      ['Computer Memory and Storage', 'RAM, storage devices, files that stay', 'Explain the difference between memory and storage'],
      ['Binary and Decimal', 'Bits, bytes, simple conversion', 'Convert a short binary number'],
      ['Advanced Documents', 'Headers, tables, page layout', 'Format a two-page report'],
      ['Formulas and Charts', 'SUM, AVERAGE, a column chart', 'Chart attendance for one month'],
      ['Introduction to Programming', 'Variables, input, output', 'Write a program that greets a student'],
      ['Decisions in Programs', 'If and else', 'Write grade logic for three marks'],
      ['Loops', 'Repeat a step a fixed number of times', 'Print the multiplication table of a number'],
      ['Introduction to HTML', 'A page, a heading, a paragraph, a link', 'Publish a one-page personal profile'],
    ],
    'Artificial Intelligence': [
      ['AI Project Steps', 'Question, data, trial, check, improve', 'Plan a small school problem an AI tool could help'],
      ['Training and Testing', 'Examples used to learn, examples used to check', 'Say why a model is tested on new examples'],
      ['Images and Recognition', 'Pixels, labels, two categories', 'Describe how a picture can be classified'],
      ['Words and Language', 'Text, keywords, a simple reply', 'Build a keyword reply for three school questions'],
      ['Fairness and Privacy', 'Who is missing from the data, what not to share', 'List data that should stay private'],
    ],
  },
  9: {
    'Computer Science': [
      ['Computer System Organisation', 'Hardware, software, the processing cycle', 'Describe how input becomes output'],
      ['Number System and Codes', 'Decimal, binary, a character code', 'Convert numbers and read a short code table'],
      ['Operating System', 'Desktop, files, users, installing a program', 'Manage a folder of project files'],
      ['Word Processor', 'Styles, tables, a contents list', 'Prepare a formatted assignment'],
      ['Spreadsheet Application', 'Formulas, sorting, a chart', 'Build a result sheet'],
      ['Internet Services', 'Web, email, search, downloading a file', 'Collect three cited sources for a topic'],
      ['HTML Basics', 'Headings, lists, images, links', 'Make a three-page class website'],
      ['Flowcharts and Algorithms', 'Input, process, decision, loop', 'Write an algorithm before coding it'],
    ],
    'Artificial Intelligence': [
      ['Python Basics', 'Variables, conditions, loops, lists', 'Write a short Python quiz'],
      ['Data Tables for AI', 'Rows, columns, a missing value, a chart', 'Clean a small table of survey answers'],
      ['Generative Tools', 'A prompt, an answer, a limit', 'Rewrite a weak prompt so the answer is specific'],
      ['Checking AI Answers', 'A source, a mistake, a correction', 'Mark three claims in an AI paragraph'],
      ['Project Planning', 'Users, data, a test, a person who checks', 'Write a one-page plan for a study helper'],
    ],
  },
  10: {
    'Computer Science': [
      ['Database Concepts', 'Tables, records, fields, a key', 'Design tables for a library'],
      ['Tables and Queries', 'Select, filter, sort', 'Answer five questions from a student table'],
      ['Programming Practice', 'Functions, lists, files', 'Complete a set of programming exercises'],
      ['HTML and Web Pages', 'A form, a table, linked pages', 'Build a small subject website'],
      ['Networking Basics', 'A network, a server, an address', 'Explain how a browser reaches a website'],
      ['Cyber Safety', 'Accounts, phishing, backups', 'Write a class safety checklist'],
      ['Practical Record', 'Saved files, screenshots, a short note', 'Keep a record of the practical work'],
      ['Project Work', 'Plan, build, test, present', 'Present a finished computing project'],
    ],
    'Artificial Intelligence': [
      ['Python for Data', 'Lists, dictionaries, reading a file', 'Summarise a CSV of class results'],
      ['Classification', 'Features, labels, a prediction', 'Classify messages as question or notice'],
      ['Text Processing', 'Words, counts, a simple category', 'Group feedback comments by topic'],
      ['Image Labels', 'A picture, a label, a wrong label', 'Explain one mistake an image tool can make'],
      ['Retrieval from Notes', 'A source note, a quoted line, an unanswered question', 'Answer a question only from supplied notes'],
      ['Responsible AI Review', 'Privacy, bias, a human check', 'Review a student project before it is shared'],
    ],
  },
};

const TEACHERS = [
  ['Ananya', 'Rao', 'TCH-7001', 'CBSE', 'Computer Science'],
  ['Kabir', 'Mehta', 'TCH-7002', 'CBSE', 'Artificial Intelligence'],
  ['Diya', 'Kapoor', 'TCH-7003', 'ICSE', 'Computer Science'],
  ['Vivaan', 'Shah', 'TCH-7004', 'ICSE', 'Artificial Intelligence'],
  ['Ritika', 'Sen', 'TCH-7005', 'WBBSE', 'Computer Science'],
  ['Arjun', 'Das', 'TCH-7006', 'WBBSE', 'Artificial Intelligence'],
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

async function ensureWestBengal() {
  const found = await pool.query(`SELECT id FROM boards WHERE code = 'WBBSE'`);
  if (found.rows[0]) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const board = await client.query(
      `INSERT INTO boards (code, name, short_name) VALUES ('WBBSE', 'West Bengal Board of Secondary Education', 'West Bengal') RETURNING id`,
    );
    const boardId = board.rows[0].id;
    const subjectIds = {};
    for (const name of ['Computer Science', 'Artificial Intelligence']) {
      const inserted = await client.query(
        'INSERT INTO subjects (board_id, name) VALUES ($1, $2) RETURNING id',
        [boardId, name],
      );
      subjectIds[name] = inserted.rows[0].id;
    }
    const classIds = {};
    for (const info of CLASSES) {
      const inserted = await client.query(
        `INSERT INTO school_classes (board_id, name, grade, verb, summary, goal, final_project, annual_hours)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [boardId, `Class ${info.grade}`, info.grade, info.verb, info.summary, info.goal, info.project, info.hours],
      );
      classIds[info.grade] = inserted.rows[0].id;
    }
    for (const [grade, subjects] of Object.entries(WB)) {
      for (const [subject, rows] of Object.entries(subjects)) {
        await addModules(client, classIds[grade], subjectIds[subject], boardId, rows);
      }
    }
    for (const [first, last, number, boardCode, subject] of TEACHERS) {
      if (boardCode !== 'WBBSE') continue;
      const teacher = await client.query(
        `INSERT INTO teachers (first_name, last_name, teacher_number, status)
         VALUES ($1, $2, $3, 'Active')
         RETURNING id`,
        [first, last, number],
      );
      await client.query(
        'INSERT INTO teacher_expertise (teacher_id, subject_id) VALUES ($1, $2)',
        [teacher.rows[0].id, subjectIds[subject]],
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

const CLASS10_ICSE = {
  'Java Revision': {
    hours: '8 hours',
    assessment: 'A short written check on types, operators, and loops, plus one corrected program.',
    activity: 'Repair a mark calculator that uses the wrong condition and never stops.',
    lessons: [
      ['Data types and variables', 'Choose int, double, char, boolean, or String for marks, names, and yes or no answers.'],
      ['Operators', 'Write expressions with arithmetic, relational, and logical operators, including remainder.'],
      ['Conditions and loops', 'Use if, else, and a loop that stops when a chosen value is entered.'],
    ],
    lab: ['Fix the mark calculator', 'The program grades 40 as a failure and keeps asking after -1. Correct the condition and the loop, then test 0, 40, 75, and -1.'],
  },
  'Classes and Objects': {
    hours: '8 hours',
    assessment: 'Define a class and create two objects that keep different values.',
    activity: 'Build a Student class and print two different report cards.',
    lessons: [
      ['Objects and classes', 'An object keeps its own state. A class is the plan for that object.'],
      ['Instance variables', 'Declare fields for name, roll number, and marks so each student stores different values.'],
      ['Creating objects', 'Use new, set the fields, and call a method that prints the student.'],
    ],
    lab: ['Two student objects', 'Create Student objects for two classmates. Set different names and marks, then print both without one overwriting the other.'],
  },
  'User-Defined Methods': {
    hours: '8 hours',
    assessment: 'Write a method that accepts values and returns a result.',
    activity: 'Move a repeated average calculation into one method.',
    lessons: [
      ['Why methods exist', 'Name a repeated task once and call it from more than one place.'],
      ['Parameters and return values', 'Pass marks into a method and return the average as a double.'],
      ['Calling a method', 'Call the method from main and print the returned result.'],
    ],
    lab: ['Average method', 'A program copies the same average formula three times. Replace the copies with one method and check the averages of 3, 5, and 0 marks.'],
  },
  Constructors: {
    hours: '6 hours',
    assessment: 'Initialise an object with a default constructor and a parameterised constructor.',
    activity: 'Start a Book object with a title and page count as soon as it is created.',
    lessons: [
      ['What a constructor does', 'A constructor runs when the object is created and gives the fields their first values.'],
      ['Default and parameterised constructors', 'One constructor sets blanks. Another accepts the title and the number of pages.'],
      ['Constructor overloading', 'Two constructors can share a name when their parameter lists differ.'],
    ],
    lab: ['Book constructors', 'Create one Book with no arguments and one with a title and page count. Print both and confirm the fields were set at creation.'],
  },
  'Method Overloading': {
    hours: '6 hours',
    assessment: 'Provide two methods with the same name and different parameter lists.',
    activity: 'Offer area methods for a square and a rectangle.',
    lessons: [
      ['Same name, different work', 'Overloading lets one name handle more than one parameter list.'],
      ['Choosing the method', 'The argument types decide which version runs.'],
      ['A calculation family', 'Use one name for area of a square and area of a rectangle.'],
    ],
    lab: ['Area methods', 'Write area(int side) and area(int length, int breadth). Call both and show that 4 gives 16, while 4 and 5 give 20.'],
  },
  'Library Classes': {
    hours: '8 hours',
    assessment: 'Use methods from the String and Math library classes in one program.',
    activity: 'Inspect a sentence with String methods and round a result with Math.',
    lessons: [
      ['Using a library class', 'Call a method that the Java library already provides instead of writing it again.'],
      ['String methods', 'Find the length, a character, and whether a sentence contains a word.'],
      ['Math methods', 'Use Math methods for a square root, a power, and rounding.'],
    ],
    lab: ['Sentence inspector', 'Read a sentence and print its length, its first character, and whether it contains the word Java. Round the average word length with Math.round.'],
  },
  Encapsulation: {
    hours: '6 hours',
    assessment: 'Keep fields private and change them only through methods that check the new value.',
    activity: 'Protect an account balance so a negative deposit is refused.',
    lessons: [
      ['Private fields', 'Hide the balance so other classes cannot change it directly.'],
      ['Access methods', 'Provide methods that read the balance and add a deposit.'],
      ['Checking a value', 'Refuse a deposit that is zero or negative and leave the balance unchanged.'],
    ],
    lab: ['Safe account', 'Create an Account with a private balance. Deposit 500, refuse -20, and print the balance only through a method. The result is 500.'],
  },
  Arrays: {
    hours: '10 hours',
    assessment: 'Store, print, and total values in a one-dimensional array and a small table.',
    activity: 'Store a class mark list and a 3 by 3 table.',
    lessons: [
      ['One-dimensional arrays', 'Store several marks under one name and visit each item with an index.'],
      ['Array totals', 'Walk through the array to find the total and the highest mark.'],
      ['Two-dimensional arrays', 'Store a small table of values in rows and columns.'],
    ],
    lab: ['Mark list and table', 'Store five marks, print the total and the highest, then store a 3 by 3 table and print each row on its own line.'],
  },
  'Searching and Sorting': {
    hours: '8 hours',
    assessment: 'Find a value with linear search and arrange a short list into order.',
    activity: 'Search a roll-number list and sort the same list.',
    lessons: [
      ['Linear search', 'Look at each item until the required roll number is found or the list ends.'],
      ['Binary search', 'On a sorted list, keep the half that can still contain the value.'],
      ['A simple sort', 'Arrange numbers into ascending order by repeatedly placing the next smallest value.'],
    ],
    lab: ['Find and order roll numbers', 'Search 12, 7, 19, 4, and 15 for 19. Then sort the list and search again. Report the position before sorting and the order after sorting.'],
  },
  'String Handling': {
    hours: '8 hours',
    assessment: 'Transform a sentence with String methods and count its words.',
    activity: 'Clean a sentence and report its words and characters.',
    lessons: [
      ['Characters in a string', 'Read one character at a time and count letters, digits, and spaces.'],
      ['Changing a string', 'Trim spaces and change case without losing the original text.'],
      ['Comparing text', 'Check equality and order, remembering that uppercase and lowercase differ.'],
    ],
    lab: ['Word workshop', 'Take a sentence, trim it, count the words, and print it in uppercase. Show that Java and java are not equal until both are compared in the same case.'],
  },
  'Python for Data Science': {
    hours: '8 hours',
    assessment: 'Read a small table in Python and report one total and one average.',
    activity: 'Summarise a CSV of class results.',
    lessons: [
      ['Lists and dictionaries', 'Keep one student as a dictionary and a class as a list of those dictionaries.'],
      ['Reading a file', 'Open a CSV, skip the heading, and store each row.'],
      ['A summary', 'Calculate the total and average of one numeric column.'],
    ],
    lab: ['Result summary', 'Read a five-row marks file and print the class average and the name with the highest total. Do not include the heading row in the average.'],
  },
  'Machine Learning': {
    hours: '8 hours',
    assessment: 'Explain features, labels, and the difference between three learning tasks.',
    activity: 'Label a tiny training table and name the task.',
    lessons: [
      ['Features and labels', 'A feature is an input. A label is the answer the example already has.'],
      ['Three tasks', 'Classification names a category, regression predicts a number, and clustering groups items without labels.'],
      ['Training', 'The model studies examples. It is then tried on examples it did not study.'],
    ],
    lab: ['Name the task', 'Given tables for pass or fail, next-year marks, and unlabelled study habits, write which task each table is and which column is the label.'],
  },
  'Model Evaluation': {
    hours: '6 hours',
    assessment: 'Split examples into train and test and explain one wrong prediction.',
    activity: 'Score six predictions with a confusion count.',
    lessons: [
      ['Train and test', 'Keep some examples back so the check is not the same as the practice.'],
      ['Accuracy', 'Accuracy is the share of predictions that match the real label.'],
      ['Wrong predictions', 'A false pass and a false fail are different mistakes.'],
    ],
    lab: ['Score six predictions', 'Compare predicted and real pass or fail labels for six students. Count the correct answers and name one student who was predicted to pass but failed.'],
  },
  NLP: {
    hours: '6 hours',
    assessment: 'Turn feedback sentences into word counts and a simple category.',
    activity: 'Group five comments as praise, question, or problem.',
    lessons: [
      ['Tokens', 'Split a sentence into words and ignore empty pieces.'],
      ['Counts', 'Count how often each word appears.'],
      ['A simple category', 'Use chosen words to mark a comment as praise, question, or problem.'],
    ],
    lab: ['Comment sorter', 'Sort five short comments. Record the words that decided each category and one comment the word list could not decide.'],
  },
  'Computer Vision': {
    hours: '6 hours',
    assessment: 'Describe an image as pixels and labels, and name one wrong label.',
    activity: 'Label eight pictures and review one mistake.',
    lessons: [
      ['Pixels', 'A picture is a grid of values. A label says what the picture shows.'],
      ['Training pictures', 'Each training picture needs the same kind of label.'],
      ['A wrong label', 'A model can call a notebook a tablet. The picture and the label should be checked.'],
    ],
    lab: ['Picture labels', 'Label eight classroom pictures as book, pen, or other. Then change one label to the wrong word and explain how that mistake would teach the model the wrong thing.'],
  },
  'Generative AI': {
    hours: '6 hours',
    assessment: 'Write a precise prompt and check the answer against a source.',
    activity: 'Compare a weak prompt with a strong prompt for the same question.',
    lessons: [
      ['What the model returns', 'A generated answer is new text. It can sound sure and still be wrong.'],
      ['A useful prompt', 'Name the class, the question, and the form of the answer you want.'],
      ['Checking the answer', 'Compare the answer with the class note before using it.'],
    ],
    lab: ['Two prompts', 'Ask one vague question and one that names Class 10 and asks for three checked points. Mark any claim that is not in the class note.'],
  },
  'Introduction to RAG': {
    hours: '8 hours',
    assessment: 'Answer only from a supplied note and say when the note does not contain the answer.',
    activity: 'Build a tiny question and answer sheet with citations.',
    lessons: [
      ['A source note', 'The answer has to come from a note the class supplied, not from memory alone.'],
      ['Retrieval', 'Find the line in the note that can support the answer.'],
      ['A missing answer', 'If the note does not contain the fact, say so instead of guessing.'],
    ],
    lab: ['Cited answers', 'Using a half-page class note, answer two questions with the supporting line and answer one question that the note does not cover.'],
  },
  'AI Agents and Workflows': {
    hours: '6 hours',
    assessment: 'Draw a workflow that stops for a person before an answer is sent.',
    activity: 'Design a study helper that asks for approval.',
    lessons: [
      ['A goal and tools', 'An agent has a goal, such as answering from notes, and tools, such as search and draft.'],
      ['Steps', 'The work moves from question, to note, to draft, to a person.'],
      ['Human approval', 'A person checks the draft before it is shown as the class answer.'],
    ],
    lab: ['Workflow diagram', 'Draw the steps for a study helper. Mark the step where a teacher or student must approve the draft, and what happens if the note has no answer.'],
  },
  'Responsible AI': {
    hours: '6 hours',
    assessment: 'Complete a safety review that covers privacy, bias, and a human check.',
    activity: 'Review a proposed class chatbot before it is shared.',
    lessons: [
      ['Privacy', 'Names, marks, and photographs are not pasted into a public tool.'],
      ['Bias', 'Ask who is missing from the examples and who the answer might treat unfairly.'],
      ['A human check', 'A person remains responsible for the answer a class tool gives.'],
    ],
    lab: ['Safety review', 'Review a plan that uploads the full mark sheet to a public chatbot. List what must be removed, what could be unfair, and who approves the final answer.'],
  },
};

async function ensureClass10IcseDetails() {
  const { rows } = await pool.query(
    `SELECT m.id, m.title
     FROM learning_modules AS m
     JOIN class_modules AS link ON link.module_id = m.id
     JOIN school_classes AS sc ON sc.id = link.class_id
     JOIN boards AS b ON b.id = sc.board_id
     WHERE b.code = 'ICSE' AND sc.grade = 10`,
  );
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const row of rows) {
      const detail = CLASS10_ICSE[row.title];
      if (!detail) continue;
      const existing = await client.query(
        'SELECT 1 FROM module_lessons WHERE module_id = $1 LIMIT 1',
        [row.id],
      );
      if (existing.rows[0]) continue;
      await client.query(
        `UPDATE learning_modules
         SET activity = $2, hours_label = $3, assessment = $4
         WHERE id = $1`,
        [row.id, detail.activity, detail.hours, detail.assessment],
      );
      for (let index = 0; index < detail.lessons.length; index += 1) {
        await client.query(
          `INSERT INTO module_lessons (module_id, kind, sequence_no, title, details)
           VALUES ($1, 'lesson', $2, $3, $4)`,
          [row.id, index + 1, detail.lessons[index][0], detail.lessons[index][1]],
        );
      }
      await client.query(
        `INSERT INTO module_lessons (module_id, kind, sequence_no, title, details)
         VALUES ($1, 'lab', 1, $2, $3)`,
        [row.id, detail.lab[0], detail.lab[1]],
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

export async function seedCurriculum() {
  const existing = await pool.query('SELECT COUNT(*)::int AS n FROM boards');
  if (existing.rows[0].n > 0) {
    await ensureWestBengal();
    await ensureClass10IcseDetails();
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM teachers');
    await client.query('DELETE FROM courses');

    const boardIds = {};
    for (const [code, name, label] of [
      ['CBSE', 'Central Board of Secondary Education', 'CBSE'],
      ['ICSE', 'Indian Certificate of Secondary Education', 'ICSE'],
      ['WBBSE', 'West Bengal Board of Secondary Education', 'West Bengal'],
    ]) {
      const inserted = await client.query(
        'INSERT INTO boards (code, name, short_name) VALUES ($1, $2, $3) RETURNING id',
        [code, name, label],
      );
      boardIds[code] = inserted.rows[0].id;
    }

    const subjectIds = {};
    for (const code of ['CBSE', 'ICSE', 'WBBSE']) {
      subjectIds[code] = {};
      for (const name of ['Computer Science', 'Artificial Intelligence']) {
        const inserted = await client.query(
          'INSERT INTO subjects (board_id, name) VALUES ($1, $2) RETURNING id',
          [boardIds[code], name],
        );
        subjectIds[code][name] = inserted.rows[0].id;
      }
    }

    const classIds = { CBSE: {}, ICSE: {}, WBBSE: {} };
    for (const info of CLASSES) {
      for (const code of ['CBSE', 'ICSE', 'WBBSE']) {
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
    for (const [grade, subjects] of Object.entries(WB)) {
      for (const [subject, rows] of Object.entries(subjects)) {
        await addModules(client, classIds.WBBSE[grade], subjectIds.WBBSE[subject], boardIds.WBBSE, rows);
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
  await ensureClass10IcseDetails();
}
