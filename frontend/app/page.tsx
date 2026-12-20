'use client';

import HelpWidget from './components/HelpWidget';
import { AppBackground, SiteFooter, SiteHeader } from './components/AppChrome';
import Hero from './components/home/Hero';
import { CallToAction, CompareSlider, Detectors, Marquee, Pipeline, Specs } from './components/home/Sections';

export default function Home() {
  return (
    <AppBackground grid={false}>
      <SiteHeader />
      <Hero />
      <Marquee />
      <main>
        <Detectors />
        <Pipeline />
        <CompareSlider />
        <Specs />
        <CallToAction />
      </main>
      <SiteFooter />
      <HelpWidget />
    </AppBackground>
  );
}
