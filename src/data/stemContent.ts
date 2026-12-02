import type { StemSubject } from '../types/tutor';

export interface SampleProblem {
  id: string;
  subject: StemSubject;
  topic: string;
  difficulty: string;
  title: string;
  statement: string;
}

export const SAMPLE_PROBLEMS: SampleProblem[] = [
  {
    id: 'calc-ibp',
    subject: 'Calculus',
    topic: 'Integration by Parts',
    difficulty: 'Calculus II',
    title: 'Definite Integral of an Exponential Product',
    statement:
      'Evaluate the definite integral $$\\int_{0}^{1} x e^{2x} \\, dx$$ and leave your final answer in exact form.',
  },
  {
    id: 'calc-related-rates',
    subject: 'Calculus',
    topic: 'Related Rates',
    difficulty: 'Calculus I',
    title: 'Draining Conical Water Tank',
    statement:
      'Water drains from an inverted conical tank of height $H = 12\\text{ m}$ and top radius $R = 4\\text{ m}$ at a constant rate of $2\\text{ m}^3/\\text{min}$. How fast is the water level dropping when the depth is $h = 6\\text{ m}$?',
  },
  {
    id: 'phys-incline',
    subject: 'Physics',
    topic: 'Newtonian Mechanics',
    difficulty: 'AP Physics C / Mechanics',
    title: 'Block Sliding Down a Rough Incline',
    statement:
      'A $5.0\\text{ kg}$ crate slides down a ramp inclined at $\\theta = 30^\\circ$ above the horizontal. If the coefficient of kinetic friction is $\\mu_k = 0.25$, find the magnitude of the crate’s acceleration down the incline (use $g = 9.8\\text{ m/s}^2$).',
  },
  {
    id: 'phys-circuit',
    subject: 'Physics',
    topic: 'RC Circuits & Energy',
    difficulty: 'Electricity & Magnetism',
    title: 'Charging Capacitor Time Constant',
    statement:
      'An uncharged $40\\,\\mu\\text{F}$ capacitor is connected in series with a $25\\text{ k}\\Omega$ resistor and a $12\\text{ V}$ ideal battery at $t = 0$. How long does it take for the capacitor voltage to reach $9.0\\text{ V}$?',
  },
  {
    id: 'chem-limiting',
    subject: 'Chemistry',
    topic: 'Stoichiometry',
    difficulty: 'General Chemistry',
    title: 'Limiting Reactant in Ammonia Synthesis',
    statement:
      'Nitrogen gas reacts with hydrogen gas to produce ammonia: $$\\text{N}_2(g) + 3\\text{H}_2(g) \\rightarrow 2\\text{NH}_3(g)$$ If $14.0\\text{ g}$ of $\\text{N}_2$ reacts with $4.04\\text{ g}$ of $\\text{H}_2$, what is the theoretical yield (in grams) of $\\text{NH}_3$?',
  },
  {
    id: 'chem-weak-acid',
    subject: 'Chemistry',
    topic: 'Acid-Base Equilibrium',
    difficulty: 'General Chemistry II',
    title: 'pH of an Acetic Acid Solution',
    statement:
      'Calculate the pH of a $0.15\\text{ M}$ aqueous solution of acetic acid ($\\text{CH}_3\\text{COOH}$), given that $K_a = 1.8 \\times 10^{-5}$ at $25^\\circ\\text{C}$.',
  },
];

export interface ReferenceItem {
  label: string;
  formula: string;
}

export const SUBJECT_REFERENCES: Record<StemSubject, ReferenceItem[]> = {
  Calculus: [
    { label: 'Product Rule', formula: '$\\frac{d}{dx}[fg] = f\'g + fg\'$' },
    { label: 'Chain Rule', formula: '$\\frac{d}{dx}[f(g(x))] = f\'(g(x))g\'(x)$' },
    { label: 'Integration by Parts', formula: '$\\int u\\,dv = uv - \\int v\\,du$' },
    { label: 'Cone Volume', formula: '$V = \\frac{1}{3}\\pi r^2 h$' },
    { label: 'Fundamental Theorem', formula: '$\\int_a^b f\'(x)\\,dx = f(b) - f(a)$' },
  ],
  Physics: [
    { label: 'Newton’s Second Law', formula: '$\\sum \\vec{F} = m\\vec{a}$' },
    { label: 'Kinetic Friction', formula: '$f_k = \\mu_k N$' },
    { label: 'Kinematics (No Time)', formula: '$v^2 = v_0^2 + 2a\\Delta x$' },
    { label: 'RC Charging Voltage', formula: '$V_C(t) = \\mathcal{E}(1 - e^{-t/RC})$' },
    { label: 'Standard Gravity', formula: '$g = 9.81\\text{ m/s}^2$' },
  ],
  Chemistry: [
    { label: 'Moles & Molar Mass', formula: '$n = \\frac{m}{M}$' },
    { label: 'Ideal Gas Law', formula: '$PV = nRT,\\; R = 0.08206\\,\\frac{\\text{L}\\cdot\\text{atm}}{\\text{mol}\\cdot\\text{K}}$' },
    { label: 'Acid Dissociation', formula: '$K_a = \\frac{[\\text{H}^+][\\text{A}^-]}{[\\text{HA}]}$' },
    { label: 'pH Definition', formula: '$\\text{pH} = -\\log_{10}[\\text{H}_3\\text{O}^+]$' },
    { label: 'Avogadro’s Constant', formula: '$N_A = 6.022 \\times 10^{23}\\text{ mol}^{-1}$' },
  ],
};

export interface MathSymbol {
  label: string;
  insert: string;
  title: string;
}

export const QUICK_MATH_SYMBOLS: MathSymbol[] = [
  { label: '∫', insert: '$\\int $', title: 'Integral' },
  { label: 'd/dx', insert: '$\\frac{d}{dx}$', title: 'Derivative' },
  { label: '√', insert: '$\\sqrt{}$', title: 'Square root' },
  { label: 'x²', insert: '^2', title: 'Exponent' },
  { label: '±', insert: '±', title: 'Plus-minus' },
  { label: 'π', insert: '$\\pi$', title: 'Pi' },
  { label: 'θ', insert: '$\\theta$', title: 'Theta' },
  { label: 'Δ', insert: '$\\Delta $', title: 'Delta' },
  { label: '→', insert: '$\\rightarrow$', title: 'Reaction arrow' },
  { label: '⇌', insert: '$\\rightleftharpoons$', title: 'Equilibrium arrow' },
];
