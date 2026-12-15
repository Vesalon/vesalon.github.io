---
layout: post
title: "A blur in log-size: dynamic light scattering and the limits of inversion"
date: 2026-12-04
math: true
---

When a laser passes through a vial of suspended particles (proteins, nanoparticles, or colloids), the scattered light doesn't hold a steady intensity. Waves from different particles arrive at the detector with different phases and interfere, forming a speckle pattern that flickers as Brownian motion jostles the particles. Smaller particles diffuse faster and make the pattern decorrelate quickly; larger ones move more slowly.

Dynamic light scattering (DLS) uses that fluctuation rate to size particles in solution, and often to answer a simpler question: does this sample hold one population of particles or multiple (for instance, a protein alongside aggregates)? To see why tiny displacements swing the intensity so strongly, watch—or drag—three particles below.

<div data-dls-widget="interference">
<p><em>Interactive figure (requires JavaScript): three particles moving across diagonal equal-phase bands set the angles of three head-to-tail wave arrows, whose squared sum gives the fluctuating intensity at the 90° detector.</em></p>
</div>
*Top: incoming ($$\mathbf k_{\text{in}}$$) and 90°-scattered ($$\mathbf k_{\text{out}}$$) wavevectors define the scattering vector $$\mathbf q = \mathbf k_{\text{in}} - \mathbf k_{\text{out}}$$, set by laser wavelength and detector angle. Bottom: inside the zoomed beam, a particle's total path length (in plus out) stays constant along each diagonal band and shifts a full cycle across one along $$\mathbf q$$. The matching wave arrows add head to tail to give $$E$$, and the detector records $$|E|^2$$, from 0 (cancel) to 9 (align).*

## From flickering light to a Laplace transform

Each particle $$j$$ at position $$\mathbf r_j(t)$$ contributes a wave with phase $$\mathbf q\cdot\mathbf r_j(t)$$. Summing over the illuminated volume gives the electric field,

$$E(t) \propto \sum_j b_j\, e^{i\,\mathbf q\cdot\mathbf r_j(t)},$$

with scattering amplitude $$b_j$$. Instruments measure the intensity autocorrelation, which maps onto the squared magnitude of the normalized field autocorrelation,

$$g_1(\tau) = \frac{\langle E^*(t)\,E(t+\tau)\rangle}{\langle |E|^2\rangle}.$$

Independent particles have uncorrelated phases, so cross terms average to zero and only individual particle displacements $$\Delta\mathbf r(\tau) = \mathbf r(t+\tau) - \mathbf r(t)$$ matter:

$$g_1(\tau) = \big\langle e^{\,i\,\mathbf q\cdot\Delta\mathbf r(\tau)} \big\rangle.$$

For Brownian motion with diffusivity $$D$$, $$\Delta\mathbf r(\tau)$$ is Gaussian with variance $$2D\tau$$ per axis. Evaluating its characteristic function at $$\mathbf q$$ gives a single exponential,

$$g_1(\tau) = e^{-q^2 D \tau}.$$

Under the Stokes–Einstein relation, diffusivity scales inversely with particle radius ($$D \propto 1/R$$), so larger particles fluctuate more slowly and $$g_1(\tau)$$ decays later.

<div data-dls-widget="flicker">
<img src="/assets/img/dls-blog/fig2-flicker.png" alt="Left: simulated light intensity at the detector over time; small particles make it flicker fast, large particles slowly. Right: the autocorrelation of each trace, computed from the simulation (dots), matches the exponential decay predicted by theory (lines).">
</div>
*Two simulated vials of 20 particles; the bottom particles are 4× larger in radius and diffuse 4× slower. Both intensity traces share the same time window and mean $$\langle I\rangle$$, while the live autocorrelation $$g_1(\tau)$$ (dots) tracks $$e^{-q^2 D\tau}$$ (lines). Over the shaded lag $$\tau$$, the small-particle signal has already decorrelated while the large-particle signal remains correlated.*

