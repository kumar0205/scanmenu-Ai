import { MotionConfig } from 'framer-motion';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { LandingHero } from '../components/landing/LandingHero';
import { ProblemSection } from '../components/landing/ProblemSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { FeaturesShowcase } from '../components/landing/FeaturesShowcase';
import { BenefitsSection } from '../components/landing/BenefitsSection';
import { MarketplaceComparison } from '../components/landing/MarketplaceComparison';
import { AiAssistantSection } from '../components/landing/AiAssistantSection';
import { WhatsAppOrderingSection } from '../components/landing/WhatsAppOrderingSection';
import { ProductDemoSection } from '../components/landing/ProductDemoSection';
import { AudienceSection } from '../components/landing/AudienceSection';
import { FinalCtaSection } from '../components/landing/FinalCtaSection';
import { ContactSection } from '../components/landing/ContactSection';
import { LandingFooter } from '../components/landing/LandingFooter';
import { ProductChatWidget } from '../components/landing/ProductChatWidget';

export default function Landing() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="scanmenu-landing scanmenu-landing-scroll min-h-screen antialiased selection:bg-[#7C3AED]/20 selection:text-[#161513]">
        <LandingNavbar />
        <main>
          <LandingHero />
          <ProblemSection />
          <HowItWorksSection />
          <FeaturesShowcase />
          <BenefitsSection />
          <MarketplaceComparison />
          <AiAssistantSection />
          <WhatsAppOrderingSection />
          <ProductDemoSection />
          <AudienceSection />
          <FinalCtaSection />
          <ContactSection />
        </main>
        <LandingFooter />
        <ProductChatWidget />
      </div>
    </MotionConfig>
  );
}
