---
layout: post
title: "Same iterates, different answers: mixed-precision Gauss–Newton for PINNs"
date: 2026-12-04
math: true
---

Most of machine learning trains in low precision now, and GPUs have followed: on an NVIDIA L40S, a common data-center card, FP64 runs at 1/64 the rate of FP32. Second-order optimizers for physics-informed neural networks (PINNs) still run entirely in FP64. I've been working out how much of that work can move to FP32. On a hard moving-front problem, the answer so far is enough to reach a training loss of $$10^{-8}$$ about 1.8× sooner, provided you pick the right inner solver. Pick a solver that is mathematically equivalent to it, and the final loss comes out 45–74× worse.

That gap between two equivalent solvers is what this post is about, and I found it while looking for something else.

## The setup

A PINN trains a network $$u_\theta$$ to satisfy a differential equation by minimizing $$\tfrac12\Vert r(\theta)\Vert^2$$, where $$r$$ stacks the equation residuals at collocation points and the boundary and initial-condition misfits. The differential operator makes this least-squares problem badly conditioned, and first-order methods like Adam often stall well short of the accuracy a classical solver reaches. [1] Gauss–Newton methods get much further [2, 9]. Each step solves a damped linear least-squares problem,

$$
\min_p\; \Vert Jp + r\Vert^2 + \mu\Vert p\Vert^2,
$$

where $$J$$ is the Jacobian of the residuals and $$\mu$$ is the damping. That inner solve is where the time goes.

With tens of thousands of parameters, $$J$$ is never formed. Krylov methods solve the system using only products with $$J$$ and $$J^\top$$, which in JAX are a JVP and a VJP. The number of products they need grows with the conditioning, so the solve is preconditioned with a randomized Nyström sketch. A few hundred products with $$JJ^\top$$ recover its largest eigenvalues and their directions, which are the stiff ones, and the preconditioner rescales them. [4, 5]

## What I was originally after

This started with LSQR. Conjugate gradients (CG), the standard Krylov method, works on the normal equations and so squares the condition number. LSQR, LSMR and Craig's method avoid that by working with $$J$$ directly through Golub–Kahan bidiagonalization. [6] I wanted to know whether the difference matters for PINNs in two ways. Do these methods need fewer products than CG? And is there a PINN so badly conditioned that CG fails even in FP64 while they still converge?

To find out, I built a matrix-free solver suite in JAX. It has three outer methods (Levenberg–Marquardt, a trust region and a damped line search) and five Nyström-preconditioned inner solvers (CG, LSQR, LSMR, dual CG and Craig). I ran it on Kovasznay flow, Helmholtz, Allen–Cahn and Poisson. With a common stopping test, the bidiagonalization methods used 0.97–1.01× the products of CG, and no problem broke CG.

For two of those solvers, the math says that is exactly what should happen. When there are fewer residuals than parameters, as is typical for PINNs, the step is cheaper to compute in residual space [3, 7]:

$$
(I_m + \mu^{-1}JJ^\top)\,y = -r, \qquad p = \mu^{-1}J^\top y.
$$

Dual CG runs CG on this $$m\times m$$ system. Craig's method reaches the same step by bidiagonalizing $$[\,J/\sqrt\mu \;\vert\; I_m\,]$$, without ever forming $$JJ^\top$$. With the same preconditioner and stopping test, the two produce the same iterates in exact arithmetic. [6] Any difference between them has to come from rounding, and FP64 rounding is too small to matter: on the Burgers problem below, their final losses agree to within 10%.

FP32 rounding errors are about half a billion times larger, and FP32 is also where the speed is: on the L40S, FP32 Jacobian products ran 6–10× faster than FP64. So the question changed from which solver is faster to which solver survives single precision.

## Which parts can drop to FP32

First-order perturbation estimates [8] give three rules. Write $$\sigma_1$$ for the largest singular value of $$J$$, and $$\delta$$ for the relative error of a Jacobian product computed in FP32.

1. **Keep the sketch in FP64.** Rounding in products with $$JJ^\top$$ has size about $$\delta\sigma_1^2$$ and buries every eigenvalue below that level, but the preconditioner needs eigenvalues down to $$\mu$$. On Kovasznay flow, an FP32 sketch raised the average inner iteration count from 34 to about 450.
2. **Solve with Craig, not dual CG.** Craig applies $$J/\sqrt\mu$$, so a rounding error in a product enters at relative size $$\delta\sigma_1/\sqrt\mu$$. Dual CG applies $$JJ^\top/\mu$$, where the same error enters at $$\delta\sigma_1^2/\mu$$, larger by a factor of $$\sigma_1/\sqrt\mu$$. This is the textbook reason to solve least squares with QR instead of the normal equations, and the factor grows as the damping shrinks during training.
3. **Return to FP64 once $$\mu \lesssim (\delta\sigma_1)^2$$.** Past that point, rounding is as large as the part of the operator the preconditioner leaves alone. Both quantities are cheap to track: the sketch gives $$\sigma_1$$, and comparing FP32 and FP64 products on a few random vectors gives $$\delta$$.

Rule 1 has a price. A rank-300 sketch costs 300 products with $$JJ^\top$$ and is usually rebuilt at every outer step [5], so once the solve runs in FP32, the sketch dominates. Instead, I sketch the undamped matrix once, $$JJ^\top \approx U\Lambda U^\top$$, and apply the current damping $$\mu_t$$ exactly. Each captured direction is scaled by $$\sqrt{(\lambda_\ell+\mu_t)/(\lambda_i+\mu_t)}$$, where $$\lambda_\ell$$ is the smallest retained eigenvalue, and the sketch is refreshed every $$K$$ steps. FP32 needs this reuse to pay off. With a fresh sketch at every step, FP32 took about 1,050 s to reach the target, slower than the 918 s of plain FP64.

## A moving front

The test problem is a viscous Burgers equation in two space dimensions plus time ($$\nu = 0.004$$), from Jnini et al. [9] Its solution is a steep front that crosses the domain. The network is a 10-layer, width-64 tanh MLP (37,761 parameters) trained on 11,000 residuals, with a rank-300 Nyström preconditioner, a line search, and 30 minutes on one L40S. In the mixed runs only the inner Krylov solve is in FP32. The residuals, gradient, line search, parameter update and sketch all stay in FP64.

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

In FP64, Craig and dual CG are interchangeable. In mixed precision they split the way rule 2 predicts. Craig finishes 45–74× lower in loss than dual CG, which never reaches $$10^{-8}$$ on one of the two seeds. Mixed Craig with reuse reaches $$10^{-8}$$ in 512 and 639 s, about 1.8× sooner than FP64 with a fresh sketch. FP64 still ends with the lowest loss, as rule 3 predicts once the damping gets small, which suggests finishing training in FP64.

## Where this goes next

The estimates line up with what the runs show, and shorter runs on Kovasznay flow and Helmholtz point the same way: there, mixed Craig with reuse on an L40S beat fresh-sketch FP64 running on an H100, a GPU where FP64 is fast. The next step is to put the recipe under more pressure: more seeds and problems, and a full Burgers comparison on the H100.

Two questions interest me most. The first is when to refresh the sketch. Refreshing only every ten steps cost about 50× in final loss here, so the interval matters. Growth in Krylov iterations or repeated line-search backtracking might be the right signal. The second is accuracy at the front. Gauss–Newton-type preconditioning counteracts spectral bias, the tendency of networks to learn low frequencies first [10], and on one seed mixed Craig led in loss while trailing slightly in solution error. A stale sketch might cost accuracy at exactly the feature the loss is worst at showing.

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
