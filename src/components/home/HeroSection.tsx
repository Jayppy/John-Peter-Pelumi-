import { ArrowRight, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ASSET_IMAGES } from '../../config/defaults';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSiteData } from '../../contexts/SiteDataContext';
import { sanitizeExternalUrl } from '../../services/urlUtils';
import { JppLogo } from '../JppLogo';
import { SafeImage } from '../SafeImage';
import { ActionLink } from '../ui/Button';

export function HeroSection() {
  const { settings, pages } = useSiteData();
  const { isAdmin } = useAuth();
  const { t } = useLanguage();

  const homePage = pages.home;
  const portraitUrl = sanitizeExternalUrl(settings.portraitUrl);

  return (
    <section className="border-b border-[var(--border-hairline)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <JppLogo compact size="sm" showWordmark={false} />
                <span className="text-xs font-medium tracking-[0.16em] uppercase text-[var(--accent-gold)]">
                  {settings.brandTagline || t('hero.kicker')}
                </span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.08]">
                John Peter Pelumi
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                {homePage?.sections?.heroStatement ||
                  'Working across two complementary pathways: freelancing and digital skills education alongside product-centered business development with NeoLife—helping everyday people build practical capabilities with clarity and discipline.'}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <ActionLink to="/what-i-do" variant="primary" size="lg">
                  <span>{t('hero.ctaPrimary')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </ActionLink>
                <ActionLink to="/my-journey" variant="secondary" size="lg">
                  <span>{t('hero.ctaSecondary')}</span>
                </ActionLink>
              </div>
            </div>

            <div className="pt-6 border-t border-[var(--border-hairline)] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-[var(--text-muted)]">
              <div>
                <span className="block font-medium text-[var(--text-primary)]">Digital Skills</span>
                <span>Freelancing Guidance</span>
              </div>
              <div>
                <span className="block font-medium text-[var(--text-primary)]">NeoLife Partner</span>
                <span>Products &amp; Mentorship</span>
              </div>
              <div>
                <span className="block font-medium text-[var(--text-primary)]">74 Studio</span>
                <span>Creative Direction</span>
              </div>
              <div>
                <span className="block font-medium text-[var(--text-primary)]">Free Resource</span>
                <span>AI Starter Pack</span>
              </div>
            </div>
          </div>

          {/* Portrait Area — Never fabricates an AI person; reserves an editable slot for authentic owner photo */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="flex-1 min-h-[360px] lg:min-h-[440px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] relative overflow-hidden flex flex-col justify-between">
              {portraitUrl ? (
                <img
                  src={portraitUrl}
                  alt={settings.portraitAlt || 'John Peter Pelumi'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <>
                  <div className="relative h-48 overflow-hidden border-b border-[var(--border-hairline)]">
                    <SafeImage
                      src={ASSET_IMAGES.heroWorkspace}
                      alt="Minimalist executive workspace"
                      className="w-full h-full object-cover opacity-85"
                    />
                  </div>
                  <div className="p-6 sm:p-8 flex-1 flex flex-col items-center justify-center text-center space-y-4">
                    <div className="w-20 h-20 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-center">
                      <User className="w-8 h-8 text-[var(--text-muted)]" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5 max-w-xs">
                      <p className="font-display text-xl font-semibold text-[var(--text-primary)]">
                        {t('hero.portraitPlaceholderTitle')}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {t('hero.portraitPlaceholderHint')}
                      </p>
                    </div>
                    <Link
                      to={isAdmin ? '/admin/settings' : '/admin/login'}
                      className="text-xs font-medium underline underline-offset-4 text-[var(--accent-gold)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {isAdmin ? 'Upload Portrait in Settings' : 'Owner Portrait Upload (Admin)'}
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
