import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { markGoogleSignIn } from "./authenticatedSession";
import { googleStartUrl } from "./authConfig";
import { browserSessionStorage, stashEntryRoute } from "./entryRouteStash";

/** Full-page navigation (no popup): the server redirects on to Google and back. */
export function GoogleSignInButton({ endpoint, disabled }: { endpoint: string; disabled?: boolean }) {
  const say = useWords();
  return <Button wide word={say("entry.google")} stopped={disabled} onPress={() => {
    stashEntryRoute(window.location.pathname, browserSessionStorage());
    markGoogleSignIn();
    window.location.assign(googleStartUrl(endpoint));
  }}
    after={<svg className="e-google-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 01-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.700 3.300-8z" /><path fill="#34A853" d="M12 23c3 0 5.500-1 7.300-2.700l-3.500-2.700c-1 .7-2.200 1.100-3.800 1.100-2.900 0-5.400-2-6.300-4.600H2.100v2.800A11 11 0 0012 23z" /><path fill="#FBBC05" d="M5.700 14.100a6.600 6.600 0 010-4.200V7.100H2.100a11 11 0 000 9.800z" /><path fill="#EA4335" d="M12 5.400c1.600 0 3.100.6 4.200 1.700l3.100-3.100A11 11 0 002.100 7.100l3.600 2.800C6.600 7.400 9.100 5.400 12 5.400z" /></svg>} />;
}
