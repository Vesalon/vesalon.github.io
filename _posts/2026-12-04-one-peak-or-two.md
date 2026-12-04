---
layout: post
title: "One peak or two? Light scattering and the inverse problem that won't answer"
date: 2026-12-04
math: true
---

Take a vial of protein solution. Does it hold one population of molecules, or are there also a few aggregates, clumps that can be the first sign that a drug formulation is going bad? A standard way to check is to shine a laser through the vial and watch how the scattered light flickers. The technique is called dynamic light scattering (DLS), and most biochemistry and nanomaterials labs have access to an instrument.

The instrument doesn't see sizes. It sees a decaying curve, and turning that curve into a size distribution means inverting a Laplace transform, one of the most notoriously ill-posed problems in applied math. Here is how bad it gets: the two distributions below, one with a single broad peak and one with two distinct peaks, produce measurements that differ by about a quarter of a percent.

![Left: two diffusivity distributions with the same mean and variance, one with a single broad peak (gold), one with two narrow peaks (green, its two halves hatched). Right, top: their correlation curves at a 90 degree scattering angle; the gold curve passes through every green point. Right, bottom: noisy two-peak data minus each curve, in units of the noise; the two-peak curve leaves only noise, the one-peak curve leaves a dip late in the decay.](/assets/img/dls-blog/fig1-two-distributions.png)
*One peak or two, as the instrument sees them. Top right: the gold one-peak curve runs through every green two-peak point. Bottom right: simulated two-peak data with noise $$10^{-3}$$, minus each curve. The only trace of the difference is a shallow dip late in the decay.*

This post is about why that happens, and what it means for anyone, human or model, who tries to read a distribution out of data like this. The same mathematics governs NMR relaxometry and fluorescence-lifetime analysis, and the lesson carries over to learned inverse solvers in general.

## What the instrument actually measures

<div data-dls-widget="flicker">
<img src="/assets/img/dls-blog/fig2-flicker.png" alt="Left: simulated light intensity at the detector over time; small particles make it flicker fast, large particles slowly. Right: the autocorrelation of each trace, computed from the simulation (dots), matches the exponential decay predicted by theory (lines).">
</div>
*Particles diffusing in the laser beam, and the light they send to the detector, simulated live from the sum of phasors below. Small particles make the light flicker fast, large ones slowly.*

Light scattered by each particle reaches the detector with a phase set by the particle's position. The detected field is a sum of phasors,

$$E(t) \propto \sum_j b_j\, e^{i\,\mathbf q\cdot\mathbf r_j(t)},$$

where the scattering vector $$\mathbf q$$ is fixed by the geometry: $$q = (4\pi n/\lambda)\sin(\theta/2)$$ for scattering angle $$\theta$$. As the particles diffuse, the phases wander and the speckle pattern decorrelates. The instrument records how fast, through the field autocorrelation

$$g_1(\tau) = \frac{\langle E^*(t)\,E(t+\tau)\rangle}{\langle |E|^2\rangle}.$$

Particles move independently, so the cross terms between different particles average to zero. What's left is one average per particle,

$$g_1(\tau) = \big\langle e^{\,i\,\mathbf q\cdot\Delta\mathbf r(\tau)} \big\rangle .$$

That is the characteristic function of the particle's displacement, evaluated at $$\mathbf q$$. For Brownian motion the displacement over a lag $$\tau$$ is Gaussian with variance $$2D\tau$$ per axis, and the characteristic function of a Gaussian is a Gaussian:

$$g_1(\tau) = e^{-q^2 D \tau}.$$

One particle size gives one exponential. A sample with many sizes gives a mixture, weighted by how brightly each size scatters:

$$g_1(\tau) = \int_0^\infty P(D)\, e^{-q^2 D\tau}\, dD .$$

