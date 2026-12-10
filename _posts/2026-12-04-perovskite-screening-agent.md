---
layout: post
title: "LLM-assisted materials discovery, built on deterministic tools"
date: 2026-12-04
---

Perovskites are crystals with the formula $$\mathrm{ABX_3}$$: a larger cation on the A site, a smaller cation on the B site, and an anion X such as oxygen. Two or more elements can also share a site. In the simplest case, $$\mathrm{A_xA'_{1-x}BX_3}$$, elements A and A′ split the A site in the proportion $$x$$, and each choice of elements and proportions is a different material. There are far more candidates than any lab could make, so finding the few worth making starts with rapid screening: filtering crystal structures by descriptors, heuristics we designed to estimate from a structure or a composition how a compound is likely to behave.

The screening questions change as the work goes on: which elements on which site, how much distortion is too much, what to rank by. Each change used to mean someone rewriting a query or a script while the scientist waited. With collaborators at F-REI and the University of New Mexico, I built an AI agent that answers these questions in plain language. A language model plans the work and explains the results; deterministic, versioned code computes every number.

This post comes ahead of a paper, now in preparation, that covers the underlying science in depth, from the descriptors themselves to the experimental results; here I describe the AI system and the screening process, and keep the chemistry general so as not to preempt the paper.

## Screen fast, validate only what survives

![Four stages from left to right, each costlier per candidate: a descriptor table of about a thousand perovskite oxides, computed once so its cost is amortized; an agent screen at seconds per step, producing a ranked shortlist; optional DFT at hours to days each, narrowing to a few worth making; and synthesis and characterization at weeks each, where one new candidate has been made and came out single-phase. A fast loop circles the agent screen; a slow loop returns from the lab to the descriptor table, as lab results refine the screen.](/assets/img/perovskite-agent/fig2-screening-loop.png)
*Each stage costs more per candidate than the last, so each sees far fewer candidates.*

A DFT calculation takes hours to days per compound, and synthesizing and characterizing one in the lab takes weeks. The screen exists to downselect: to discard the nonstarters while that is still cheap, so that only a handful of candidates reach DFT and fewer still reach the lab. The agent turns each round of downselection into seconds. In one conversation, a scientist narrows thousands of structures to a ranked shortlist, adding or relaxing a criterion at each step. Results from the lab then return to the screen: whether a compound behaves as its descriptors predicted tells the scientists which thresholds to tighten in the next round.

## The fast loop

<video controls preload="metadata" width="100%" src="/assets/video/perovskite-agent-demo.mp4"></video>
*One session, about four and a half minutes, uncut and at real speed. The video only pauses to zoom in.*

What to watch for:

- **0:24** I ask for perovskite oxides with only titanium on the B site and only calcium, strontium or barium on the A site. The agent says how it read the question and returns 67 structures. At **0:33** you can see the SQL query that produced them.
- **0:53 and 1:19** I narrow the question twice: cubic structures only, then only those with a global instability index above 0.2. Each change adds one step on top of the last, leaving 19 and then 11. At **1:31**, values that are estimated rather than computed carry a label, and the agent reports that none were dropped for a missing value.
- **1:42** A literature question: what do the papers say about how the tolerance factor relates to octahedral tilting and symmetry in these three compounds? A lead agent takes over. At **2:00** it pulls their descriptors from the table, then searches the papers.
- **3:37** Before I see anything, a separate check tests every claim in the draft against the tool results and the papers. It finds five problems, including a misdescribed formula and interpretations presented as findings, and sends the draft back.
- **3:57** The revised answer ties each claim to a numbered source, and the re-check passes. Where the agent interprets the numbers itself, it says so.
- **4:23** The checker also catches an error in my own structure classifier: it labels the hexagonal barium titanate entries as corner-sharing, but hexagonal polytypes are face-sharing.

## How it's built

![System diagram. A scientist asks a lead agent a question and gets a cited answer back. The lead agent plans, delegates and checks its draft, delegating to a literature reviewer, a graph agent, a data agent and calculators. The literature side, which is field-independent, parses, chunks, embeds and clusters about ten thousand curated papers into a search index and a knowledge graph. The domain side has two paths. Thousands of crystal structure files from the Crystallography Open Database pass through a descriptor engine that puts a status on every value, producing a precomputed table with one row per crystal that the data agent queries with SQL. Descriptors that need only the composition come from versioned formula models backed by published reference tables, which the calculators run on demand for any formula, without an LLM.](/assets/img/perovskite-agent/fig1-agent-system.png)
*Peach boxes are language models; grey and white boxes are code. The literature half contains nothing specific to materials. In the domain half, descriptors that need the full crystal structure are precomputed into a table, and descriptors that need only the chemical formula are computed on demand.*

What my collaborators valued most was the pipeline under the agent: clean crystal structures, descriptors we designed together, and answers they can trace back to a calculation. I collected the experimentally reported perovskites in the Crystallography Open Database, decided from their atomic geometry which ones really are perovskites, and computed the structure-based descriptors for each into one table. Descriptors that depend only on the chemical formula need no structure file, so calculators compute them for any composition the scientist names. The language models plan, delegate, write SQL and explain results; every number comes from code. Three guardrails keep it that way:

- Every value carries a status label: computed, estimated, missing or not applicable. The code that computes it is deterministic and versioned.
- Before an answer is shown, a separate check confirms that its numbers and claims are backed by a tool result or a retrieved source. Answers that fail go back for revision.
- Every step of a screen is saved as a query, along with the full record of tool calls. When we reran a screen outside the app, we got exactly the same structures.

## From screen to lab

In one conversation, a collaborator used the agent to narrow a few thousand structures to a short ranked list. One of its proposals was a composition the group had not made before and judged worth pursuing. They have since synthesized it as the intended single-phase perovskite, and characterization is under way.

A live demo is available on request.
