"use client";

import { useMemo, useState } from "react";
import Reveal from "./Reveal";
import { DEFAULT_ROI_CALCULATOR_CONTENT, type ROICalculatorContent } from "@/lib/sectionDefaults";

export default function ROICalculator({
  content = DEFAULT_ROI_CALCULATOR_CONTENT,
}: {
  content?: ROICalculatorContent;
}) {
  const [monthlySpend, setMonthlySpend] = useState(150);

  const yearlyTotal = useMemo(() => monthlySpend * 12, [monthlySpend]);

  return (
    <section className="px-6 py-16 sm:py-20 lg:px-12">
      <Reveal className="mx-auto max-w-2xl border border-text-muted/20 p-8 sm:p-12">
        <h2 className="font-display text-2xl font-extrabold text-text-primary sm:text-3xl">
          {content.headline}
        </h2>
        <p className="mt-2 font-body text-text-secondary">{content.subhead}</p>

        <label className="mt-8 block font-body text-sm text-text-secondary">
          {content.sliderLabel}
        </label>
        <input
          type="range"
          min={0}
          max={500}
          step={10}
          value={monthlySpend}
          onChange={(e) => setMonthlySpend(Number(e.target.value))}
          className="mt-4 w-full accent-accent"
        />
        <p className="mt-2 font-display text-2xl font-extrabold text-accent">
          ${monthlySpend.toLocaleString("en-US")}/mo
        </p>

        <p className="mt-8 font-body text-lg text-text-primary">
          Over a year, that&rsquo;s{" "}
          <span className="font-semibold text-accent">${yearlyTotal.toLocaleString("en-US")}</span> —
          spent on things that won&rsquo;t change how you feel a year from
          now. The real cost of staying the same isn&rsquo;t the money. It&rsquo;s
          another year.
        </p>

        <a
          href="#book"
          className="mt-8 inline-flex items-center rounded-sm bg-accent px-8 py-4 font-display text-base font-bold text-accent-text transition-transform hover:scale-[1.02]"
        >
          {content.ctaLabel}
        </a>
      </Reveal>
    </section>
  );
}
