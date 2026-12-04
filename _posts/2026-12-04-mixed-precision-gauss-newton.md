---
layout: post
title: "Same iterates, different answers: mixed-precision Gauss–Newton for PINNs"
date: 2026-12-04
math: true
---

Machine learning made peace with low precision years ago. Large models train in bf16 and increasingly in fp8, and the hardware has followed: most GPUs built for AI are fast at low precision and slow at double precision. On an NVIDIA L40S, a common data-center card, FP64 arithmetic runs at 1/64 the rate of FP32.

Scientific machine learning has mostly not made that move. The best recent results for physics-informed neural networks (PINNs) come from second-order optimizers, and those run entirely in FP64. This post is about how much of that work can drop to FP32 without losing the accuracy that makes second-order methods worth using. It is also about how I got there: by looking for a different result in double precision, not finding it, and realizing that the null result was telling me where to look.

The short version: with the right choice of inner solver and a few cheap checks, nearly half the time to a target loss disappears on a GPU like the L40S. The reasons come straight out of a numerical linear algebra textbook.

## Why PINNs want second-order methods

A PINN represents the solution of a differential equation as a neural network $$u_\theta(x)$$. Training minimizes a sum of squared residuals: how badly $$u_\theta$$ violates the equation at a set of collocation points, plus how badly it misses the boundary and initial conditions. Stack those residuals into a vector $$r(\theta)$$ with $$m$$ entries, and the loss is $$\mathcal L = \tfrac12\Vert r\Vert^2$$.

This is a nonlinear least-squares problem, and a notoriously badly conditioned one. The differential operator makes the residuals extremely sensitive to some directions in parameter space and almost blind to others. Adam and other first-order methods struggle with that kind of landscape; they often stall well short of the accuracy a classical solver would reach. [1]

Gauss–Newton methods handle it by solving a linear least-squares problem at every step. With $$J$$ the Jacobian of the residuals with respect to the $$n$$ parameters, the step $$p$$ minimizes

$$
\Vert Jp + r\Vert^2 + \mu\Vert p\Vert^2,
$$

where the damping $$\mu$$ keeps the step sensible. Recent work has pushed this approach to relative errors around $$10^{-6}$$ and beyond on fluid-dynamics benchmarks. [2, 9] The cost is that every outer step now contains a linear solve, and that solve is where all the time goes.

## Two tools: Krylov methods and sketching

For networks with tens of thousands of parameters, nobody forms $$J$$ as a matrix. Instead, the linear solve uses *Krylov methods*: iterative solvers that only need to multiply vectors by $$J$$ and by $$J^\top$$. In JAX those products are a forward-mode and a reverse-mode autodiff call (a JVP and a VJP), so the solver never sees the matrix at all. Each iteration costs a couple of these products and builds the answer from a growing set of directions, the *Krylov subspace*. The number of iterations needed depends on the conditioning of the system.

The best-known Krylov method is conjugate gradients (CG). It solves symmetric positive definite systems, so the classic way to apply it to least squares is through the normal equations, $$J^\top J$$. That squares the condition number of the problem. There is a whole family of methods that avoids this by working with $$J$$ itself, built on Golub–Kahan bidiagonalization: LSQR, LSMR, and Craig's method. [6] LSQR is where this project started for me. Learning how it computes the same answer as CG on the normal equations while working with a better-conditioned operator made me ask whether that difference matters in practice for PINNs.

The second tool is *sketching*. If a matrix is badly conditioned, a preconditioner can reshape it so that a Krylov method converges in a few dozen iterations instead of thousands. Randomized Nyström preconditioning builds one cheaply: multiply the Gram matrix by a few hundred random vectors, and from those products recover its largest eigenvalues and their directions. [8] Those are exactly the stiff directions that cause the trouble, and the preconditioner rescales them so the system looks nearly well conditioned. Bioli et al. showed that this works very well for Gauss–Newton PINN training. [4]

## The original question: speed and solvability

I started with two questions about the bidiagonalization family versus CG inside Gauss–Newton.

The first was speed. If LSQR or Craig needed fewer iterations than CG for the same step, that would be a direct saving.

