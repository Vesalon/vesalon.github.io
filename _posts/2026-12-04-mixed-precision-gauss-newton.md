---
layout: post
title: "Golub–Kahan bidiagonalization makes mixed-precision PINN training feasible and fast"
date: 2026-12-04
math: true
---

I first encountered LSQR in a numerical linear algebra (NLA) class. What stuck with me was that two ways of writing the same problem could give the computer such different jobs. Write least squares as the normal equations and the matrix $$A$$ becomes $$A^\top A$$, squaring its condition number. LSQR uses Golub–Kahan bidiagonalization to work with $$A$$ and its transpose in separate steps.

Later, when I was training physics-informed neural networks (PINNs) with Gauss–Newton, I had a least-squares problem to solve at every step. I figured that was a good place to see how LSQR acted as a drop-in replacement. I was looking for fewer Jacobian products, or a problem where the Golub–Kahan solver would keep going after conjugate gradients stalled. I tried four problems in double precision and conjugate gradients got through all four. The product counts ended practically in a tie.

And so it became clear that in double precision there was no real difference.

| GPU | Year | FP64 (TFLOPS) | FP32 (TFLOPS) | FP64 : FP32 |
|:--|--:|--:|--:|--:|
| A100 | 2020 | 9.7 | 19.5 | 1 : 2 |
| H100 SXM | 2022 | 34 | 67 | 1 : 2 |
| L40S | 2023 | 1.4 | 92 | 1 : 64 |
| B200 | 2024 | 37 | 75 | 1 : 2 |
| B300 (Blackwell Ultra) | 2025 | 1.2 | 75 | 1 : 60 |

*Peak vector (non-tensor-core) rates per GPU.*

The B300 kept almost all of the B200’s single-precision throughput and about a thirtieth of its double-precision throughput. The L40S I ran on makes much the same trade. On GPUs built for lower-precision machine learning, that trade becomes expensive when the least-squares solves take up nearly the whole training run.

I wondered, would solvers that behaved alike in double precision still behave alike at 32 bits?

## Where the time goes

A PINN trains a network $$u_\theta$$ to satisfy a differential equation. Its objective is $$\tfrac12\Vert r(\theta)\Vert^2$$, where $$r$$ stacks the equation residuals at collocation points alongside the boundary and initial-condition misfits. Differential operators are notoriously ill-conditioned, which is why first-order optimizers like Adam tend to stall well short of the accuracy a classical numerical solver would deliver. [1] Second-order Gauss–Newton methods push much further. [2, 9]

Each outer step of a Gauss–Newton optimizer solves a damped least-squares problem for the parameter update $$p$$,

$$
\min_p\; \Vert Jp + r\Vert^2 + \mu\Vert p\Vert^2,
$$

where $$J$$ is the Jacobian of the residuals and $$\mu$$ is a damping parameter. This linear solve eats away nearly all the runtime. With tens of thousands of network parameters, forming $$J$$ explicitly is out of the question; instead, Krylov iterative methods use only matrix–vector products involving $$J$$ and $$J^\top$$, which in JAX amount to a JVP and a VJP. I’d also encountered randomized sketching in that course, through methods like sketch-and-solve. Here I use a randomized Nyström sketch, which has become popular for preconditioning the Krylov solvein PINNs training. A few hundred products with the Gram matrix capture the stiffest modes, and the preconditioner rescales them to keep the iteration count manageable. [4, 5]

## One step, four solvers

That damped step can be written either as the normal equations or as a stacked least-squares problem:

$$
\arg\min_p\, \big\Vert (J^\top J + \mu I)\,p + J^\top r \big\Vert
\;=\;
\arg\min_p\, \left\Vert \begin{bmatrix} J \\ \sqrt\mu\, I \end{bmatrix} p + \begin{bmatrix} r \\ 0 \end{bmatrix} \right\Vert .
$$

When a problem has fewer residuals than parameters--common for a PINN--it is cheaper to work in residual space. [3, 7] There, $$p = J^\top y$$ with $$(JJ^\top + \mu I)\,y = -r$$, which is equivalently the minimum-norm solution to an underdetermined system with an auxiliary vector $$s$$ absorbing the damping:

$$
\begin{bmatrix} p \\ s \end{bmatrix}
= \arg\min \left\Vert \begin{bmatrix} p \\ s \end{bmatrix} \right\Vert
\quad\text{subject to}\quad
\begin{bmatrix} J & \sqrt\mu\, I \end{bmatrix} \begin{bmatrix} p \\ s \end{bmatrix} = -r .
$$