That is a Laplace transform of the diffusivity distribution $$P(D)$$, and the Stokes–Einstein relation $$D = k_BT/6\pi\eta R$$ turns diffusivity into radius. In ML terms: the displacement distribution is a *Gaussian scale mixture*, the instrument hands you its characteristic function, and you want the mixing distribution back.

For a sense of scale: at 90° with a red laser in water, $$1/q \approx 50$$ nm, and the speckle "forgets" once particles have moved about that far. For particles 200 nm across, that takes about a millisecond. (In the figures, diffusivity is measured in units where $$\mu = 1$$ is roughly that size; larger $$\mu$$ means smaller particles.) I'm skipping two details. Detectors record intensity, not field, and the Siegert relation $$g_2 = 1+\beta g_1^2$$ connects the two. Large particles also scatter differently at different angles (Mie theory). Neither changes the story below. One thing is worth knowing, though: for small particles the brightness goes as $$R^6$$, so a trace of aggregates can dominate the signal. That is why "one peak or two" matters in practice.

## Why you can't just invert it

The transform is linear, the kernel is positive, and it's a textbook integral transform. So what's the problem? It shows up once you change variables. Work in log-diffusivity, $$u = \ln D$$, and log-lag, $$s = \ln(q^2\tau)$$. Then $$q^2 D\tau = e^{u+s}$$, and the slope of the measured curve becomes

$$-\frac{dg_1}{ds} = \int \rho(u)\, k(u+s)\, du, \qquad k(v) = e^{v}\, e^{-e^{v}},$$

where $$\rho$$ is the distribution per unit $$\ln D$$. **In log coordinates, DLS is a convolution.** The instrument shows you the log-size distribution through a fixed blur. The blur kernel $$k$$ is a familiar object: it is the density of $$\ln X$$ for $$X\sim\mathrm{Exp}(1)$$, a Gumbel distribution with standard deviation $$\pi/\sqrt 6 \approx 1.3$$. Every particle size gets smeared over more than an e-fold.

