import { Closing } from './closing';
import { Example } from './example';
import { Features } from './features';
import { Hero } from './hero';
import { HowItWorks } from './how-it-works';
import { Navbar } from './navbar';
import { ProductShot } from './product-shot';

/** The MedRelay landing page. */
export function Landing(): React.JSX.Element {
  return (
    <>
      <Navbar />
      <main id="main">
        <Hero />
        <ProductShot />
        <Features />
        <HowItWorks />
        <Example />
      </main>
      <Closing />
    </>
  );
}
