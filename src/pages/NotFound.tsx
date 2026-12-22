import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import DocPage from "@/components/DocPage";
import { ORGANIZERS_URL } from "@/lib/links";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <DocPage title="Page not found">
      <p>There’s nothing at this address. The link may be old, or the page may have moved.</p>
      <ul>
        <li><a href="/">Go to the home page</a></li>
        <li><a href="/help">Get help</a></li>
        <li><a href={ORGANIZERS_URL}>Blend’n for organizers</a></li>
      </ul>
    </DocPage>
  );
};

export default NotFound;