The second, and the one I found more interesting, was solvability. I wanted to find a PINN problem so badly conditioned that CG fails outright, even in double precision, but a bidiagonalization method still succeeds. That would be a problem current methods cannot train, and a clean argument for changing the solver.

To answer these fairly, I built a matrix-free solver suite in JAX. It has three outer methods (Levenberg–Marquardt, a trust region, and a damped line search) and five inner solvers (CG, LSQR, LSMR, dual CG, and Craig), all with Nyström preconditioning. I ran it on a benchmark set of Kovasznay flow, a Helmholtz family with tunable difficulty, Allen–Cahn, and Poisson.

The answer to both questions was no. Once every solver used the same stopping test and the Nyström preconditioner was in place, the bidiagonalization methods and CG followed nearly identical trajectories: 0.97–1.01× the matrix-vector products. None of the problems had the "CG fails, bidiagonalization succeeds" behavior I was hoping for. The preconditioner had already removed the conditioning that might have separated them.

## Why that had to happen

In hindsight, the FP64 result was close to inevitable, and the reason points straight at the next step.

When there are fewer residuals than parameters ($$m < n$$, common for PINNs), the Gauss–Newton step is cheaper to compute in residual space. By the Woodbury identity, or equivalently the Karush–Kuhn–Tucker (KKT) conditions of a minimum-norm formulation, it reduces to an $$m \times m$$ system: [3, 5]

$$
(I_m + \mu^{-1}JJ^\top)\,y = -r, \qquad p = \mu^{-1}J^\top y.
$$

Dual CG runs CG on this system. Craig's method reaches the same step from the other side, by bidiagonalizing the wide matrix $$[\,J/\sqrt\mu \;\vert\; I_m\,]$$ without ever forming $$JJ^\top$$. With the same preconditioner, starting point, and stopping test, the two search the same Krylov subspace and produce **the same iterates in exact arithmetic**. [6]

So in principle there is nothing to find. Any difference between them can only come from rounding. In FP64 the unit roundoff is about $$10^{-16}$$, too small to matter here: on the Burgers problem below, FP64 Craig and FP64 dual CG finished within 10% of each other in final loss.

That reframes the question. If the solvers differ only through rounding, the place to look is where rounding is large. In FP32 the unit roundoff is about $$6\times10^{-8}$$, and FP32 is also where the speed is. On the L40S, FP32 Jacobian products ran 6–10× faster than FP64 ones in my runs. The solvability question had no answer. The speed question had a different answer than I expected: the gain comes from running in lower precision, not from taking fewer iterations.

## Where FP32 is safe: three rules of thumb

Moving everything to FP32 does not work. Three back-of-the-envelope estimates, standard first-order perturbation arguments, say which parts can move. [7] They give orders of magnitude, not rigorous bounds. Write $$\sigma_1$$ for the largest singular value of $$J$$, and $$\delta$$ for the relative error of a Jacobian product computed in FP32.

**1. The sketch must stay in FP64.** The Nyström sketch is built from products with $$JJ^\top$$, whose largest eigenvalue is $$\sigma_1^2$$. Rounding in those products has size about $$\delta\sigma_1^2$$, and it buries every eigenvalue below that level. The preconditioner needs eigenvalues down to the damping $$\mu$$, so the sketch needs $$\delta\sigma_1^2 \ll \mu$$. In FP32 this fails early in training. On Kovasznay flow, an FP32 sketch raised the average inner iteration count from 34 to about 450.

**2. In FP32, Craig beats dual CG.** Here the normal-equations lesson comes back. Craig applies $$J/\sqrt\mu$$, so a rounding error in a product enters its operator at relative size about $$\delta\sigma_1/\sqrt\mu$$. Dual CG applies $$JJ^\top/\mu$$, so the same error enters at size about $$\delta\sigma_1^2/\mu$$, larger by a factor of $$\sigma_1/\sqrt\mu$$. After preconditioning, dual CG works with a condition number that is the *square* of Craig's. This is the same reason every numerical linear algebra course tells you to solve least squares with QR rather than the normal equations. As training goes on, the damping shrinks with the loss, and the gap widens.

