---
margin-left: 2cm
margin-right: 2cm
margin-top: 1.5cm
margin-bottom: 1.5cm
output: pdf_document
colorlinks: true
---
\pagenumbering{gobble}
\centerline{\Huge Ves Grantcharov}
\vspace{0.4em}
\centerline{\href{mailto:ves@unm.edu}{ves@unm.edu} $\cdot$ \href{https://vesgrantcharov.com}{vesgrantcharov.com} $\cdot$ \href{https://github.com/Vesalon}{GitHub} $\cdot$ \href{https://scholar.google.com/citations?user=tyQm-wUAAAAJ}{Google Scholar} $\cdot$ \href{https://www.linkedin.com/in/ves-grantcharov/}{LinkedIn}}

**Research interests:** scientific machine learning, inverse problems, and numerical optimization; AI agents for scientific discovery.

# Education

\textbf{\large University of New Mexico} \hfill 2024 – present (expected early 2028)\
PhD Candidate, Nanoscience and Microsystems Engineering\
Advisor: Dimiter Petsev. Mentors: Boian Alexandrov (LANL), Amanda Bienz (UNM)

\textbf{\large Georgia Institute of Technology} \hfill 2014 – 2019\
BSc, Discrete Mathematics; Minor, Computer Science (Intelligence)

# Publications

- Ryan C. Barron\*, **Vesselin Grantcharov**\*, Selma Wanna, Maksim E. Eren, Manish Bhattarai, Nicholas Solovyev, George Tompkins, Charles Nicholas, Kim Ø. Rasmussen, Cynthia Matuszek, Boian S. Alexandrov. "Domain-Specific Retrieval-Augmented Generation Using Vector Stores, Knowledge Graphs, and Tensor Factorization." *ICMLA*, 2024. \*Equal contribution; 67 citations.

- Manish Bhattarai, Ryan Barron, Maksim E. Eren, Minh N. Vu, **Vesselin Grantcharov**, Ismael Ismael, Valentin Stanev, Cynthia Matuszek, Vladimir I. Valtchinov, Kim Rasmussen, Boian S. Alexandrov. "HEAL: Hierarchical Embedding Alignment Loss for Improved Retrieval and Representation Learning." *KnowledgeNLP Workshop, COLING*, 2025.

- **Vesselin Grantcharov**, Boian Alexandrov, Dimiter Petsev, Duc Truong. "NMF*k* for Recovering Particle Size Distributions from Dynamic Light Scattering." To be submitted to *Journal of Chemical Physics*.

- **Vesselin Grantcharov** et al. An LLM agent for expert-driven screening of perovskite oxides. *In preparation.*

# Research Experience

\textbf{\large University of New Mexico / Los Alamos National Laboratory} \hfill 2024 – present\
*PhD Researcher, [Smart Tensors Group](https://tensors.lanl.gov/team/)*

**Particle size distributions from dynamic light scattering.** Adapted NMF*k*, a model-selection method from nonnegative matrix factorization, to determine how many particle populations a light-scattering measurement can resolve, an ill-posed Laplace inversion. NMF*k* recovers distributions more accurately than the standard regularized (CONTIN) and Bayesian (RJMCMC) methods at every noise level tested, and resolves populations down to a 1.75× size ratio, where CONTIN needs 2.25×.

**AI agent for perovskite materials discovery.** Built an LLM agent with which a materials scientist screens 2,240 experimentally reported perovskite oxides in plain language. The agent answers by querying expert-designed descriptors rather than generating numbers, so every result is traceable. Its top candidates are now moving through synthesis and experimental testing.

**Retrieval-augmented generation for scientific literature.** Co-developed a RAG system combining knowledge graphs, vector search, and tensor factorization for materials-science literature (ICMLA 2024), with follow-up work on embedding alignment (COLING 2025 workshop).

\textbf{\large University of New Mexico} \hfill 2026 – present\
*Research Assistant with Amanda Bienz*

**Mixed-precision second-order optimization for physics-informed neural networks.** Developing matrix-free Gauss–Newton methods in JAX that run the inner linear solve in FP32, which is up to 64× faster than FP64 on AI-oriented GPUs. Showed that Craig's method tolerates FP32 far better than the standard dual formulation, and derived estimates predicting where FP32 stops being safe. Reusing one FP64 Nyström preconditioner across steps, training reaches target loss 1.8× faster than in full precision.

\newpage

\textbf{\large Georgia Institute of Technology} \hfill 2018 – 2019\
*Undergraduate Researcher with Ernest Croot*

**Additive combinatorics.** Searched for large cap sets, sets with no three-term arithmetic progression, using isomorphism-reduced graph search.

\textbf{\large Los Alamos National Laboratory} \hfill Summer 2016\
*Intern*

Developed official Julia packages for nonnegative matrix factorization and support vector machines in the MADS.jl ecosystem.

# Industry Experience

\textbf{\large Fitch Ratings}, New York \hfill 2022 – 2024\
*Senior Machine Learning Engineer*

- Built and shipped a RAG assistant over 270k research documents to premium subscribers ([press release](https://www.fitchsolutions.com/news/fitch-genie-ai-chat-solution-added-to-fitch-ratings-pro-research-platform-22-07-2025)), fixing poor retrieval relevance with entity-based query filtering.
- Led LLM-based extraction of ESG metrics from company reports.

\textbf{\large Lifion by ADP}, New York \hfill 2020 – 2022\
*Machine Learning Engineer / Applied Scientist*

- Designed learning-to-rank search personalization and hybrid vector–lexical search.

\textbf{\large Georgia-Pacific}, Atlanta \hfill 2019 – 2020\
*Data Engineer*

- Predicted plywood quality grades from manufacturing sensor time series.

# Awards

Student Research Grant, University of New Mexico \hfill 2026\
Graduate Student Excellence Award, UNM School of Engineering \hfill 2025\
ACM ICPC Southeast Regional, 4th place \hfill 2018\
Putnam Mathematical Competition, 70th and 60th percentile \hfill 2016, 2015

# Skills

**Languages and libraries:** Python (JAX, PyTorch, NumPy, SciPy), C, CUDA, Julia, SQL\
**Systems:** MPI/NCCL, Slurm, Docker, Kubernetes, AWS, Azure, GCP\
**LLM tooling:** LangGraph, Neo4j, vector search\
**Graduate coursework:** Numerical Linear Algebra, Numerical ODEs, Parallel Processing, Deep Reinforcement Learning, Stochastics, Advanced Microsystems Engineering, Engineering Electromagnetism, Material Characterization Methods, Chemistry and Physics at the Nanoscale
