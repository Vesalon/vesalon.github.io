---
layout: post
title: "A blur in log-size: dynamic light scattering and the limits of inversion"
date: 2026-12-04
math: true
---

Shine a laser through a vial of protein solution and the spot on the wall is not steady. It sparkles: a shifting field of bright grains that blink on and off. That flicker is the measurement. The grains are light scattered by the particles in the vial, and they blink because the particles keep moving. Small particles dart through the water quickly, large ones lumber, so small particles make the light flicker faster.

This is dynamic light scattering (DLS), and most biochemistry and nanomaterials labs have an instrument that does it. It sizes proteins, nanoparticles and drug formulations, and it is especially good at catching aggregates, the clumps that can be an early sign a formulation is going bad: a particle scatters light in proportion to the sixth power of its radius, so a trace of clumps can dominate the signal. Which leaves the question a DLS user actually asks: does this vial hold one population of particles, or more than one?

<div data-dls-widget="flicker">
<img src="/assets/img/dls-blog/fig2-flicker.png" alt="Left: simulated light intensity at the detector over time; small particles make it flicker fast, large particles slowly. Right: the autocorrelation of each trace, computed from the simulation (dots), matches the exponential decay predicted by theory (lines).">
</div>
*Two simulated vials with the same number of particles. The particles on the right are four times larger, so they diffuse four times slower. A laser wave crosses each vial from the left, and every particle it reaches sends out a ripple. A lens collects the light scattered straight down onto the detector. The arrows are the particles' waves at the detector, added head to tail, and the detector records the squared length of their sum: the sum of phasors below, computed live. The light from small particles flickers fast, from large ones slowly.*

## The instrument answers an indirect question

The instrument does not report sizes. It reports a curve: the detector intensity over time, and how quickly that intensity forgets itself. Recovering a size distribution from the curve is an inverse problem. Forward problems predict an observation from a cause; inverse problems start from the observation and infer the cause.

They are everywhere: a CT scanner reconstructs a slice from X-ray attenuation along many lines; a deblurring algorithm estimates the sharp scene behind a smeared photo. What makes them hard is that several causes can produce nearly the same observation, and then noise decides among them. DLS has this structure. Each particle size contributes its own decaying exponential to the measurement, and the instrument adds them up, weighted by how much light each size scatters. Recovering the weights means undoing that average.

## The curve is a Laplace transform

Light scattered by each particle reaches the detector with a phase set by the particle's position. The detected field is a sum of phasors,

$$E(t) \propto \sum_j b_j\, e^{i\,\mathbf q\cdot\mathbf r_j(t)},$$

where the scattering vector $$\mathbf q$$ is fixed by the geometry: $$q = (4\pi n/\lambda)\sin(\theta/2)$$ for scattering angle $$\theta$$. As the particles diffuse, the phases wander and the speckle pattern decorrelates. The instrument measures this decorrelation as the intensity autocorrelation $$g_2$$, which the Siegert relation $$g_2 = 1+\beta g_1^2$$ converts into the field autocorrelation

$$g_1(\tau) = \frac{\langle E^*(t)\,E(t+\tau)\rangle}{\langle |E|^2\rangle}.$$

Particles move independently, so the cross terms between different particles average to zero. What's left is one average per particle,

$$g_1(\tau) = \big\langle e^{\,i\,\mathbf q\cdot\Delta\mathbf r(\tau)} \big\rangle .$$

That is the characteristic function of the particle's displacement, evaluated at $$\mathbf q$$. For Brownian motion the displacement over a lag $$\tau$$ is Gaussian with variance $$2D\tau$$ per axis, and the characteristic function of a Gaussian is a Gaussian:

$$g_1(\tau) = e^{-q^2 D \tau}.$$

One particle size gives one exponential. A sample with many sizes gives a mixture, weighted by how brightly each size scatters:

$$g_1(\tau) = \int_0^\infty P(D)\, e^{-q^2 D\tau}\, dD .$$

That is a Laplace transform of the diffusivity distribution $$P(D)$$, and the Stokes–Einstein relation $$D = k_BT/6\pi\eta R$$ turns diffusivity into radius. The forward problem is a Laplace transform; the inverse problem, recovering the size distribution, is Laplace inversion. In ML terms: the displacement distribution is a *Gaussian scale mixture*, the instrument hands you its characteristic function, and you want the mixing distribution back.