**3. Below a damping floor, go back to FP64.** The preconditioner fixes the few hundred stiffest directions and leaves the rest alone. In those remaining directions the operator has size about one, while FP32 rounding still has size about $$\delta\sigma_1/\sqrt\mu$$. When the two become comparable,

$$
\mu \lesssim (\delta\sigma_1)^2,
$$

rounding starts to dominate the solve. This is a rough indicator rather than a sharp cutoff, and it depends on the PDE and the network. It is cheap to measure, though: the sketch already computes $$\sigma_1^2$$, and $$\delta$$ comes from comparing FP32 and FP64 products on a few random vectors.

## Reusing the sketch

Rule 1 makes the FP64 sketch the expensive part. A rank-300 sketch needs 300 products with $$JJ^\top$$, and the standard approach rebuilds it at every outer step. [4] Once the inner solve runs in FP32, that sketch dominates the cost of a step.

The fix is to reuse it. The trick is to sketch the *undamped* matrix, $$JJ^\top \approx U\Lambda U^\top$$, and apply the current damping $$\mu_t$$ analytically from the cached eigenvalues and eigenvectors. With $$\lambda_\ell$$ the smallest retained eigenvalue, the preconditioner scales each captured direction by

$$
\sqrt{\frac{\lambda_\ell+\mu_t}{\lambda_i+\mu_t}}
$$

and leaves every other direction unchanged. The damping enters exactly. The only approximation is that $$U$$ and $$\Lambda$$ describe the Jacobian from the last refresh rather than the current one. Refreshing every $$K$$ steps divides the sketch cost by $$K$$.

FP32 and reuse need each other. On the problem below, FP32 alone with a fresh sketch every step was *slower* than plain FP64 (about 1,050 s versus 918 s to the target), because the FP64 sketch became the bottleneck. Reuse alone helps somewhat. The two together give the main result.

## A moving front

The test problem is a viscous Burgers equation in two space dimensions plus time ($$\nu = 0.004$$), taken from Jnini et al. [9] Its solution is a steep front that travels across the domain: hard for a PINN to resolve, and a good stress test for any shortcut. The network is a 10-layer, width-64 tanh MLP with 37,761 parameters, trained on 11,000 residuals. Every run uses a rank-300 Nyström preconditioner, a line search, and a 30-minute budget on one L40S.

In the *mixed* runs, everything outside the inner solve stays in FP64: the residuals, the loss, the gradient, the line search, the parameter update, and the sketch (refreshed every $$K$$ steps). Only the inner Krylov solve runs in FP32.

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

What the numbers say:

- **In FP64, the two solvers are interchangeable.** Craig and dual CG reach the same final loss within 10%, with relative solution errors of $$6$$–$$9\times10^{-6}$$. Exact-arithmetic equivalence holds up in practice.
- **In mixed precision, they are not.** Mixed Craig finishes 45–74× lower in loss than mixed dual CG, which on one seed never reaches $$10^{-8}$$ at all. That is rule 2.
- **Mixed Craig with reuse is the fastest way to a good loss.** It reaches $$10^{-8}$$ in 512 / 639 s, about 1.8× sooner than FP64 with a fresh sketch.
- **FP64 still wins at the very end.** The FP64 runs reach the lowest final loss, as rule 3 predicts once the damping gets small. The natural strategy is to switch back to FP64 late in training.

Reuse has limits too. Refreshing only every ten steps raised the final FP64 loss about 50× on this problem: the front moves, and an old sketch stops describing the current Jacobian.

## Things that silently broke in FP32

Getting FP32 to work at all took fixing several failures that never raised an error. They are worth knowing about for anyone trying this in JAX:

