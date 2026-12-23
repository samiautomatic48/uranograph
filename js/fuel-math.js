/* The arithmetic of nuclear fuel. No page code here, so the same file runs in the browser (calculators, game) and in
   the build and its tests (scripts/build-tools.mjs, scripts/test-site.mjs).
   Assays are fractions: natural uranium is 0.00711. Masses are kilograms of uranium metal unless named otherwise. */
(function (root) {
  'use strict';
  const NATURAL = 0.00711;
  const U_IN_U3O8 = 0.848; // uranium's share of the mass of U3O8
  const U_IN_UF6 = 0.676; // and of UF6
  const LB = 0.45359237; // kilograms in a pound
  const F = {
    NATURAL, U_IN_U3O8, U_IN_UF6, LB,
    LB_U3O8_PER_KGU: 1 / (U_IN_U3O8 * LB), // 2.5998

    /* separation: feed, tails and work to make one kilogram of enriched uranium */
    value: (x) => (2 * x - 1) * Math.log(x / (1 - x)),
    enrich(product, tails, feed) {
      const xf = feed || NATURAL;
      if (!(tails > 0 && tails < xf && product > xf && product < 1)) return null;
      const f = (product - tails) / (xf - tails), w = f - 1;
      return { feed: f, tails: w, swu: F.value(product) + w * F.value(tails) - f * F.value(xf) };
    },

    /* a reactor for one year. mwe net, cf and eff as fractions, burnup in GWd per tonne of enriched uranium */
    reactorYear({ mwe, cf, eff, burnup, product, tails }) {
      const e = F.enrich(product, tails); if (!e || !(mwe > 0 && cf > 0 && eff > 0 && burnup > 0)) return null;
      const thermalMWd = (mwe / eff) * 365.25 * cf, fuelKg = thermalMWd / burnup; // MWd / (GWd/t) = kg
      return { twh: (mwe * 8766 * cf) / 1e6, fuelKg, feedKg: fuelKg * e.feed, tailsKg: fuelKg * e.tails, swu: fuelKg * e.swu, lbU3O8: fuelKg * e.feed * F.LB_U3O8_PER_KGU, perKg: e };
    },

    /* cost of one kilogram of enriched uranium at the prices given: $/lb U3O8, $/kgU for conversion, $/SWU */
    costPerKg(product, tails, p) {
      const e = F.enrich(product, tails); if (!e) return null;
      return e.feed * (p.u3o8 * F.LB_U3O8_PER_KGU + p.conversion) + e.swu * p.swu;
    },
    /* the tails assay that makes that cost smallest */
    bestTails(product, p) {
      let lo = 0.0005, hi = NATURAL - 0.0005; const g = (Math.sqrt(5) - 1) / 2, c = (t) => F.costPerKg(product, t, p);
      for (let i = 0; i < 60; i++) { const a = hi - g * (hi - lo), b = lo + g * (hi - lo); if (c(a) < c(b)) hi = b; else lo = a; }
      return (lo + hi) / 2;
    },

    /* electricity to uranium, through a typical light-water reactor */
    forElectricity(kwh, r) {
      const y = F.reactorYear(Object.assign({ mwe: 1000 }, r)), k = kwh / (y.twh * 1e9);
      return { feedKg: y.feedKg * k, fuelKg: y.fuelKg * k, lbU3O8: y.lbU3O8 * k };
    },

    /* every mass unit, as kilograms of contained uranium */
    UNITS: {
      lbU3O8: { name: 'lb U₃O₈', kg: U_IN_U3O8 * LB }, kgU: { name: 'kg U', kg: 1 }, tU: { name: 't U', kg: 1000 }, MlbU3O8: { name: 'million lb U₃O₈', kg: U_IN_U3O8 * LB * 1e6 },
      kgU3O8: { name: 'kg U₃O₈', kg: U_IN_U3O8 }, tU3O8: { name: 't U₃O₈', kg: U_IN_U3O8 * 1000 }, stU3O8: { name: 'short tons U₃O₈', kg: U_IN_U3O8 * LB * 2000 }, kgUF6: { name: 'kg UF₆', kg: U_IN_UF6 },
    },
    convert: (v, from, to) => (v * F.UNITS[from].kg) / F.UNITS[to].kg,
  };
  // a typical large light-water reactor, the same figures as the "One reactor, one year" drawing
  F.TYPICAL = { cf: 0.9, eff: 0.33, burnup: 45, product: 0.045, tails: 0.0022 };
  root.FuelMath = F;
})(typeof window !== 'undefined' ? window : globalThis);
