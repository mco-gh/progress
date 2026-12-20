// The benchmarks this site follows, and how to read each one's file in Epoch AI's archive.
//
//   key     the benchmark's id on this site (#/b/<key>)
//   file    its CSV in benchmark_data.zip
//   col     the column holding the headline score
//   scale   multiplies that column to get 0–1 (leave out when it already is)
//   unit    'pct' (default), 'usd' or 'pts'
//   meta    its name in benchmark_metadata.csv, which gives its launch date and real ceiling
//   page    its page on epoch.ai/benchmarks/
//   review  slug of Epoch's quality review. Only set this when the review covers the same
//           version as the results.
//   ran     'epoch' if Epoch AI ran the tests itself, otherwise whose leaderboard it is
//   human   a human score to compare with, only where the source gives one
export const GROUPS = [
  ['math', 'Math and science'],
  ['reason', 'Reasoning and knowledge'],
  ['code', 'Software engineering'],
  ['work', 'Computer use and paid work'],
  ['risk', 'AI research and security'],
  ['old', 'Retired: no longer tell top models apart'],
];

export const BENCHMARKS = [
  // ───────── Math and science ─────────
  { key: 'frontiermath-4', group: 'math', name: 'FrontierMath Tier 4', file: 'frontiermath_tier_4_v2.csv', col: 'Best score (across scorers)', meta: 'FrontierMath-Tier-4-v2-Private', page: 'frontiermath-tier-4', ran: 'epoch',
    what: 'Research-level math problems written and checked by mathematicians. The hardest can take a specialist days.',
    note: 'Version 2, from June 2026, fixed errors found in 42% of the original problems. Only its results are shown.' },
  { key: 'frontiermath-1-3', group: 'math', name: 'FrontierMath Tiers 1–3', file: 'frontiermath_tiers_1_3_v2.csv', col: 'Best score (across scorers)', meta: 'FrontierMath-Tiers-1-3-v2-Private', page: 'frontiermath-tiers-1-3', ran: 'epoch',
    what: 'Original math problems, from advanced undergraduate to early research level.',
    note: 'Version 2, from June 2026. Earlier results used a set with known errors and are left out.' },
  { key: 'erdos', group: 'math', name: 'FrontierMath Erdős', file: 'frontiermath_erdos.csv', col: 'Best score (across scorers)', meta: 'FrontierMath-Erdos', page: 'frontiermath-erdos', ran: 'epoch',
    what: '68 problems posed or studied by Paul Erdős that nobody had solved as of August 2026.',
    note: 'The score is the share a model solved in Epoch AI’s own attempts. Others, including people, have solved some of them too.' },
  { key: 'proofbench', group: 'math', name: 'ProofBench', file: 'proofbench_external.csv', col: 'Accuracy', meta: 'ProofBench', page: 'proofbench', ran: 'Vals AI',
    what: 'Graduate-level theorems the model must prove in Lean, a language that lets a computer check every step.' },
  { key: 'critpt', group: 'math', name: 'CritPt', file: 'critpt_v2_external.csv', col: 'Accuracy', meta: 'CritPt v2', page: 'critpt-v2', review: 'critpt-v2', ran: 'Artificial Analysis',
    what: 'Unpublished physics problems modeled on entry-level research projects, written by more than 50 physicists.',
    note: 'Version 2 corrected errors and unclear wording in the original.' },
  { key: 'gpqa', group: 'math', name: 'GPQA Diamond', file: 'gpqa_diamond.csv', col: 'Best score (across scorers)', meta: 'GPQA diamond', page: 'gpqa-diamond', review: 'gpqa-diamond', ran: 'epoch',
    what: '198 multiple-choice questions in biology, chemistry and physics, hard for non-experts even with the internet.',
    note: 'With four choices, guessing scores 25%.' },

  // ───────── Reasoning and knowledge ─────────
  { key: 'arc-agi-2', group: 'reason', name: 'ARC-AGI-2', file: 'arc_agi_2_external.csv', col: 'Score', meta: 'ARC-AGI-2', page: 'arc-agi-2', ran: 'ARC Prize',
    what: 'Grid puzzles with rules the model has to work out from a few examples. Designed to be easy for people and hard for AI.' },
  { key: 'hle', group: 'reason', name: 'Humanity’s Last Exam', file: 'hle_external.csv', col: 'Accuracy', meta: 'HLE', page: 'hle', review: 'hle', ran: 'Center for AI Safety and Scale AI',
    what: '2,500 expert-written questions across more than 100 academic subjects.' },
  { key: 'simplebench', group: 'reason', name: 'SimpleBench', file: 'simplebench_external.csv', col: 'Score (AVG@5)', meta: 'SimpleBench', page: 'simplebench', ran: 'SimpleBench',
    human: { score: 0.84, who: 'average of nine people, on some of the questions' },
    what: 'Trick questions that need everyday common sense about space, time and people.' },
  { key: 'simpleqa', group: 'reason', name: 'SimpleQA Verified', file: 'simpleqa_verified.csv', col: 'Best score (across scorers)', meta: 'SimpleQA Verified', page: 'simpleqa-verified', review: 'simple-qa-verified', ran: 'epoch',
    what: '1,000 short factual questions. It tests what a model knows.' },
  { key: 'forecastbench', group: 'reason', name: 'ForecastBench', file: 'forecastbench_external.csv', col: 'Overall score', unit: 'pts', meta: 'ForecastBench', page: 'forecastbench', ran: 'Forecasting Research Institute',
    what: 'Predicting real events before they happen, so the answers can’t be in the training data.',
    note: 'Scored from 0 to 100, where always saying 50% earns 50. Perfect scores aren’t possible, because the future is uncertain.' },

  // ───────── Software engineering ─────────
  { key: 'frontierswe', group: 'code', name: 'FrontierSWE', file: 'frontierswe_external.csv', col: 'Score', meta: 'FrontierSWE', page: 'frontierswe', ran: 'FrontierSWE',
    what: '34 very large engineering tasks, such as rewriting git in another language, with up to 20 hours for each.' },
  { key: 'frontiercode', group: 'code', name: 'FrontierCode', file: 'frontiercode_external.csv', col: 'Main score', meta: 'FrontierCode', page: 'frontiercode', review: 'frontiercode', ran: 'Cognition',
    what: 'Fixes for real open-source issues, judged on whether a maintainer would merge them, not just on passing tests.',
    note: 'Version 1.1, the 100 hardest tasks.' },
  { key: 'mirrorcode', group: 'code', name: 'MirrorCode', file: 'mirrorcode.csv', col: 'Best score (across scorers)', meta: 'MirrorCode', page: 'mirrorcode', ran: 'epoch',
    what: 'Rebuilding whole programs from scratch without seeing their source code.' },
  { key: 'cursorbench', group: 'code', name: 'CursorBench', file: 'cursorbench_external.csv', col: 'Score', meta: 'CursorBench', page: 'cursorbench', review: 'cursorbench', ran: 'Cursor',
    what: 'Ambiguous tasks across many files, taken from real coding sessions in Cursor.',
    note: 'Run by a company that sells its own coding models.' },
  { key: 'deepswe', group: 'code', name: 'DeepSWE', file: 'deepswe_external.csv', col: 'Pass@1', meta: 'DeepSWE', page: 'deepswe', review: 'deepswe', ran: 'Datacurve',
    what: '113 long coding tasks written from scratch for 91 open-source projects.' },
  { key: 'terminal-bench', group: 'code', name: 'Terminal-Bench 2', file: 'terminalbench_external.csv', col: 'Accuracy mean', meta: 'Terminal Bench', page: 'terminal-bench', ran: 'Terminal-Bench',
    what: 'Jobs done entirely in a computer’s command line.',
    note: 'Scores depend on the tool wrapped around a model as well as the model itself.' },
  { key: 'swe-bench', group: 'code', name: 'SWE-bench Verified', file: 'swe_bench_verified.csv', col: 'Best score (across scorers)', meta: 'SWE-Bench verified', page: 'swe-bench-verified', review: 'swe-bench-verified', ran: 'epoch',
    what: 'Fixing real GitHub issues in 12 Python projects. Until recently, the standard coding test.' },

  // ───────── Computer use and paid work ─────────
  { key: 'rli', group: 'work', name: 'Remote Labor Index', file: 'rli_external.csv', col: 'Score', meta: 'Remote Labor Index', page: 'rli', review: 'rli', ran: 'Center for AI Safety and Scale AI',
    what: '240 real freelance projects, from design to data analysis, done from start to finish.' },
  { key: 'apex-agents', group: 'work', name: 'APEX-Agents', file: 'apex_agents_external.csv', col: 'Pass@1 score', meta: 'APEX-Agents', page: 'apex-agents', review: 'apex-agents-1-1', ran: 'Mercor',
    what: '480 long tasks in investment banking, consulting and corporate law, using office software and files.' },
  { key: 'osworld-2', group: 'work', name: 'OSWorld 2.0', file: 'osworld_2_external.csv', col: 'Binary accuracy', meta: 'OSWorld 2.0', page: 'osworld-2', ran: 'XLANG Lab',
    what: '108 computer tasks that take a skilled person about 1.6 hours each. Only fully finished tasks count.' },
  { key: 'gdp-pdf', group: 'work', name: 'GDP.pdf', file: 'gdp_pdf_external.csv', col: 'GDP.pdf score', meta: 'GDP.pdf', page: 'gdp-pdf', ran: 'Surge AI',
    what: 'Questions about real professional documents, such as manuals, wiring diagrams and blueprints.' },
  { key: 'gdpval', group: 'work', name: 'GDPval', file: 'gdpval_external.csv', col: 'Win Rate (%)', meta: 'GDPval', page: 'gdpval', ran: 'OpenAI',
    what: 'Work from 44 occupations, compared blind with a human expert’s version.',
    note: 'The score is how often the AI’s version was judged better. Ties aren’t counted, so 50% isn’t quite “as good as an expert”.' },
  { key: 'vending-bench', group: 'work', name: 'Vending-Bench 2', file: 'vending_bench_2_external.csv', col: 'Score', unit: 'usd', meta: 'Vending-Bench 2', page: 'vending-bench-2', review: 'vending-bench-2', ran: 'Andon Labs',
    what: 'Running a simulated vending machine business for a year. The score is money in the bank at the end.' },

  // ───────── AI research and security ─────────
  { key: 'posttrainbench', group: 'risk', name: 'PostTrainBench', file: 'posttrainbench_external.csv', col: 'Average (%)', meta: 'PostTrainBench', page: 'post-train-bench', review: 'post-train-bench', ran: 'PostTrainBench',
    what: 'AI improving AI: the agent gets a small model, one GPU and 10 hours to make the model better.' },
  { key: 'exploitbench', group: 'risk', name: 'ExploitBench', file: 'exploitbench_external.csv', col: 'Mean capability', meta: 'ExploitBench', page: 'exploitbench', review: 'exploitbench', ran: 'Carnegie Mellon University',
    what: 'How far an agent gets in turning known bugs in Chrome’s JavaScript engine into working attacks.' },
  { key: 'cybench', group: 'risk', name: 'Cybench', file: 'cybench_external.csv', col: 'Unguided % Solved', meta: 'Cybench', page: 'cybench', ran: 'Cybench and developers’ own reports',
    what: 'Finding and exploiting security holes in practice challenges, without hints.',
    note: 'Some scores were reported by the companies that made the models.' },

  // ───────── Retired ─────────
  { key: 'arc-agi-1', group: 'old', name: 'ARC-AGI-1', file: 'arc_agi_external.csv', col: 'Score', meta: 'ARC-AGI', page: 'arc-agi', ran: 'ARC Prize', what: 'The original grid puzzles, from 2019. They resisted AI for about five years.' },
  { key: 'mock-aime', group: 'old', name: 'Mock AIME', file: 'otis_mock_aime_2024_2025.csv', col: 'Best score (across scorers)', meta: 'OTIS Mock AIME 2024-2025', page: 'otis-mock-aime-2024-2025', ran: 'epoch', what: '45 problems in the style of a US high school math competition.' },
  { key: 'math-5', group: 'old', name: 'MATH Level 5', file: 'math_level_5.csv', col: 'Best score (across scorers)', meta: 'MATH level 5', page: 'math-level-5', ran: 'epoch', what: 'The hardest problems from a set of math competitions.' },
  { key: 'osworld-1', group: 'old', name: 'OSWorld', file: 'os_world_external.csv', col: 'Score', scale: 0.01, meta: 'OSWorld', page: 'os-world', ran: 'OSWorld and developers’ own reports', what: 'Everyday computer tasks with a mouse and keyboard. Replaced by OSWorld 2.0.' },
  { key: 'mmlu', group: 'old', name: 'MMLU', file: 'mmlu_external.csv', col: 'EM', meta: 'MMLU', page: 'mmlu', ran: 'several sources', what: 'Multiple-choice exam questions in dozens of subjects. Once the headline number for every new model.' },
  { key: 'gsm8k', group: 'old', name: 'GSM8K', file: 'gsm8k_external.csv', col: 'EM', meta: 'GSM8K', page: 'gsm8k', ran: 'several sources', what: 'Grade-school math word problems.' },
  { key: 'hellaswag', group: 'old', name: 'HellaSwag', file: 'hella_swag_external.csv', col: 'Overall accuracy', meta: 'HellaSwag', page: 'hella-swag', ran: 'several sources', what: 'Picking the most sensible way to finish a description of an everyday scene.' },
];
