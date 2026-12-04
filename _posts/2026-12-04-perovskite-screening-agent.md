---
layout: post
title: "The language model never produces a number"
date: 2026-12-04
---

Materials scientists screening for new compounds ask questions that keep changing: which elements on which site, how much distortion is too much, what to rank by. Each change usually means someone rewrites a query or a script while the scientist waits. Working with materials scientists, I built an AI agent that takes out that step, with one hard rule: the language model never produces a number.

## Screen fast, validate only what survives

![Four stages from left to right, each costlier per candidate: a descriptor table of about a thousand perovskite oxides computed once; a plain-language agent screen taking seconds per step and producing a ranked shortlist; optional DFT at hours to days each, narrowing to a few worth making; and synthesis and testing at weeks each, where the first compound came out single-phase as intended. A fast loop circles the agent screen; a slow loop returns from the lab to the descriptor table.](/assets/img/perovskite-agent/fig2-screening-loop.png)
*Each stage costs more per candidate than the last, so each sees far fewer candidates. DFT is dashed because we have discussed it as a step but not run it.*

Testing a candidate material is slow and expensive. A heavier calculation like DFT takes hours to days per compound, and making and characterizing one in the lab takes weeks. Those stages only pay off if what reaches them deserves the effort. That is where the agent fits: a scientist narrows thousands of structures to a shortlist in a single conversation, asking, refining and asking again in seconds, and trusts the result enough to spend lab time on it. What the lab learns then shapes the next descriptors and the next questions.

## The fast loop, in real time

<video controls preload="metadata" width="100%" src="/assets/video/perovskite-agent-demo.mp4"></video>
*A real session, about four and a half minutes long. Nothing is cut or sped up; the video only pauses to zoom in.*

What to watch for:

- **0:24** I ask for perovskite oxides with only titanium on the B site and only calcium, strontium or barium on the A site. The agent says how it read the question and returns 67 structures. At **0:33** you can see the SQL it ran: the answer is the result of a query, not something the model remembered.
- **0:53 and 1:19** I change my mind twice, the way scientists do: cubic structures only, then only those with a global instability index above 0.2. Each change adds one step on top of the last, leaving 19 and then 11. At **1:31**, values that are estimated rather than computed carry a label, and the agent reports that none were dropped for a missing value.
- **1:42** A literature question: what do the papers say about how the tolerance factor relates to octahedral tilting and symmetry in these three compounds? A lead agent takes over. At **2:00** it pulls their descriptors from the table, then searches the papers. This part runs at real speed.
- **3:37** Before I see anything, a separate check tests every claim in the draft against the tool results and the papers. It finds five problems, including a formula the draft described wrongly and interpretations presented as findings, and sends the draft back.
- **3:57** The revised answer ties each claim to a numbered source, and the re-check passes. Where the agent interprets the numbers itself, it says so.
- **4:23** The checker also caught that my own structure classifier labels the hexagonal barium titanate entries as corner-sharing, when hexagonal polytypes are face-sharing. A tool that catches its builder's mistakes is the kind of tool I want.

## How it's built

![System diagram. A scientist asks a lead agent a question and gets a cited answer back. The lead agent plans, delegates and checks its draft, delegating to a literature reviewer, a graph agent, a data agent and domain calculators. The literature side, which is field-independent, parses, chunks, embeds and clusters about ten thousand curated papers into a search index and a knowledge graph. The domain side turns thousands of crystal structures from the Crystallography Open Database into a descriptor table through a descriptor engine that puts a status on every value; the data agent queries it with SQL, and calculators backed by versioned property models and published reference tables answer exactly, without an LLM.](/assets/img/perovskite-agent/fig1-agent-system.png)
*Peach boxes are language models; grey and white boxes are code. The literature half would work unchanged for another field; the domain half is where the materials science lives.*

I collected the experimentally reported perovskites in the Crystallography Open Database, decided from their atomic geometry which ones really are perovskites, and computed a table of descriptors my collaborators designed. The language models plan, delegate, write SQL and explain. Every number comes from code, and a few guardrails keep it that way:

- Every value comes from deterministic, versioned code and carries a status label: computed, estimated, missing or not applicable.
- Before an answer is shown, a separate check confirms that its numbers and claims are backed by a tool result or a retrieved source. Answers that fail are sent back and revised; in the video, it catches five problems and the agent fixes them.
- Every step of a screen is saved as a query, along with the full record of tool calls. When we reran a screen outside the app, we got exactly the same structures.

## What actually mattered

The agent isn't the clever part. What my collaborators valued was the pipeline underneath: clean structures, descriptors they designed themselves, and answers they can trace back to a calculation. The language model's job is narrower than it looks. It translates between the scientist's vocabulary and the data, and it explains results. That narrowness is what makes it trustworthy.

## From screen to lab

This is the slow loop in the first figure. In one real session, a collaborator narrowed a few thousand structures to a short ranked list in a single conversation. Without being told which compositions our groups had studied, the agent ranked one from their own line of research near the top. Our collaborators are now synthesizing compounds from that shortlist. The first came out as the intended single-phase structure, and further testing is under way.

## What's next

The agent can only use descriptors the experts have already written. The question I find most interesting is whether an agent can propose new ones without giving up the traceability that made this one useful: ground them in the literature, implement them as checked code, and test them against predictions frozen before the experiment. Heavier calculations such as DFT could also sit between the screen and the lab, checking what the descriptors can only approximate.

This work is with Boian Alexandrov, Dimiter Petsev, Sam Grosso, Lok-kun Tsui (F-REI) and Fernando Garzon (UNM), and a paper is in preparation. A live demo is available on request.
