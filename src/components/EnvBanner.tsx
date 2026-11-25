// A staging build looks exactly like www.blendn.app, which is how someone ends up believing they
// were on production. The text is baked in by vite.config.ts (__ENV_BANNER__, empty in production),
// so the prerendered HTML carries it too and production renders nothing. Copied from
// organizers.blendn.app; the share pages draw the same bar (src/lib/sharePage.ts).
const EnvBanner = () =>
  __ENV_BANNER__ ? (
    <div role="status" className="fixed bottom-0 inset-x-0 z-[9999] bg-yellow-400 text-black text-center text-xs font-semibold py-1.5 px-3">
      {__ENV_BANNER__}
    </div>
  ) : null;

export default EnvBanner;
