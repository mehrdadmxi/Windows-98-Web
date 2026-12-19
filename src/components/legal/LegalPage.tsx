import React, { useEffect } from 'react';
import {
  LEGAL_LAST_UPDATED,
  SUPPORT_EMAIL,
  isValidSupportEmail,
  navigateToPath,
} from '../../config/legal';
import { Win98Icon } from '../icons/Win98Icons';

export type LegalPageType = 'privacy' | 'terms';

const PERSIAN_FONT_STACK =
  '"Vazirmatn", "Tahoma", "Microsoft Sans Serif", "Segoe UI", Arial, sans-serif';

const SupportEmailLine: React.FC = () => {
  const canLink = isValidSupportEmail(SUPPORT_EMAIL);
  return (
    <p className="mt-2">
      <span>ایمیل پشتیبانی: </span>
      {canLink ? (
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          dir="ltr"
          className="text-[#0000cc] underline hover:text-[#cc0000] font-bold inline-block"
        >
          {SUPPORT_EMAIL}
        </a>
      ) : (
        <span dir="ltr" className="font-bold inline-block">
          {SUPPORT_EMAIL}
        </span>
      )}
    </p>
  );
};

const SectionHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2
    className="text-[15px] sm:text-[16px] font-bold text-[#000080] border-b border-[#808080] pb-1 mt-5 mb-2.5 flex items-center gap-2"
  >
    <span className="inline-block w-[6px] h-[6px] bg-[#0055a5] shrink-0" aria-hidden="true" />
    <span>{children}</span>
  </h2>
);

const PrivacyContent: React.FC = () => (
  <article className="space-y-2 text-[13.5px] sm:text-[14px] leading-[1.95] text-black">
    <header className="border-b-2 border-[#000080] pb-3 mb-4">
      <h1 className="text-[20px] sm:text-[23px] font-bold text-[#000080] leading-snug">
        سیاست حفظ حریم خصوصی Windows 98 Web
      </h1>
      <p className="text-[12px] text-[#404040] mt-1">
        آخرین به‌روزرسانی: {LEGAL_LAST_UPDATED}
      </p>
    </header>

    <p>
      Windows 98 Web یک محیط دسکتاپ شبیه‌سازی‌شده تحت وب است. ما به حریم خصوصی کاربران احترام می‌گذاریم و اطلاعات را فقط برای ارائه خدمات برنامه پردازش می‌کنیم.
    </p>

    <SectionHeading>اطلاعاتی که دریافت می‌کنیم</SectionHeading>
    <p>هنگام استفاده از خدمات، ممکن است اطلاعات زیر پردازش شوند:</p>
    <ul className="list-disc pr-6 space-y-1">
      <li>اطلاعات حساب کاربری و شناسه ورود.</li>
      <li>نام و آدرس ایمیل حساب Google، در صورت اتصال.</li>
      <li>اطلاعات فایل‌ها و پوشه‌هایی که در محیط برنامه ایجاد یا مدیریت می‌کنید.</li>
      <li>تنظیمات دسکتاپ و اطلاعات موردنیاز برای ذخیره وضعیت محیط کاربری.</li>
    </ul>

    <SectionHeading>نحوه استفاده از Google Drive</SectionHeading>
    <p>با اجازه شما، Windows 98 Web از Google Drive API برای ارائه امکانات ذخیره‌سازی استفاده می‌کند.</p>
    <ul className="list-disc pr-6 space-y-1">
      <li>فایل‌های ایجادشده یا بارگذاری‌شده در برنامه در Google Drive حساب خودتان ذخیره می‌شوند.</li>
      <li>برنامه فقط به فایل‌ها و اطلاعاتی دسترسی دارد که مجوز Google برای آن صادر کرده‌اید.</li>
      <li>اطلاعات فایل‌ها برای نمایش، مدیریت و همگام‌سازی محیط دسکتاپ پردازش می‌شوند.</li>
      <li>برنامه اطلاعات Google Drive شما را نمی‌فروشد یا برای تبلیغات استفاده نمی‌کند.</li>
    </ul>

    <SectionHeading>نگهداری و امنیت اطلاعات</SectionHeading>
    <p>
      اطلاعات لازم برای اتصال حساب Google در سرورهای برنامه نگهداری می‌شوند. توکن‌های دسترسی بلندمدت باید به‌صورت رمزنگاری‌شده ذخیره شوند و در اختیار مرورگر کاربران قرار نگیرند.
    </p>
    <p>
      ما برای حفاظت از اطلاعات کاربران از روش‌های امنیتی متناسب با خدمات استفاده می‌کنیم.
    </p>

    <SectionHeading>اشتراک‌گذاری اطلاعات</SectionHeading>
    <p>
      ما اطلاعات شخصی و محتوای فایل‌های کاربران را به اشخاص ثالث نمی‌فروشیم. اطلاعات فقط در موارد لازم برای ارائه خدمات، رعایت الزامات قانونی یا حفاظت از امنیت سرویس پردازش می‌شوند.
    </p>

    <SectionHeading>قطع اتصال و حذف اطلاعات</SectionHeading>
    <p>
      شما هر زمان بخواهید می‌توانید اتصال Google Drive را از تنظیمات حساب خود قطع کنید. پس از قطع اتصال، برنامه دیگر از طریق مجوز قبلی به Drive شما دسترسی نخواهد داشت.
    </p>
    <p>برای درخواست حذف اطلاعات حساب خود با پشتیبانی تماس بگیرید.</p>

    <SectionHeading>خدمات اشخاص ثالث</SectionHeading>
    <p>
      این سرویس از زیرساخت Cloudflare و خدمات Google استفاده می‌کند. استفاده از Google Drive تابع شرایط و سیاست‌های حریم خصوصی Google نیز هست.
    </p>

    <SectionHeading>تغییرات سیاست حریم خصوصی</SectionHeading>
    <p>
      ممکن است این سیاست در آینده به‌روزرسانی شود. نسخه جدید از همین صفحه منتشر خواهد شد.
    </p>

    <SectionHeading>تماس با ما</SectionHeading>
    <p>برای پرسش درباره حریم خصوصی و اطلاعات شخصی با ما تماس بگیرید:</p>
    <div className="win98-raised p-3 mt-2 text-[13px] bg-[var(--win-face)]">
      <SupportEmailLine />
    </div>
  </article>
);