For a sense of scale: at 90° with a red laser in water, $$1/q \approx 50$$ nm, and the speckle "forgets" once particles have moved about that far. For particles 200 nm across, that takes about a millisecond. The figures write diffusivity as $$\mu$$, in units where $$\mu = 1$$ is roughly that size; larger $$\mu$$ means smaller particles.

## Why this inverse problem is nasty

Laplace inversion is a textbook ill-posed problem, and DLS is a textbook case. The same inversion underlies NMR relaxometry and fluorescence-lifetime analysis. The two distributions below, one with a single broad peak and one with two distinct peaks, produce measurements that differ by about a quarter of a percent.

![Left: two diffusivity distributions with the same mean and variance, one with a single broad peak (gold), one with two narrow peaks (green, its two halves hatched). Right, top: their correlation curves at a 90 degree scattering angle; the gold curve passes through every green point. Right, bottom: noisy two-peak data minus each curve, in units of the noise; the two-peak curve leaves only noise, the one-peak curve leaves a dip late in the decay.](/assets/img/dls-blog/fig1-two-distributions.png)
*One peak or two, as the instrument sees them. Top right: the gold one-peak curve runs through every green two-peak point. Bottom right: simulated two-peak data with noise $$10^{-3}$$, minus each curve. The only trace of the difference is a shallow dip late in the decay.*

An inverse problem is ill-posed when its answer does not depend continuously on the data: an arbitrarily small change in the measurement can move the reconstructed distribution arbitrarily far. On a computer, with the distribution binned into a finite set of sizes, the same problem is called ill-conditioned: the matrix that maps bins to data points has singular values that fall off exponentially, so inversion multiplies noise by huge factors. The practical content is the same. The data constrain only a few broad features of the distribution; the rest is chosen by the method.

The blur becomes visible in log coordinates. Work in log-diffusivity, $$u = \ln D$$, and log-lag, $$s = \ln(q^2\tau)$$. Then $$q^2 D\tau = e^{u+s}$$, and the slope of the measured curve becomes

$$-\frac{dg_1}{ds} = \int \rho(u)\, k(u+s)\, du, \qquad k(v) = e^{v}\, e^{-e^{v}},$$

where $$\rho$$ is the distribution per unit $$\ln D$$. In log coordinates, then, DLS is a convolution: the instrument shows you the log-size distribution through a fixed blur. The blur kernel $$k$$ is a familiar object: it is the density of $$\ln X$$ for $$X\sim\mathrm{Exp}(1)$$, a Gumbel distribution with standard deviation $$\pi/\sqrt 6 \approx 1.3$$. Every particle size gets smeared over more than an e-fold.

