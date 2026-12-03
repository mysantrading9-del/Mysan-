import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, FolderArchive, Info, Smartphone, X } from 'lucide-react';
import type { Translations } from '../i18n';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { MysanMonogramSvg } from './BrandLogo';

interface AndroidModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
}

export const AndroidModal: React.FC<AndroidModalProps> = ({ open, onClose, t }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [apkStatus, setApkStatus] = useState<{
    debugAvailable: boolean;
    releaseAvailable: boolean;
  }>({ debugAvailable: false, releaseAvailable: false });

  useEffect(() => {
    if (!open) return;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setApkStatus({
            debugAvailable: Boolean(data.apkDebugAvailable),
            releaseAvailable: Boolean(data.apkReleaseAvailable),
          });
        }
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.android.title}
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0044A0] text-white">
              <MysanMonogramSvg className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{t.android.title}</h2>
              <p className="text-xs text-slate-500">{t.android.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.android.close}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <section className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
            <h3 className="text-sm font-bold text-blue-950">{t.android.pwaTitle}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{t.android.pwaDesc}</p>

            <div className="mt-4">
              {isInstalled ? (
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{t.android.pwaInstalled}</span>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                >
                  <Download className="h-4 w-4" />
                  <span>{t.android.pwaInstallBtn}</span>
                </button>
              ) : (
                <div className="rounded-xl border border-blue-200 bg-white p-3 text-xs leading-relaxed text-slate-700">
                  {isIOS ? t.android.pwaIosGuide : t.android.pwaAndroidGuide}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-bold text-slate-900">{t.android.apkTitle}</h3>

            {(apkStatus.releaseAvailable || apkStatus.debugAvailable) ? (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {apkStatus.releaseAvailable && (
                  <a
                    href="/api/android-apk/release"
                    download="entreprisemysanbatiment-release.apk"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4" />
                    <span>Télécharger app-release.apk</span>
                  </a>
                )}
                {apkStatus.debugAvailable && (
                  <a
                    href="/api/android-apk/debug"
                    download="entreprisemysanbatiment-debug.apk"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    <Download className="h-4 w-4" />
                    <span>Télécharger app-debug.apk</span>
                  </a>
                )}
              </div>
            ) : (
              <div className="mt-2 flex items-start gap-2.5 rounded-xl border border-orange-200 bg-orange-50/70 p-3 text-xs leading-relaxed text-slate-700">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                <p>{t.android.apkHonestNote}</p>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <a
                href="/api/android-project.zip"
                download="MYSAN-AI-Android-Project.zip"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-600"
              >
                <FolderArchive className="h-4 w-4" />
                <span>{t.android.apkDownloadZipBtn}</span>
              </a>
            </div>
          </section>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 text-right">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            {t.android.close}
          </button>
        </div>
      </div>
    </div>
  );
};