A polydisperse sample sums exponentials across sizes, weighted by how brightly each size scatters:

$$g_1(\tau) = \int_0^\infty P(D)\, e^{-q^2 D\tau}\, dD.$$

Sizing the sample means recovering $$P(D)$$ from $$g_1(\tau)$$. That forward map is a Laplace transform, the same integral behind NMR relaxometry and fluorescence-lifetime analysis.

## Inverting the transform

Going forward is easy: pick $$P(D)$$ and you get a smooth curve $$g_1(\tau)$$. Going backwards, inferring $$P(D)$$ from noisy measurements of $$g_1(\tau)$$, is an inverse problem, much like image deblurring or tomography, and Laplace inversion is particularly unforgiving. Compare the two distributions below (in normalized diffusivity $$\mu$$, where larger $$\mu$$ means smaller particles): one broad peak versus two narrow peaks with the exact same mean and variance. Their 90° correlation curves agree to within about 0.25%, so at a typical $$10^{-3}$$ noise level the difference shows up only as a shallow dip late in the decay.

![Left: two diffusivity distributions with the same mean and variance, one with a single broad peak (gold), one with two narrow peaks (green, its two halves hatched). Right, top: their correlation curves at a 90 degree scattering angle; the gold curve passes through every green point. Right, bottom: noisy two-peak data minus each curve, in units of the noise; the two-peak curve leaves only noise, the one-peak curve leaves a dip late in the decay.](/assets/img/dls-blog/fig1-two-distributions.png)
*Two diffusivity distributions with the same mean and variance (left) and their 90° correlation curves (top right), which nearly overlap. Bottom right: simulated two-peak data with $$10^{-3}$$ noise minus each model curve, scaled by the noise level. The one-peak model leaves only a faint systematic dip late in the decay.*

In inverse-problem terms, Laplace inversion is ill-posed: the reconstructed distribution doesn't depend continuously on the data, so tiny changes in $$g_1(\tau)$$ can produce huge swings in $$P(D)$$. Discretized onto a size grid, the forward matrix has exponentially decaying singular values, which blow up measurement noise and leave the data constraining only a few coarse features.

Log coordinates show why. Setting $$u = \ln D$$ and $$s = \ln(q^2\tau)$$ so $$q^2 D\tau = e^{u+s}$$, and differentiating with respect to $$s$$, gives

$$-\frac{dg_1}{ds} = \int \rho(u)\, k(u+s)\, du, \qquad k(v) = e^{v}\, e^{-e^{v}},$$

where $$\rho(u)$$ is the density per unit $$\ln D$$. The transform is a convolution with a fixed Gumbel blur kernel ($$\ln X$$ for $$X \sim \mathrm{Exp}(1)$$), whose standard deviation is $$\pi/\sqrt 6 \approx 1.3$$. Every feature in log-size is smeared over more than an e-fold before reaching the detector.