In parameter space, conjugate gradients (CG) acts on the Gram matrix $$J^\top J + \mu I$$, while LSQR works directly on the stacked matrix. In residual space, dual CG acts on $$JJ^\top + \mu I$$, while Craig's method works on the underdetermined system. Within each pair, exact arithmetic guarantees identical iterates. [6] The structural difference is that Gram-matrix solvers square the condition number of the operator they apply, whereas Golub–Kahan bidiagonalization methods (LSQR and Craig) do not.

In the double-precision tests on Kovasznay flow, Helmholtz, Allen–Cahn, and Poisson, the bidiagonalization methods used 0.97–1.01× as many Jacobian products as CG under a common stopping test.

On the L40S, the Jacobian products ran 6 to 10× faster in FP32. That made the inner solve worth moving to single precision. The change also made the difference between the two residual-space solvers, Craig and dual CG, visible.

## Keep the sketch, move the solve

Making mixed precision work requires being selective about what actually drops to 32 bits. Only the inner Krylov solve moves to FP32; the residuals, gradient, line search, parameter update, and Nyström sketch all remain in FP64. Keeping the sketch in double precision is non-negotiable—on Kovasznay flow, building the sketch in FP32 inflated the average inner iteration count from 34 to roughly 450.

An FP64 sketch, however, is not cheap. A rank-300 sketch requires 300 products with $$JJ^\top$$, and standard practice rebuilds it at every outer step [5]; once the inner solve speeds up, the sketch promptly takes over the runtime. The workaround is to sketch the undamped operator once, $$JJ^\top \approx U\Lambda U^\top$$, and fold in the current damping $$\mu_t$$ exactly, scaling each captured direction by $$\sqrt{(\lambda_\ell+\mu_t)/(\lambda_i+\mu_t)}$$, where $$\lambda_\ell$$ is the smallest retained eigenvalue. Refreshing the sketch only every $$K$$ steps is what makes mixed precision pay off: without reuse, the FP32 solver took about 1,050 s to hit the target loss, actually trailing plain FP64 at 918 s.

## A moving front

The real stress test is a viscous Burgers equation in two spatial dimensions plus time ($$\nu = 0.004$$), taken from Jnini et al. [9], whose solution is a steep front sweeping across the domain. I trained a 10-layer, width-64 tanh MLP (37,761 parameters) on 11,000 residuals using a rank-300 Nyström preconditioner, a line search, and a 30-minute budget on a single L40S.

![Two log-scale panels sharing an elapsed-time axis in seconds. Left: training loss, with a dotted line at 1e-8. Right: relative L2 error of the solution. Four solvers, two seeds each: Craig mixed K=3 (red), dual CG mixed K=3 (purple), Craig FP64 K=3 (blue), Craig FP64 K=1 (gray). Mixed Craig has the lowest loss for most of the run, mixed dual CG ends highest, and FP64 Craig with a fresh sketch ends lowest.](/assets/img/mixed-precision-gn/burgers-loss-error.svg)
*Training loss (left) and relative $$L^2$$ error of the solution (right) against wall-clock time on one L40S; solid and dashed lines are two seeds. Mixed Craig with sketch reuse leads in loss for most of the run, and FP64 Craig with a fresh sketch reaches the lowest final loss. FP64 dual CG is omitted because it overlaps FP64 Craig.*

| Solver | Precision | $$K$$ | Time to loss $$10^{-8}$$ (s) | Final loss |
|:--|:--|--:|--:|--:|
| Craig | FP64 | 1 | 918 / 1,205 | $$3.2\times10^{-11}$$ / $$9.4\times10^{-11}$$ |
| Dual CG | FP64 | 1 | 949 / 1,208 | $$3.0\times10^{-11}$$ / $$8.6\times10^{-11}$$ |
| Craig | FP64 | 3 | 727 / 830 | $$1.1\times10^{-10}$$ / $$2.5\times10^{-10}$$ |
| Craig | Mixed | 3 | 512 / 639 | $$2.0\times10^{-10}$$ / $$4.6\times10^{-10}$$ |
| Dual CG | Mixed | 3 | 1,555 / never | $$8.7\times10^{-9}$$ / $$3.4\times10^{-8}$$ |

*Each cell gives seed 1 / seed 2. $$K$$ is the number of outer steps between sketch refreshes.*

In FP64, Craig and dual CG are virtually indistinguishable, ending within 10% of each other in final loss. In FP32, they might as well be solving different problems. Mixed Craig finishes 45 to 74× lower in loss than mixed dual CG, which stalls short of $$10^{-8}$$ entirely on the second seed. With the same sketch refresh schedule ($$K=3$$), mixed Craig reaches $$10^{-8}$$ 1.3–1.4× as fast as FP64 Craig. Compared with rebuilding the sketch every step in FP64, the combined gain from mixed precision and sketch reuse is about 1.8×. FP64 with a fresh sketch reaches the lowest loss by the end of the 30-minute run.

