import { Navbar } from "../components/marketing/Navbar";
import { Hero } from "../components/marketing/Hero";
import { Services } from "../components/marketing/Services";
import { Templates } from "../components/marketing/Templates";
import { Work } from "../components/marketing/Work";
import { FinalCta } from "../components/marketing/FinalCta";
import { Footer } from "../components/marketing/Footer";
import { usePageTitle } from "../components/ui/usePageTitle";

export function LandingPage() {
  usePageTitle("Landify");

  return (
    <div className="min-h-screen bg-black text-white selection:bg-indigo-500/30">
      <Navbar />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <Services />
        <Templates />
        <Work />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