const TermsContent: React.FC = () => (
  <article className="space-y-2 text-[13.5px] sm:text-[14px] leading-[1.95] text-black">
    <header className="border-b-2 border-[#000080] pb-3 mb-4">
      <h1 className="text-[20px] sm:text-[23px] font-bold text-[#000080] leading-snug">
        قوانین و شرایط استفاده از Windows 98 Web
      </h1>
      <p className="text-[12px] text-[#404040] mt-1">
        آخرین به‌روزرسانی: {LEGAL_LAST_UPDATED}
      </p>
    </header>

    <p>با ثبت‌نام و استفاده از Windows 98 Web، شما شرایط زیر را می‌پذیرید.</p>

    <SectionHeading>۱. معرفی خدمات</SectionHeading>
    <p>
      Windows 98 Web یک محیط دسکتاپ شبیه‌سازی‌شده تحت وب است که امکاناتی مانند مدیریت فایل‌ها، اجرای برنامه‌های سازگار با مرورگر، شخصی‌سازی دسکتاپ و اتصال فضای ذخیره‌سازی ابری را ارائه می‌دهد.
    </p>

    <SectionHeading>۲. حساب کاربری</SectionHeading>
    <ul className="list-disc pr-6 space-y-1">
      <li>مسئولیت حفظ امنیت حساب بر عهده شماست.</li>
      <li>اطلاعات ثبت‌نام باید صحیح باشند.</li>
      <li>از حساب خود برای فعالیت‌های غیرقانونی یا آسیب‌رسان استفاده نکنید.</li>
      <li>مسئولیت فعالیت‌های انجام‌شده از طریق حساب شما بر عهده شماست.</li>
    </ul>

    <SectionHeading>۳. اتصال Google Drive</SectionHeading>
    <p>اتصال Google Drive اختیاری است و فقط با اجازه شما انجام می‌شود.</p>
    <ul className="list-disc pr-6 space-y-1">
      <li>فایل‌های ذخیره‌شده از طریق برنامه در فضای Google Drive حساب خودتان قرار می‌گیرند.</li>
      <li>شما مسئول مدیریت فضای ذخیره‌سازی و محتوای فایل‌های خود هستید.</li>
      <li>استفاده از Google Drive تابع شرایط و قوانین Google است.</li>
      <li>شما هر زمان بخواهید اتصال حساب Google خود را قطع کنید.</li>
    </ul>

    <SectionHeading>۴. مالکیت فایل‌ها</SectionHeading>
    <p>
      مالکیت فایل‌هایی که ایجاد یا بارگذاری می‌کنید متعلق به شماست. شما مسئول محتوای فایل‌ها و رعایت حقوق مالکیت فکری دیگران هستید.
    </p>

    <SectionHeading>۵. استفاده مجاز</SectionHeading>
    <p>استفاده از خدمات برای فعالیت‌های زیر ممنوع است:</p>
    <ul className="list-disc pr-6 space-y-1">
      <li>انتشار محتوای غیرقانونی.</li>
      <li>تلاش برای دسترسی غیرمجاز به حساب یا اطلاعات دیگران.</li>
      <li>انتشار بدافزار یا کدهای مخرب.</li>
      <li>ایجاد اختلال در عملکرد سرویس.</li>
      <li>نقض حقوق دیگر کاربران یا اشخاص ثالث.</li>
    </ul>

    <SectionHeading>۶. خدمات و دسترس‌پذیری</SectionHeading>
    <p>ممکن است برخی امکانات برای نگهداری، به‌روزرسانی یا رفع مشکلات فنی موقتاً محدود شوند.</p>

    <SectionHeading>۷. خدمات اشخاص ثالث</SectionHeading>
    <p>
      Windows 98 Web از خدمات اشخاص ثالث مانند Google و Cloudflare استفاده می‌کند. استفاده از این خدمات تابع شرایط ارائه‌دهندگان مربوطه است.
    </p>

    <SectionHeading>۸. تغییر قوانین</SectionHeading>
    <p>
      ممکن است این شرایط در آینده تغییر کنند. ادامه استفاده از سرویس پس از انتشار تغییرات به معنی پذیرش شرایط جدید است.
    </p>

    <SectionHeading>۹. تماس با ما</SectionHeading>
    <p>برای پرسش یا گزارش مشکل با پشتیبانی تماس بگیرید:</p>
    <div className="win98-raised p-3 mt-2 text-[13px] bg-[var(--win-face)]">
      <SupportEmailLine />
    </div>
  </article>
);

