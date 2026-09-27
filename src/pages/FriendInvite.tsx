import React from 'react';
import { Link, useParams } from 'react-router-dom';

/**
 * https://www.blendn.app/f/<token> — a friend invite, for anyone who opened it
 * in a browser.
 *
 * With the app installed, iOS Universal Links and Android App Links open the
 * app directly and this page never shows (see public/.well-known/). It shows
 * when the app is not installed, when Android has not verified the link yet,
 * or when a desktop browser opens it.
 *
 * It deliberately knows nothing about the token: no request, no name, no
 * "this link has expired". Blend'n has no search so that nobody can learn
 * whether a person uses it, and a page that looked the token up would be the
 * one public place that answered.
 */
const FriendInvite: React.FC = () => {
  const { token = '' } = useParams();
  // Only the shape the app issues goes into the deep link; anything else
  // still gets the page, just not a link built from it.
  const valid = /^[A-Za-z0-9_-]{22}$/.test(token);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
        <div className="mb-6">
          <img src="/logo3.webp" alt="Blend'n" className="w-24 h-24 mx-auto" />
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-4">You&apos;ve been invited to Blend&apos;n</h1>

        <p className="text-gray-600 mb-6">
          A friend sent you this link so you can add each other on Blend&apos;n. Open it in the app to see who.
        </p>

        <div className="space-y-3">
          {valid ? (
            <a href={`blendn://f/${token}`} className="button-primary block w-full py-3 px-6 rounded-lg font-semibold">
              Open in Blend&apos;n
            </a>
          ) : null}
          <Link
            to="/"
            className="block w-full bg-gray-100 text-gray-700 font-medium py-3 px-6 rounded-lg hover:bg-gray-200 transition-all duration-200"
          >
            Don&apos;t have Blend&apos;n yet? Join the waitlist
          </Link>
        </div>

        <p className="text-sm text-gray-500 mt-6">
          Blend&apos;n has no search: nobody can look you up. Links like this one are how friends find each other.
        </p>
      </div>
    </div>
  );
};

export default FriendInvite;