## Three precision limits

Standard first-order perturbation analysis [8] accounts for almost everything in that table. Write $$\sigma_1$$ for the largest singular value of $$J$$ and $$\delta$$ for the relative error of an FP32 Jacobian product:

1. **The Nyström sketch has to stay in FP64.** Rounding error in products with $$JJ^\top$$ scales like $$\delta\sigma_1^2$$, which buries every eigenvalue below that threshold. Because the preconditioner needs accurate spectral information all the way down to $$\mu$$, an FP32 sketch is blind to the very modes it is supposed to tame.
2. **Craig absorbs FP32 noise far better than dual CG.** Craig applies $$J/\sqrt\mu$$, so rounding enters at a relative size of $$\delta\sigma_1/\sqrt\mu$$. Dual CG applies $$JJ^\top/\mu$$, where the same error enters at $$\delta\sigma_1^2/\mu$$—amplified by a factor of $$\sigma_1/\sqrt\mu$$ that only grows worse as the optimizer shrinks the damping.
3. **Below a damping floor, even Craig should return to FP64.** Once $$\mu \lesssim (\delta\sigma_1)^2$$, floating-point noise becomes comparable to the unpreconditioned tail of the operator, which is why pure FP64 still finishes lowest. Fortunately, both ingredients are cheap to monitor: the sketch already hands you $$\sigma_1$$, and comparing FP32 and FP64 products on a handful of random vectors gives $$\delta$$. Together, they tell you when to switch back.

## What I still don't know

The perturbation bounds line up neatly with the experiments, and shorter runs on Kovasznay flow and Helmholtz point in the same direction—in fact, mixed Craig with sketch reuse on an L40S outpaced fresh-sketch FP64 on an H100, a card where FP64 is still fast. The obvious next step is to broaden the evidence: more seeds, more PDEs, and a full Burgers comparison on the H100.

Two subtler questions remain open. First, when should the sketch be refreshed? Stretching the interval to every ten steps made the final loss roughly 50× worse on Burgers, so the cadence clearly matters; a spike in Krylov iterations or repeated line-search backtracking may be a better trigger than a fixed $$K$$. Second, what happens to accuracy right at the moving front? Gauss–Newton preconditioning is valuable precisely because it counters spectral bias—a network's habit of learning smooth, low-frequency features first [10]—and on one seed mixed Craig led in training loss while trailing slightly in relative $$L^2$$ error. A stale sketch may quietly erode accuracy on the sharp features that the global loss is worst at revealing.

On Burgers, Craig’s method got useful work out of FP32, and reusing the FP64 sketch made that pay off in training time. The damping bound suggests when to switch the solve back to FP64. I’d like to test whether switching there keeps the early speedup and recovers the accuracy of an all-FP64 run.

## References

1. P. Rathore et al. [Challenges in training PINNs: A loss landscape perspective](https://proceedings.mlr.press/v235/rathore24a.html). ICML, 2024.
2. A. Jnini, F. Vella, and M. Zeinhofer. [Gauss–Newton natural gradient descent for physics-informed computational fluid dynamics](https://arxiv.org/abs/2402.10680). arXiv:2402.10680, 2024.
3. A. Jnini and F. Vella. [Dual natural gradient descent for scalable training of physics-informed neural networks](https://openreview.net/forum?id=GDHVRy6SDd). TMLR, 2025.
4. Z. Frangella, J. A. Tropp, and M. Udell. [Randomized Nyström preconditioning](https://doi.org/10.1137/21M1466244). SIAM J. Matrix Anal. Appl., 2023.
5. I. Bioli, C. Marcati, and G. Sangalli. [Accelerating natural gradient descent for PINNs with randomized numerical linear algebra](https://doi.org/10.1016/j.cma.2026.119456). CMAME, 2027.
6. M. A. Saunders. [Solution of sparse rectangular systems using LSQR and CRAIG](https://web.stanford.edu/group/SOL/papers/lsqr-craig-BIT1995.pdf). BIT, 1995.
7. H. V. Henderson and S. R. Searle. [On deriving the inverse of a sum of matrices](https://doi.org/10.1137/1023004). SIAM Review, 1981.
8. N. J. Higham. [Accuracy and Stability of Numerical Algorithms](https://doi.org/10.1137/1.9780898718027), 2nd ed. SIAM, 2002.
9. A. Jnini et al. [Curvature-aware optimization for high-accuracy physics-informed neural networks](https://arxiv.org/abs/2604.05230). arXiv:2604.05230, 2026.
10. S. Jiang, A. Voronin, E. C. Cyr, and B. Southworth. [On the convergence behavior of preconditioned gradient descent toward the rich learning regime](https://openreview.net/forum?id=CXlsqTAf1E). ICLR, 2026.
