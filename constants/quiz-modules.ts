/**
 * Undergraduate course modules available as quizzes, grouped by subject.
 *
 * Shared by the Quiz tab and the /api/quiz route: the server looks modules up
 * by id and builds the prompt from `syllabus`, so clients can only request
 * quizzes on modules listed here. Keep this file free of runtime imports
 * (react-native etc.) so the server bundle can use it.
 */
import type { IconName } from '@/components/ui/primitives';

export type QuizModule = {
  id: string;
  name: string;
  /** Typical year of a 3–4 year undergraduate degree. */
  year: 1 | 2 | 3;
  summary: string;
  /** Subtopics the generated questions are spread across. */
  syllabus: string[];
};

export type QuizSection = {
  id: string;
  name: string;
  icon: IconName;
  /** Accent color; works on light and dark surfaces. */
  color: string;
  modules: QuizModule[];
};

export const QUIZ_SECTIONS: QuizSection[] = [
  {
    id: 'calculus',
    name: 'Calculus',
    icon: 'trending-up-outline',
    color: '#E0508A',
    modules: [
      {
        id: 'calculus-1',
        name: 'Calculus I',
        year: 1,
        summary: 'Limits, continuity, and differentiation',
        syllabus: [
          'Limits and limit laws',
          'Continuity and the intermediate value theorem',
          'The derivative from first principles',
          'Product, quotient, and chain rules',
          'Implicit differentiation',
          'Related rates',
          'Extrema and curve sketching',
          'The mean value theorem',
          "L'Hôpital's rule",
          'Optimization problems',
        ],
      },
      {
        id: 'calculus-2',
        name: 'Calculus II',
        year: 1,
        summary: 'Integration techniques, sequences, and series',
        syllabus: [
          'Riemann sums and the fundamental theorem of calculus',
          'Integration by substitution',
          'Integration by parts',
          'Trigonometric integrals and trigonometric substitution',
          'Partial fractions',
          'Improper integrals',
          'Areas between curves and volumes of revolution',
          'Sequences and their limits',
          'Convergence tests for series',
          'Power series and Taylor series',
        ],
      },
      {
        id: 'multivariable-calculus',
        name: 'Multivariable Calculus',
        year: 2,
        summary: 'Partial derivatives and multiple integrals',
        syllabus: [
          'Partial derivatives',
          'Gradient and directional derivatives',
          'Multivariable chain rule',
          'Tangent planes and linear approximation',
          'Critical points and the second derivative test',
          'Lagrange multipliers',
          'Double integrals',
          'Triple integrals',
          'Polar, cylindrical, and spherical coordinates',
          'Change of variables and the Jacobian',
        ],
      },
      {
        id: 'vector-calculus',
        name: 'Vector Calculus',
        year: 2,
        summary: 'Line and surface integrals and the big theorems',
        syllabus: [
          'Vector fields',
          'Line integrals',
          'Conservative fields and potential functions',
          "Green's theorem",
          'Parametric surfaces and surface integrals',
          'Flux integrals',
          'Divergence and curl',
          "Stokes' theorem",
          'The divergence theorem',
        ],
      },
    ],
  },
  {
    id: 'linear-algebra',
    name: 'Linear Algebra',
    icon: 'grid-outline',
    color: '#7468F0',
    modules: [
      {
        id: 'linear-algebra-1',
        name: 'Linear Algebra I',
        year: 1,
        summary: 'Matrices, systems, and vector spaces',
        syllabus: [
          'Systems of linear equations and Gaussian elimination',
          'Row echelon and reduced row echelon form',
          'Matrix operations',
          'Matrix inverses',
          'Determinants',
          'Vector spaces and subspaces',
          'Span and linear independence',
          'Basis and dimension',
          'Rank and nullity',
        ],
      },
      {
        id: 'linear-algebra-2',
        name: 'Linear Algebra II',
        year: 2,
        summary: 'Linear maps, eigenvalues, and inner products',
        syllabus: [
          'Linear transformations and their matrices',
          'Change of basis',
          'Eigenvalues and eigenvectors',
          'Diagonalization',
          'Inner product spaces',
          'Orthogonality and the Gram–Schmidt process',
          'Orthogonal projections and least squares',
          'Symmetric matrices and the spectral theorem',
          'Quadratic forms',
          'Singular value decomposition',
        ],
      },
    ],
  },
  {
    id: 'differential-equations',
    name: 'Differential Equations',
    icon: 'pulse-outline',
    color: '#F08C2E',
    modules: [
      {
        id: 'odes',
        name: 'Ordinary Differential Equations',
        year: 2,
        summary: 'First- and second-order ODEs, systems, and stability',
        syllabus: [
          'Separable equations',
          'First-order linear equations and integrating factors',
          'Exact equations',
          'Existence and uniqueness',
          'Second-order linear equations with constant coefficients',
          'Undetermined coefficients and variation of parameters',
          'Laplace transforms',
          'Systems of linear ODEs',
          'Phase plane analysis and stability',
          'Series solutions',
        ],
      },
      {
        id: 'pdes',
        name: 'Partial Differential Equations',
        year: 3,
        summary: 'Heat, wave, and Laplace equations',
        syllabus: [
          'Classification of second-order PDEs',
          'Fourier series',
          'Separation of variables',
          'The heat equation',
          'The wave equation',
          "d'Alembert's solution",
          "Laplace's equation",
          'Sturm–Liouville problems',
          'Method of characteristics',
        ],
      },
    ],
  },
  {
    id: 'analysis',
    name: 'Analysis',
    icon: 'infinite-outline',
    color: '#0EA5A4',
    modules: [
      {
        id: 'real-analysis',
        name: 'Real Analysis',
        year: 2,
        summary: 'Rigorous limits, continuity, and integration',
        syllabus: [
          'Completeness, supremum, and infimum',
          'Sequences and ε–N limits',
          'Cauchy sequences and Bolzano–Weierstrass',
          'Convergence of series',
          'ε–δ continuity',
          'Uniform continuity',
          'Differentiability and the mean value theorem',
          'The Riemann integral',
          'Pointwise and uniform convergence of functions',
        ],
      },
      {
        id: 'complex-analysis',
        name: 'Complex Analysis',
        year: 3,
        summary: 'Analytic functions, contour integrals, and residues',
        syllabus: [
          'Complex numbers in polar and exponential form',
          'Analytic functions and the Cauchy–Riemann equations',
          'Elementary complex functions and branches',
          'Contour integrals',
          "Cauchy's theorem and integral formula",
          'Taylor and Laurent series',
          'Classification of singularities',
          'The residue theorem',
          'Evaluating real integrals with residues',
        ],
      },
      {
        id: 'metric-topology',
        name: 'Metric Spaces & Topology',
        year: 3,
        summary: 'Open sets, compactness, and connectedness',
        syllabus: [
          'Metrics and metric spaces',
          'Open and closed sets',
          'Convergence and continuity in metric spaces',
          'Completeness',
          'Compactness',
          'Connectedness',
          'Topological spaces and bases',
          'Subspace and product topologies',
          'Homeomorphisms',
        ],
      },
    ],
  },
  {
    id: 'abstract-algebra',
    name: 'Abstract Algebra',
    icon: 'cube-outline',
    color: '#A35BD6',
    modules: [
      {
        id: 'group-theory',
        name: 'Group Theory',
        year: 2,
        summary: 'Groups, subgroups, and homomorphisms',
        syllabus: [
          'Group axioms and examples',
          'Subgroups',
          'Cyclic groups',
          'Permutation groups',
          "Cosets and Lagrange's theorem",
          'Normal subgroups and quotient groups',
          'Homomorphisms and the isomorphism theorems',
          'Group actions and orbit–stabilizer',
          'Sylow theorems',
        ],
      },
      {
        id: 'rings-fields',
        name: 'Rings & Fields',
        year: 3,
        summary: 'Rings, ideals, polynomials, and field extensions',
        syllabus: [
          'Rings and integral domains',
          'Ideals and quotient rings',
          'Ring homomorphisms',
          'Polynomial rings',
          'Irreducibility tests',
          'PIDs and UFDs',
          'Field extensions and degree',
          'Finite fields',
        ],
      },
    ],
  },
  {
    id: 'discrete-math',
    name: 'Discrete Mathematics',
    icon: 'git-network-outline',
    color: '#12976B',
    modules: [
      {
        id: 'logic-proof',
        name: 'Logic & Proof',
        year: 1,
        summary: 'Logic, sets, functions, and proof techniques',
        syllabus: [
          'Propositional logic and truth tables',
          'Quantifiers and negation',
          'Direct proof',
          'Proof by contrapositive and contradiction',
          'Mathematical induction',
          'Sets and set operations',
          'Relations and equivalence relations',
          'Injective, surjective, and bijective functions',
        ],
      },
      {
        id: 'combinatorics',
        name: 'Combinatorics',
        year: 1,
        summary: 'Counting, recurrences, and generating functions',
        syllabus: [
          'Sum and product rules',
          'Permutations and combinations',
          'The binomial theorem',
          'The pigeonhole principle',
          'Inclusion–exclusion',
          'Recurrence relations',
          'Generating functions',
        ],
      },
      {
        id: 'graph-theory',
        name: 'Graph Theory',
        year: 2,
        summary: 'Graphs, trees, and graph algorithms',
        syllabus: [
          'Degrees and the handshaking lemma',
          'Paths, cycles, and connectivity',
          'Trees',
          'Eulerian and Hamiltonian graphs',
          'Bipartite graphs and matchings',
          "Planar graphs and Euler's formula",
          'Graph colouring',
          'Shortest paths and minimum spanning trees',
        ],
      },
      {
        id: 'number-theory',
        name: 'Number Theory',
        year: 2,
        summary: 'Divisibility, congruences, and primes',
        syllabus: [
          'Divisibility and the Euclidean algorithm',
          "Bézout's identity",
          'Primes and unique factorization',
          'Congruences and modular arithmetic',
          'Linear congruences and the Chinese remainder theorem',
          "Fermat's little theorem and Euler's theorem",
          "Euler's totient function",
          'Quadratic residues',
          'RSA encryption',
        ],
      },
    ],
  },
  {
    id: 'probability-statistics',
    name: 'Probability & Statistics',
    icon: 'dice-outline',
    color: '#2E86DE',
    modules: [
      {
        id: 'probability',
        name: 'Probability',
        year: 1,
        summary: 'Random variables, distributions, and limit theorems',
        syllabus: [
          'Sample spaces and the axioms of probability',
          "Conditional probability and Bayes' theorem",
          'Independence',
          'Discrete random variables',
          'Continuous random variables',
          'Expectation and variance',
          'Binomial, Poisson, normal, and exponential distributions',
          'Joint distributions and covariance',
          'Law of large numbers and the central limit theorem',
        ],
      },
      {
        id: 'statistical-inference',
        name: 'Statistical Inference',
        year: 2,
        summary: 'Estimation, confidence intervals, and testing',
        syllabus: [
          'Sampling distributions',
          'Point estimators, bias, and variance',
          'Maximum likelihood estimation',
          'Method of moments',
          'Confidence intervals',
          'Hypothesis tests and p-values',
          't-tests and chi-squared tests',
          'Simple linear regression',
        ],
      },
    ],
  },
  {
    id: 'numerical-applied',
    name: 'Numerical & Applied',
    icon: 'calculator-outline',
    color: '#C27803',
    modules: [
      {
        id: 'numerical-analysis',
        name: 'Numerical Analysis',
        year: 2,
        summary: 'Root finding, interpolation, and numerical methods',
        syllabus: [
          'Floating-point arithmetic and error',
          'Bisection, Newton, and secant methods',
          'Polynomial interpolation',
          'Numerical differentiation',
          "Trapezoidal and Simpson's rules",
          'LU decomposition and iterative solvers',
          "Euler's method and Runge–Kutta methods",
          'Order of convergence',
        ],
      },
      {
        id: 'optimization',
        name: 'Optimization',
        year: 3,
        summary: 'Linear programming and convex optimization',
        syllabus: [
          'Formulating linear programs',
          'The simplex method',
          'LP duality',
          'Convex sets and convex functions',
          'Unconstrained optimization and gradient descent',
          'KKT conditions',
        ],
      },
    ],
  },
];

export function findQuizModule(id: string): { section: QuizSection; module: QuizModule } | null {
  for (const section of QUIZ_SECTIONS) {
    const match = section.modules.find((m) => m.id === id);
    if (match) return { section, module: match };
  }
  return null;
}