- **Hidden TF32 on Hopper GPUs.** On an H100, JAX by default runs float32 matrix multiplies in TF32, which keeps only 10 bits of mantissa. That made a supposedly symmetric preconditioner visibly unsymmetric and corrupted the Krylov recurrences. Requesting full precision for the small preconditioner matmuls fixed it.
- **A stabilizing shift that rounded away.** The Nyström construction adds a tiny shift before a Cholesky factorization. The FP64 default was below FP32 machine epsilon, so in FP32 the shift vanished. The matrix became numerically indefinite, and JAX's Cholesky returned NaNs instead of raising.
- **A line search that picked NaN.** `jnp.argmin`, like NumPy, treats NaN as the minimum. When a trial step overflowed, the line search selected exactly that step.
- **0/0 in the preconditioner** when the damping was set to zero, which either produced NaNs or zeroed out the directions the preconditioner was supposed to fix.

How derivatives are computed matters as well. For the PDE residuals on this deep tanh network, computing second derivatives with `jax.hessian` held up noticeably better in FP32 than Taylor-mode differentiation with `jax.experimental.jet`.

## What numerical linear algebra buys machine learning

The pieces in this story are old. Gauss–Newton dates to the 19th century; Craig's method, Golub–Kahan bidiagonalization, and the Woodbury identity to the mid-20th; the warning about the normal equations is in every textbook. Randomized sketching is newer, but it comes from the same community. What is new is the setting: neural networks as the model, autodiff providing the matrix-vector products, and hardware that rewards low precision.

My takeaway is that numerical linear algebra in SciML is more than a source of faster solvers. It also explains which shortcuts are safe and why. The search for a problem CG could not solve came up empty because two methods that are equivalent in exact arithmetic really are equivalent when rounding is negligible. That same equivalence predicted where they would come apart, and three short perturbation arguments turned that into a recipe.

Some questions are still open. A fixed refresh interval is crude: the growth in Krylov iterations, or repeated line-search backtracking, might signal when the sketch needs rebuilding. There is also a subtler one. Gauss–Newton-type preconditioning is known to counteract spectral bias, the tendency of networks to learn low frequencies first. [10] A moving front is a high-frequency feature, and on one seed mixed Craig led in training loss while already trailing slightly in solution error. A stale sketch may cost accuracy exactly at the front, even when the loss looks fine. A well-chosen refresh might help resolve it.

## References

1. P. Rathore et al. [Challenges in training PINNs: A loss landscape perspective](https://proceedings.mlr.press/v235/rathore24a.html). ICML, 2024.
2. A. Jnini, F. Vella, and M. Zeinhofer. [Gauss–Newton natural gradient descent for physics-informed computational fluid dynamics](https://arxiv.org/abs/2402.10680). arXiv:2402.10680, 2024.
3. A. Jnini and F. Vella. [Dual natural gradient descent for scalable training of physics-informed neural networks](https://openreview.net/forum?id=GDHVRy6SDd). TMLR, 2025.
4. I. Bioli, C. Marcati, and G. Sangalli. [Accelerating natural gradient descent for PINNs with randomized numerical linear algebra](https://doi.org/10.1016/j.cma.2026.119456). CMAME, 2027.
5. H. V. Henderson and S. R. Searle. [On deriving the inverse of a sum of matrices](https://doi.org/10.1137/1023004). SIAM Review, 1981.
6. M. A. Saunders. [Solution of sparse rectangular systems using LSQR and CRAIG](https://web.stanford.edu/group/SOL/papers/lsqr-craig-BIT1995.pdf). BIT, 1995.
7. N. J. Higham. [Accuracy and Stability of Numerical Algorithms](https://doi.org/10.1137/1.9780898718027), 2nd ed. SIAM, 2002.
8. Z. Frangella, J. A. Tropp, and M. Udell. [Randomized Nyström preconditioning](https://doi.org/10.1137/21M1466244). SIAM J. Matrix Anal. Appl., 2023.
9. A. Jnini et al. [Curvature-aware optimization for high-accuracy physics-informed neural networks](https://arxiv.org/abs/2604.05230). arXiv:2604.05230, 2026.
10. S. Jiang, A. Voronin, E. C. Cyr, and B. Southworth. [On the convergence behavior of preconditioned gradient descent toward the rich learning regime](https://openreview.net/forum?id=CXlsqTAf1E). ICLR, 2026.
