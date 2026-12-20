import { STUDIO_ASSETS } from '../types/channel';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1F2421] flex flex-col">
      <header className="w-full max-w-[1200px] mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-[#E7E2D8]">
        <span className="font-display text-xl font-semibold tracking-tight text-[#1F2421] whitespace-nowrap shrink-0">
          The child in me
        </span>
        <button
          type="button"
          onClick={onSignIn}
          disabled={isSigningIn}
          className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {isSigningIn ? 'Opening sign-in...' : 'Open studio'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-6 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-medium text-[#5C635D] mb-4">
            YouTube Channel Partner · All-Ages Creator Studio
          </p>
          <h1
            className="font-display font-semibold text-[#1F2421] tracking-tight mb-5"
            style={{
              fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
              lineHeight: 1.08,
              textWrap: 'balance',
            }}
          >
            Wonder, explained simply. Built from day one to grow.
          </h1>
          <p className="text-base text-[#5C635D] leading-relaxed max-w-[54ch] mb-8">
            Your private co-producer workspace for <strong>The child in me</strong> — plan
            all-ages stories and tech Shorts without diluting your audience, produce short
            videos, voiceovers, banners, and thumbnails, optimize titles and descriptions,
            and sync directly with YouTube as you build toward monetization.
          </p>

          <div className="flex flex-wrap items-center gap-4 mb-5">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                </div>
                <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
              </div>
            </button>
          </div>

          {notice && (
            <p className="text-xs text-[#B42318] mb-4" role="alert">
              {notice}
            </p>
          )}

          <p className="text-xs text-[#5C635D] leading-relaxed">
            Sign in with Google to save your channel setup, scripts, calendar, and partner
            conversations privately in your workspace. YouTube publishing and analytics
            connect separately with your explicit permission.
          </p>
        </div>

        <div className="lg:col-span-6 flex">
          <div className="relative w-full min-h-[340px] lg:h-full rounded-xl overflow-hidden border border-[#E7E2D8] bg-[#F3EFE7]">
            <img
              src={STUDIO_ASSETS.heroDesk}
              alt="Warm sunlit creative studio desk with sketchbook, wooden robot, and camera lens"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1F2421]/75 via-[#1F2421]/15 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 flex items-end justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <img
                  src={STUDIO_ASSETS.avatarStarter}
                  alt="The child in me paper boat channel avatar concept"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border border-white/60 shrink-0"
                />
                <div>
                  <p className="font-display text-lg font-semibold text-white leading-tight">
                    The child in me
                  </p>
                  <p className="text-xs text-white/85">
                    Shorts-first · Weekly long-form · All-ages audience
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-12 border-t border-[#E7E2D8] pt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-sm font-semibold text-[#1F2421] mb-1">
              01. Anti-dilution focus
            </p>
            <p className="text-xs text-[#5C635D] leading-relaxed">
              Balance a 60–70% Anchor Pillar with named weekly series so adults and kids
              both know why to subscribe.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#1F2421] mb-1">
              02. Short video & voice studio
            </p>
            <p className="text-xs text-[#5C635D] leading-relaxed">
              Generate 9:16 and 16:9 clips, warm single or dual-speaker narration, and
              calm background music loops.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#1F2421] mb-1">
              03. Banner & thumbnail lab
            </p>
            <p className="text-xs text-[#5C635D] leading-relaxed">
              Design YouTube banners with TV, desktop, and mobile safe-zone overlays and
              crisp readable headline text.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#1F2421] mb-1">
              04. Monetization roadmap
            </p>
            <p className="text-xs text-[#5C635D] leading-relaxed">
              Track Early Access (500 subs) and Full Ad Revenue milestones including the
              Feb 1, 2027 threshold doubling.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