export const LegalPage: React.FC<{ page: LegalPageType }> = ({ page }) => {
  const isPrivacy = page === 'privacy';
  const windowTitle = isPrivacy
    ? 'سیاست حفظ حریم خصوصی - Windows 98 Web'
    : 'قوانین و شرایط استفاده - Windows 98 Web';

  useEffect(() => {
    const prevTitle = document.title;
    document.title = windowTitle;
    return () => {
      document.title = prevTitle;
    };
  }, [windowTitle]);

  return (
    <div
      dir="rtl"
      lang="fa"
      className="fixed inset-0 overflow-y-auto select-text flex flex-col"
      style={{
        backgroundColor: '#008080',
        fontFamily: PERSIAN_FONT_STACK,
      }}
    >
      {/* Top classic page container */}
      <main className="flex-1 w-full max-w-[900px] mx-auto px-2.5 sm:px-6 py-4 sm:py-8">
        <div className="win98-window w-full">
          {/* Active Windows 98 Title Bar */}
          <div className="win98-titlebar-active min-h-[26px] px-2 py-1 flex items-center justify-between gap-2 font-bold text-[12px]">
            <div className="flex items-center gap-2 min-w-0">
              <Win98Icon name={isPrivacy ? 'help' : 'file-text'} size={16} />
              <span className="truncate">{windowTitle}</span>
            </div>
            <a
              href="/"
              onClick={(e) => navigateToPath('/', e)}
              className="win98-btn w-[20px] h-[18px] flex items-center justify-center font-bold text-[12px] leading-none shrink-0 text-black no-underline"
              title="بازگشت به دسکتاپ"
              aria-label="بازگشت به دسکتاپ"
            >
              ×
            </a>
          </div>

          {/* Classic Windows 98 Toolbar */}
          <nav
            aria-label="ناوبری صفحات حقوقی"
            className="bg-[var(--win-face)] border-b border-[var(--win-shadow)] shadow-[0_1px_0_var(--win-highlight)] px-2 py-1.5 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href="/privacy"
                onClick={(e) => navigateToPath('/privacy', e)}
                className={`px-3 py-1 text-[12px] text-black no-underline inline-flex items-center gap-1.5 ${
                  isPrivacy ? 'win98-btn-pressed font-bold bg-[#dfdfdf]' : 'win98-btn'
                }`}
              >
                <Win98Icon name="help" size={14} />
                <span>سیاست حریم خصوصی</span>
              </a>
              <a
                href="/terms"
                onClick={(e) => navigateToPath('/terms', e)}
                className={`px-3 py-1 text-[12px] text-black no-underline inline-flex items-center gap-1.5 ${
                  !isPrivacy ? 'win98-btn-pressed font-bold bg-[#dfdfdf]' : 'win98-btn'
                }`}
              >
                <Win98Icon name="file-text" size={14} />
                <span>قوانین و شرایط استفاده</span>
              </a>
            </div>

            <a
              href="/"
              onClick={(e) => navigateToPath('/', e)}
              className="win98-btn px-3 py-1 text-[12px] font-bold text-black no-underline inline-flex items-center gap-1.5"
            >
              <Win98Icon name="windows-flag" size={14} />
              <span>بازگشت به Windows 98 Web</span>
            </a>
          </nav>

          {/* Address bar styled like classic Windows 98 Explorer */}
          <div className="bg-[var(--win-face)] px-2 py-1.5 flex items-center gap-2 border-b border-[var(--win-shadow)] text-[12px]">
            <span className="text-[#404040] shrink-0">آدرس:</span>
            <div
              dir="ltr"
              className="win98-sunken bg-white px-2 py-0.5 flex-1 text-left font-mono text-[12px] truncate"
            >
              {isPrivacy ? '/privacy' : '/terms'}
            </div>
          </div>

          {/* Document Body */}
          <div className="p-2 sm:p-3 bg-[var(--win-face)]">
            <div className="win98-sunken bg-white px-4 py-5 sm:px-8 sm:py-6">
              {isPrivacy ? <PrivacyContent /> : <TermsContent />}
            </div>
          </div>

          {/* Window Footer Links */}
          <footer className="bg-[var(--win-face)] border-t border-[var(--win-highlight)] px-3 py-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px]">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <a
                href="/privacy"
                onClick={(e) => navigateToPath('/privacy', e)}
                className="text-[#0000cc] underline hover:text-[#cc0000]"
              >
                حریم خصوصی (Privacy Policy)
              </a>
              <span className="text-[#808080]">|</span>
              <a
                href="/terms"
                onClick={(e) => navigateToPath('/terms', e)}
                className="text-[#0000cc] underline hover:text-[#cc0000]"
              >
                شرایط استفاده (Terms of Service)
              </a>
              <span className="text-[#808080]">|</span>
              <a
                href="/"
                onClick={(e) => navigateToPath('/', e)}
                className="text-[#0000cc] underline hover:text-[#cc0000]"
              >
                صفحه اصلی
              </a>
            </div>
            <div className="text-[11px] text-[#404040]" dir="ltr">
              © 2026 Windows 98 Web
            </div>
          </footer>
        </div>
      </main>

      {/* Bottom Classic Windows 98 Status Taskbar Footer */}
      <div className="win98-taskbar min-h-[28px] px-2 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
        <a
          href="/"
          onClick={(e) => navigateToPath('/', e)}
          className="win98-btn px-2 py-[2px] font-bold text-black no-underline inline-flex items-center gap-1"
        >
          <Win98Icon name="windows-flag" size={14} />
          <span>شروع</span>
        </a>
        <div className="win98-sunken-thin px-2 py-[2px] text-[11px] text-[#333]">
          صفحه عمومی — بدون نیاز به ورود به حساب کاربری
        </div>
      </div>
    </div>
  );
};

export default LegalPage;
