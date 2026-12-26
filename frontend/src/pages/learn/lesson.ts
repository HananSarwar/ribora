import type { Lang } from "../../components/StepView";

type Text = Record<Lang, string>;

export type LessonStep = {
  title: Text;
  tool: string;
  /** What happens in this step. */
  what: Text;
  why: Text;
  word: { name: string; meaning: Text };
  question: Text;
  answers: Text[];
  /** The place of the right answer. */
  right: number;
};

export const LESSON: LessonStep[] = [
  {
    title: { en: "Get the sequence", ur: "Sequence lein" },
    tool: "UniProt",
    what: {
      en: "We copy the letters of human insulin from a public database.",
      ur: "Hum insaan ki insulin ke letters aik public database se lete hain.",
    },
    why: {
      en: "It is free and checked by experts, and every entry has an ID that anyone can look up again.",
      ur: "Yeh free hai, experts isay check karte hain, aur har entry ki ID hoti hai jis se koi bhi usay dobara dhoond sakta hai.",
    },
    word: {
      name: "Sequence",
      meaning: {
        en: "The order of the letters in DNA or protein. In a protein, each letter is one amino acid.",
        ur: "DNA ya protein mein letters ki tarteeb. Protein mein har letter aik amino acid hota hai.",
      },
    },
    question: {
      en: "What does one letter in a protein sequence stand for?",
      ur: "Protein sequence ka aik letter kya batata hai?",
    },
    answers: [
      { en: "One amino acid", ur: "Aik amino acid" },
      { en: "One gene", ur: "Aik gene" },
      { en: "One cell", ur: "Aik cell" },
    ],
    right: 0,
  },
  {
    title: { en: "Find similar proteins", ur: "Milti julti proteins dhoondein" },
    tool: "BLAST",
    what: {
      en: "We search a large database for proteins that look like ours.",
      ur: "Hum aik baray database mein apni protein jaisi proteins dhoondte hain.",
    },
    why: {
      en: "It searches everything in one go, so you do not compare proteins one by one.",
      ur: "Yeh sab kuch aik hi dafa mein dhoondta hai, is liye aik aik protein khud compare nahi karni parti.",
    },
    word: {
      name: "E-value",
      meaning: {
        en: "How many matches this good you would expect by luck. Smaller is better.",
        ur: "Itne ache kitne match sirf ittefaq se mil sakte hain. Jitna chota ho utna behtar.",
      },
    },
    question: {
      en: "Which E-value shows the strongest match?",
      ur: "Sab se pakka match kaunsi E-value dikhati hai?",
    },
    answers: [
      { en: "10", ur: "10" },
      { en: "0.5", ur: "0.5" },
      { en: "1e-50", ur: "1e-50" },
    ],
    right: 2,
  },
  {
    title: { en: "Line them up", ur: "Line mein lagayein" },
    tool: "Clustal Omega",
    what: {
      en: "We put the sequences under each other so matching letters share a column.",
      ur: "Hum sequences ko aik doosre ke neeche rakhte hain taake milte letters aik column mein aayein.",
    },
    why: {
      en: "It lines up many sequences at once, which the tree step needs.",
      ur: "Yeh bohat si sequences aik sath line mein lagata hai, jo tree banane ke liye zaroori hai.",
    },
    word: {
      name: "Gap",
      meaning: {
        en: "A dash that shows where a letter was added or lost.",
        ur: "Aik dash jo batata hai ke yahan koi letter barha ya kam hua.",
      },
    },
    question: {
      en: "Why do we line sequences up before drawing a tree?",
      ur: "Tree banane se pehle sequences ko line mein kyun lagate hain?",
    },
    answers: [
      { en: "To make them shorter", ur: "Unhein chota karne ke liye" },
      { en: "To compare the same positions", ur: "Aik hi jagah ke letters compare karne ke liye" },
      { en: "To turn DNA into protein", ur: "DNA ko protein banane ke liye" },
    ],
    right: 1,
  },
  {
    title: { en: "Draw the tree", ur: "Tree banayein" },
    tool: "FastTree",
    what: {
      en: "We group the most similar sequences together, one branch at a time.",
      ur: "Hum sab se zyada milti sequences ko aik sath rakhte hain, aik aik branch kar ke.",
    },
    why: {
      en: "It turns lined-up sequences into a tree and suits small class projects.",
      ur: "Yeh line mein lagi sequences se tree banata hai, aur class ke chote projects ke liye acha hai.",
    },
    word: {
      name: "Branch",
      meaning: {
        en: "A line that joins relatives. Sequences on a shared branch are more alike.",
        ur: "Aik line jo rishtedaron ko jorti hai. Aik branch wali sequences zyada milti hain.",
      },
    },
    question: {
      en: "Human and chimpanzee share the closest branch. What does it tell us here?",
      ur: "Insaan aur chimpanzee sab se qareeb branch par hain. Is se kya pata chalta hai?",
    },
    answers: [
      { en: "Their insulin is the most alike", ur: "Un ki insulin sab se zyada milti hai" },
      { en: "They live in the same place", ur: "Wo aik hi jagah rehte hain" },
      { en: "They are the same size", ur: "Un ka size aik jaisa hai" },
    ],
    right: 0,
  },
];

/** The answer picked in each step, or null. */
export type Answers = (number | null)[];

const STORAGE_KEY = "ribora-lesson";
const NO_ANSWERS: Answers = LESSON.map(() => null);

/** The answers from the last visit, kept in this browser. */
export function loadAnswers(): Answers {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!Array.isArray(saved)) return NO_ANSWERS;
    return LESSON.map(({ answers }, i) => (saved[i] in answers ? saved[i] : null));
  } catch {
    // Someone changed it, or the browser does not allow it.
    return NO_ANSWERS;
  }
}

export function saveAnswers(answers: Answers) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
  } catch {
    // The lesson works without it. It just starts over next time.
  }
}

export function countRight(answers: Answers): number {
  return LESSON.filter(({ right }, i) => answers[i] === right).length;
}