![Left: the one-peak and two-peak distributions (thin lines) and the same distributions after the measurement's fixed blur (thick lines), which are nearly identical broad humps. Right: the fraction of structure that survives the blur, plotted against how fast the structure oscillates in log-size, falls exponentially; it crosses a noise level of 0.001 near 5.5 and 0.00001 near 8.6.](/assets/img/dls-blog/fig3-blur.png)
*Left: the one-peak and two-peak distributions from above (thin lines) alongside their convolved versions after the Gumbel blur (thick lines), which collapse onto almost the same curve. Right: the kernel's Fourier magnitude against log-size frequency $$\omega$$, with markers where it drops below noise levels of $$10^{-3}$$ and $$10^{-5}$$.*

Noise turns that blur into a hard resolution limit because of how fast $$k$$ kills high frequencies. Its Fourier transform is $$\mathbb E[X^{i\omega}] = \Gamma(1+i\omega)$$, with squared magnitude

$$|\Gamma(1+i\omega)|^2 = \frac{\pi\omega}{\sinh \pi\omega} \;\sim\; 2\pi\omega\, e^{-\pi\omega}.$$

As McWhirter and Pike showed in 1978, structure oscillating at log-size frequency $$\omega$$ arrives attenuated by roughly $$e^{-\pi\omega/2}$$, dropping below a noise floor $$\sigma$$ past $$\omega_c \approx (2/\pi)\ln(1/\sigma)$$. Two peaks about $$\pi/\omega_c$$ apart in log-size are roughly the closest you can resolve, giving a minimum size ratio around

$$\frac{R_2}{R_1}\Big|_{\min} \approx \exp\!\left(\frac{\pi^2}{2\ln(1/\sigma)}\right).$$

At $$\sigma = 10^{-3}$$ that is roughly 2×; cutting the noise a thousandfold to $$10^{-6}$$ only reaches about 1.4×. Because $$\sigma$$ sits inside a logarithm, halving the resolvable log-ratio requires squaring the noise.

![The smallest resolvable size ratio plotted against noise level from 0.1 down to one in a billion. It falls steeply at first and then flattens: about 2.04 at noise 0.001 and 1.43 at noise 0.000001.](/assets/img/dls-blog/fig4-resolution.png)
*The McWhirter–Pike resolution estimate as a function of noise level $$\sigma$$, falling from about 2.04× at $$10^{-3}$$ to 1.43× at $$10^{-6}$$.*

## Where the missing information comes from

Below that limit, data fit stops separating candidate distributions. Try it below by fitting a single peak to noisy data from the two-peak distribution and turning up the noise.

<div data-dls-widget="fit">
<img src="/assets/img/dls-blog/fig5-fit-yourself-static.png" alt="Left: the true two-peak distribution and the best single-peak fit to its data. Right: the misfit of that fit, in units of the noise, at three noise levels. At 0.0001 it is a large systematic wiggle, at 0.001 a faint one, and at 0.01 it looks like pure noise.">
</div>
*Fitting a single peak to noisy data generated from the two-peak distribution, with residuals scaled by the noise level below. In the static fallback, the misfit is clearly systematic at $$10^{-4}$$, faint at $$10^{-3}$$, and buried in noise at $$10^{-2}$$.*

That pair sits right near the $$10^{-3}$$ limit (two narrow peaks a factor of two apart). In our upcoming benchmark, which also tests broader and closer peaks, some datasets at $$\sigma = 10^{-3}$$ admit one-, two-, and four-peak recoveries that all fit as well as the truth.

Because every solver still outputs one distribution, the method's inductive bias fills in whatever the measurement erased. Regularized grid solvers like CONTIN (the DLS standard since 1982) add a smoothness penalty, suppressing spurious peaks at the cost of merging real ones when the penalty is too strong. Bayesian methods place explicit priors on shapes and peak counts, while parametric fits assume a family like a Gaussian mixture and have to pick the number of components.

Learned inverse solvers run into the exact same wall. A diffusion prior or neural operator trained on simulated pairs plays the same role as CONTIN's penalty: above the cutoff frequency it still produces a sharp, plausible answer, and small residuals can't tell you whether a recovered peak came from the sample or the prior. Without testing against known ground truth, measurement consistency alone won't catch it.

## Picking the number of peaks

A prior that matches the sample can still beat the generic limit. If the populations are well approximated by Gaussians in diffusivity, fitting a Gaussian mixture supplies structure right where the blur erases it, shifting the problem to choosing how many components $$k$$ to include. Fitting too few merges real populations into one broad hump, while fitting too many lets extra components chase noise.

In our paper (preprint coming soon), we adapt an idea from nonnegative matrix factorization (NMF*k*) to pick $$k$$ by reproducibility: run hundreds of fits from random starts for each $$k$$, and accept it only if the recovered components reappear consistently. We benchmark this against CONTIN and reversible-jump MCMC on synthetic distributions with known truth, tracing where a parametric model genuinely improves resolution and where a method's bias ends up choosing the answer on its own.

<script src="/assets/js/dls-widgets.js"></script>
