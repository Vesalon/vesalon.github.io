---
layout: page
title: Projects & Publications
---

## Publications

<div class="card">
  <div class="card-title">Domain-Specific Retrieval-Augmented Generation Using Vector Stores, Knowledge Graphs, and Tensor Factorization</div>
  <div class="card-meta">Ryan C Barron*, Vesselin Grantcharov*, Selma Wanna, Maksim E Eren, Manish Bhattarai, Nicholas Solovyev, George Tompkins, Charles Nicholas, Kim Ø Rasmussen, Cynthia Matuszek, Boian S Alexandrov — ICMLA 2024</div>
  <p class="card-description">
    <span class="card-note">*Equal contribution: Ryan Barron and I are co-first authors.</span><br>
    Hybrid information retrieval system for materials science research combining graph databases for bibliometric queries with vector search for semantic retrieval, using query classification to route between approaches.
  </p>
  <div class="card-links">
    <a href="https://ieeexplore.ieee.org/abstract/document/10903241">Paper</a>
    <a href="https://arxiv.org/abs/2410.02721">Preprint</a>
  </div>
</div>

<div class="card">
  <div class="card-title">HEAL: Hierarchical Embedding Alignment Loss for Improved Retrieval and Representation Learning</div>
  <div class="card-meta">Manish Bhattarai, Ryan Barron, Maksim E. Eren, Minh N. Vu, Vesselin Grantcharov, Ismael Ismael, Valentin Stanev, Cynthia Matuszek, Vladimir I Valtchinov, Kim Rasmussen, Boian S. Alexandrov — KnowledgeNLP Workshop @ COLING 2025</div>
  <p class="card-description">
    Method for hierarchical embedding alignment to improve retrieval and representation learning in domain-specific applications.
  </p>
  <div class="card-links">
    <a href="https://aclanthology.org/2025.knowledgenlp-1.19/">Paper</a>
    <a href="https://arxiv.org/abs/2412.04661">Preprint</a>
  </div>
</div>

## Projects

<div class="card">
  <div class="card-title">Particle Sizing from Light Scattering</div>
  <div class="card-meta">2024 – present — UNM / Los Alamos National Laboratory</div>
  <p class="card-description">
    Using nonnegative matrix factorization with model selection (NMF<i>k</i>) to decide how many particle populations a dynamic light scattering measurement can actually resolve. NMF<i>k</i> recovers size distributions more accurately than the standard CONTIN and RJMCMC methods at every noise level tested, and resolves populations down to a 1.75× size ratio, where CONTIN needs 2.25×. Preprint coming soon.
  </p>
  <div class="card-links">
    <a href="{{ '/blog/one-peak-or-two/' | relative_url }}">Blog post</a>
  </div>
</div>

<div class="card">
  <div class="card-title">An AI Agent for Materials Discovery</div>
  <div class="card-meta">2024 – present — UNM / Los Alamos National Laboratory</div>
  <p class="card-description">
    An LLM agent that lets a materials scientist screen 2,240 experimentally reported perovskite oxides in plain language. It answers by querying expert-designed descriptors rather than generating numbers, so every result can be traced back. Its top candidates are now moving through synthesis and testing in the lab.
  </p>
  <div class="card-links">
    <a href="{{ '/blog/perovskite-screening-agent/' | relative_url }}">Blog post</a>
  </div>
</div>

<div class="card">
  <div class="card-title">Mixed-Precision Optimization for Physics-Informed Neural Networks</div>
  <div class="card-meta">2026 – present — UNM, with Amanda Bienz — JAX</div>
  <p class="card-description">
    Developing matrix-free Gauss–Newton methods in JAX that do most of their linear algebra in fast, low precision without losing accuracy. Running the inner solve in FP32 is up to 64× faster than FP64 on AI-oriented GPUs, and reusing one FP64 preconditioner across steps, training reaches target loss 1.8× faster than in full precision.
  </p>
  <div class="card-links">
    <a href="{{ '/blog/mixed-precision-gauss-newton/' | relative_url }}">Blog post</a>
  </div>
</div>