![Left: the one-peak and two-peak distributions (thin lines) and the same distributions after the measurement's fixed blur (thick lines), which are nearly identical broad humps. Right: the fraction of structure that survives the blur, plotted against how fast the structure oscillates in log-size, falls exponentially; it crosses a noise level of 0.001 near 5.5 and 0.00001 near 8.6.](/assets/img/dls-blog/fig3-blur.png)
*Left: what the measurement "sees" of the two distributions above. After the blur they are almost the same curve. Right: how much of each log-size frequency survives the blur. Detail finer than where the curve crosses the noise level (dots) is gone.*

A blur only causes trouble if it kills frequencies, and this one does so exponentially fast. The Fourier transform of the Gumbel kernel is $$\mathbb E[X^{i\omega}] = \Gamma(1+i\omega)$$, and

$$|\Gamma(1+i\omega)|^2 = \frac{\pi\omega}{\sinh \pi\omega} \;\sim\; 2\pi\omega\, e^{-\pi\omega}.$$

Structure in the log-size distribution that oscillates with frequency $$\omega$$ reaches the data attenuated by roughly $$e^{-\pi\omega/2}$$; McWhirter and Pike worked this out in 1978. With noise level $$\sigma$$ it is lost once $$e^{-\pi\omega/2} \lesssim \sigma$$, so the finest structure that survives has $$\omega_c \approx (2/\pi)\ln(1/\sigma)$$. Two peaks about $$\pi/\omega_c$$ apart in log-size are roughly the closest you can separate, so the smallest resolvable size ratio is about

$$\frac{R_2}{R_1}\Big|_{\min} \approx \exp\!\left(\frac{\pi^2}{2\ln(1/\sigma)}\right).$$

At a noise level of $$10^{-3}$$ that is about 2×; squaring the noise to $$10^{-6}$$ brings it only to about 1.4×. Halving the resolvable log-ratio requires squaring the noise.

![The smallest resolvable size ratio plotted against noise level from 0.1 down to one in a billion. It falls steeply at first and then flattens: about 2.04 at noise 0.001 and 1.43 at noise 0.000001.](/assets/img/dls-blog/fig4-resolution.png)
*The classic resolution estimate. Each step of improvement costs an exponentially better instrument.*

A cumulant expansion makes the same point from the data's side. $$\ln g_1$$ expands in the distribution's cumulants (mean, variance, skewness and so on), with the $$n$$-th term scaled by $$(q^2\tau)^n/n!$$. The two distributions above share their mean and variance, so they differ only from the third cumulant on: terms that matter after $$g_1$$ has mostly decayed, where the dip sits and the signal is weakest.

More scattering angles do not remove the blur. When all sizes scatter equally at all angles, $$g_1$$ depends on $$q$$ and $$\tau$$ only through $$q^2\tau$$, so a new angle shifts the same blurred curve along the log-lag axis. Extra angles help only by averaging down noise, and resolution grows only with $$\ln(1/\sigma)$$, so that lever is weak.

## Below the limit, the method decides

Below the resolution limit, the data cannot tell the candidate answers apart. Try it: the data below come from the two-peak distribution. Fit them with a single peak by turning two dials, then turn up the noise.

<div data-dls-widget="fit">
<img src="/assets/img/dls-blog/fig5-fit-yourself-static.png" alt="Left: the true two-peak distribution and the best single-peak fit to its data. Right: the misfit of that fit, in units of the noise, at three noise levels. At 0.0001 it is a large systematic wiggle, at 0.001 a faint one, and at 0.01 it looks like pure noise.">
</div>
*Fit it yourself: one peak against two-peak data. The bottom strip shows the misfit in units of the noise. Without JavaScript you see the best one-peak fit at three noise levels: the misfit is clearly systematic at $$10^{-4}$$, faintly at $$10^{-3}$$, and indistinguishable from noise at $$10^{-2}$$.*

This example has two narrow peaks a factor of two apart. In the benchmark from our paper, which also includes broader and closer peaks, some distributions at noise $$10^{-3}$$ had one-, two- and four-peak recoveries that fit as well as the true distribution did. Every method still returns one answer, so the information that selects it comes from the method:

- **Regularized inversion** (CONTIN, the field's workhorse since 1982) adds a smoothness penalty. It removes spurious peaks, but it blurs real ones too, and a single knob sets the balance.
- **Bayesian sampling** adds priors on the shape and on the number of peaks.
- **Parametric fitting** assumes a shape, say a mixture of Gaussians, and then has to choose how many components.

The same holds for learned inverse solvers. A diffusion prior used for deblurring or reconstruction plays the role of CONTIN's penalty: below what the measurement supports, it produces a confident, plausible answer, and a good fit to the data cannot show whether that answer is true. Only data with a known truth can.

## Choosing the number of peaks

A correct assumption can beat the resolution limit. If the populations really are roughly Gaussian in diffusivity, assuming that shape constrains the distribution exactly where the data stop. That leaves the other choice: how many components?

Too few and you merge real populations; too many and you fit noise with spurious ones. In our paper (preprint coming soon) we borrow an idea from nonnegative matrix factorization, NMF*k*, and choose the number of components by *reproducibility*: fit each candidate number from hundreds of random starting points, and accept it only if every component comes back every time. We benchmark this against regularized inversion and reversible-jump MCMC on distributions where the truth is known, and look at where each assumption helps and where it, rather than the data, decides the answer.

So for the vial at the start, whether the answer is one peak or two depends on the data and the method's assumptions together. Near the resolution limit, a size distribution should be reported with the assumptions that produced it.

<script src="/assets/js/dls-widgets.js"></script>