![Left: the one-peak and two-peak distributions (thin lines) and the same distributions after the measurement's fixed blur (thick lines), which are nearly identical broad humps. Right: the fraction of structure that survives the blur, plotted against how fast the structure oscillates in log-size, falls exponentially; it crosses a noise level of 0.001 near 5.5 and 0.00001 near 8.6.](/assets/img/dls-blog/fig3-blur.png)
*Left: what the measurement "sees" of the two distributions from the first figure. After the blur they are almost the same curve. Right: how much of each log-size frequency survives the blur. Detail finer than where the curve crosses the noise level (dots) is gone.*

A blur only causes trouble if it kills frequencies, and this one does so exponentially fast. The Fourier transform of the Gumbel kernel is $$\mathbb E[X^{i\omega}] = \Gamma(1+i\omega)$$, and

$$|\Gamma(1+i\omega)|^2 = \frac{\pi\omega}{\sinh \pi\omega} \;\sim\; 2\pi\omega\, e^{-\pi\omega}.$$

Structure in the log-size distribution that oscillates with frequency $$\omega$$ reaches the data attenuated by roughly $$e^{-\pi\omega/2}$$; McWhirter and Pike worked this out in 1978. With noise level $$\sigma$$ it is lost once $$e^{-\pi\omega/2} \lesssim \sigma$$, so the finest structure that survives has $$\omega_c \approx (2/\pi)\ln(1/\sigma)$$. Two peaks about $$\pi/\omega_c$$ apart in log-size are roughly the closest you can separate, so the smallest resolvable size ratio is about

$$\frac{R_2}{R_1}\Big|_{\min} \approx \exp\!\left(\frac{\pi^2}{2\ln(1/\sigma)}\right).$$

At a noise level of $$10^{-3}$$ that is about 2×. Squaring the noise to $$10^{-6}$$ only brings it to about 1.4×. The constants are heuristic; the scaling is the point:

> **To halve the resolvable log-ratio, you have to square the noise.**

![The smallest resolvable size ratio plotted against noise level from 0.1 down to one in a billion. It falls steeply at first and then flattens: about 2.04 at noise 0.001 and 1.43 at noise 0.000001.](/assets/img/dls-blog/fig4-resolution.png)
*The classic resolution estimate. Each step of improvement costs an exponentially better instrument.*

A cumulant expansion shows the same thing from the data's side. $$\ln g_1$$ expands in the cumulants of the distribution (mean, variance, skewness and so on), with the $$n$$-th term scaled by $$(q^2\tau)^n/n!$$. The two distributions in the first figure were built to share their mean and variance, so they differ only from the third cumulant on. Those terms matter only after $$g_1$$ has mostly decayed, which is exactly where the dip in the first figure sits, and exactly where the signal is weakest.

Measuring at more angles doesn't escape this. When all sizes scatter equally at all angles, $$g_1$$ depends on $$q$$ and $$\tau$$ only through $$q^2\tau$$, so a new angle *shifts* the same blurred curve along the log-lag axis. More angles give more samples of the same blurred picture, not finer detail. They help through noise averaging, and the logarithm makes noise averaging a weak lever.

## So who decides?

Below the resolution limit, the data cannot tell the candidate answers apart. Try it: the data below come from the two-peak distribution. Fit them with a single peak by turning two dials, then turn up the noise.

<div data-dls-widget="fit">
<img src="/assets/img/dls-blog/fig5-fit-yourself-static.png" alt="Left: the true two-peak distribution and the best single-peak fit to its data. Right: the misfit of that fit, in units of the noise, at three noise levels. At 0.0001 it is a large systematic wiggle, at 0.001 a faint one, and at 0.01 it looks like pure noise.">
</div>
*Fit it yourself: one peak against two-peak data. The bottom strip shows the misfit in units of the noise. Without JavaScript you see the best one-peak fit at three noise levels: obviously wrong at $$10^{-4}$$, faintly wrong at $$10^{-3}$$, and indistinguishable from the truth at $$10^{-2}$$.*

This example is a friendly one: two narrow peaks a factor of two apart. In the benchmark from our paper, at noise $$10^{-3}$$, some distributions had recoveries with one, two and four peaks that all fit the data as well as the true distribution did. Yet every inversion method returns *an* answer. The information that picks it has to come from somewhere else, namely the method:

- **Regularized inversion** (CONTIN, the field's workhorse since 1982) adds a smoothness penalty. It removes spurious peaks, but it blurs real ones too, and a single knob sets the balance.
- **Bayesian sampling** adds priors, and in practice also the sampler's ability (or inability) to move between models with different numbers of peaks.
- **Parametric fitting** assumes a shape, say a mixture of Gaussians, and then has to choose how many components.

If you work on learned inverse solvers, this should sound familiar. A diffusion prior used for deblurring or reconstruction plays the same role as CONTIN's penalty. Below what the measurement supports, the prior produces a confident, plausible answer, and checking the fit against the data cannot tell you whether that answer is true. The only honest test is data where you know the truth.

## Making the assumption do honest work

None of this means you can never beat the limit. You can, if the extra information you bring is *true*. If the populations really are roughly Gaussian in diffusivity, assuming that shape constrains the distribution exactly where the data stop. What's left is the question that decides "one peak or two": how many components?

Too few and you merge real populations; too many and you fit noise with spurious ones. In our paper (preprint coming soon) we borrow an idea from nonnegative matrix factorization, NMF*k*, and choose the number of components by *reproducibility*: fit each candidate number from hundreds of random starting points, and accept it only if every component comes back every time. We then benchmark this against regularized inversion and reversible-jump MCMC on distributions where the truth is known, across noise levels, and look at where each kind of assumption helps and where it quietly decides the answer.

The broader lesson is the one this problem makes impossible to ignore. Near the resolution limit, a recovered distribution is a product of the data *and* the method's assumptions, so report it with them.

<script src="/assets/js/dls-widgets.js"></script>
